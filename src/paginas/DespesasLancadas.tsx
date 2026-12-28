import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { useSearchParams } from 'react-router-dom'
import { Cabecalho } from '../componentes/Cabecalho'
import { PaginaBase } from '../componentes/PaginaBase'
import { AbasSecao } from '../componentes/AbasSecao'
import { Cartao } from '../componentes/Cartao'
import { Botao } from '../componentes/Botao'
import { CampoTexto } from '../componentes/CampoTexto'
import { CampoNumero } from '../componentes/CampoNumero'
import { CampoData } from '../componentes/CampoData'
import { useConfirmacao } from '../componentes/ConfirmacaoContexto'
import {
  atualizarDespesa,
  listarDespesas,
  removerDespesa,
} from '../repositorio/financeiro'
import {
  CATEGORIAS_DESPESA,
  COMPORTAMENTOS_DESPESA,
  formatarReais,
  ROTULO_CATEGORIA_DESPESA,
  ROTULO_COMPORTAMENTO_DESPESA,
} from '../utilitarios/despesas'
import { parseDataSegura } from '../utilitarios/datas'
import { ABAS_FINANCEIRO } from '../utilitarios/navegacao'
import type { CategoriaDespesa, ComportamentoDespesa, Despesa } from '../db'

function formatarData(dataIso?: string): string {
  if (!dataIso) return '—'
  const data = parseDataSegura(dataIso)
  return data ? format(data, 'dd/MM/yyyy') : dataIso
}

function extrairAno(dataIso?: string): string | null {
  if (!dataIso || dataIso.length < 4) return null
  const ano = dataIso.slice(0, 4)
  return /^\d{4}$/.test(ano) ? ano : null
}

function lerCategoriaInicial(valor: string | null): CategoriaDespesa | 'todas' {
  if (valor && (CATEGORIAS_DESPESA as string[]).includes(valor)) {
    return valor as CategoriaDespesa
  }
  return 'todas'
}

export function DespesasLancadas() {
  const { mostrar } = useConfirmacao()
  const [params, setParams] = useSearchParams()

  const [despesas, setDespesas] = useState<Despesa[] | null>(null)
  const [anoFiltro, setAnoFiltro] = useState<string>(params.get('ano') || 'todos')
  const [categoriaFiltro, setCategoriaFiltro] = useState<CategoriaDespesa | 'todas'>(() =>
    lerCategoriaInicial(params.get('categoria')),
  )
  const [busca, setBusca] = useState('')

  const [editandoId, setEditandoId] = useState<number | null>(null)
  const [editNome, setEditNome] = useState('')
  const [editCategoria, setEditCategoria] = useState<CategoriaDespesa>('outros')
  const [editComportamento, setEditComportamento] = useState<ComportamentoDespesa>('custeio')
  const [editData, setEditData] = useState<string | undefined>()
  const [editValor, setEditValor] = useState<number | undefined>()
  const [editObservacoes, setEditObservacoes] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [confirmandoRemoverId, setConfirmandoRemoverId] = useState<number | null>(null)

  async function carregar() {
    setDespesas(await listarDespesas())
  }

  useEffect(() => {
    carregar()
    window.addEventListener('controle-de-cria:dados-alterados', carregar)
    return () => window.removeEventListener('controle-de-cria:dados-alterados', carregar)
  }, [])

  function atualizarUrl(novoAno: string, novaCategoria: CategoriaDespesa | 'todas') {
    const proximos = new URLSearchParams(params)
    if (novoAno === 'todos') proximos.delete('ano')
    else proximos.set('ano', novoAno)
    if (novaCategoria === 'todas') proximos.delete('categoria')
    else proximos.set('categoria', novaCategoria)
    setParams(proximos, { replace: true })
  }

  const anosDisponiveis = useMemo(() => {
    const conjunto = new Set<string>()
    for (const d of despesas ?? []) {
      const a = extrairAno(d.data)
      if (a) conjunto.add(a)
    }
    return [...conjunto].sort((a, b) => b.localeCompare(a))
  }, [despesas])

  const categoriasPresentes = useMemo(() => {
    const conjunto = new Set<CategoriaDespesa>()
    for (const d of despesas ?? []) {
      conjunto.add(d.categoria)
    }
    if (categoriaFiltro !== 'todas') conjunto.add(categoriaFiltro)
    return CATEGORIAS_DESPESA.filter((c) => conjunto.has(c))
  }, [despesas, categoriaFiltro])

  const despesasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return (despesas ?? []).filter((d) => {
      if (anoFiltro !== 'todos' && extrairAno(d.data) !== anoFiltro) return false
      if (categoriaFiltro !== 'todas' && d.categoria !== categoriaFiltro) return false
      if (!termo) return true
      return (
        d.nome.toLowerCase().includes(termo) ||
        (d.observacoes ?? '').toLowerCase().includes(termo)
      )
    })
  }, [despesas, anoFiltro, categoriaFiltro, busca])

  const totalFiltrado = despesasFiltradas.reduce((soma, d) => soma + (d.valor ?? 0), 0)

  function iniciarEdicao(d: Despesa) {
    if (d.id == null) return
    setConfirmandoRemoverId(null)
    setEditandoId(d.id)
    setEditNome(d.nome)
    setEditCategoria(d.categoria)
    setEditComportamento(d.comportamento)
    setEditData(d.data)
    setEditValor(d.valor)
    setEditObservacoes(d.observacoes ?? '')
  }

  function cancelarEdicao() {
    setEditandoId(null)
  }

  async function salvarEdicao(e: FormEvent) {
    e.preventDefault()
    if (editandoId == null || !editNome.trim() || salvando) return
    setSalvando(true)
    await atualizarDespesa(editandoId, {
      nome: editNome.trim(),
      categoria: editCategoria,
      comportamento: editComportamento,
      data: editData,
      valor: editValor,
      observacoes: editObservacoes.trim() || undefined,
    })
    setSalvando(false)
    setEditandoId(null)
    window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
    mostrar('Despesa atualizada!')
    carregar()
  }

  async function confirmarRemocao(id: number) {
    await removerDespesa(id)
    setConfirmandoRemoverId(null)
    window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
    mostrar('Despesa removida.')
    carregar()
  }

  return (
    <PaginaBase>
      <Cabecalho titulo="Despesas e custos" />
      <AbasSecao abas={ABAS_FINANCEIRO} />

      {!despesas ? (
        <p className="text-lg text-texto-suave">Carregando…</p>
      ) : despesas.length === 0 ? (
        <Cartao>
          <p className="text-lg text-texto-suave">
            Nenhuma despesa lançada ainda. Use a aba "Lançar despesa" ou "Trazer de planilha".
          </p>
        </Cartao>
      ) : (
        <div className="flex flex-col gap-5">
          <Cartao className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-base font-medium text-texto-suave">Ano:</span>
              <button
                type="button"
                onClick={() => {
                  setAnoFiltro('todos')
                  atualizarUrl('todos', categoriaFiltro)
                }}
                className={`min-h-10 cursor-pointer rounded-lg border-2 px-3 text-base font-medium ${
                  anoFiltro === 'todos'
                    ? 'border-verde bg-verde-claro text-verde-escuro'
                    : 'border-borda bg-white text-texto hover:bg-marrom-claro'
                }`}
              >
                Todos
              </button>
              {anosDisponiveis.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => {
                    setAnoFiltro(a)
                    atualizarUrl(a, categoriaFiltro)
                  }}
                  className={`min-h-10 cursor-pointer rounded-lg border-2 px-3 text-base font-medium ${
                    anoFiltro === a
                      ? 'border-verde bg-verde-claro text-verde-escuro'
                      : 'border-borda bg-white text-texto hover:bg-marrom-claro'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-base font-medium text-texto-suave">Categoria:</span>
              <button
                type="button"
                onClick={() => {
                  setCategoriaFiltro('todas')
                  atualizarUrl(anoFiltro, 'todas')
                }}
                className={`min-h-10 cursor-pointer rounded-lg border-2 px-3 text-sm font-medium ${
                  categoriaFiltro === 'todas'
                    ? 'border-marrom bg-marrom text-white'
                    : 'border-borda bg-white text-texto hover:bg-marrom-claro'
                }`}
              >
                Todas
              </button>
              {categoriasPresentes.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategoriaFiltro(cat)
                    atualizarUrl(anoFiltro, cat)
                  }}
                  className={`min-h-10 cursor-pointer rounded-lg border-2 px-3 text-sm font-medium ${
                    categoriaFiltro === cat
                      ? cat === 'outros'
                        ? 'border-atencao bg-atencao-claro text-atencao'
                        : 'border-marrom bg-marrom text-white'
                      : cat === 'outros'
                        ? 'border-atencao/60 bg-atencao-claro/40 text-atencao hover:bg-atencao-claro'
                        : 'border-borda bg-white text-texto hover:bg-marrom-claro'
                  }`}
                >
                  {ROTULO_CATEGORIA_DESPESA[cat]}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar por nome ou observação"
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

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-borda pt-3 text-base">
              <span className="text-texto-suave">
                {despesasFiltradas.length}{' '}
                {despesasFiltradas.length === 1 ? 'despesa exibida' : 'despesas exibidas'}
              </span>
              <span className="text-lg font-bold text-marrom-escuro">
                Total filtrado: {formatarReais(totalFiltrado)}
              </span>
            </div>
          </Cartao>

          {editandoId != null && (
            <Cartao className="border-2 border-verde bg-verde-claro/30">
              <h2 className="mb-4 text-xl font-bold text-marrom-escuro">Corrigir despesa</h2>
              <form onSubmit={salvarEdicao} className="flex flex-col gap-4">
                <CampoTexto
                  rotulo="Nome da despesa"
                  valor={editNome}
                  aoAlterar={setEditNome}
                  obrigatorio
                />

                <div>
                  <span className="mb-1 block text-base font-medium text-texto">Categoria</span>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORIAS_DESPESA.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setEditCategoria(c)}
                        className={`min-h-10 cursor-pointer rounded-lg border-2 px-3 text-sm font-medium ${
                          editCategoria === c
                            ? 'border-verde bg-verde-claro text-verde-escuro'
                            : 'border-borda bg-white text-texto hover:bg-marrom-claro'
                        }`}
                      >
                        {ROTULO_CATEGORIA_DESPESA[c]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-1 block text-base font-medium text-texto">Comportamento</span>
                  <div className="flex flex-wrap gap-2">
                    {COMPORTAMENTOS_DESPESA.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setEditComportamento(c)}
                        className={`min-h-10 cursor-pointer rounded-lg border-2 px-3 text-sm font-medium ${
                          editComportamento === c
                            ? 'border-verde bg-verde-claro text-verde-escuro'
                            : 'border-borda bg-white text-texto hover:bg-marrom-claro'
                        }`}
                      >
                        {ROTULO_COMPORTAMENTO_DESPESA[c]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <CampoData rotulo="Data" valor={editData} aoAlterar={setEditData} />
                  <CampoNumero
                    rotulo="Valor"
                    valor={editValor}
                    aoAlterar={setEditValor}
                    sufixo="R$"
                  />
                </div>

                <CampoTexto
                  rotulo="Observações"
                  valor={editObservacoes}
                  aoAlterar={setEditObservacoes}
                  placeholder="Opcional"
                />

                <div className="flex flex-wrap gap-3">
                  <Botao type="submit" largura="auto" disabled={!editNome.trim() || salvando}>
                    {salvando ? 'Salvando…' : 'Salvar alterações'}
                  </Botao>
                  <Botao largura="auto" variante="secundario" onClick={cancelarEdicao}>
                    Cancelar
                  </Botao>
                </div>
              </form>
            </Cartao>
          )}

          <Cartao>
            {despesasFiltradas.length === 0 ? (
              <p className="py-4 text-lg text-texto-suave">
                Nenhuma despesa encontrada para esse filtro.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[740px] text-left text-base">
                  <thead>
                    <tr className="border-b-2 border-borda text-texto-suave">
                      <th className="py-3 pr-3">Data</th>
                      <th className="py-3 pr-3">Nome e observação</th>
                      <th className="py-3 pr-3">Categoria</th>
                      <th className="py-3 pr-3">Tipo</th>
                      <th className="py-3 pr-3 text-right">Valor</th>
                      <th className="py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {despesasFiltradas.map((d) => (
                      <tr key={d.id} className="border-b border-borda last:border-0">
                        <td className="py-3 pr-3 whitespace-nowrap">{formatarData(d.data)}</td>
                        <td className="py-3 pr-3">
                          <span className="font-semibold text-marrom-escuro">{d.nome}</span>
                          {d.observacoes && (
                            <span className="block text-sm text-texto-suave">{d.observacoes}</span>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-sm font-medium ${
                              d.categoria === 'outros'
                                ? 'bg-atencao-claro text-atencao'
                                : 'bg-marrom-claro text-texto'
                            }`}
                          >
                            {ROTULO_CATEGORIA_DESPESA[d.categoria]}
                          </span>
                        </td>
                        <td className="py-3 pr-3 text-texto-suave">
                          {ROTULO_COMPORTAMENTO_DESPESA[d.comportamento]}
                        </td>
                        <td className="py-3 pr-3 text-right font-semibold whitespace-nowrap">
                          {d.valor != null ? formatarReais(d.valor) : '—'}
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          {confirmandoRemoverId === d.id && d.id != null ? (
                            <span className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => confirmarRemocao(d.id!)}
                                className="cursor-pointer rounded-lg bg-atencao px-2.5 py-1 text-sm font-semibold text-white"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmandoRemoverId(null)}
                                className="cursor-pointer text-sm font-semibold text-texto-suave underline"
                              >
                                Cancelar
                              </button>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => iniciarEdicao(d)}
                                className="cursor-pointer text-sm font-semibold text-verde-escuro underline"
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => d.id != null && setConfirmandoRemoverId(d.id)}
                                className="cursor-pointer text-sm font-semibold text-atencao underline"
                              >
                                Remover
                              </button>
                            </span>
                          )}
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
