import { describe, expect, it } from 'vitest'
import { interpretarBackupJson, VERSAO_BACKUP } from '../backupDados'

describe('interpretarBackupJson', () => {
  it('lê um backup v2 completo incluindo despesas e itens de despesa', () => {
    const json = JSON.stringify({
      versao: VERSAO_BACKUP,
      exportadoEm: 1700000000000,
      animais: [{ id: 1, situacao: 'ativo', criadoEm: 1, atualizadoEm: 1 }],
      identificacoes: [{ id: 1, animalId: 1, numero: '10', tipo: 'numero_proprio', ativa: true, criadoEm: 1 }],
      pesagens: [],
      vendas: [],
      mortes: [],
      mudancasCategoria: [],
      configuracoes: [{ id: 1 }],
      itensDespesa: [
        { id: 1, nome: 'Sal mineral', categoria: 'nutricao', comportamento: 'custeio', criadoEm: 1, atualizadoEm: 1 },
      ],
      despesas: [
        {
          id: 1,
          itemDespesaId: 1,
          nome: 'Sal mineral',
          categoria: 'nutricao',
          comportamento: 'custeio',
          data: '2026-05-10',
          valor: 450,
          criadoEm: 1,
          atualizadoEm: 1,
        },
      ],
    })

    const resultado = interpretarBackupJson(json)
    expect(resultado.versao).toBe(2)
    expect(resultado.animais).toHaveLength(1)
    expect(resultado.itensDespesa).toHaveLength(1)
    expect(resultado.despesas).toHaveLength(1)
    expect(resultado.despesas[0].valor).toBe(450)
  })

  it('mantém compatibilidade com backup v1 antigo sem despesas', () => {
    const json = JSON.stringify({
      versao: 1,
      exportadoEm: 1700000000000,
      animais: [{ id: 1, situacao: 'ativo', criadoEm: 1, atualizadoEm: 1 }],
    })

    const resultado = interpretarBackupJson(json)
    expect(resultado.versao).toBe(1)
    expect(resultado.animais).toHaveLength(1)
    expect(resultado.identificacoes).toEqual([])
    expect(resultado.itensDespesa).toEqual([])
    expect(resultado.despesas).toEqual([])
  })

  it('rejeita JSON inválido ou incompleto', () => {
    expect(() => interpretarBackupJson('não é json')).toThrow()
    expect(() => interpretarBackupJson('{}')).toThrow()
    expect(() => interpretarBackupJson('{"versao":0,"animais":[]}')).toThrow()
    expect(() => interpretarBackupJson('{"versao":2,"animais":"nao-lista"}')).toThrow()
  })
})
