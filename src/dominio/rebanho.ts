import type { Animal, Categoria, Sexo, Situacao } from '../db'
import { parseDataSegura } from '../utilitarios/datas'
import { ordenarComNulosPorUltimo } from './ordenacao'

export type FiltroRebanho =
  | 'ativos'
  | 'vacas'
  | 'novilhas'
  | 'bezerros'
  | 'bezerras'
  | 'touros'
  | 'saidas'
  | 'todos'

export type OrdenacaoRebanho = 'numero' | 'nascimento' | 'ultimaPesagem'

export interface ItemRebanho {
  id: number
  numero: string
  numerosAnteriores: string[]
  categoria?: Categoria
  sexo?: Sexo
  situacao: Situacao
  dataNascimento?: string
  anoNascimentoAproximado?: number
  idadeEmMeses: number | null
  pesoUltimaPesagemKg: number | null
  dataUltimaPesagem: string | null
  totalCrias: number
}

export interface ResumoRebanho {
  totalAtivos: number
  vacasAtivas: number
  novilhasAtivas: number
  bezerrosAtivos: number
  bezerrasAtivas: number
  tourosAtivos: number
  totalSaidas: number
  totalGeral: number
}

/**
 * Resume os totais do rebanho por situação e categoria ativa, sem depender
 * de banco de dados ou interface.
 */
export function contarResumoRebanho(animais: Animal[]): ResumoRebanho {
  const resumo: ResumoRebanho = {
    totalAtivos: 0,
    vacasAtivas: 0,
    novilhasAtivas: 0,
    bezerrosAtivos: 0,
    bezerrasAtivas: 0,
    tourosAtivos: 0,
    totalSaidas: 0,
    totalGeral: animais.length,
  }

  for (const animal of animais) {
    if (animal.situacao !== 'ativo') {
      resumo.totalSaidas++
      continue
    }

    resumo.totalAtivos++
    switch (animal.categoria) {
      case 'vaca':
        resumo.vacasAtivas++
        break
      case 'novilha':
        resumo.novilhasAtivas++
        break
      case 'bezerro':
        resumo.bezerrosAtivos++
        break
      case 'bezerra':
        resumo.bezerrasAtivas++
        break
      case 'touro':
        resumo.tourosAtivos++
        break
    }
  }

  return resumo
}

function passaNoFiltro(item: ItemRebanho, filtro: FiltroRebanho): boolean {
  switch (filtro) {
    case 'ativos':
      return item.situacao === 'ativo'
    case 'vacas':
      return item.situacao === 'ativo' && item.categoria === 'vaca'
    case 'novilhas':
      return item.situacao === 'ativo' && item.categoria === 'novilha'
    case 'bezerros':
      return item.situacao === 'ativo' && item.categoria === 'bezerro'
    case 'bezerras':
      return item.situacao === 'ativo' && item.categoria === 'bezerra'
    case 'touros':
      return item.situacao === 'ativo' && item.categoria === 'touro'
    case 'saidas':
      return item.situacao !== 'ativo'
    case 'todos':
      return true
  }
}

/**
 * Filtra a lista do rebanho por recorte de categoria/situação e busca parcial
 * tanto no número atual quanto nos números antigos (ex.: tatuagem anterior).
 */
export function filtrarRebanho(
  itens: ItemRebanho[],
  filtro: FiltroRebanho,
  termoBusca?: string,
): ItemRebanho[] {
  const termo = termoBusca?.trim().toLowerCase() ?? ''

  return itens.filter((item) => {
    if (!passaNoFiltro(item, filtro)) return false
    if (!termo) return true

    if (item.numero.toLowerCase().includes(termo)) return true
    return item.numerosAnteriores.some((anterior) => anterior.toLowerCase().includes(termo))
  })
}

function timestampNascimento(item: ItemRebanho): number | null {
  if (item.dataNascimento) {
    const data = parseDataSegura(item.dataNascimento)
    if (data) return data.getTime()
  }
  if (item.anoNascimentoAproximado != null) {
    const dataAproximada = parseDataSegura(`${item.anoNascimentoAproximado}-01-01`)
    if (dataAproximada) return dataAproximada.getTime()
  }
  return null
}

/**
 * Ordena a tabela do rebanho deixando sempre os itens sem número, sem data
 * válida ou sem pesagem por último.
 */
export function ordenarRebanho(
  itens: ItemRebanho[],
  ordenacao: OrdenacaoRebanho,
): ItemRebanho[] {
  switch (ordenacao) {
    case 'numero':
      return [...itens].sort((a, b) => {
        const numA = a.numero.trim()
        const numB = b.numero.trim()
        if (!numA && !numB) return 0
        if (!numA) return 1
        if (!numB) return -1
        return numA.localeCompare(numB, 'pt-BR', { numeric: true, sensitivity: 'base' })
      })
    case 'nascimento':
      return ordenarComNulosPorUltimo(itens, timestampNascimento, false)
    case 'ultimaPesagem':
      return ordenarComNulosPorUltimo(itens, (item) => item.pesoUltimaPesagemKg, false)
  }
}
