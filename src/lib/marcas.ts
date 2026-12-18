/**
 * Marcas do dia a dia, no mesmo molde dos bancos: COR e sigla desenhadas pelo
 * app, nunca o logo. Logo e marca registrada do dono — baixar os arquivos
 * deles e publicar num repositorio e num site e outra conversa.
 *
 * A cor e o que faz voce reconhecer de relance: o vermelho do iFood, o
 * amarelo do 99, o verde do Spotify.
 */

export interface Marca {
  id: string
  nome: string
  cor: string
  /** escolhida para passar em 4.5:1 sobre a cor — conferido em teste */
  corTexto: string
  sigla: string
  /** para agrupar na galeria */
  grupo: string
}

export const MARCAS: Marca[] = [
  // mercado
  { id: 'atacadao', nome: 'Atacadão', cor: '#004B93', corTexto: '#ffffff', sigla: 'Atac', grupo: 'Mercado' },
  { id: 'assai', nome: 'Assaí', cor: '#E30613', corTexto: '#ffffff', sigla: 'Assaí', grupo: 'Mercado' },
  { id: 'carrefour', nome: 'Carrefour', cor: '#004E9F', corTexto: '#ffffff', sigla: 'Carr', grupo: 'Mercado' },
  { id: 'paodeacucar', nome: 'Pão de Açúcar', cor: '#00843D', corTexto: '#ffffff', sigla: 'PdA', grupo: 'Mercado' },
  { id: 'feira', nome: 'Feira', cor: '#2E7D32', corTexto: '#ffffff', sigla: 'Feira', grupo: 'Mercado' },

  // comida
  { id: 'ifood', nome: 'iFood', cor: '#C4121F', corTexto: '#ffffff', sigla: 'iF', grupo: 'Comida' },
  { id: 'rappi', nome: 'Rappi', cor: '#D5341A', corTexto: '#ffffff', sigla: 'Rap', grupo: 'Comida' },
  { id: 'mcdonalds', nome: "McDonald's", cor: '#C8102E', corTexto: '#ffffff', sigla: 'Mc', grupo: 'Comida' },
  { id: 'burgerking', nome: 'Burger King', cor: '#7B3F00', corTexto: '#ffffff', sigla: 'BK', grupo: 'Comida' },
  { id: 'starbucks', nome: 'Starbucks', cor: '#00704A', corTexto: '#ffffff', sigla: 'Café', grupo: 'Comida' },

  // transporte
  { id: 'uber', nome: 'Uber', cor: '#0A0A0A', corTexto: '#ffffff', sigla: 'Uber', grupo: 'Transporte' },
  { id: '99', nome: '99', cor: '#FFD400', corTexto: '#2b2300', sigla: '99', grupo: 'Transporte' },
  { id: 'shell', nome: 'Shell', cor: '#C8102E', corTexto: '#ffffff', sigla: 'Shell', grupo: 'Transporte' },
  { id: 'ipiranga', nome: 'Ipiranga', cor: '#003F8C', corTexto: '#ffffff', sigla: 'Ipir', grupo: 'Transporte' },
  { id: 'metro', nome: 'Metrô / ônibus', cor: '#1565C0', corTexto: '#ffffff', sigla: 'Bus', grupo: 'Transporte' },

  // assinaturas
  { id: 'netflix', nome: 'Netflix', cor: '#B20710', corTexto: '#ffffff', sigla: 'Netf', grupo: 'Assinaturas' },
  { id: 'spotify', nome: 'Spotify', cor: '#107A38', corTexto: '#ffffff', sigla: 'Spot', grupo: 'Assinaturas' },
  { id: 'youtube', nome: 'YouTube', cor: '#C4302B', corTexto: '#ffffff', sigla: 'YT', grupo: 'Assinaturas' },
  { id: 'disney', nome: 'Disney+', cor: '#113CCF', corTexto: '#ffffff', sigla: 'D+', grupo: 'Assinaturas' },
  { id: 'prime', nome: 'Prime Video', cor: '#00587A', corTexto: '#ffffff', sigla: 'Prime', grupo: 'Assinaturas' },
  { id: 'apple', nome: 'Apple', cor: '#1D1D1F', corTexto: '#ffffff', sigla: 'Apple', grupo: 'Assinaturas' },
  { id: 'google', nome: 'Google', cor: '#1A62D6', corTexto: '#ffffff', sigla: 'G', grupo: 'Assinaturas' },

  // compras
  { id: 'amazon', nome: 'Amazon', cor: '#8A5200', corTexto: '#ffffff', sigla: 'Amz', grupo: 'Compras' },
  { id: 'mercadolivre', nome: 'Mercado Livre', cor: '#FFE600', corTexto: '#2b2600', sigla: 'ML', grupo: 'Compras' },
  { id: 'shopee', nome: 'Shopee', cor: '#C53D1B', corTexto: '#ffffff', sigla: 'Shop', grupo: 'Compras' },
  { id: 'magalu', nome: 'Magalu', cor: '#0063B8', corTexto: '#ffffff', sigla: 'Mglu', grupo: 'Compras' },
  { id: 'shein', nome: 'Shein', cor: '#1D1D1F', corTexto: '#ffffff', sigla: 'Shein', grupo: 'Compras' },

  // saude e casa
  { id: 'drogasil', nome: 'Drogasil', cor: '#00843D', corTexto: '#ffffff', sigla: 'Drog', grupo: 'Saúde e casa' },
  { id: 'farmacia', nome: 'Farmácia', cor: '#0E7C66', corTexto: '#ffffff', sigla: 'Farm', grupo: 'Saúde e casa' },
  { id: 'academia', nome: 'Academia', cor: '#B3261E', corTexto: '#ffffff', sigla: 'Gym', grupo: 'Saúde e casa' },
  { id: 'luz', nome: 'Energia', cor: '#8F5500', corTexto: '#ffffff', sigla: 'Luz', grupo: 'Saúde e casa' },
  { id: 'aluguel', nome: 'Aluguel', cor: '#4A4458', corTexto: '#ffffff', sigla: 'Casa', grupo: 'Saúde e casa' },
]

export const acharMarca = (id?: string | null) =>
  id ? (MARCAS.find((m) => m.id === id) ?? null) : null

export const GRUPOS_MARCAS = [...new Set(MARCAS.map((m) => m.grupo))]
