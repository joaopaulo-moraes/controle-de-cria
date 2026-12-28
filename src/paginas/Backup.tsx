import { useRef, useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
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

export function Backup() {
  const navigate = useNavigate()
  const { mostrar } = useConfirmacao()
  const inputRef = useRef<HTMLInputElement>(null)
  const [confirmandoRestauracao, setConfirmandoRestauracao] = useState<File | null>(null)
  const [processando, setProcessando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function aoExportarBackup() {
    setProcessando(true)
    const conteudo = await gerarBackupCompleto()
    const nomeArquivo = `controle-de-cria-backup-${format(new Date(), 'yyyy-MM-dd')}.json`
    baixarArquivo(nomeArquivo, conteudo, 'application/json')
    window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
    setProcessando(false)
    mostrar('Cópia de segurança salva no computador.')
  }

  async function aoExportarCsv() {
    setProcessando(true)
    const csvs = await gerarCsvsExportacao()
    const dataHoje = format(new Date(), 'yyyy-MM-dd')
    baixarArquivo(`animais-${dataHoje}.csv`, csvs.animais, 'text/csv')
    baixarArquivo(`pesagens-${dataHoje}.csv`, csvs.pesagens, 'text/csv')
    baixarArquivo(`vendas-${dataHoje}.csv`, csvs.vendas, 'text/csv')
    baixarArquivo(`mortes-${dataHoje}.csv`, csvs.mortes, 'text/csv')
    baixarArquivo(`despesas-${dataHoje}.csv`, csvs.despesas, 'text/csv')
    setProcessando(false)
    mostrar('Planilhas CSV salvas no computador.')
  }

  function aoEscolherArquivo(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0]
    setErro(null)
    if (arquivo) setConfirmandoRestauracao(arquivo)
  }

  async function confirmarRestauracao() {
    if (!confirmandoRestauracao) return
    setProcessando(true)
    try {
      const texto = await lerArquivoComoTexto(confirmandoRestauracao)
      await restaurarBackupCompleto(texto)
      window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
      mostrar('Dados restaurados a partir da cópia escolhida.')
      setConfirmandoRestauracao(null)
    } catch {
      setErro('Não consegui ler esse arquivo como cópia de segurança do Controle de Cria.')
    }
    setProcessando(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <PaginaBase>
      <Cabecalho
        titulo="Cópia de segurança e dados"
        subtitulo="Guarde cópias dos dados no computador ou restaure um arquivo salvo."
      />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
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
          <input
            ref={inputRef}
            type="file"
            accept="application/json"
            onChange={aoEscolherArquivo}
            className="hidden"
          />
          <Botao
            variante="secundario"
            onClick={() => inputRef.current?.click()}
            disabled={processando}
          >
            Escolher arquivo de cópia
          </Botao>
          {erro && <p className="mt-2 text-base text-atencao">{erro}</p>}
        </Cartao>

        {confirmandoRestauracao && (
          <Cartao className="border-atencao bg-atencao-claro lg:col-span-2">
            <p className="mb-3 text-lg text-atencao">
              Isso vai apagar os dados atuais deste computador e colocar no lugar os dados do
              arquivo "{confirmandoRestauracao.name}". Tem certeza?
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
      </div>
    </PaginaBase>
  )
}
