import type { Categoria, ComportamentoDespesa } from '../db'

/**
 * Divisões simples, mas sempre guardando "não disponível" (null) em vez de
 * zero ou infinito quando não há base pra dividir — uma fazenda sem matriz
 * ativa no ano, por exemplo, não tem "custo por matriz zero".
 */
function dividir(total: number, quantidade: number): number | null {
  if (quantidade <= 0) return null
  return total / quantidade
}

export function calcularCustoPorMatriz(
  despesaPecuariaTotal: number,
  totalMatrizesAtivas: number,
): number | null {
  return dividir(despesaPecuariaTotal, totalMatrizesAtivas)
}

export function calcularCustoPorBezerroVendido(
  despesaPecuariaTotal: number,
  totalBezerrosVendidos: number,
): number | null {
  return dividir(despesaPecuariaTotal, totalBezerrosVendidos)
}

export function calcularCustoPorArroba(
  despesaPecuariaTotal: number,
  totalArrobasVendidas: number,
): number | null {
  return dividir(despesaPecuariaTotal, totalArrobasVendidas)
}

export function calcularPrecoMedioRecebidoPorArroba(
  valorTotalRecebido: number,
  totalArrobasVendidas: number,
): number | null {
  return dividir(valorTotalRecebido, totalArrobasVendidas)
}

export interface ParticipacaoCategoria {
  categoria: string
  valor: number
  percentual: number
}

/**
 * Participação percentual de cada categoria no total de despesas. Devolve
 * lista vazia quando o total é zero, em vez de dividir por zero.
 */
export function calcularParticipacaoPorCategoria(
  valoresPorCategoria: Record<string, number>,
  total: number,
): ParticipacaoCategoria[] {
  if (total <= 0) return []
  return Object.entries(valoresPorCategoria)
    .filter(([, valor]) => valor > 0)
    .map(([categoria, valor]) => ({
      categoria,
      valor,
      percentual: (valor / total) * 100,
    }))
    .sort((a, b) => b.valor - a.valor)
}

export interface VendaParaReceita {
  valorTotal?: number
  categoriaAnimal?: Categoria
  temMae?: boolean
}

export interface ResumoReceitas {
  receitaBezerros: number
  receitaDescarteMatrizes: number
  receitaOutrasVendas: number
  receitaTotal: number
  quantidadeBezerros: number
  quantidadeDescarteMatrizes: number
  quantidadeOutrasVendas: number
}

/**
 * Separa as vendas entre cria (bezerros/bezerras), descarte de matrizes
 * (vacas/novilhas) e outras vendas, para não confundir caixa de venda de
 * vacas com o resultado recorrente da atividade de cria.
 */
export function classificarReceitasVendas(vendas: VendaParaReceita[]): ResumoReceitas {
  const resumo: ResumoReceitas = {
    receitaBezerros: 0,
    receitaDescarteMatrizes: 0,
    receitaOutrasVendas: 0,
    receitaTotal: 0,
    quantidadeBezerros: 0,
    quantidadeDescarteMatrizes: 0,
    quantidadeOutrasVendas: 0,
  }

  for (const venda of vendas) {
    const valor = venda.valorTotal ?? 0
    if (venda.categoriaAnimal === 'vaca' || venda.categoriaAnimal === 'novilha') {
      resumo.receitaDescarteMatrizes += valor
      resumo.quantidadeDescarteMatrizes++
    } else if (
      venda.categoriaAnimal === 'bezerro' ||
      venda.categoriaAnimal === 'bezerra' ||
      venda.temMae
    ) {
      resumo.receitaBezerros += valor
      resumo.quantidadeBezerros++
    } else {
      resumo.receitaOutrasVendas += valor
      resumo.quantidadeOutrasVendas++
    }
    resumo.receitaTotal += valor
  }

  return resumo
}

export interface ResumoPorComportamento {
  custeio: number
  estrutura: number
  investimento: number
}

export function somarDespesasPorComportamento(
  despesas: { comportamento: ComportamentoDespesa; valor?: number }[],
): ResumoPorComportamento {
  const resumo: ResumoPorComportamento = {
    custeio: 0,
    estrutura: 0,
    investimento: 0,
  }

  for (const despesa of despesas) {
    resumo[despesa.comportamento] += despesa.valor ?? 0
  }

  return resumo
}

export function calcularSaldo(receita: number, despesa: number): number {
  return receita - despesa
}
