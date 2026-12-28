import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { check, type Update } from '@tauri-apps/plugin-updater'
import { relaunch } from '@tauri-apps/plugin-process'
import { Cabecalho } from '../componentes/Cabecalho'
import { PaginaBase } from '../componentes/PaginaBase'
import { Botao } from '../componentes/Botao'
import { Cartao } from '../componentes/Cartao'
import {
  gerarBackupCompleto,
  restaurarBackupCompleto,
  gerarCsvsExportacao,
} from '../repositorio/backup'
import { baixarArquivo, lerArquivoComoTexto } from '../utilitarios/arquivo'
import { useConfirmacao } from '../componentes/ConfirmacaoContexto'
import { estaNoDesktop } from '../desktop/ambiente'
import {
  abrirPastaNoExplorador,
  definirPastaBackupAutomatico,
  escolherArquivoJsonParaRestaurar,
  escolherDestinoSalvarBackup,
  escolherPastaNativa,
  executarBackupAutomaticoAgora,
  gravarArquivoEmCaminho,
  gravarCsvsEmPasta,
  lerArquivoDeCaminho,
  obterStatusDesktop,
  obterVersaoApp,
  type StatusArmazenamentoDesktop,
} from '../desktop/armazenamento'
import { salvarAgoraNoDisco } from '../db/sincronizacaoDisco'

interface RestauracaoPendente {
  nome: string
  arquivo?: File
  caminho?: string
}

function formatarDataHora(timestamp: number): string {
  return format(new Date(timestamp), "dd/MM/yyyy 'às' HH:mm")
}

export function Backup() {
  const navigate = useNavigate()
  const { mostrar } = useConfirmacao()
  const inputRef = useRef<HTMLInputElement>(null)
  const noDesktop = estaNoDesktop()

  const [confirmandoRestauracao, setConfirmandoRestauracao] =
    useState<RestauracaoPendente | null>(null)
  const [processando, setProcessando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const [statusDesktop, setStatusDesktop] = useState<StatusArmazenamentoDesktop | null>(null)
  const [versaoApp, setVersaoApp] = useState<string | null>(null)
  const [mensagemAtualizacao, setMensagemAtualizacao] = useState<string | null>(null)
  const [atualizacaoEncontrada, setAtualizacaoEncontrada] = useState<Update | null>(null)
  const [verificandoAtualizacao, setVerificandoAtualizacao] = useState(false)
  const [instalandoAtualizacao, setInstalandoAtualizacao] = useState(false)

  async function carregarStatusDesktop() {
    if (!noDesktop) return
    const [status, versao] = await Promise.all([
      obterStatusDesktop().catch(() => null),
      obterVersaoApp().catch(() => null),
    ])
    setStatusDesktop(status)
    setVersaoApp(versao)
  }

  useEffect(() => {
    carregarStatusDesktop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noDesktop])

  async function aoEscolherPastaBackup(caminho: string) {
    setProcessando(true)
    setErro(null)
    try {
      await salvarAgoraNoDisco(false)
      const novo = await definirPastaBackupAutomatico(caminho)
      setStatusDesktop(novo)
      window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
      mostrar('Cópia automática ativada nessa pasta!')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível usar essa pasta.')
    }
    setProcessando(false)
  }

  async function aoProcurarPastaBackup() {
    const escolhida = await escolherPastaNativa(
      'Escolha a pasta para cópia automática (ex.: OneDrive ou Google Drive)',
    )
    if (escolhida) {
      const separador = escolhida.includes('\\') ? '\\' : '/'
      const destino = escolhida.toLowerCase().includes('controle de cria')
        ? escolhida
        : `${escolhida.replace(/[\\/]+$/, '')}${separador}Controle de Cria Backups`
      await aoEscolherPastaBackup(destino)
    }
  }

  async function aoFazerCopiaAutomaticaAgora() {
    setProcessando(true)
    setErro(null)
    try {
      await salvarAgoraNoDisco(false)
      const novo = await executarBackupAutomaticoAgora()
      setStatusDesktop(novo)
      window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
      mostrar('Cópia automática atualizada agora!')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível atualizar a cópia automática.')
    }
    setProcessando(false)
  }

  async function aoExportarBackup() {
    setProcessando(true)
    setErro(null)
    try {
      const conteudo = await gerarBackupCompleto()
      const nomeArquivo = `controle-de-cria-backup-${format(new Date(), 'yyyy-MM-dd')}.json`

      if (noDesktop) {
        const destino = await escolherDestinoSalvarBackup(nomeArquivo)
        if (destino) {
          await gravarArquivoEmCaminho(destino, conteudo)
          await salvarAgoraNoDisco(false)
          window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
          mostrar('Cópia completa salva no local escolhido!')
        }
      } else {
        baixarArquivo(nomeArquivo, conteudo, 'application/json')
        window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
        mostrar('Cópia de segurança salva no computador.')
      }
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar a cópia completa.')
    }
    setProcessando(false)
  }

  async function aoExportarCsv() {
    setProcessando(true)
    setErro(null)
    try {
      const csvs = await gerarCsvsExportacao()
      const dataHoje = format(new Date(), 'yyyy-MM-dd')
      const arquivos = [
        { nome: `animais-${dataHoje}.csv`, conteudo: csvs.animais },
        { nome: `pesagens-${dataHoje}.csv`, conteudo: csvs.pesagens },
        { nome: `vendas-${dataHoje}.csv`, conteudo: csvs.vendas },
        { nome: `mortes-${dataHoje}.csv`, conteudo: csvs.mortes },
        { nome: `despesas-${dataHoje}.csv`, conteudo: csvs.despesas },
      ]

      if (noDesktop) {
        const pasta = await escolherPastaNativa('Escolha onde salvar as planilhas CSV')
        if (pasta) {
          await gravarCsvsEmPasta(pasta, arquivos)
          mostrar('Planilhas CSV salvas na pasta escolhida!')
        }
      } else {
        for (const arq of arquivos) {
          baixarArquivo(arq.nome, arq.conteudo, 'text/csv')
        }
        mostrar('Planilhas CSV salvas no computador.')
      }
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar as planilhas CSV.')
    }
    setProcessando(false)
  }

  function aoEscolherArquivoWeb(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0]
    setErro(null)
    if (arquivo) setConfirmandoRestauracao({ nome: arquivo.name, arquivo })
  }

  async function aoClicarRestaurar() {
    setErro(null)
    if (noDesktop) {
      const caminho = await escolherArquivoJsonParaRestaurar()
      if (caminho) {
        const partes = caminho.split(/[\\/]/)
        setConfirmandoRestauracao({ nome: partes[partes.length - 1] || caminho, caminho })
      }
    } else {
      inputRef.current?.click()
    }
  }

  async function confirmarRestauracao() {
    if (!confirmandoRestauracao) return
    setProcessando(true)
    setErro(null)
    try {
      const texto = confirmandoRestauracao.caminho
        ? await lerArquivoDeCaminho(confirmandoRestauracao.caminho)
        : confirmandoRestauracao.arquivo
          ? await lerArquivoComoTexto(confirmandoRestauracao.arquivo)
          : ''
      await restaurarBackupCompleto(texto)
      await carregarStatusDesktop()
      window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
      mostrar('Dados restaurados a partir da cópia escolhida.')
      setConfirmandoRestauracao(null)
    } catch {
      setErro('Não consegui ler esse arquivo como cópia de segurança do Controle de Cria.')
    }
    setProcessando(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  async function aoProcurarAtualizacao() {
    if (!noDesktop || verificandoAtualizacao) return
    setVerificandoAtualizacao(true)
    setMensagemAtualizacao(null)
    setAtualizacaoEncontrada(null)
    try {
      const encontrada = await check()
      if (encontrada?.available) {
        setAtualizacaoEncontrada(encontrada)
        setMensagemAtualizacao(`Nova versão encontrada: v${encontrada.version}.`)
      } else {
        setMensagemAtualizacao('Seu programa já está na versão mais recente.')
      }
    } catch {
      setMensagemAtualizacao(
        'Não foi possível verificar agora (sem internet ou serviço indisponível).',
      )
    }
    setVerificandoAtualizacao(false)
  }

  async function aoInstalarAtualizacao() {
    if (!atualizacaoEncontrada || instalandoAtualizacao) return
    setInstalandoAtualizacao(true)
    setMensagemAtualizacao('Salvando seus dados e baixando a atualização…')
    try {
      await salvarAgoraNoDisco(true)
      await atualizacaoEncontrada.downloadAndInstall()
      setMensagemAtualizacao('Instalando e reiniciando o programa…')
      await relaunch()
    } catch {
      setMensagemAtualizacao(
        'Não foi possível baixar a atualização agora. Verifique a internet e tente novamente.',
      )
      setInstalandoAtualizacao(false)
    }
  }

  return (
    <PaginaBase>
      <Cabecalho
        titulo="Cópia de segurança e dados"
        subtitulo="Guarde cópias dos dados no computador ou restaure um arquivo salvo."
      />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        {noDesktop && statusDesktop && (
          <Cartao className="border-2 border-verde/40 bg-superficie lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <p className="text-xl font-bold text-marrom-escuro">
                  Dados salvos no computador (arquivo real)
                </p>
                <p className="mt-1 break-all text-base text-texto-suave">
                  {statusDesktop.caminhoArquivoDados}
                </p>
                <p className="mt-1 text-sm text-texto-suave">
                  Tudo que você lança é gravado direto nesse arquivo, com proteção contra queda de
                  energia e cópia anterior guardada automaticamente.
                </p>
              </div>
              <Botao
                largura="auto"
                variante="secundario"
                onClick={() => abrirPastaNoExplorador(statusDesktop.pastaDados)}
              >
                Abrir pasta dos dados
              </Botao>
            </div>

            <div className="mt-5 border-t border-borda pt-5">
              <p className="text-lg font-bold text-marrom-escuro">
                Cópia automática (OneDrive / Google Drive)
              </p>

              {statusDesktop.pastaBackupAutomatico ? (
                <div className="mt-2">
                  <p className="break-all text-base text-texto">
                    Pasta configurada: <b>{statusDesktop.pastaBackupAutomatico}</b>
                  </p>
                  <p className="mt-1 text-base text-verde-escuro">
                    {statusDesktop.ultimoBackupAutomaticoEm
                      ? `Última cópia automática: ${formatarDataHora(statusDesktop.ultimoBackupAutomaticoEm)}`
                      : 'Aguardando a primeira cópia automática.'}
                  </p>
                  {statusDesktop.ultimoErroBackup && (
                    <p className="mt-2 rounded-xl bg-atencao-claro p-3 text-sm text-atencao">
                      Aviso na última tentativa: {statusDesktop.ultimoErroBackup}
                    </p>
                  )}
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Botao
                      largura="auto"
                      onClick={aoFazerCopiaAutomaticaAgora}
                      disabled={processando}
                    >
                      Fazer cópia agora
                    </Botao>
                    <Botao
                      largura="auto"
                      variante="secundario"
                      onClick={aoProcurarPastaBackup}
                      disabled={processando}
                    >
                      Trocar pasta
                    </Botao>
                    <Botao
                      largura="auto"
                      variante="neutro"
                      onClick={() =>
                        abrirPastaNoExplorador(statusDesktop.pastaBackupAutomatico!)
                      }
                    >
                      Abrir pasta
                    </Botao>
                  </div>
                </div>
              ) : (
                <div className="mt-2">
                  <p className="text-base text-texto-suave">
                    Escolha uma pasta do <b>OneDrive</b> ou <b>Google Drive</b> uma única vez: o
                    programa passa a guardar uma cópia de segurança lá sozinho, sempre que você
                    salvar dados ou fechar a janela.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    {statusDesktop.pastasNuvemSugeridas.map((sugestao) => (
                      <Botao
                        key={sugestao.caminho}
                        largura="auto"
                        onClick={() => aoEscolherPastaBackup(sugestao.caminho)}
                        disabled={processando}
                      >
                        Usar pasta do {sugestao.rotulo}
                      </Botao>
                    ))}
                    <Botao
                      largura="auto"
                      variante={
                        statusDesktop.pastasNuvemSugeridas.length > 0 ? 'secundario' : 'primario'
                      }
                      onClick={aoProcurarPastaBackup}
                      disabled={processando}
                    >
                      Escolher pasta no computador
                    </Botao>
                  </div>
                </div>
              )}
            </div>
          </Cartao>
        )}

        <Cartao>
          <p className="mb-2 text-xl font-bold text-marrom-escuro">Salvar cópia completa</p>
          <p className="mb-4 text-base text-texto-suave">
            Guarda tudo em um único arquivo: rebanho, pesagens, vendas, mortes e{' '}
            <b>todas as despesas e classificações</b>. Salve no computador, pen drive ou pasta do
            Google Drive / OneDrive.
          </p>
          <Botao onClick={aoExportarBackup} disabled={processando}>
            Salvar cópia completa
          </Botao>
        </Cartao>

        <Cartao>
          <p className="mb-2 text-xl font-bold text-marrom-escuro">Restaurar de uma cópia</p>
          <p className="mb-4 text-base text-texto-suave">
            Substitui todos os dados salvos neste computador pelos dados do arquivo de cópia que
            você escolher.
          </p>
          {!noDesktop && (
            <input
              ref={inputRef}
              type="file"
              accept="application/json"
              onChange={aoEscolherArquivoWeb}
              className="hidden"
            />
          )}
          <Botao variante="secundario" onClick={aoClicarRestaurar} disabled={processando}>
            Escolher arquivo de cópia
          </Botao>
          {erro && <p className="mt-2 text-base text-atencao">{erro}</p>}
        </Cartao>

        {confirmandoRestauracao && (
          <Cartao className="border-atencao bg-atencao-claro lg:col-span-2">
            <p className="mb-3 text-lg text-atencao">
              Isso vai apagar os dados atuais deste computador e colocar no lugar os dados do
              arquivo "{confirmandoRestauracao.nome}". Tem certeza?
            </p>
            <div className="flex flex-wrap gap-3">
              <Botao
                largura="auto"
                variante="atencao"
                onClick={confirmarRestauracao}
                disabled={processando}
              >
                Sim, restaurar
              </Botao>
              <Botao
                largura="auto"
                variante="secundario"
                onClick={() => {
                  setConfirmandoRestauracao(null)
                  if (inputRef.current) inputRef.current.value = ''
                }}
              >
                Cancelar
              </Botao>
            </div>
          </Cartao>
        )}

        <Cartao>
          <p className="mb-2 text-xl font-bold text-marrom-escuro">Planilhas para Excel</p>
          <p className="mb-4 text-base text-texto-suave">
            Baixa arquivos separados (animais, pesagens, vendas, mortes e despesas) para abrir em
            planilha quando quiser conferir ou imprimir.
          </p>
          <Botao variante="secundario" onClick={aoExportarCsv} disabled={processando}>
            Exportar planilhas (CSV)
          </Botao>
        </Cartao>

        <Cartao>
          <p className="mb-2 text-xl font-bold text-marrom-escuro">Ferramentas iniciais</p>
          <p className="mb-4 text-base text-texto-suave">
            Atalhos para passar o histórico da planilha antiga ou trazer despesas em lote.
          </p>
          <div className="flex flex-col gap-3">
            <Botao variante="neutro" onClick={() => navigate('/cadastro-inicial')}>
              Abrir cadastro inicial
            </Botao>
            <Botao variante="neutro" onClick={() => navigate('/financeiro/importar')}>
              Trazer despesas de planilha
            </Botao>
          </div>
        </Cartao>

        {noDesktop && (
          <Cartao className="lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xl font-bold text-marrom-escuro">Versão e atualizações</p>
                <p className="mt-1 text-base text-texto-suave">
                  Versão instalada: <b>v{versaoApp ?? '1.0.0'}</b>. Quando houver melhoria e o
                  computador tiver internet, aparece o botão <b>Atualizar agora</b>.
                </p>
                {mensagemAtualizacao && (
                  <p className="mt-2 text-base font-medium text-verde-escuro">
                    {mensagemAtualizacao}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-3">
                {atualizacaoEncontrada ? (
                  <Botao
                    largura="auto"
                    onClick={aoInstalarAtualizacao}
                    disabled={instalandoAtualizacao}
                  >
                    {instalandoAtualizacao ? 'Atualizando…' : 'Atualizar agora'}
                  </Botao>
                ) : (
                  <Botao
                    largura="auto"
                    variante="secundario"
                    onClick={aoProcurarAtualizacao}
                    disabled={verificandoAtualizacao}
                  >
                    {verificandoAtualizacao ? 'Procurando…' : 'Procurar atualização'}
                  </Botao>
                )}
              </div>
            </div>
          </Cartao>
        )}
      </div>
    </PaginaBase>
  )
}
