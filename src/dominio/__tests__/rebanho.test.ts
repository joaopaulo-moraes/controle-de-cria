import { describe, expect, it } from 'vitest'
import type { Animal } from '../../db'
import {
  contarResumoRebanho,
  filtrarRebanho,
  ordenarRebanho,
  type ItemRebanho,
} from '../rebanho'

function criarAnimal(parcial: Partial<Animal>): Animal {
  return {
    situacao: 'ativo',
    criadoEm: 0,
    atualizadoEm: 0,
    ...parcial,
  }
}

function criarItem(parcial: Partial<ItemRebanho> & { id: number }): ItemRebanho {
  return {
    numero: '',
    numerosAnteriores: [],
    situacao: 'ativo',
    idadeEmMeses: null,
    pesoUltimaPesagemKg: null,
    dataUltimaPesagem: null,
    totalCrias: 0,
    ...parcial,
  }
}

describe('contarResumoRebanho', () => {
  it('retorna tudo zerado para lista vazia', () => {
    expect(contarResumoRebanho([])).toEqual({
      totalAtivos: 0,
      vacasAtivas: 0,
      novilhasAtivas: 0,
      bezerrosAtivos: 0,
      bezerrasAtivas: 0,
      tourosAtivos: 0,
      totalSaidas: 0,
      totalGeral: 0,
    })
  })

  it('conta corretamente ativos por categoria, sem categoria e saídas', () => {
    const animais: Animal[] = [
      criarAnimal({ categoria: 'vaca', situacao: 'ativo' }),
      criarAnimal({ categoria: 'vaca', situacao: 'ativo' }),
      criarAnimal({ categoria: 'novilha', situacao: 'ativo' }),
      criarAnimal({ categoria: 'bezerro', situacao: 'ativo' }),
      criarAnimal({ categoria: 'bezerra', situacao: 'ativo' }),
      criarAnimal({ categoria: 'touro', situacao: 'ativo' }),
      criarAnimal({ situacao: 'ativo' }),
      criarAnimal({ categoria: 'bezerro', situacao: 'vendido' }),
      criarAnimal({ categoria: 'vaca', situacao: 'morto' }),
      criarAnimal({ categoria: 'vaca', situacao: 'descartado' }),
    ]

    expect(contarResumoRebanho(animais)).toEqual({
      totalAtivos: 7,
      vacasAtivas: 2,
      novilhasAtivas: 1,
      bezerrosAtivos: 1,
      bezerrasAtivas: 1,
      tourosAtivos: 1,
      totalSaidas: 3,
      totalGeral: 10,
    })
  })
})

describe('filtrarRebanho', () => {
  const itens: ItemRebanho[] = [
    criarItem({ id: 1, numero: '101', categoria: 'vaca', situacao: 'ativo', numerosAnteriores: ['T12'] }),
    criarItem({ id: 2, numero: '202', categoria: 'novilha', situacao: 'ativo', numerosAnteriores: ['B05'] }),
    criarItem({ id: 3, numero: '303', categoria: 'bezerro', situacao: 'ativo' }),
    criarItem({ id: 4, numero: '404', categoria: 'bezerra', situacao: 'ativo' }),
    criarItem({ id: 5, numero: '505', categoria: 'touro', situacao: 'ativo' }),
    criarItem({ id: 6, numero: '606', categoria: 'vaca', situacao: 'vendido' }),
    criarItem({ id: 7, numero: '707', categoria: 'bezerro', situacao: 'morto' }),
  ]

  it('aplica cada filtro de categoria e situação', () => {
    expect(filtrarRebanho(itens, 'ativos').map((i) => i.id)).toEqual([1, 2, 3, 4, 5])
    expect(filtrarRebanho(itens, 'vacas').map((i) => i.id)).toEqual([1])
    expect(filtrarRebanho(itens, 'novilhas').map((i) => i.id)).toEqual([2])
    expect(filtrarRebanho(itens, 'bezerros').map((i) => i.id)).toEqual([3])
    expect(filtrarRebanho(itens, 'bezerras').map((i) => i.id)).toEqual([4])
    expect(filtrarRebanho(itens, 'touros').map((i) => i.id)).toEqual([5])
    expect(filtrarRebanho(itens, 'saidas').map((i) => i.id)).toEqual([6, 7])
    expect(filtrarRebanho(itens, 'todos').map((i) => i.id)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('busca parcialmente pelo número atual ignorando espaços extras', () => {
    expect(filtrarRebanho(itens, 'ativos', '  20  ').map((i) => i.id)).toEqual([2])
  })

  it('busca também por número anterior ou tatuagem antiga sem diferenciar maiúsculas', () => {
    expect(filtrarRebanho(itens, 'ativos', 't12').map((i) => i.id)).toEqual([1])
    expect(filtrarRebanho(itens, 'todos', 'b05').map((i) => i.id)).toEqual([2])
  })
})

describe('ordenarRebanho', () => {
  it('ordena números de forma natural e deixa vazios por último', () => {
    const itens: ItemRebanho[] = [
      criarItem({ id: 1, numero: '100' }),
      criarItem({ id: 2, numero: '' }),
      criarItem({ id: 3, numero: '2' }),
      criarItem({ id: 4, numero: '10' }),
      criarItem({ id: 5, numero: '   ' }),
    ]

    expect(ordenarRebanho(itens, 'numero').map((i) => i.id)).toEqual([3, 4, 1, 2, 5])
  })

  it('ordena por nascimento do mais novo ao mais velho, com data inválida ou ausente por último', () => {
    const itens: ItemRebanho[] = [
      criarItem({ id: 1, anoNascimentoAproximado: 2019 }),
      criarItem({ id: 2, dataNascimento: 'data-invalida' }),
      criarItem({ id: 3, dataNascimento: '2025-08-10' }),
      criarItem({ id: 4 }),
      criarItem({ id: 5, dataNascimento: '2024-02-01' }),
    ]

    expect(ordenarRebanho(itens, 'nascimento').map((i) => i.id)).toEqual([3, 5, 1, 2, 4])
  })

  it('ordena por maior peso da última pesagem e deixa sem peso por último', () => {
    const itens: ItemRebanho[] = [
      criarItem({ id: 1, pesoUltimaPesagemKg: 145 }),
      criarItem({ id: 2, pesoUltimaPesagemKg: null }),
      criarItem({ id: 3, pesoUltimaPesagemKg: 420 }),
      criarItem({ id: 4, pesoUltimaPesagemKg: 190 }),
    ]

    expect(ordenarRebanho(itens, 'ultimaPesagem').map((i) => i.id)).toEqual([3, 4, 1, 2])
  })
})
