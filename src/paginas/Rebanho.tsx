import { useEffect, useMemo, useState } from 'react'
import { format } from 'date-fns'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Cabecalho } from '../componentes/Cabecalho'
import { PaginaBase } from '../componentes/PaginaBase'
import { Cartao } from '../componentes/Cartao'
import { Botao } from '../componentes/Botao'
import { listarRebanhoCompleto, obterResumoRebanho } from '../repositorio'
import {
  filtrarRebanho,
  ordenarRebanho,
  type FiltroRebanho,
  type ItemRebanho,
  type OrdenacaoRebanho,
  type ResumoRebanho,
} from '../dominio/rebanho'
import { formatarIdadeEmMeses } from '../dominio/idade'
import { parseDataSegura } from '../utilitarios/datas'
import type { Categoria, Situacao } from '../db'

const FILTROS_VALIDOS: FiltroRebanho[] = [
  'ativos',
  'vacas',
  'novilhas',
  'bezerros',
  'bezerras',
  'touros',
  'saidas',
  'todos',
]

const ROTULO_CATEGORIA: Record<Categoria, string> = {
  vaca: 'Vaca',
  novilha: 'Novilha',
  bezerro: 'Bezerro',
  bezerra: 'Bezerra',
  touro: 'Touro',
}

const ROTULO_SITUACAO: Record<Situacao, string> = {
  ativo: 'Ativo',
  vendido: 'Vendido',
  morto: 'Morto',
  descartado: 'Descartado',
}

const OPCOES_ORDENACAO: { valor: OrdenacaoRebanho; rotulo: string }[] = [
  { valor: 'numero', rotulo: 'Número' },
  { valor: 'nascimento', rotulo: 'Mais novos' },
  { valor: 'ultimaPesagem', rotulo: 'Maior peso' },
]

function lerFiltroDaUrl(valor: string | null): FiltroRebanho {
  if (valor && (FILTROS_VALIDOS as string[]).includes(valor)) {
    return valor as FiltroRebanho
  }
  return 'ativos'
}

function formatarNascimento(item: ItemRebanho): string {
  if (item.dataNascimento) {
    const data = parseDataSegura(item.dataNascimento)
    return data ? format(data, 'dd/MM/yyyy') : item.dataNascimento
  }
  if (item.anoNascimentoAproximado != null) {
    return `aprox. ${item.anoNascimentoAproximado}`
  }
  return '—'
}

export function Rebanho() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const filtro = lerFiltroDaUrl(params.get('filtro'))

  const [itens, setItens] = useState<ItemRebanho[] | null>(null)
  const [resumo, setResumo] = useState<ResumoRebanho | null>(null)
  const [busca, setBusca] = useState('')
  const [ordenacao, setOrdenacao] = useState<OrdenacaoRebanho>('numero')

  async function carregar() {
    const [lista, totais] = await Promise.all([listarRebanhoCompleto(), obterResumoRebanho()])
    setItens(lista)
    setResumo(totais)
  }

  useEffect(() => {
    carregar()
    window.addEventListener('controle-de-cria:dados-alterados', carregar)
    return () => window.removeEventListener('controle-de-cria:dados-alterados', carregar)
  }, [])

  function mudarFiltro(novoFiltro: FiltroRebanho) {
    const proximos = new URLSearchParams(params)
    if (novoFiltro === 'ativos') {
      proximos.delete('filtro')
    } else {
      proximos.set('filtro', novoFiltro)
    }
    setParams(proximos, { replace: true })
  }

  const listaExibida = useMemo(() => {
    if (!itens) return []
    const filtrada = filtrarRebanho(itens, filtro, busca)
    return ordenarRebanho(filtrada, ordenacao)
  }, [itens, filtro, busca, ordenacao])

  const botoesFiltro: { valor: FiltroRebanho; rotulo: string; total: number }[] = resumo
    ? [
        { valor: 'ativos', rotulo: 'Ativos', total: resumo.totalAtivos },
        { valor: 'vacas', rotulo: 'Vacas', total: resumo.vacasAtivas },
        { valor: 'novilhas', rotulo: 'Novilhas', total: resumo.novilhasAtivas },
        { valor: 'bezerros', rotulo: 'Bezerros', total: resumo.bezerrosAtivos },
        { valor: 'bezerras', rotulo: 'Bezerras', total: resumo.bezerrasAtivas },
        ...(resumo.tourosAtivos > 0
          ? [{ valor: 'touros' as const, rotulo: 'Touros', total: resumo.tourosAtivos }]
          : []),
        { valor: 'saidas', rotulo: 'Vendidos e saídas', total: resumo.totalSaidas },
      ]
    : []

  const subtitulo = resumo
    ? `${resumo.totalAtivos} ${resumo.totalAtivos === 1 ? 'animal ativo' : 'animais ativos'} · ${resumo.totalSaidas} ${resumo.totalSaidas === 1 ? 'saída' : 'saídas'}`
    : 'Carregando animais do rebanho…'

  return (
    <PaginaBase>
      <Cabecalho
        titulo="Rebanho"
        subtitulo={subtitulo}
        acoes={
          <Botao largura="auto" onClick={() => navigate('/animais/novo')}>
            Cadastrar animal
          </Botao>
        }
      />

      {!itens || !resumo ? (
        <p className="text-lg text-texto-suave">Carregando…</p>
      ) : resumo.totalGeral === 0 ? (
        <Cartao>
          <p className="text-xl font-semibold text-marrom-escuro">
            Ainda não há animais cadastrados neste computador.
          </p>
          <p className="mt-2 text-base text-texto-suave">
            Você pode começar lançando o histórico da planilha antiga, trazendo uma cópia de
            segurança ou cadastrando o primeiro animal agora.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Botao largura="auto" onClick={() => navigate('/animais/novo')}>
              Cadastrar animal
            </Botao>
            <Botao
              largura="auto"
              variante="secundario"
              onClick={() => navigate('/cadastro-inicial')}
            >
              Abrir cadastro inicial
            </Botao>
            <Botao largura="auto" variante="neutro" onClick={() => navigate('/backup')}>
              Restaurar cópia de segurança
            </Botao>
          </div>
        </Cartao>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap gap-2">
            {botoesFiltro.map((opcao) => {
              const selecionado = filtro === opcao.valor
              return (
                <button
                  key={opcao.valor}
                  type="button"
                  onClick={() => mudarFiltro(opcao.valor)}
                  aria-pressed={selecionado}
                  className={`min-h-12 cursor-pointer rounded-xl border-2 px-4 py-2 text-base font-semibold transition-colors ${
                    selecionado
                      ? 'border-verde bg-verde-claro text-verde-escuro'
                      : 'border-borda bg-white text-texto hover:bg-marrom-claro'
                  }`}
                >
                  {opcao.rotulo} ({opcao.total})
                </button>
              )
            })}
          </div>

          <Cartao className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Filtrar por número (atual ou antigo)"
                className="min-h-12 min-w-64 flex-1 rounded-xl border-2 border-borda bg-white px-4 text-lg text-texto focus:border-verde focus:outline-none"
              />
              {busca.trim() && (
                <button
                  type="button"
                  onClick={() => setBusca('')}
                  className="min-h-12 cursor-pointer rounded-xl border-2 border-borda bg-white px-4 text-base font-semibold text-texto hover:bg-marrom-claro"
                >
                  Limpar
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-medium text-texto-suave">Ordenar por:</span>
              {OPCOES_ORDENACAO.map((opcao) => {
                const selecionado = ordenacao === opcao.valor
                return (
                  <button
                    key={opcao.valor}
                    type="button"
                    onClick={() => setOrdenacao(opcao.valor)}
                    aria-pressed={selecionado}
                    className={`min-h-11 cursor-pointer rounded-xl border-2 px-3.5 text-base font-semibold transition-colors ${
                      selecionado
                        ? 'border-marrom bg-marrom text-white'
                        : 'border-borda bg-white text-texto hover:bg-marrom-claro'
                    }`}
                  >
                    {opcao.rotulo}
                  </button>
                )
              })}
            </div>
          </Cartao>

          <Cartao>
            {listaExibida.length === 0 ? (
              <div className="py-4">
                <p className="text-lg text-texto-suave">
                  Nenhum animal encontrado para esse filtro.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Botao
                    largura="auto"
                    variante="secundario"
                    onClick={() => {
                      setBusca('')
                      mudarFiltro('ativos')
                    }}
                  >
                    Limpar filtro
                  </Botao>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-base">
                  <thead>
                    <tr className="border-b-2 border-borda text-texto-suave">
                      <th className="py-3 pr-4">Número</th>
                      <th className="py-3 pr-4">Categoria</th>
                      <th className="py-3 pr-4">Nascimento / Idade</th>
                      <th className="py-3 pr-4">Último peso</th>
                      <th className="py-3 pr-4">Crias</th>
                      <th className="py-3">Situação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {listaExibida.map((item) => (
                      <tr
                        key={item.id}
                        onClick={() => navigate(`/animais/${item.id}`)}
                        className="cursor-pointer border-b border-borda transition-colors last:border-0 hover:bg-verde-claro/60"
                      >
                        <td className="py-3 pr-4">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              navigate(`/animais/${item.id}`)
                            }}
                            className="cursor-pointer font-bold text-marrom-escuro underline"
                          >
                            {item.numero || '(sem número)'}
                          </button>
                          {item.numerosAnteriores.length > 0 && (
                            <p className="text-sm text-texto-suave">
                              Antes: {item.numerosAnteriores.join(', ')}
                            </p>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          {item.categoria ? ROTULO_CATEGORIA[item.categoria] : 'Não informada'}
                        </td>
                        <td className="py-3 pr-4">
                          <span>{formatarNascimento(item)}</span>
                          {item.idadeEmMeses != null && (
                            <span className="block text-sm text-texto-suave">
                              {formatarIdadeEmMeses(item.idadeEmMeses)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          {item.pesoUltimaPesagemKg != null ? (
                            <>
                              <span className="font-medium">{item.pesoUltimaPesagemKg} kg</span>
                              {item.dataUltimaPesagem && (
                                <span className="block text-sm text-texto-suave">
                                  {parseDataSegura(item.dataUltimaPesagem)
                                    ? format(parseDataSegura(item.dataUltimaPesagem)!, 'dd/MM/yyyy')
                                    : item.dataUltimaPesagem}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-texto-suave">sem peso ainda</span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          {item.categoria === 'vaca' || item.categoria === 'novilha'
                            ? item.totalCrias
                            : '—'}
                        </td>
                        <td className="py-3">
                          <span
                            className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${
                              item.situacao === 'ativo'
                                ? 'bg-verde-claro text-verde-escuro'
                                : 'bg-marrom-claro text-texto'
                            }`}
                          >
                            {ROTULO_SITUACAO[item.situacao]}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Cartao>
        </div>
      )}
    </PaginaBase>
  )
}
