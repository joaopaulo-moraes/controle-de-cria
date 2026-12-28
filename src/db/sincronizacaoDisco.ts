import { getCurrentWindow } from '@tauri-apps/api/window'
import { db } from './index'
import {
  interpretarBackupJson,
  VERSAO_BACKUP,
  type ArquivoBackup,
} from '../dominio/backupDados'
import { estaNoDesktop } from '../desktop/ambiente'
import {
  carregarDadosDisco,
  salvarDadosDisco,
  type StatusArmazenamentoDesktop,
} from '../desktop/armazenamento'

let hidratando = false
let middlewareRegistrado = false
let fechamentoRegistrado = false
let temporizadorGravacao: number | null = null
let filaGravacao: Promise<StatusArmazenamentoDesktop | null> = Promise.resolve(null)

async function serializarBancoCompleto(): Promise<string> {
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

  return JSON.stringify(arquivo, null, 2)
}

function enfileirarGravacao(forcarBackupNuvem: boolean): Promise<StatusArmazenamentoDesktop | null> {
  filaGravacao = filaGravacao
    .catch(() => null)
    .then(async () => {
      if (!estaNoDesktop() || hidratando) return null
      const json = await serializarBancoCompleto()
      return salvarDadosDisco(json, forcarBackupNuvem)
    })
  return filaGravacao
}

export function salvarAgoraNoDisco(
  forcarBackupNuvem = false,
): Promise<StatusArmazenamentoDesktop | null> {
  if (!estaNoDesktop()) return Promise.resolve(null)
  if (temporizadorGravacao != null) {
    window.clearTimeout(temporizadorGravacao)
    temporizadorGravacao = null
  }
  return enfileirarGravacao(forcarBackupNuvem)
}

function agendarGravacao() {
  if (!estaNoDesktop() || hidratando) return
  if (temporizadorGravacao != null) {
    window.clearTimeout(temporizadorGravacao)
  }
  temporizadorGravacao = window.setTimeout(() => {
    temporizadorGravacao = null
    void enfileirarGravacao(false)
  }, 150)
}

function registrarMiddlewareDisco() {
  if (middlewareRegistrado) return
  middlewareRegistrado = true

  db.use({
    stack: 'dbcore',
    name: 'PersistenciaDiscoTauri',
    create(downlevelDatabase) {
      return {
        ...downlevelDatabase,
        table(nomeTabela) {
          const downlevelTabela = downlevelDatabase.table(nomeTabela)
          if (nomeTabela === 'ultimaAcao') return downlevelTabela
          return {
            ...downlevelTabela,
            async mutate(req) {
              const resultado = await downlevelTabela.mutate(req)
              if (!hidratando) {
                agendarGravacao()
              }
              return resultado
            },
          }
        },
      }
    },
  })
}

function registrarGravacaoAoFechar() {
  if (fechamentoRegistrado) return
  fechamentoRegistrado = true

  const janela = getCurrentWindow()
  let fechando = false
  void janela.onCloseRequested(async (evento) => {
    if (fechando) return
    fechando = true
    evento.preventDefault()
    try {
      const limite = new Promise<void>((resolve) => window.setTimeout(resolve, 4000))
      await Promise.race([salvarAgoraNoDisco(true).then(() => undefined), limite])
    } finally {
      await janela.destroy()
    }
  })
}

/**
 * No modo programa instalado (Windows / Tauri), a fonte oficial da verdade é
 * sempre o arquivo real `Documentos\Controle de Cria\dados-fazenda.json`.
 * Ao abrir, o banco em memória/Dexie é preenchido exclusivamente a partir
 * desse arquivo; toda alteração feita depois é gravada atomicamente de volta.
 */
export async function inicializarArmazenamentoDesktop(): Promise<void> {
  if (!estaNoDesktop()) return

  hidratando = true
  try {
    const conteudo = await carregarDadosDisco()
    const arquivo = conteudo ? interpretarBackupJson(conteudo) : null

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

        if (arquivo) {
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
        }
      },
    )
  } finally {
    hidratando = false
  }

  registrarMiddlewareDisco()
  registrarGravacaoAoFechar()
}
