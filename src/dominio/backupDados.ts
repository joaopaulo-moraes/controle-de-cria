import type {
  Animal,
  Configuracoes,
  Despesa,
  Identificacao,
  ItemDespesa,
  MudancaCategoria,
  Morte,
  Pesagem,
  Venda,
} from '../db'

export const VERSAO_BACKUP = 2

export interface ArquivoBackup {
  versao: number
  exportadoEm: number
  animais: Animal[]
  identificacoes: Identificacao[]
  pesagens: Pesagem[]
  vendas: Venda[]
  mortes: Morte[]
  mudancasCategoria: MudancaCategoria[]
  configuracoes: Configuracoes[]
  itensDespesa: ItemDespesa[]
  despesas: Despesa[]
}

/**
 * Lê e valida um arquivo JSON de cópia de segurança do Controle de Cria.
 * Aceita tanto a versão 2 (com despesas e itens de despesa) quanto a
 * versão 1 antiga, normalizando listas ausentes para arrays vazios.
 */
export function interpretarBackupJson(conteudoJson: string): ArquivoBackup {
  const arquivo = JSON.parse(conteudoJson) as Partial<ArquivoBackup> | null

  if (
    !arquivo ||
    typeof arquivo !== 'object' ||
    typeof arquivo.versao !== 'number' ||
    arquivo.versao < 1 ||
    !Array.isArray(arquivo.animais)
  ) {
    throw new Error('Esse arquivo não parece ser uma cópia de segurança do Controle de Cria.')
  }

  return {
    versao: arquivo.versao,
    exportadoEm: typeof arquivo.exportadoEm === 'number' ? arquivo.exportadoEm : Date.now(),
    animais: arquivo.animais,
    identificacoes: Array.isArray(arquivo.identificacoes) ? arquivo.identificacoes : [],
    pesagens: Array.isArray(arquivo.pesagens) ? arquivo.pesagens : [],
    vendas: Array.isArray(arquivo.vendas) ? arquivo.vendas : [],
    mortes: Array.isArray(arquivo.mortes) ? arquivo.mortes : [],
    mudancasCategoria: Array.isArray(arquivo.mudancasCategoria) ? arquivo.mudancasCategoria : [],
    configuracoes: Array.isArray(arquivo.configuracoes) ? arquivo.configuracoes : [],
    itensDespesa: Array.isArray(arquivo.itensDespesa) ? arquivo.itensDespesa : [],
    despesas: Array.isArray(arquivo.despesas) ? arquivo.despesas : [],
  }
}
