export interface AbaSecao {
  rotulo: string
  para: string
}

export interface ItemHistoricoSessao {
  chave: string
  titulo: string
  detalhe: string
  data?: string
  rota?: string
}

export const ABAS_NUMEROS: AbaSecao[] = [
  { rotulo: 'Resumo', para: '/numeros' },
  { rotulo: 'Gráficos e rankings', para: '/numeros/detalhado' },
  { rotulo: 'Lista de descarte', para: '/descarte' },
  { rotulo: 'Estação de monta', para: '/numeros/monta' },
]

export const ABAS_FINANCEIRO: AbaSecao[] = [
  { rotulo: 'Números do dinheiro', para: '/financeiro/numeros' },
  { rotulo: 'Lançar despesa', para: '/financeiro' },
  { rotulo: 'Despesas lançadas', para: '/financeiro/lista' },
  { rotulo: 'Classificação de itens', para: '/financeiro/itens' },
  { rotulo: 'Trazer de planilha', para: '/financeiro/importar' },
]
