import Papa from 'papaparse'
import { db } from '../db'
import { salvarAgoraNoDisco } from '../db/sincronizacaoDisco'
import { estaNoDesktop } from '../desktop/ambiente'
import {
  interpretarBackupJson,
  VERSAO_BACKUP,
  type ArquivoBackup,
} from '../dominio/backupDados'
import { salvarConfiguracoes } from './index'

export async function gerarBackupCompleto(): Promise<string> {
  const [
    animais,
    identificacoes,
    pesagens,
    vendas,
    mortes,
    mudancasCategoria,
    configuracoes,
    itensDespesa,
    despesas,
  ] = await Promise.all([
    db.animais.toArray(),
    db.identificacoes.toArray(),
    db.pesagens.toArray(),
    db.vendas.toArray(),
    db.mortes.toArray(),
    db.mudancasCategoria.toArray(),
    db.configuracoes.toArray(),
    db.itensDespesa.toArray(),
    db.despesas.toArray(),
  ])

  const arquivo: ArquivoBackup = {
    versao: VERSAO_BACKUP,
    exportadoEm: Date.now(),
    animais,
    identificacoes,
    pesagens,
    vendas,
    mortes,
    mudancasCategoria,
    configuracoes,
    itensDespesa,
    despesas,
  }

  await salvarConfiguracoes({ ultimoBackupEm: Date.now() })

  return JSON.stringify(arquivo, null, 2)
}

export async function restaurarBackupCompleto(conteudoJson: string): Promise<void> {
  const arquivo = interpretarBackupJson(conteudoJson)

  await db.transaction(
    'rw',
    [
      db.animais,
      db.identificacoes,
      db.pesagens,
      db.vendas,
      db.mortes,
      db.mudancasCategoria,
      db.configuracoes,
      db.itensDespesa,
      db.despesas,
      db.ultimaAcao,
    ],
    async () => {
      await Promise.all([
        db.animais.clear(),
        db.identificacoes.clear(),
        db.pesagens.clear(),
        db.vendas.clear(),
        db.mortes.clear(),
        db.mudancasCategoria.clear(),
        db.configuracoes.clear(),
        db.itensDespesa.clear(),
        db.despesas.clear(),
        db.ultimaAcao.clear(),
      ])

      await Promise.all([
        db.animais.bulkAdd(arquivo.animais),
        db.identificacoes.bulkAdd(arquivo.identificacoes),
        db.pesagens.bulkAdd(arquivo.pesagens),
        db.vendas.bulkAdd(arquivo.vendas),
        db.mortes.bulkAdd(arquivo.mortes),
        db.mudancasCategoria.bulkAdd(arquivo.mudancasCategoria),
        db.configuracoes.bulkAdd(arquivo.configuracoes),
        db.itensDespesa.bulkAdd(arquivo.itensDespesa),
        db.despesas.bulkAdd(arquivo.despesas),
      ])
    },
  )

  if (estaNoDesktop()) {
    await salvarAgoraNoDisco(true)
  }
}

export interface CsvsExportados {
  animais: string
  pesagens: string
  vendas: string
  mortes: string
  despesas: string
}

export async function gerarCsvsExportacao(): Promise<CsvsExportados> {
  const [animais, identificacoes, pesagens, vendas, mortes, despesas] = await Promise.all([
    db.animais.toArray(),
    db.identificacoes.toArray(),
    db.pesagens.toArray(),
    db.vendas.toArray(),
    db.mortes.toArray(),
    db.despesas.toArray(),
  ])

  const numeroAtualPorAnimal = new Map<number, string>()
  for (const ident of identificacoes) {
    if (ident.ativa) numeroAtualPorAnimal.set(ident.animalId, ident.numero)
  }
  const numeroDe = (animalId: number | undefined) =>
    animalId != null ? (numeroAtualPorAnimal.get(animalId) ?? '') : ''

  const animaisCsv = Papa.unparse(
    animais.map((a) => ({
      numero: numeroDe(a.id),
      categoria: a.categoria ?? '',
      sexo: a.sexo ?? '',
      situacao: a.situacao,
      dataNascimento: a.dataNascimento ?? '',
      maeNumero: numeroDe(a.maeId),
      observacoes: a.observacoes ?? '',
    })),
  )

  const pesagensCsv = Papa.unparse(
    pesagens.map((p) => ({
      numero: numeroDe(p.animalId),
      data: p.data ?? '',
      pesoKg: p.pesoKg ?? '',
    })),
  )

  const vendasCsv = Papa.unparse(
    vendas.map((v) => ({
      numero: numeroDe(v.animalId),
      data: v.data ?? '',
      pesoKg: v.pesoKg ?? '',
      arrobas: v.arrobas ?? '',
      precoPorArroba: v.precoPorArroba ?? '',
      valorTotal: v.valorTotal ?? '',
      comprador: v.comprador ?? '',
    })),
  )

  const mortesCsv = Papa.unparse(
    mortes.map((m) => ({
      numero: numeroDe(m.animalId),
      data: m.data ?? '',
      causaProvavel: m.causaProvavel ?? '',
    })),
  )

  const despesasCsv = Papa.unparse(
    despesas.map((d) => ({
      data: d.data ?? '',
      nome: d.nome,
      categoria: d.categoria,
      comportamento: d.comportamento,
      valor: d.valor ?? '',
      prazoDiluicaoAnos: d.prazoDiluicaoAnos ?? '',
      observacoes: d.observacoes ?? '',
    })),
  )

  return {
    animais: animaisCsv,
    pesagens: pesagensCsv,
    vendas: vendasCsv,
    mortes: mortesCsv,
    despesas: despesasCsv,
  }
}
