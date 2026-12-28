export interface AbaSecao {
  rotulo: string
  para: string
}

export const ABAS_NUMEROS: AbaSecao[] = [
  { rotulo: 'Resumo', para: '/numeros' },
  { rotulo: 'Gráficos e rankings', para: '/numeros/detalhado' },
  { rotulo: 'Lista de descarte', para: '/descarte' },
]

export const ABAS_FINANCEIRO: AbaSecao[] = [
  { rotulo: 'Números do dinheiro', para: '/financeiro/numeros' },
  { rotulo: 'Lançar despesa', para: '/financeiro' },
  { rotulo: 'Classificação de itens', para: '/financeiro/itens' },
  { rotulo: 'Trazer de planilha', para: '/financeiro/importar' },
]
