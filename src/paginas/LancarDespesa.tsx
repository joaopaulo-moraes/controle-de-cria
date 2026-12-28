import { useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { Cabecalho } from '../componentes/Cabecalho'
import { PaginaBase } from '../componentes/PaginaBase'
import { AbasSecao } from '../componentes/AbasSecao'
import { Cartao } from '../componentes/Cartao'
import { CampoTexto } from '../componentes/CampoTexto'
import { CampoNumero } from '../componentes/CampoNumero'
import { CampoData } from '../componentes/CampoData'
import { Botao } from '../componentes/Botao'
import { AjudaComportamentoDespesa } from '../componentes/AjudaComportamentoDespesa'
import { HistoricoSessao } from '../componentes/HistoricoSessao'
import { useConfirmacao } from '../componentes/ConfirmacaoContexto'
import { desfazerUltimoLancamento } from '../repositorio'
import { buscarItensDespesaPorNome, registrarDespesa } from '../repositorio/financeiro'
import {
  CATEGORIAS_DESPESA,
  COMPORTAMENTOS_DESPESA,
  formatarReais,
  ROTULO_CATEGORIA_DESPESA,
  ROTULO_COMPORTAMENTO_DESPESA,
} from '../utilitarios/despesas'
import { ABAS_FINANCEIRO, type ItemHistoricoSessao } from '../utilitarios/navegacao'
import type { CategoriaDespesa, ComportamentoDespesa, ItemDespesa } from '../db'

const PRAZO_DILUICAO_PADRAO = 5

export function LancarDespesa() {
  const { mostrar } = useConfirmacao()

  const [nome, setNome] = useState('')
  const [sugestoes, setSugestoes] = useState<ItemDespesa[]>([])
  const [categoria, setCategoria] = useState<CategoriaDespesa | undefined>()
  const [comportamento, setComportamento] = useState<ComportamentoDespesa | undefined>()
  const [prazoDiluicaoAnos, setPrazoDiluicaoAnos] = useState<number | undefined>(
    PRAZO_DILUICAO_PADRAO,
  )
  const [data, setData] = useState<string | undefined>(format(new Date(), 'yyyy-MM-dd'))
  const [valor, setValor] = useState<number | undefined>()
  const [observacoes, setObservacoes] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [chaveReset, setChaveReset] = useState(0)
  const [historico, setHistorico] = useState<ItemHistoricoSessao[]>([])

  async function aoDigitarNome(valorDigitado: string) {
    setNome(valorDigitado)
    if (!valorDigitado.trim()) {
      setSugestoes([])
      return
    }
    setSugestoes(await buscarItensDespesaPorNome(valorDigitado))
  }

  function aoEscolherSugestao(item: ItemDespesa) {
    setNome(item.nome)
    setCategoria(item.categoria)
    setComportamento(item.comportamento)
    if (item.prazoDiluicaoAnos != null) setPrazoDiluicaoAnos(item.prazoDiluicaoAnos)
    setSugestoes([])
  }

  async function aoSalvar(e?: FormEvent) {
    e?.preventDefault()
    if (!nome.trim() || !categoria || !comportamento || salvando) return
    setSalvando(true)
    const nomeLimpo = nome.trim()
    const id = await registrarDespesa({
      nome: nomeLimpo,
      categoria,
      comportamento,
      data,
      valor,
      prazoDiluicaoAnos: comportamento === 'investimento' ? prazoDiluicaoAnos : undefined,
      observacoes: observacoes || undefined,
    })
    setSalvando(false)
    window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
    mostrar(`Despesa "${nomeLimpo}" salva!`, { podeDesfazer: true })

    const detalhes: string[] = [
      ROTULO_CATEGORIA_DESPESA[categoria],
      ROTULO_COMPORTAMENTO_DESPESA[comportamento],
    ]
    if (valor != null) detalhes.push(formatarReais(valor))

    setHistorico((atual) => [
      {
        chave: `desp-${id}-${Date.now()}`,
        titulo: nomeLimpo,
        detalhe: detalhes.join(' · '),
        data,
      },
      ...atual,
    ])

    // Mantém a data para lançar várias notas do mesmo dia em sequência
    setNome('')
    setSugestoes([])
    setCategoria(undefined)
    setComportamento(undefined)
    setValor(undefined)
    setObservacoes('')
    setChaveReset((c) => c + 1)
  }

  async function aoDesfazerUltimo() {
    const ok = await desfazerUltimoLancamento()
    if (!ok) return
    window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
    setHistorico((atual) => atual.slice(1))
    mostrar('Última despesa desfeita.')
  }

  return (
    <PaginaBase>
      <Cabecalho titulo="Despesas e custos" />
      <AbasSecao abas={ABAS_FINANCEIRO} />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <Cartao className="lg:col-span-7">
          <form onSubmit={aoSalvar} className="flex flex-col gap-5">
            <div>
              <CampoTexto
                key={`desp-nome-${chaveReset}`}
                rotulo="Nome da despesa"
                valor={nome}
                aoAlterar={aoDigitarNome}
                obrigatorio
                autoFoco
              />
              {sugestoes.length > 0 && (
                <ul className="mt-2 divide-y divide-borda overflow-hidden rounded-xl border border-borda bg-white shadow-sm">
                  {sugestoes.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => aoEscolherSugestao(item)}
                        className="w-full cursor-pointer px-4 py-3 text-left text-lg hover:bg-verde-claro"
                      >
                        <span className="font-semibold">{item.nome}</span>
                        <span className="text-texto-suave">
                          {' '}
                          · {ROTULO_CATEGORIA_DESPESA[item.categoria]} ·{' '}
                          {ROTULO_COMPORTAMENTO_DESPESA[item.comportamento]}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <span className="mb-1 block text-lg font-medium text-texto">Categoria</span>
              <div className="flex flex-wrap gap-2">
                {CATEGORIAS_DESPESA.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategoria(c)}
                    className={`min-h-12 cursor-pointer rounded-xl border-2 px-3 text-base font-medium ${
                      categoria === c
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
              <span className="mb-1 block text-lg font-medium text-texto">Comportamento</span>
              <div className="flex flex-wrap gap-2">
                {COMPORTAMENTOS_DESPESA.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setComportamento(c)}
                    className={`min-h-12 cursor-pointer rounded-xl border-2 px-3 text-base font-medium ${
                      comportamento === c
                        ? 'border-verde bg-verde-claro text-verde-escuro'
                        : 'border-borda bg-white text-texto hover:bg-marrom-claro'
                    }`}
                  >
                    {ROTULO_COMPORTAMENTO_DESPESA[c]}
                  </button>
                ))}
              </div>
              <div className="mt-2">
                <AjudaComportamentoDespesa />
              </div>
            </div>

            {comportamento === 'investimento' && (
              <div>
                <CampoNumero
                  rotulo="Prazo de diluição"
                  valor={prazoDiluicaoAnos}
                  aoAlterar={setPrazoDiluicaoAnos}
                  sufixo="anos"
                />
                <p className="mt-1 text-base text-texto-suave">
                  Só fica guardado por enquanto — os cálculos de custo ainda contam o valor inteiro
                  no ano do lançamento.
                </p>
              </div>
            )}

            <CampoData rotulo="Data" valor={data} aoAlterar={setData} />
            <CampoNumero rotulo="Valor" valor={valor} aoAlterar={setValor} sufixo="R$" />
            <CampoTexto
              rotulo="Observações"
              valor={observacoes}
              aoAlterar={setObservacoes}
              placeholder="Opcional"
            />

            <Botao
              type="submit"
              disabled={!nome.trim() || !categoria || !comportamento || salvando}
            >
              {salvando ? 'Salvando…' : 'Salvar e lançar próxima'}
            </Botao>
          </form>
        </Cartao>

        <div className="lg:col-span-5">
          <HistoricoSessao
            itens={historico}
            aoDesfazerUltimo={historico.length > 0 ? aoDesfazerUltimo : undefined}
          />
        </div>
      </div>
    </PaginaBase>
  )
}
