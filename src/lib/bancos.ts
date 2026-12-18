/**
 * Marcas de banco, sem usar o logo de ninguem.
 *
 * Logo de banco e marca registrada: baixar os arquivos deles e publicar num
 * repositorio e num site e outra conversa. O que da reconhecimento imediato
 * e a COR — ninguem confunde o roxo do Nubank com o laranja do Itau. Entao
 * aqui tem cor da marca e inicial, desenhadas pelo proprio app.
 *
 * Quem quiser o logo de verdade sobe a propria imagem (Conta.imagem).
 */

export interface MarcaBanco {
  id: string
  nome: string
  /** fundo do selo */
  cor: string
  /** cor do texto por cima: escolhida para passar no contraste */
  corTexto: string
  sigla: string
}

export const BANCOS: MarcaBanco[] = [
  { id: 'nubank', nome: 'Nubank', cor: '#820AD1', corTexto: '#ffffff', sigla: 'Nu' },
  { id: 'itau', nome: 'Itaú', cor: '#EC7000', corTexto: '#15202b', sigla: 'Itaú' },
  { id: 'bradesco', nome: 'Bradesco', cor: '#CC092F', corTexto: '#ffffff', sigla: 'Bra' },
  { id: 'bb', nome: 'Banco do Brasil', cor: '#0038A8', corTexto: '#ffffff', sigla: 'BB' },
  { id: 'caixa', nome: 'Caixa', cor: '#0070AF', corTexto: '#ffffff', sigla: 'CX' },
  { id: 'santander', nome: 'Santander', cor: '#EC0000', corTexto: '#ffffff', sigla: 'San' },
  { id: 'inter', nome: 'Inter', cor: '#FF7A00', corTexto: '#15202b', sigla: 'Int' },
  { id: 'c6', nome: 'C6 Bank', cor: '#1D1D1B', corTexto: '#ffffff', sigla: 'C6' },
  { id: 'picpay', nome: 'PicPay', cor: '#11C76F', corTexto: '#0b1f14', sigla: 'Pic' },
  { id: 'mercadopago', nome: 'Mercado Pago', cor: '#00A1EA', corTexto: '#0b1f2b', sigla: 'MP' },
  { id: 'will', nome: 'Will Bank', cor: '#FFE600', corTexto: '#2b2600', sigla: 'Will' },
  { id: 'neon', nome: 'Neon', cor: '#00E0FF', corTexto: '#06282e', sigla: 'Neon' },
  { id: 'original', nome: 'Original', cor: '#00A868', corTexto: '#05271b', sigla: 'Ori' },
  { id: 'safra', nome: 'Safra', cor: '#003B71', corTexto: '#ffffff', sigla: 'Saf' },
  { id: 'btg', nome: 'BTG Pactual', cor: '#06153B', corTexto: '#ffffff', sigla: 'BTG' },
  { id: 'xp', nome: 'XP', cor: '#0A0A0A', corTexto: '#ffffff', sigla: 'XP' },
  { id: 'sicoob', nome: 'Sicoob', cor: '#003641', corTexto: '#ffffff', sigla: 'Sic' },
  { id: 'sicredi', nome: 'Sicredi', cor: '#3FA110', corTexto: '#0a2604', sigla: 'Sicr' },
  { id: 'banrisul', nome: 'Banrisul', cor: '#0057A6', corTexto: '#ffffff', sigla: 'Ban' },
  { id: 'pan', nome: 'Banco Pan', cor: '#00A3E0', corTexto: '#06283a', sigla: 'Pan' },
]

export const acharBanco = (id?: string | null) =>
  id ? (BANCOS.find((b) => b.id === id) ?? null) : null

/** adivinha a marca pelo nome que voce deu a conta */
export function bancoSugerido(nome: string): MarcaBanco | null {
  const n = nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
  if (!n) return null
  // o mais especifico primeiro: "banco do brasil" nao pode casar com "bb" solto
  const porNome = [...BANCOS].sort((a, b) => b.nome.length - a.nome.length)
  for (const b of porNome) {
    const alvo = b.nome
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
    if (n.includes(alvo) || n.includes(b.id)) return b
  }
  return null
}

/** tamanho do lado da imagem guardada; o suficiente em tela retina */
const LADO = 96

/**
 * Converte o arquivo escolhido num quadrado pequeno.
 *
 * O original nao pode ser guardado: os dados vivem no localStorage (~5 MB) e
 * sobem inteiros para o Supabase a cada alteracao. Uma foto de 2 MB estouraria
 * os dois. Recortada em 96px e em WebP, cada marca fica em poucos KB.
 */
export function prepararImagem(arquivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!arquivo.type.startsWith('image/')) {
      reject(new Error('Escolha um arquivo de imagem.'))
      return
    }
    const url = URL.createObjectURL(arquivo)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      const canvas = document.createElement('canvas')
      canvas.width = LADO
      canvas.height = LADO
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Não consegui processar a imagem neste navegador.'))
        return
      }
      // recorta o centro: logo fora do quadrado fica torto
      const lado = Math.min(img.width, img.height)
      ctx.drawImage(
        img,
        (img.width - lado) / 2,
        (img.height - lado) / 2,
        lado,
        lado,
        0,
        0,
        LADO,
        LADO,
      )
      const webp = canvas.toDataURL('image/webp', 0.85)
      // navegador sem WebP devolve PNG disfarcado; nesse caso usa PNG mesmo
      resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png'))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Não consegui abrir essa imagem.'))
    }
    img.src = url
  })
}
