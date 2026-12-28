import { useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { Cabecalho } from '../componentes/Cabecalho'
import { PaginaBase } from '../componentes/PaginaBase'
import { Cartao } from '../componentes/Cartao'
import { CampoTexto } from '../componentes/CampoTexto'
import { CampoNumero } from '../componentes/CampoNumero'
import { CampoData } from '../componentes/CampoData'
import { CampoBuscaAnimal } from '../componentes/CampoBuscaAnimal'
import { SeletorSexo } from '../componentes/SeletorSexo'
import { Botao } from '../componentes/Botao'
import { Pendencias } from '../componentes/Pendencias'
import { HistoricoSessao } from '../componentes/HistoricoSessao'
import { desfazerUltimoLancamento, registrarNascimento } from '../repositorio'
import { listarPendencias } from '../validacao/regras'
import { useConfirmacao } from '../componentes/ConfirmacaoContexto'
import type { ResultadoBusca } from '../dominio/identificacao'
import type { ItemHistoricoSessao } from '../utilitarios/navegacao'

export function Nascimento() {
  const { mostrar } = useConfirmacao()

  const [numero, setNumero] = useState('')
  const [numeroAutoPreenchido, setNumeroAutoPreenchido] = useState(false)
  const [mae, setMae] = useState<ResultadoBusca | null>(null)
  const [sexo, setSexo] = useState<'M' | 'F' | undefined>()
  const [data, setData] = useState<string | undefined>(format(new Date(), 'yyyy-MM-dd'))
  const [peso, setPeso] = useState<number | undefined>()
  const [observacoes, setObservacoes] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [chaveReset, setChaveReset] = useState(0)
  const [historico, setHistorico] = useState<ItemHistoricoSessao[]>([])

  // O bezerro (macho) herda o número da mãe, pois é vendido logo após o
  // desmame. A bezerra recebe número definitivo próprio (a tatuagem já é o
  // número dela para sempre), então nunca é preenchido automaticamente.
  function aoSelecionarMae(resultado: ResultadoBusca) {
    setMae(resultado)
    if (sexo === 'M' && (!numero.trim() || numeroAutoPreenchido)) {
      setNumero(resultado.identificacaoCorrespondente.numero)
      setNumeroAutoPreenchido(true)
    }
  }

  function aoAlterarSexo(novoSexo: 'M' | 'F' | undefined) {
    setSexo(novoSexo)
    if (novoSexo === 'M' && mae && (!numero.trim() || numeroAutoPreenchido)) {
      setNumero(mae.identificacaoCorrespondente.numero)
      setNumeroAutoPreenchido(true)
    } else if (novoSexo !== 'M' && numeroAutoPreenchido) {
      setNumero('')
      setNumeroAutoPreenchido(false)
    }
  }

  function aoAlterarNumero(valor: string) {
    setNumero(valor)
    setNumeroAutoPreenchido(false)
  }

  const pendencias = listarPendencias('nascimento', { data, sexo })

  async function aoSalvar(e?: FormEvent) {
    e?.preventDefault()
    if (!numero.trim() || salvando) return
    setSalvando(true)
    const numeroLimpo = numero.trim()
    const id = await registrarNascimento({
      numero: numeroLimpo,
      maeId: mae?.animal.id,
      sexo,
      data,
      pesoKg: peso,
      observacoes: observacoes || undefined,
    })
    setSalvando(false)
    window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
    mostrar(`Nascimento do bezerro ${numeroLimpo} salvo!`, { podeDesfazer: true })

    const detalhes: string[] = []
    detalhes.push(sexo === 'M' ? 'Macho' : sexo === 'F' ? 'Fêmea' : 'Sexo não informado')
    if (mae) detalhes.push(`mãe ${mae.identificacaoCorrespondente.numero}`)
    if (peso != null) detalhes.push(`${peso} kg`)

    setHistorico((atual) => [
      {
        chave: `nasc-${id}-${Date.now()}`,
        titulo: `Nascimento · ${numeroLimpo}`,
        detalhe: detalhes.join(' · '),
        data,
        rota: `/animais/${id}`,
      },
      ...atual,
    ])

    // Mantém a última data digitada para agilizar vários lançamentos do caderno
    setNumero('')
    setNumeroAutoPreenchido(false)
    setMae(null)
    setSexo(undefined)
    setPeso(undefined)
    setObservacoes('')
    setChaveReset((c) => c + 1)
  }

  async function aoDesfazerUltimo() {
    const ok = await desfazerUltimoLancamento()
    if (!ok) return
    window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
    setHistorico((atual) => atual.slice(1))
    mostrar('Último nascimento desfeito.')
  }

  return (
    <PaginaBase>
      <Cabecalho
        titulo="Nasceu um bezerro"
        subtitulo="Salve um e já continue no próximo — a data fica mantida até você trocar."
      />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <Cartao className="lg:col-span-7">
          <form onSubmit={aoSalvar} className="flex flex-col gap-5">
            <CampoBuscaAnimal
              key={`mae-${chaveReset}`}
              rotulo="Mãe (opcional)"
              aoSelecionar={aoSelecionarMae}
              filtro={(r) => r.animal.categoria === 'vaca' || r.animal.categoria === 'novilha'}
              autoFoco={chaveReset > 0}
            />
            <CampoTexto
              rotulo="Número (tatuagem)"
              valor={numero}
              aoAlterar={aoAlterarNumero}
              obrigatorio
              numerico
            />
            <SeletorSexo valor={sexo} aoAlterar={aoAlterarSexo} />
            <CampoData rotulo="Data do nascimento" valor={data} aoAlterar={setData} />
            <CampoNumero
              rotulo="Peso ao nascer (opcional)"
              valor={peso}
              aoAlterar={setPeso}
              sufixo="kg"
            />
            <CampoTexto
              rotulo="Observações"
              valor={observacoes}
              aoAlterar={setObservacoes}
              placeholder="Opcional"
            />
            <Pendencias itens={pendencias} />
            <Botao type="submit" disabled={!numero.trim() || salvando}>
              {salvando ? 'Salvando…' : 'Salvar e lançar próximo'}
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
