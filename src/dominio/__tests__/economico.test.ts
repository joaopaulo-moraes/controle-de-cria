import { describe, expect, it } from 'vitest'
import {
  calcularCustoPorArroba,
  calcularCustoPorBezerroVendido,
  calcularCustoPorMatriz,
  calcularParticipacaoPorCategoria,
  calcularPrecoMedioRecebidoPorArroba,
  calcularSaldo,
  classificarReceitasVendas,
  somarDespesasPorComportamento,
} from '../economico'

describe('calcularCustoPorMatriz', () => {
  it('divide o total pela quantidade de matrizes', () => {
    expect(calcularCustoPorMatriz(10000, 20)).toBe(500)
  })

  it('retorna null sem matriz nenhuma, nunca zero ou infinito', () => {
    expect(calcularCustoPorMatriz(10000, 0)).toBeNull()
  })
})

describe('calcularCustoPorBezerroVendido', () => {
  it('divide o total pela quantidade de bezerros vendidos', () => {
    expect(calcularCustoPorBezerroVendido(9000, 30)).toBe(300)
  })

  it('retorna null sem venda nenhuma', () => {
    expect(calcularCustoPorBezerroVendido(9000, 0)).toBeNull()
  })
})

describe('calcularCustoPorArroba', () => {
  it('divide o total pelas arrobas vendidas', () => {
    expect(calcularCustoPorArroba(6000, 200)).toBe(30)
  })

  it('retorna null sem arroba vendida', () => {
    expect(calcularCustoPorArroba(6000, 0)).toBeNull()
  })
})

describe('calcularPrecoMedioRecebidoPorArroba', () => {
  it('divide o valor recebido pelas arrobas vendidas', () => {
    expect(calcularPrecoMedioRecebidoPorArroba(60000, 200)).toBe(300)
  })

  it('retorna null sem arroba vendida', () => {
    expect(calcularPrecoMedioRecebidoPorArroba(60000, 0)).toBeNull()
  })
})

describe('calcularParticipacaoPorCategoria', () => {
  it('calcula o percentual de cada categoria', () => {
    const resultado = calcularParticipacaoPorCategoria(
      { sanidade: 300, nutricao: 700 },
      1000,
    )
    expect(resultado).toEqual([
      { categoria: 'nutricao', valor: 700, percentual: 70 },
      { categoria: 'sanidade', valor: 300, percentual: 30 },
    ])
  })

  it('ignora categorias com valor zero', () => {
    const resultado = calcularParticipacaoPorCategoria({ sanidade: 0, nutricao: 100 }, 100)
    expect(resultado).toEqual([{ categoria: 'nutricao', valor: 100, percentual: 100 }])
  })

  it('retorna lista vazia quando o total é zero', () => {
    expect(calcularParticipacaoPorCategoria({}, 0)).toEqual([])
  })
})

describe('classificarReceitasVendas', () => {
  it('separa bezerros, descarte de matrizes e outras vendas', () => {
    const resultado = classificarReceitasVendas([
      { valorTotal: 2000, categoriaAnimal: 'bezerro', temMae: true },
      { valorTotal: 1800, categoriaAnimal: 'bezerra', temMae: false },
      { valorTotal: 1500, temMae: true },
      { valorTotal: 4500, categoriaAnimal: 'vaca', temMae: true },
      { valorTotal: 3200, categoriaAnimal: 'novilha' },
      { valorTotal: 5000, categoriaAnimal: 'touro' },
      { categoriaAnimal: 'bezerro' },
    ])

    expect(resultado).toEqual({
      receitaBezerros: 5300,
      receitaDescarteMatrizes: 7700,
      receitaOutrasVendas: 5000,
      receitaTotal: 18000,
      quantidadeBezerros: 4,
      quantidadeDescarteMatrizes: 2,
      quantidadeOutrasVendas: 1,
    })
  })

  it('retorna tudo zerado quando não há vendas', () => {
    expect(classificarReceitasVendas([])).toEqual({
      receitaBezerros: 0,
      receitaDescarteMatrizes: 0,
      receitaOutrasVendas: 0,
      receitaTotal: 0,
      quantidadeBezerros: 0,
      quantidadeDescarteMatrizes: 0,
      quantidadeOutrasVendas: 0,
    })
  })
})

describe('somarDespesasPorComportamento', () => {
  it('agrupa custeio, estrutura e investimento ignorando valores ausentes', () => {
    const resultado = somarDespesasPorComportamento([
      { comportamento: 'custeio', valor: 1000 },
      { comportamento: 'custeio', valor: 250.5 },
      { comportamento: 'estrutura', valor: 600 },
      { comportamento: 'investimento', valor: 4000 },
      { comportamento: 'investimento' },
    ])

    expect(resultado).toEqual({
      custeio: 1250.5,
      estrutura: 600,
      investimento: 4000,
    })
  })
})

describe('calcularSaldo', () => {
  it('calcula receita menos despesa inclusive quando negativo', () => {
    expect(calcularSaldo(15000, 10000)).toBe(5000)
    expect(calcularSaldo(8000, 10000)).toBe(-2000)
  })
})
