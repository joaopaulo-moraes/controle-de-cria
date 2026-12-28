import { useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { Cabecalho } from '../componentes/Cabecalho'
import { PaginaBase } from '../componentes/PaginaBase'
import { Cartao } from '../componentes/Cartao'
import { CampoBuscaAnimal } from '../componentes/CampoBuscaAnimal'
import { CampoNumero } from '../componentes/CampoNumero'
import { CampoData } from '../componentes/CampoData'
import { CampoTexto } from '../componentes/CampoTexto'
import { Botao } from '../componentes/Botao'
import { HistoricoSessao } from '../componentes/HistoricoSessao'
import { desfazerUltimoLancamento, registrarVenda } from '../repositorio'
import { kgParaArroba } from '../dominio/arroba'
import { formatarReais } from '../utilitarios/despesas'
import { useConfirmacao } from '../componentes/ConfirmacaoContexto'
import type { ResultadoBusca } from '../dominio/identificacao'
import type { ItemHistoricoSessao } from '../utilitarios/navegacao'

interface ItemCarrinho {
  resultado: ResultadoBusca
  pesoKg: number | undefined
}

export function Venda() {
  const { mostrar } = useConfirmacao()

  const [itens, setItens] = useState<ItemCarrinho[]>([])
  const [data, setData] = useState<string | undefined>(format(new Date(), 'yyyy-MM-dd'))
  const [comprador, setComprador] = useState('')
  const [precoPorArroba, setPrecoPorArroba] = useState<number | undefined>()
  const [observacoes, setObservacoes] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [chaveReset, setChaveReset] = useState(0)
  const [historico, setHistorico] = useState<ItemHistoricoSessao[]>([])

  function adicionar(resultado: ResultadoBusca) {
    setItens((atual) =>
      atual.some((i) => i.resultado.animal.id === resultado.animal.id)
        ? atual
        : [...atual, { resultado, pesoKg: undefined }],
    )
    setChaveReset((c) => c + 1)
  }

  function remover(animalId: number) {
    setItens((atual) => atual.filter((i) => i.resultado.animal.id !== animalId))
  }

  function alterarPeso(animalId: number, pesoKg: number | undefined) {
    setItens((atual) =>
      atual.map((i) => (i.resultado.animal.id === animalId ? { ...i, pesoKg } : i)),
    )
  }

  async function aoSalvar(e?: FormEvent) {
    e?.preventDefault()
    if (itens.length === 0 || salvando) return
    setSalvando(true)
    const totalPrevisto = itens.reduce((soma, item) => {
      if (item.pesoKg == null || precoPorArroba == null) return soma
      return soma + kgParaArroba(item.pesoKg) * precoPorArroba
    }, 0)

    const vendaIds = await registrarVenda({
      data,
      comprador: comprador || undefined,
      precoPorArroba,
      observacoes: observacoes || undefined,
      itens: itens.map((i) => ({ animalId: i.resultado.animal.id, pesoKg: i.pesoKg })),
    })
    setSalvando(false)
    window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
    mostrar(itens.length > 1 ? `Venda de ${itens.length} animais salva!` : 'Venda salva!', {
      podeDesfazer: true,
    })

    const detalhes: string[] = []
    if (totalPrevisto > 0) detalhes.push(formatarReais(totalPrevisto))
    if (comprador.trim()) detalhes.push(comprador.trim())

    setHistorico((atual) => [
      {
        chave: `venda-${vendaIds.join('-')}-${Date.now()}`,
        titulo:
          itens.length > 1
            ? `Venda de ${itens.length} animais`
            : `Venda · ${itens[0].resultado.identificacaoCorrespondente.numero}`,
        detalhe: detalhes.length > 0 ? detalhes.join(' · ') : 'Venda registrada',
        data,
        rota: itens.length === 1 ? `/animais/${itens[0].resultado.animal.id}` : undefined,
      },
      ...atual,
    ])

    // Mantém data, preço por arroba e comprador para agilizar lançamentos seguidos
    setItens([])
    setObservacoes('')
    setChaveReset((c) => c + 1)
  }

  async function aoDesfazerUltimo() {
    const ok = await desfazerUltimoLancamento()
    if (!ok) return
    window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
    setHistorico((atual) => atual.slice(1))
    mostrar('Última venda desfeita.')
  }

  return (
    <PaginaBase>
      <Cabecalho
        titulo="Vendeu"
        subtitulo="Lance venda individual ou em lote — data, preço por arroba e comprador ficam mantidos."
      />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <Cartao className="lg:col-span-7">
          <form onSubmit={aoSalvar} className="flex flex-col gap-5">
            <CampoBuscaAnimal
              key={`venda-busca-${chaveReset}`}
              rotulo="Adicionar animal"
              aoSelecionar={adicionar}
            />

            {itens.length > 0 && (
              <ul className="flex flex-col gap-3">
                {itens.map((item) => (
                  <li
                    key={item.resultado.animal.id}
                    className="rounded-xl border border-borda bg-fundo/50 p-4"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-lg font-semibold">
                        {item.resultado.identificacaoCorrespondente.numero}
                        {item.resultado.animal.categoria && (
                          <span className="font-normal text-texto-suave">
                            {' '}
                            · {item.resultado.animal.categoria}
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => remover(item.resultado.animal.id)}
                        className="cursor-pointer text-base text-atencao underline"
                      >
                        Remover
                      </button>
                    </div>
                    <CampoNumero
                      rotulo="Peso"
                      valor={item.pesoKg}
                      aoAlterar={(v) => alterarPeso(item.resultado.animal.id, v)}
                      sufixo={
                        item.pesoKg != null ? `≈ ${kgParaArroba(item.pesoKg).toFixed(2)} @` : 'kg'
                      }
                    />
                  </li>
                ))}
              </ul>
            )}

            <CampoData rotulo="Data da venda" valor={data} aoAlterar={setData} />
            <CampoNumero
              rotulo="Preço por arroba"
              valor={precoPorArroba}
              aoAlterar={setPrecoPorArroba}
              sufixo="R$"
            />
            <CampoTexto
              rotulo="Comprador"
              valor={comprador}
              aoAlterar={setComprador}
              placeholder="Opcional"
            />
            <CampoTexto
              rotulo="Observações"
              valor={observacoes}
              aoAlterar={setObservacoes}
              placeholder="Opcional"
            />

            <Botao type="submit" disabled={itens.length === 0 || salvando}>
              {salvando
                ? 'Salvando…'
                : itens.length > 1
                  ? `Salvar venda de ${itens.length} animais`
                  : 'Salvar venda'}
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
