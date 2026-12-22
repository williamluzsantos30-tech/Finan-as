/**
 * Webhook do WhatsApp Cloud API.
 *
 * O QUE ELA FAZ: recebe a mensagem, confere que veio mesmo da Meta, descobre
 * de quem e o numero e empilha o TEXTO CRU numa caixa de entrada.
 *
 * O QUE ELA NAO FAZ, de proposito: interpretar o texto. Quem faz isso e o
 * app, porque so ele tem suas contas, categorias e as regras que aprendeu
 * com suas correcoes. Duplicar o parser aqui significaria mante-lo em dois
 * lugares e dar ao servidor acesso as suas financas inteiras pra anotar
 * "mercado 240".
 *
 * Publicar:
 *   supabase functions deploy whatsapp --no-verify-jwt
 *
 * --no-verify-jwt e obrigatorio: quem chama e a Meta, que nao tem como mandar
 * um JWT do Supabase. A autenticacao real e a assinatura HMAC conferida abaixo.
 *
 * Segredos (supabase secrets set NOME=valor):
 *   WHATSAPP_VERIFY_TOKEN  frase que voce inventa e repete no painel da Meta
 *   WHATSAPP_APP_SECRET    App Secret do app da Meta (confere a assinatura)
 *   WHATSAPP_TOKEN         token permanente, pra responder "anotei"
 *   WHATSAPP_PHONE_ID      id do numero do bot
 * SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY ja existem sozinhos.
 */

import { createClient } from 'jsr:@supabase/supabase-js@2'

const seg = (n: string) => Deno.env.get(n) ?? ''

/**
 * Confere que o corpo foi mesmo assinado pelo app da Meta. Sem isto a URL da
 * funcao e publica: qualquer um que a descobrisse poderia despejar lancamentos
 * na sua conta.
 *
 * Comparacao em tempo constante — comparar com === vaza, pelo tempo de
 * resposta, quantos bytes iniciais o atacante acertou.
 */
async function assinaturaConfere(corpo: string, cabecalho: string | null): Promise<boolean> {
  const segredo = seg('WHATSAPP_APP_SECRET')
  if (!segredo || !cabecalho?.startsWith('sha256=')) return false

  const chave = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(segredo),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const bytes = new Uint8Array(
    await crypto.subtle.sign('HMAC', chave, new TextEncoder().encode(corpo)),
  )
  const esperado = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
  const veio = cabecalho.slice(7)

  if (veio.length !== esperado.length) return false
  let diff = 0
  for (let i = 0; i < esperado.length; i++) diff |= esperado.charCodeAt(i) ^ veio.charCodeAt(i)
  return diff === 0
}

/** responde no WhatsApp; falha aqui nunca derruba o recebimento */
async function responder(para: string, texto: string) {
  const token = seg('WHATSAPP_TOKEN')
  const phoneId = seg('WHATSAPP_PHONE_ID')
  if (!token || !phoneId) return
  try {
    await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: para,
        type: 'text',
        text: { body: texto },
      }),
    })
  } catch (e) {
    console.error('nao consegui responder:', e)
  }
}

Deno.serve(async (req) => {
  const url = new URL(req.url)

  // ------------------------------------------------ 1. a Meta valida a URL
  if (req.method === 'GET') {
    const modo = url.searchParams.get('hub.mode')
    const token = url.searchParams.get('hub.verify_token')
    const desafio = url.searchParams.get('hub.challenge')
    if (modo === 'subscribe' && token && token === seg('WHATSAPP_VERIFY_TOKEN')) {
      return new Response(desafio ?? '', { status: 200 })
    }
    return new Response('nao', { status: 403 })
  }

  if (req.method !== 'POST') return new Response('nao', { status: 405 })

  const corpo = await req.text()

  if (!(await assinaturaConfere(corpo, req.headers.get('x-hub-signature-256')))) {
    console.error('assinatura invalida')
    return new Response('nao', { status: 401 })
  }

  // Daqui pra frente responde 200 aconteca o que acontecer: a Meta reenvia o
  // evento em cima de qualquer erro, e isso vira mensagem repetida.
  try {
    const evento = JSON.parse(corpo)
    const supabase = createClient(seg('SUPABASE_URL'), seg('SUPABASE_SERVICE_ROLE_KEY'))

    for (const entry of evento.entry ?? []) {
      for (const mudanca of entry.changes ?? []) {
        for (const msg of mudanca.value?.messages ?? []) {
          // so texto: audio, figurinha e foto nao viram lancamento
          if (msg.type !== 'text') {
            await responder(msg.from, 'Por enquanto eu só entendo texto. Manda escrito?')
            continue
          }

          const texto = (msg.text?.body ?? '').trim()
          if (!texto) continue

          // numero desconhecido some em silencio: responder confirmaria pra um
          // estranho que este numero existe e aceita comandos
          const { data: dono } = await supabase
            .from('entrada_remetente')
            .select('user_id')
            .eq('telefone', msg.from)
            .maybeSingle()

          if (!dono) {
            console.warn('numero nao cadastrado:', msg.from)
            continue
          }

          const { error } = await supabase.from('entrada_mensagem').insert({
            user_id: dono.user_id,
            texto,
            origem: 'whatsapp',
            externo_id: msg.id,
          })

          // 23505 = unique violation: a Meta reenviou algo que ja esta na caixa.
          // Confirma de novo, porque pro lado de la a 1a resposta pode ter sumido.
          if (error && error.code !== '23505') {
            console.error('nao gravei:', error)
            await responder(msg.from, 'Não consegui anotar agora. Manda de novo daqui a pouco?')
            continue
          }

          await responder(msg.from, `Anotei: "${texto}". Confira no app quando abrir.`)
        }
      }
    }
  } catch (e) {
    console.error('erro processando:', e)
  }

  return new Response('ok', { status: 200 })
})
