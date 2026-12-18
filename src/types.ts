export type TipoConta = 'corrente' | 'dinheiro' | 'poupanca' | 'cartao'
export type TipoLancamento = 'despesa' | 'receita'

export interface Conta {
  id: string
  nome: string
  tipo: TipoConta
  cor: string
  saldo_inicial: number
  /** so para tipo 'cartao' */
  dia_fechamento?: number
  dia_vencimento?: number
  limite?: number
  arquivada?: boolean
  icone?: string
  /** id de uma marca de banco (src/lib/bancos.ts): da cor e inicial ao selo */
  banco?: string | null
  /** imagem propria, ja reduzida a 96px e em data URI */
  imagem?: string | null
  ordem: number
}

export interface Categoria {
  id: string
  nome: string
  tipo: TipoLancamento
  cor: string
  icone?: string
  /** imagem propria, ja reduzida a 96px e em data URI; vence tudo */
  imagem?: string | null
  /** id de uma marca do dia a dia (src/lib/marcas.ts): cor + sigla */
  marca?: string | null
  /** teto de gasto mensal; 0 = sem teto */
  orcamento: number
  ordem: number
}

export interface Lancamento {
  id: string
  /** YYYY-MM-DD — data do fato (compra, recebimento) */
  data: string
  descricao: string
  /** sempre positivo; o sinal vem de `tipo` */
  valor: number
  tipo: TipoLancamento
  categoria_id: string | null
  conta_id: string
  /** despesa ja debitada / receita ja caiu */
  pago: boolean
  /** id do lancamento fixo que gerou este, se houver */
  fixa_id?: string | null
  /** parcelamento no cartao */
  parcela?: number | null
  parcelas?: number | null
  /** agrupa as parcelas de uma mesma compra */
  compra_id?: string | null
  /** YYYY-MM da fatura, so para lancamentos em cartao */
  competencia?: string | null
  obs?: string | null
  /** FITID do OFX: identificador do banco para esta transacao. E o que impede
   *  o mesmo gasto de entrar duas vezes quando voce reimporta um extrato. */
  externo_id?: string | null
  /** false = veio do banco e voce ainda nao olhou. O que voce digita ja nasce
   *  revisado: voce escolheu a categoria na hora. */
  revisado?: boolean
  /**
   * Dinheiro andando entre contas SUAS (Pix do Itau pro PicPay, saque).
   * Mexe no saldo das duas contas, mas nao e gasto nem receita: sem isto, um
   * Pix de R$ 500 entre contas suas vira R$ 500 de gasto E R$ 500 de entrada.
   * As duas pontas compartilham o mesmo id.
   */
  transferencia_id?: string | null
  /** true quando este lancamento e o PAGAMENTO de uma fatura de cartao:
   *  sai da conta (afeta o saldo) mas nao conta como gasto novo nos relatorios */
  pagamento_fatura?: boolean
  pagto_cartao_id?: string | null
  pagto_competencia?: string | null
  criado_em: string
}

export interface Fixa {
  id: string
  descricao: string
  valor: number
  tipo: TipoLancamento
  categoria_id: string | null
  conta_id: string
  /** dia do mes em que cai (1-31; 31 vira ultimo dia do mes) */
  dia: number
  ativa: boolean
  /** YYYY-MM do ultimo mes ja gerado */
  gerada_ate?: string | null
  criado_em: string
}

/** Onde o dinheiro guardado foi parar. `meta` aponta para uma Meta. */
export type DestinoAporte = 'reserva' | 'renda_fixa' | 'renda_variavel' | 'meta'

export interface Aporte {
  id: string
  /** YYYY-MM-DD */
  data: string
  valor: number
  destino: DestinoAporte
  /** obrigatorio quando destino = 'meta' */
  meta_id?: string | null
  /** conta de onde saiu o dinheiro (opcional: so pra abater do saldo) */
  conta_id?: string | null
  obs?: string | null
  criado_em: string
}

/** Onde o dinheiro guardado mora, fora as metas. */
export type DestinoInvestimento = Exclude<DestinoAporte, 'meta'>

/**
 * Quanto um investimento VALE numa data — diferente do quanto voce depositou.
 * E a diferenca entre os dois que mostra o rendimento.
 */
export interface SaldoInvestimento {
  id: string
  /** YYYY-MM-DD: quando voce conferiu no app do banco/corretora */
  data: string
  destino: DestinoInvestimento
  valor: number
  obs?: string | null
  criado_em: string
}

export interface Meta {
  id: string
  nome: string
  valor_alvo: number
  /** YYYY-MM-DD, opcional */
  data_alvo?: string | null
  cor: string
  concluida?: boolean
  icone?: string
  ordem: number
  criado_em: string
}

/** aprendizado do parser: palavra -> categoria */
export interface Regra {
  id: string
  palavra: string
  categoria_id: string
  usos: number
}

export interface Dados {
  contas: Conta[]
  categorias: Categoria[]
  lancamentos: Lancamento[]
  fixas: Fixa[]
  regras: Regra[]
  aportes: Aporte[]
  metas: Meta[]
  saldos: SaldoInvestimento[]
  versao: number
}
