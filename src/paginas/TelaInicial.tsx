import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { useNavigate } from 'react-router-dom'
import { Cabecalho } from '../componentes/Cabecalho'
import { PaginaBase } from '../componentes/PaginaBase'
import { Cartao } from '../componentes/Cartao'
import { Botao } from '../componentes/Botao'
import { BuscaInicial } from '../componentes/BuscaInicial'
import {
  obterUltimaAcao,
  obterConfiguracoes,
  obterResumoRebanho,
  listarUltimosLancamentos,
  desfazerUltimoLancamento,
  aplicarTransicoesAutomaticasDeCategoria,
  corrigirBezerrosHistoricosSemNumero,
  type LancamentoRecente,
} from '../repositorio'
import { estaNoDesktop } from '../desktop/ambiente'
import { obterStatusDesktop } from '../desktop/armazenamento'
import type { ResumoRebanho } from '../dominio/rebanho'
import { parseDataSegura } from '../utilitarios/datas'

const QUINZE_DIAS_EM_MS = 15 * 24 * 60 * 60 * 1000

function formatarDataCurta(dataIso: string | undefined): string | null {
  if (!dataIso) return null
  const data = parseDataSegura(dataIso)
  return data ? format(data, 'dd/MM/yyyy') : dataIso
}

export function TelaInicial() {
  const navigate = useNavigate()
  const [ultimaAcaoDescricao, setUltimaAcaoDescricao] = useState<string | null>(null)
  const [avisoBackup, setAvisoBackup] = useState(false)
  const [numerosViraramNovilha, setNumerosViraramNovilha] = useState<string[]>([])
  const [resumo, setResumo] = useState<ResumoRebanho | null>(null)
  const [ultimos, setUltimos] = useState<LancamentoRecente[]>([])

  async function carregar() {
    const [ultima, config, resumoAtual, lancamentos, statusDesktop] = await Promise.all([
      obterUltimaAcao(),
      obterConfiguracoes(),
      obterResumoRebanho(),
      listarUltimosLancamentos(6),
      estaNoDesktop() ? obterStatusDesktop().catch(() => null) : Promise.resolve(null),
    ])
    setUltimaAcaoDescricao(ultima?.descricao ?? null)
    const ultimoBackup = Math.max(
      config.ultimoBackupEm ?? 0,
      statusDesktop?.ultimoBackupAutomaticoEm ?? 0,
    )
    setAvisoBackup(!ultimoBackup || Date.now() - ultimoBackup > QUINZE_DIAS_EM_MS)
    setResumo(resumoAtual)
    setUltimos(lancamentos)
  }

  useEffect(() => {
    carregar()
    aplicarTransicoesAutomaticasDeCategoria().then((transicoes) => {
      if (transicoes.length > 0) {
        setNumerosViraramNovilha(transicoes.map((t) => t.numero))
        carregar()
      }
    })
    corrigirBezerrosHistoricosSemNumero().then((corrigidos) => {
      if (corrigidos > 0) carregar()
    })

    window.addEventListener('controle-de-cria:dados-alterados', carregar)
    return () => window.removeEventListener('controle-de-cria:dados-alterados', carregar)
  }, [])

  async function aoDesfazer() {
    await desfazerUltimoLancamento()
    window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
    await carregar()
  }

  const cartoesResumo = resumo
    ? [
        {
          titulo: 'Vacas ativas',
          valor: resumo.vacasAtivas,
          rota: '/rebanho?filtro=vacas',
        },
        {
          titulo: 'Novilhas ativas',
          valor: resumo.novilhasAtivas,
          rota: '/rebanho?filtro=novilhas',
        },
        {
          titulo: 'Bezerros machos',
          valor: resumo.bezerrosAtivos,
          rota: '/rebanho?filtro=bezerros',
        },
        {
          titulo: 'Bezerras',
          valor: resumo.bezerrasAtivas,
          rota: '/rebanho?filtro=bezerras',
        },
      ]
    : []

  return (
    <PaginaBase>
      <Cabecalho titulo="Início" subtitulo="Fazenda São Lourenço — painel do rebanho" />

      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <BuscaInicial className="mb-0 flex-1" />
          <Botao
            largura="auto"
            variante="secundario"
            className="min-h-14 shrink-0"
            onClick={() => navigate('/animais/novo')}
          >
            Cadastrar animal
          </Botao>
        </div>

        {numerosViraramNovilha.length > 0 && (
          <p className="rounded-xl border border-verde/30 bg-verde-claro p-4 text-base text-verde-escuro">
            {numerosViraramNovilha.length === 1
              ? `A bezerra ${numerosViraramNovilha[0]} completou 8 meses e virou novilha.`
              : `As bezerras ${numerosViraramNovilha.join(', ')} completaram 8 meses e viraram novilhas.`}
          </p>
        )}

        {resumo && (
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {cartoesResumo.map((cartao) => (
              <button
                key={cartao.titulo}
                type="button"
                onClick={() => navigate(cartao.rota)}
                className="flex cursor-pointer flex-col justify-between rounded-2xl border border-borda bg-white p-5 text-left transition-colors hover:border-marrom hover:bg-marrom-claro/40"
              >
                <p className="text-base font-medium text-texto-suave">{cartao.titulo}</p>
                <div className="mt-1">
                  <p className="text-4xl font-bold text-marrom-escuro">{cartao.valor}</p>
                  <p className="mt-2 text-sm font-semibold text-verde-escuro underline">
                    Ver lista
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}

        {resumo && resumo.totalGeral === 0 && (
          <Cartao className="border-verde/40 bg-verde-claro/50">
            <p className="text-xl font-bold text-marrom-escuro">
              Bem-vindo ao Controle de Cria no computador
            </p>
            <p className="mt-2 text-base text-texto">
              Ainda não há animais salvos aqui. Escolha por onde prefere começar:
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Botao largura="auto" onClick={() => navigate('/cadastro-inicial')}>
                Abrir cadastro inicial
              </Botao>
              <Botao largura="auto" variante="secundario" onClick={() => navigate('/backup')}>
                Restaurar cópia de segurança
              </Botao>
              <Botao largura="auto" variante="neutro" onClick={() => navigate('/animais/novo')}>
                Cadastrar primeiro animal
              </Botao>
            </div>
          </Cartao>
        )}

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <Cartao>
            <h2 className="mb-4 text-xl font-bold text-marrom-escuro">Ações rápidas</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Botao onClick={() => navigate('/nascimento')}>Nasceu um bezerro</Botao>
              <Botao onClick={() => navigate('/pesagem')}>Pesar</Botao>
              <Botao onClick={() => navigate('/venda')}>Vendeu</Botao>
              <Botao variante="secundario" onClick={() => navigate('/morte')}>
                Morreu
              </Botao>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Botao largura="auto" variante="neutro" onClick={() => navigate('/financeiro')}>
                Lançar despesa
              </Botao>
              <Botao largura="auto" variante="neutro" onClick={() => navigate('/numeros')}>
                Ver os números
              </Botao>
            </div>
          </Cartao>

          <Cartao>
            <h2 className="mb-4 text-xl font-bold text-marrom-escuro">Últimos lançamentos</h2>

            {ultimaAcaoDescricao && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-atencao/30 bg-atencao-claro p-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-atencao">Última ação</p>
                  <p className="text-base font-medium text-texto">{ultimaAcaoDescricao}</p>
                </div>
                <button
                  type="button"
                  onClick={aoDesfazer}
                  className="min-h-11 shrink-0 cursor-pointer rounded-xl border-2 border-atencao bg-white px-4 py-1.5 text-base font-semibold text-atencao hover:bg-atencao hover:text-white"
                >
                  Desfazer
                </button>
              </div>
            )}

            {ultimos.length === 0 ? (
              <p className="text-base text-texto-suave">
                Nenhum lançamento registrado ainda. Quando você lançar nascimentos, pesagens,
                vendas, mortes ou despesas, eles aparecem aqui.
              </p>
            ) : (
              <ul className="divide-y divide-borda">
                {ultimos.map((item) => {
                  const dataTexto = formatarDataCurta(item.data)
                  const conteudo = (
                    <div className="flex w-full items-center justify-between gap-3 py-3 text-left">
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-marrom-escuro">{item.titulo}</p>
                        <p className="text-sm text-texto-suave">{item.detalhe}</p>
                      </div>
                      {dataTexto && (
                        <span className="shrink-0 text-sm text-texto-suave">{dataTexto}</span>
                      )}
                    </div>
                  )

                  return (
                    <li key={item.chave}>
                      {item.rota ? (
                        <button
                          type="button"
                          onClick={() => navigate(item.rota!)}
                          className="w-full cursor-pointer rounded-lg px-2 transition-colors hover:bg-verde-claro/60"
                        >
                          {conteudo}
                        </button>
                      ) : (
                        <div className="px-2">{conteudo}</div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </Cartao>
        </div>

        {avisoBackup && (
          <p className="rounded-xl border border-atencao/30 bg-atencao-claro p-4 text-base text-atencao">
            Faz tempo que você não guarda uma cópia de segurança dos dados.{' '}
            <button
              type="button"
              onClick={() => navigate('/backup')}
              className="cursor-pointer font-semibold underline"
            >
              Fazer cópia agora
            </button>
          </p>
        )}
      </div>
    </PaginaBase>
  )
}
