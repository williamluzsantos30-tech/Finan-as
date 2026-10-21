/**
 * Leitor de OFX — o formato que todo banco brasileiro exporta no extrato e na
 * fatura ("Money 2000", "OFX", "Microsoft Money").
 *
 * Existem duas gramaticas na pratica:
 *  - OFX 1.x, que e SGML e costuma OMITIR a tag de fechamento das folhas
 *  - OFX 2.x, que e XML bem formado
 * Por isso a leitura e tolerante: pega `<TAG>valor` ate o proximo `<` ou fim
 * de linha, o que funciona nos dois.
 */

export interface TransacaoOFX {
  /** FITID: identificador unico da transacao no banco — a base do dedupe */
  fitid: string
  /** YYYY-MM-DD */
  data: string
  /** valor com sinal: negativo = saiu, positivo = entrou */
  valor: number
  descricao: string
  tipo: string
}

export interface ExtratoOFX {
  /** numero da conta/cartao no banco, quando vem no arquivo */
  acctid: string | null
  /** 'cartao' quando o arquivo e de fatura, 'conta' quando e extrato */
  origem: 'cartao' | 'conta'
  moeda: string | null
  transacoes: TransacaoOFX[]
}

/**
 * Bancos brasileiros exportam OFX em Latin-1 com frequencia. Lido como UTF-8,
 * "COMPRA SÃO PAULO" vira caractere invalido. Entao: tenta UTF-8 e, se aparecer
 * o caractere de substituicao, refaz como windows-1252.
 */
function decodificar(buffer: ArrayBuffer): string {
  const utf8 = new TextDecoder('utf-8').decode(buffer)
  if (!utf8.includes('�')) return utf8
  try {
    return new TextDecoder('windows-1252').decode(buffer)
  } catch {
    return utf8
  }
}

/** le o valor de uma folha SGML/XML: `<TAG>valor` ou `<TAG>valor</TAG>` */
function campo(bloco: string, tag: string): string | null {
  const m = new RegExp(`<${tag}>([^<\\r\\n]*)`, 'i').exec(bloco)
  if (!m) return null
  const v = m[1].trim()
  return v || null
}

/** DTPOSTED vem como 20260903, ou com hora e fuso colados depois. So o dia importa. */
function dataOFX(bruto: string | null): string | null {
  if (!bruto) return null
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(bruto.trim())
  if (!m) return null
  const [, a, me, d] = m
  const mes = Number(me)
  const dia = Number(d)
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null
  return `${a}-${me}-${d}`
}

function valorOFX(bruto: string | null): number | null {
  if (!bruto) return null
  // alguns bancos exportam com virgula decimal
  const limpo = bruto.trim().replace(/\s/g, '').replace(',', '.')
  const n = Number(limpo)
  return Number.isFinite(n) ? n : null
}

export function lerOFX(buffer: ArrayBuffer): ExtratoOFX {
  const texto = decodificar(buffer)

  if (!/<OFX>/i.test(texto) && !/<STMTTRN>/i.test(texto)) {
    throw new Error(
      'Esse arquivo não parece um OFX. No banco, procure por "exportar extrato" em OFX, Money ou Money 2000.',
    )
  }

  // fatura de cartao vem dentro de CREDITCARDMSGSRS; extrato, de BANKMSGSRS
  const ehCartao = /<CREDITCARDMSGSRSV?\d?>|<CCSTMTRS>|<CCACCTFROM>/i.test(texto)

  const acctid = campo(texto, 'ACCTID')
  const moeda = campo(texto, 'CURDEF')

  const transacoes: TransacaoOFX[] = []
  const vistos = new Set<string>()

  for (const m of texto.matchAll(/<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi)) {
    const bloco = m[1]
    const valor = valorOFX(campo(bloco, 'TRNAMT'))
    const data = dataOFX(campo(bloco, 'DTPOSTED') ?? campo(bloco, 'DTUSER'))
    if (valor === null || valor === 0 || !data) continue

    // MEMO costuma ser mais descritivo que NAME; alguns bancos so mandam um
    const memo = campo(bloco, 'MEMO')
    const nome = campo(bloco, 'NAME')
    const descricao = [nome, memo]
      .filter(Boolean)
      .filter((v, i, arr) => arr.indexOf(v) === i)
      .join(' — ')
      .trim()

    const fitid = campo(bloco, 'FITID') ?? `${data}|${valor}|${descricao}`
    // o mesmo arquivo as vezes repete a transacao; FITID resolve
    if (vistos.has(fitid)) continue
    vistos.add(fitid)

    transacoes.push({
      fitid,
      data,
      valor,
      descricao: descricao || 'Sem descrição',
      tipo: campo(bloco, 'TRNTYPE') ?? '',
    })
  }

  if (!transacoes.length) {
    throw new Error('Li o arquivo, mas não encontrei nenhuma transação dentro dele.')
  }

  transacoes.sort((a, b) => a.data.localeCompare(b.data))

  return {
    acctid,
    origem: ehCartao ? 'cartao' : 'conta',
    moeda,
    transacoes,
  }
}

/** limpa o ruido que os bancos colocam na descricao */
export function limparDescricao(bruta: string): string {
  return bruta
    .replace(/\s+/g, ' ')
    // "COMPRA CARTAO 1234", "PIX ENVIADO 12/09", codigos de autorizacao
    .replace(/\b\d{6,}\b/g, '')
    .replace(/\s*[-—]\s*$/, '')
    .replace(/^\s*[-—]\s*/, '')
    .trim()
}
