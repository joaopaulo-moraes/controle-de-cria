import { invoke } from '@tauri-apps/api/core'
import { getVersion } from '@tauri-apps/api/app'
import { open, save } from '@tauri-apps/plugin-dialog'
import { estaNoDesktop } from './ambiente'

export interface PastaNuvemSugerida {
  rotulo: string
  caminho: string
}

export interface StatusArmazenamentoDesktop {
  caminhoArquivoDados: string
  pastaDados: string
  pastaBackupAutomatico: string | null
  ultimoBackupAutomaticoEm: number | null
  ultimoErroBackup: string | null
  pastasNuvemSugeridas: PastaNuvemSugerida[]
}

export interface ArquivoTextoDesktop {
  nome: string
  conteudo: string
}

export async function carregarDadosDisco(): Promise<string | null> {
  if (!estaNoDesktop()) return null
  return invoke<string | null>('carregar_dados_disco')
}

export async function salvarDadosDisco(
  conteudo: string,
  forcarBackupNuvem = false,
): Promise<StatusArmazenamentoDesktop | null> {
  if (!estaNoDesktop()) return null
  return invoke<StatusArmazenamentoDesktop>('salvar_dados_disco', {
    conteudo,
    forcarBackupNuvem,
  })
}

export async function obterStatusDesktop(): Promise<StatusArmazenamentoDesktop | null> {
  if (!estaNoDesktop()) return null
  return invoke<StatusArmazenamentoDesktop>('obter_status_desktop')
}

export async function definirPastaBackupAutomatico(
  caminho: string | null,
): Promise<StatusArmazenamentoDesktop | null> {
  if (!estaNoDesktop()) return null
  return invoke<StatusArmazenamentoDesktop>('definir_pasta_backup_automatico', { caminho })
}

export async function executarBackupAutomaticoAgora(): Promise<StatusArmazenamentoDesktop | null> {
  if (!estaNoDesktop()) return null
  return invoke<StatusArmazenamentoDesktop>('executar_backup_automatico_agora')
}

export async function gravarArquivoEmCaminho(caminho: string, conteudo: string): Promise<void> {
  if (!estaNoDesktop()) return
  await invoke('gravar_arquivo_em_caminho', { caminho, conteudo })
}

export async function gravarCsvsEmPasta(
  pasta: string,
  arquivos: ArquivoTextoDesktop[],
): Promise<void> {
  if (!estaNoDesktop()) return
  await invoke('gravar_csvs_em_pasta', { pasta, arquivos })
}

export async function lerArquivoDeCaminho(caminho: string): Promise<string> {
  return invoke<string>('ler_arquivo_de_caminho', { caminho })
}

export async function abrirPastaNoExplorador(caminho: string): Promise<void> {
  if (!estaNoDesktop()) return
  await invoke('abrir_pasta_no_explorador', { caminho })
}

export async function escolherPastaNativa(titulo: string): Promise<string | null> {
  if (!estaNoDesktop()) return null
  const escolhido = await open({ directory: true, multiple: false, title: titulo })
  return typeof escolhido === 'string' ? escolhido : null
}

export async function escolherArquivoJsonParaRestaurar(): Promise<string | null> {
  if (!estaNoDesktop()) return null
  const escolhido = await open({
    directory: false,
    multiple: false,
    title: 'Escolher arquivo de cópia de segurança',
    filters: [{ name: 'Cópia de segurança (JSON)', extensions: ['json'] }],
  })
  return typeof escolhido === 'string' ? escolhido : null
}

export async function escolherDestinoSalvarBackup(nomePadrao: string): Promise<string | null> {
  if (!estaNoDesktop()) return null
  const escolhido = await save({
    title: 'Salvar cópia completa',
    defaultPath: nomePadrao,
    filters: [{ name: 'Cópia de segurança (JSON)', extensions: ['json'] }],
  })
  return typeof escolhido === 'string' ? escolhido : null
}

export async function obterVersaoApp(): Promise<string | null> {
  if (!estaNoDesktop()) return null
  return getVersion()
}
