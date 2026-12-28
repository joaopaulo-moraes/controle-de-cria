import { useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { Cabecalho } from '../componentes/Cabecalho'
import { PaginaBase } from '../componentes/PaginaBase'
import { Cartao } from '../componentes/Cartao'
import { CampoBuscaAnimal } from '../componentes/CampoBuscaAnimal'
import { CampoNumero } from '../componentes/CampoNumero'
import { CampoData } from '../componentes/CampoData'
import { Botao } from '../componentes/Botao'
import { HistoricoSessao } from '../componentes/HistoricoSessao'
import { desfazerUltimoLancamento, registrarPesagem } from '../repositorio'
import { useConfirmacao } from '../componentes/ConfirmacaoContexto'
import type { ResultadoBusca } from '../dominio/identificacao'
import type { ItemHistoricoSessao } from '../utilitarios/navegacao'

export function Pesagem() {
  const { mostrar } = useConfirmacao()
  const [animal, setAnimal] = useState<ResultadoBusca | null>(null)
  const [peso, setPeso] = useState<number | undefined>()
  const [data, setData] = useState<string | undefined>(format(new Date(), 'yyyy-MM-dd'))
  const [salvando, setSalvando] = useState(false)
  const [chaveReset, setChaveReset] = useState(0)
  const [historico, setHistorico] = useState<ItemHistoricoSessao[]>([])

  async function aoSalvar(e?: FormEvent) {
    e?.preventDefault()
    if (!animal || salvando) return
    setSalvando(true)
    const id = await registrarPesagem({ animalId: animal.animal.id, data, pesoKg: peso })
    setSalvando(false)
    window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
    const numero = animal.identificacaoCorrespondente.numero
    mostrar(peso != null ? `Peso de ${numero} salvo: ${peso} kg` : `Pesagem de ${numero} salva`, {
      podeDesfazer: true,
    })

    setHistorico((atual) => [
      {
        chave: `pes-${id}-${Date.now()}`,
        titulo: `Pesagem · ${numero}`,
        detalhe: peso != null ? `${peso} kg` : 'Sem peso informado',
        data,
        rota: `/animais/${animal.animal.id}`,
      },
      ...atual,
    ])

    setAnimal(null)
    setPeso(undefined)
    setChaveReset((c) => c + 1)
  }

  async function aoDesfazerUltimo() {
    const ok = await desfazerUltimoLancamento()
    if (!ok) return
    window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
    setHistorico((atual) => atual.slice(1))
    mostrar('Última pesagem desfeita.')
  }

  return (
    <PaginaBase>
      <Cabecalho
        titulo="Pesar"
        subtitulo="Digite o número do animal, aperte Enter, digite o peso e salve em sequência."
      />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <Cartao className="lg:col-span-7">
          <form onSubmit={aoSalvar} className="flex flex-col gap-5">
            {!animal ? (
              <CampoBuscaAnimal
                key={`pes-busca-${chaveReset}`}
                rotulo="Animal"
                aoSelecionar={setAnimal}
                autoFoco
              />
            ) : (
              <div className="rounded-xl border border-verde bg-verde-claro p-4">
                <p className="text-lg font-semibold text-verde-escuro">
                  Animal: {animal.identificacaoCorrespondente.numero}
                </p>
                <button
                  type="button"
                  onClick={() => setAnimal(null)}
                  className="cursor-pointer text-base text-verde-escuro underline"
                >
                  Trocar animal
                </button>
              </div>
            )}
            <CampoNumero
              rotulo="Peso"
              valor={peso}
              aoAlterar={setPeso}
              sufixo="kg"
              autoFoco={!!animal}
            />
            <CampoData rotulo="Data da pesagem" valor={data} aoAlterar={setData} />
            <Botao type="submit" disabled={!animal || salvando}>
              {salvando ? 'Salvando…' : 'Salvar e ir para o próximo'}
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
