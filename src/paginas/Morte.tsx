import { useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { Cabecalho } from '../componentes/Cabecalho'
import { PaginaBase } from '../componentes/PaginaBase'
import { Cartao } from '../componentes/Cartao'
import { CampoBuscaAnimal } from '../componentes/CampoBuscaAnimal'
import { CampoData } from '../componentes/CampoData'
import { CampoTexto } from '../componentes/CampoTexto'
import { Botao } from '../componentes/Botao'
import { HistoricoSessao } from '../componentes/HistoricoSessao'
import { desfazerUltimoLancamento, registrarMorte } from '../repositorio'
import { useConfirmacao } from '../componentes/ConfirmacaoContexto'
import type { ResultadoBusca } from '../dominio/identificacao'
import type { ItemHistoricoSessao } from '../utilitarios/navegacao'

const CAUSAS = ['Doença', 'Predador', 'Complicação no parto', 'Acidente', 'Causa desconhecida', 'Outra']

export function Morte() {
  const { mostrar } = useConfirmacao()

  const [animal, setAnimal] = useState<ResultadoBusca | null>(null)
  const [data, setData] = useState<string | undefined>(format(new Date(), 'yyyy-MM-dd'))
  const [causa, setCausa] = useState<string | undefined>()
  const [observacoes, setObservacoes] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [chaveReset, setChaveReset] = useState(0)
  const [historico, setHistorico] = useState<ItemHistoricoSessao[]>([])

  async function aoSalvar(e?: FormEvent) {
    e?.preventDefault()
    if (!animal || salvando) return
    setSalvando(true)
    const id = await registrarMorte({
      animalId: animal.animal.id,
      data,
      causaProvavel: causa,
      observacoes: observacoes || undefined,
    })
    setSalvando(false)
    window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
    const numero = animal.identificacaoCorrespondente.numero
    mostrar(`Morte de ${numero} registrada.`, { podeDesfazer: true })

    setHistorico((atual) => [
      {
        chave: `morte-${id}-${Date.now()}`,
        titulo: `Morte · ${numero}`,
        detalhe: causa || 'Causa não informada',
        data,
        rota: `/animais/${animal.animal.id}`,
      },
      ...atual,
    ])

    setAnimal(null)
    setCausa(undefined)
    setObservacoes('')
    setChaveReset((c) => c + 1)
  }

  async function aoDesfazerUltimo() {
    const ok = await desfazerUltimoLancamento()
    if (!ok) return
    window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
    setHistorico((atual) => atual.slice(1))
    mostrar('Último registro de morte desfeito.')
  }

  return (
    <PaginaBase>
      <Cabecalho
        titulo="Morreu"
        subtitulo="Registre em sequência sem voltar para o início — a data fica mantida."
      />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <Cartao className="lg:col-span-7">
          <form onSubmit={aoSalvar} className="flex flex-col gap-5">
            <CampoBuscaAnimal
              key={`morte-busca-${chaveReset}`}
              rotulo="Animal"
              aoSelecionar={setAnimal}
              autoFoco={chaveReset > 0}
            />
            <CampoData rotulo="Data" valor={data} aoAlterar={setData} />
            <div>
              <span className="mb-1 block text-lg font-medium text-texto">Causa provável</span>
              <div className="flex flex-wrap gap-2">
                {CAUSAS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCausa(c)}
                    className={`min-h-12 cursor-pointer rounded-xl border-2 px-4 text-lg font-medium ${
                      causa === c
                        ? 'border-verde bg-verde-claro text-verde-escuro'
                        : 'border-borda bg-white text-texto hover:bg-marrom-claro'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <CampoTexto
              rotulo="Observações"
              valor={observacoes}
              aoAlterar={setObservacoes}
              placeholder="Opcional"
            />
            <Botao type="submit" disabled={!animal || salvando} variante="atencao">
              {salvando ? 'Salvando…' : 'Registrar morte'}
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
