import { describe, expect, it } from 'vitest'
import { listarPendencias, podeSalvarNascimento } from '../regras'

describe('podeSalvarNascimento', () => {
  it('permite salvar fêmea sem tatuagem', () => {
    expect(podeSalvarNascimento({ sexo: 'F', numero: '' })).toBe(true)
    expect(podeSalvarNascimento({ sexo: 'F', numero: '   ' })).toBe(true)
    expect(podeSalvarNascimento({ sexo: 'F' })).toBe(true)
  })

  it('exige número para macho ou sexo não informado', () => {
    expect(podeSalvarNascimento({ sexo: 'M', numero: '' })).toBe(false)
    expect(podeSalvarNascimento({ sexo: 'M', numero: '   ' })).toBe(false)
    expect(podeSalvarNascimento({ numero: '' })).toBe(false)
  })

  it('permite salvar sempre que o número estiver preenchido', () => {
    expect(podeSalvarNascimento({ sexo: 'M', numero: '104' })).toBe(true)
    expect(podeSalvarNascimento({ sexo: 'F', numero: '315' })).toBe(true)
    expect(podeSalvarNascimento({ numero: '201' })).toBe(true)
  })
})

describe('listarPendencias para nascimento', () => {
  it('lista tatuagem como pendência neutra quando o número está vazio', () => {
    expect(listarPendencias('nascimento', { data: '2026-12-28', sexo: 'F', numero: '' })).toEqual([
      'tatuagem',
    ])
  })

  it('não lista tatuagem quando o número está preenchido', () => {
    expect(
      listarPendencias('nascimento', { data: '2026-12-28', sexo: 'F', numero: '315' }),
    ).toEqual([])
  })
})
