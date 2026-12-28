import { useEffect, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { useNavigate, useParams } from 'react-router-dom'
import { Cabecalho } from '../componentes/Cabecalho'
import { PaginaBase } from '../componentes/PaginaBase'
import { Cartao } from '../componentes/Cartao'
import { Botao } from '../componentes/Botao'
import { CampoTexto } from '../componentes/CampoTexto'
import { CampoData } from '../componentes/CampoData'
import { CampoBuscaAnimal } from '../componentes/CampoBuscaAnimal'
import { SeletorSexo } from '../componentes/SeletorSexo'
import { useConfirmacao } from '../componentes/ConfirmacaoContexto'
import {
  obterAnimal,
  listarIdentificacoes,
  listarPesagens,
  listarVendas,
  listarMortes,
  listarMudancasCategoria,
  listarCriasDoAnimal,
  atualizarAnimal,
  atualizarFichaAnimal,
  removerPesagem,
  removerVenda,
  removerMorte,
  identificacaoAtiva,
} from '../repositorio'
import { obterIndicadoresReprodutivos, type DesempenhoMatriz } from '../repositorio/indicadores'
import { mapaNumerosAtuais } from '../repositorio/cadastroInicial'
import type { AnimalComId, ResultadoBusca } from '../dominio/identificacao'
import { calcularGanhoPesoDiario, obterUltimaPesagemValida } from '../dominio/ganhoPeso'
import { projetarDataPesoAlvo, type ProjecaoPeso } from '../dominio/projecaoVenda'
import { calcularIdadeEmMeses, formatarIdadeEmMeses } from '../dominio/idade'
import { formatarMesesEDias, parseDataSegura } from '../utilitarios/datas'
import type {
  Categoria,
  Identificacao,
  Pesagem,
  Venda,
  Morte,
  MudancaCategoria,
  Sexo,
  Situacao,
} from '../db'

interface CriaComDados {
  animal: AnimalComId
  numero: string
  idadeEmMeses: number | null
  pesoUltimaPesagemKg: number | null
  dataUltimaPesagem: string | null
}

/**
 * Datas de nascimento antigas podem vir malformadas do campo de digitação
 * corrida do cadastro inicial — mostra a data como foi digitada em vez de
 * travar a ficha inteira tentando formatar uma data inválida.
 */
function formatarDataNascimento(dataIso: string): string {
  const data = parseDataSegura(dataIso)
  return data ? format(data, 'dd/MM/yyyy') : dataIso
}

const SITUACOES: { valor: Situacao; rotulo: string }[] = [
  { valor: 'ativo', rotulo: 'Ativo' },
  { valor: 'vendido', rotulo: 'Vendido' },
  { valor: 'morto', rotulo: 'Morto' },
  { valor: 'descartado', rotulo: 'Descartado' },
]

const CATEGORIAS: { valor: Categoria; rotulo: string }[] = [
  { valor: 'bezerro', rotulo: 'Bezerro' },
  { valor: 'bezerra', rotulo: 'Bezerra' },
  { valor: 'novilha', rotulo: 'Novilha' },
  { valor: 'vaca', rotulo: 'Vaca' },
  { valor: 'touro', rotulo: 'Touro' },
]

const ROTULO_CATEGORIA: Record<string, string> = {
  bezerro: 'bezerro',
  bezerra: 'bezerra',
  novilha: 'novilha',
  vaca: 'vaca',
  touro: 'touro',
}

export function FichaAnimal() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { mostrar } = useConfirmacao()
  const animalId = Number(id)

  const [animal, setAnimal] = useState<AnimalComId | null>(null)
  const [identificacoes, setIdentificacoes] = useState<Identificacao[]>([])
  const [pesagens, setPesagens] = useState<Pesagem[]>([])
  const [vendas, setVendas] = useState<Venda[]>([])
  const [mortes, setMortes] = useState<Morte[]>([])
  const [mudancas, setMudancas] = useState<MudancaCategoria[]>([])
  const [maeNumero, setMaeNumero] = useState<string | null>(null)
  const [observacoes, setObservacoes] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [desempenho, setDesempenho] = useState<DesempenhoMatriz | null>(null)
  const [crias, setCrias] = useState<CriaComDados[]>([])
  const [idadeEmMeses, setIdadeEmMeses] = useState<number | null>(null)
  const [projecaoPeso, setProjecaoPeso] = useState<ProjecaoPeso | null>(null)

  const [editandoDados, setEditandoDados] = useState(false)
  const [editNumero, setEditNumero] = useState('')
  const [editCategoria, setEditCategoria] = useState<Categoria | undefined>()
  const [editSexo, setEditSexo] = useState<Sexo | undefined>()
  const [editDataNascimento, setEditDataNascimento] = useState<string | undefined>()
  const [editMaeId, setEditMaeId] = useState<number | null | undefined>(undefined)
  const [editMaeInicial, setEditMaeInicial] = useState<ResultadoBusca | null>(null)
  const [salvandoDados, setSalvandoDados] = useState(false)

  const [confirmandoRemover, setConfirmandoRemover] = useState<{
    tipo: 'pesagem' | 'venda' | 'morte'
    id: number
  } | null>(null)

  async function carregar() {
    const a = await obterAnimal(animalId)
    if (!a) {
      setCarregando(false)
      return
    }
    setAnimal(a)
    setObservacoes(a.observacoes ?? '')
    const [idents, pes, vend, mort, mud] = await Promise.all([
      listarIdentificacoes(animalId),
      listarPesagens(animalId),
      listarVendas(animalId),
      listarMortes(animalId),
      listarMudancasCategoria(animalId),
    ])
    setIdentificacoes(idents)
    setPesagens(pes)
    setVendas(vend)
    setMortes(mort)
    setMudancas(mud)

    if (a.maeId != null) {
      const maeIdent = await identificacaoAtiva(a.maeId)
      setMaeNumero(maeIdent?.numero ?? null)
    } else {
      setMaeNumero(null)
    }

    if (a.categoria === 'vaca' || a.categoria === 'novilha') {
      const [indicadores, criasBrutas, numeros] = await Promise.all([
        obterIndicadoresReprodutivos(),
        listarCriasDoAnimal(animalId),
        mapaNumerosAtuais(),
      ])
      setDesempenho(indicadores.desempenhoMatrizes.find((d) => d.matrizId === animalId) ?? null)
      const criasComDados = await Promise.all(
        criasBrutas.map(async (c) => {
          const pesagensCria = c.id != null ? await listarPesagens(c.id) : []
          const ultima = obterUltimaPesagemValida(pesagensCria)
          return {
            animal: c,
            numero: numeros.get(c.id) ?? '',
            idadeEmMeses: calcularIdadeEmMeses(c.dataNascimento),
            pesoUltimaPesagemKg: ultima?.pesoKg ?? null,
            dataUltimaPesagem: ultima?.data ?? null,
          }
        }),
      )
      setCrias(criasComDados)
    } else {
      setDesempenho(null)
      setCrias([])
    }

    if ((a.categoria === 'bezerro' || a.categoria === 'bezerra') && a.situacao === 'ativo') {
      setIdadeEmMeses(calcularIdadeEmMeses(a.dataNascimento))
      const indicadores = await obterIndicadoresReprodutivos()
      setProjecaoPeso(projetarDataPesoAlvo(pes, indicadores.ganhoMedioRebanhoKgDia))
    } else {
      setIdadeEmMeses(null)
      setProjecaoPeso(null)
    }

    setCarregando(false)
  }

  useEffect(() => {
    setCarregando(true)
    setEditandoDados(false)
    setConfirmandoRemover(null)
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animalId])

  if (carregando) {
    return (
      <PaginaBase>
        <Cabecalho titulo="Ficha do animal" mostrarVoltar />
        <p className="text-lg text-texto-suave">Carregando…</p>
      </PaginaBase>
    )
  }

  if (!animal) {
    return (
      <PaginaBase>
        <Cabecalho titulo="Ficha do animal" mostrarVoltar />
        <p className="text-lg text-texto-suave">Animal não encontrado.</p>
      </PaginaBase>
    )
  }

  const identificacaoAtual =
    [...identificacoes].reverse().find((i) => i.ativa) ?? identificacoes[identificacoes.length - 1]
  const identificacoesAnteriores = identificacoes.filter((i) => i.id !== identificacaoAtual?.id)
  const ganhoDiario = calcularGanhoPesoDiario(pesagens)

  async function abrirEdicaoDados() {
    if (!animal) return
    setEditNumero(identificacaoAtual?.numero ?? '')
    setEditCategoria(animal.categoria)
    setEditSexo(animal.sexo)
    setEditDataNascimento(animal.dataNascimento)
    setEditMaeId(animal.maeId ?? null)

    if (animal.maeId != null) {
      const maeAnimal = await obterAnimal(animal.maeId)
      const maeIdents = await listarIdentificacoes(animal.maeId)
      const maeAtual = [...maeIdents].reverse().find((i) => i.ativa) ?? maeIdents[maeIdents.length - 1]
      if (maeAnimal && maeAtual) {
        setEditMaeInicial({
          animal: maeAnimal,
          identificacaoCorrespondente: maeAtual,
          identificacoes: maeIdents,
        })
      } else {
        setEditMaeInicial(null)
      }
    } else {
      setEditMaeInicial(null)
    }

    setEditandoDados(true)
  }

  async function aoSalvarDados() {
    setSalvandoDados(true)
    await atualizarFichaAnimal(animalId, {
      numero: editNumero,
      categoria: editCategoria,
      sexo: editSexo,
      dataNascimento: editDataNascimento,
      maeId: editMaeId,
    })
    setSalvandoDados(false)
    setEditandoDados(false)
    window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
    mostrar('Dados do animal atualizados!')
    carregar()
  }

  async function aoMudarSituacao(situacao: Situacao) {
    await atualizarAnimal(animalId, { situacao })
    window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
    carregar()
  }

  async function aoSalvarObservacoes() {
    await atualizarAnimal(animalId, { observacoes: observacoes || undefined })
    mostrar('Observações salvas!')
  }

  async function aoConfirmarRemocao() {
    if (!confirmandoRemover) return
    if (confirmandoRemover.tipo === 'pesagem') {
      await removerPesagem(confirmandoRemover.id)
      mostrar('Pesagem removida.')
    } else if (confirmandoRemover.tipo === 'venda') {
      await removerVenda(confirmandoRemover.id)
      mostrar('Venda removida.')
    } else {
      await removerMorte(confirmandoRemover.id)
      mostrar('Registro de morte removido.')
    }
    setConfirmandoRemover(null)
    window.dispatchEvent(new Event('controle-de-cria:dados-alterados'))
    carregar()
  }

  return (
    <PaginaBase>
      <Cabecalho
        titulo={identificacaoAtual ? `Animal ${identificacaoAtual.numero}` : 'Animal'}
        mostrarVoltar
      />

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start">
        <Cartao>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-2xl font-bold text-marrom-escuro">
                {identificacaoAtual?.numero ?? '—'}
              </p>
              {identificacoesAnteriores.length > 0 && (
                <p className="mt-1 text-base text-texto-suave">
                  Antes: {identificacoesAnteriores.map((i) => i.numero).join(', ')}
                </p>
              )}
            </div>
            {!editandoDados && (
              <Botao largura="auto" variante="secundario" onClick={abrirEdicaoDados}>
                Corrigir dados
              </Botao>
            )}
          </div>
          <p className="mt-2 text-lg">
            {animal.categoria ? ROTULO_CATEGORIA[animal.categoria] : 'categoria não informada'} ·{' '}
            {animal.sexo === 'M' ? 'macho' : animal.sexo === 'F' ? 'fêmea' : 'sexo não informado'}
          </p>
          {animal.dataNascimento && (
            <p className="text-lg">
              Nasceu em {formatarDataNascimento(animal.dataNascimento)}
              {idadeEmMeses != null && ` · ${formatarIdadeEmMeses(idadeEmMeses)}`}
            </p>
          )}
          {animal.maeId != null && (
            <p className="mt-1 text-base text-texto-suave">
              Mãe:{' '}
              <button
                type="button"
                onClick={() => navigate(`/animais/${animal.maeId}`)}
                className="cursor-pointer font-semibold text-marrom-escuro underline"
              >
                {maeNumero ?? '(sem número)'}
              </button>
            </p>
          )}
        </Cartao>

        {editandoDados && (
          <Cartao className="border-2 border-verde bg-verde-claro/30 lg:col-span-2">
            <h2 className="mb-4 text-xl font-bold text-marrom-escuro">Corrigir dados do animal</h2>
            <div className="flex flex-col gap-4">
              <CampoTexto
                rotulo="Número atual"
                valor={editNumero}
                aoAlterar={setEditNumero}
                numerico
              />
              <div>
                <span className="mb-1 block text-lg font-medium text-texto">Categoria</span>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIAS.map((c) => (
                    <button
                      key={c.valor}
                      type="button"
                      onClick={() => setEditCategoria(c.valor)}
                      className={`min-h-11 cursor-pointer rounded-xl border-2 px-4 text-base font-medium ${
                        editCategoria === c.valor
                          ? 'border-verde bg-verde-claro text-verde-escuro'
                          : 'border-borda bg-white text-texto hover:bg-marrom-claro'
                      }`}
                    >
                      {c.rotulo}
                    </button>
                  ))}
                </div>
              </div>
              <SeletorSexo valor={editSexo} aoAlterar={setEditSexo} />
              <CampoData
                rotulo="Data de nascimento"
                valor={editDataNascimento}
                aoAlterar={setEditDataNascimento}
              />
              <div>
                <CampoBuscaAnimal
                  key={`mae-edit-${editMaeId ?? 'sem'}`}
                  rotulo="Mãe (opcional)"
                  aoSelecionar={(r) => setEditMaeId(r.animal.id)}
                  selecionadoInicial={editMaeInicial}
                  filtro={(r) =>
                    r.animal.id !== animalId &&
                    (r.animal.categoria === 'vaca' || r.animal.categoria === 'novilha')
                  }
                />
                {editMaeId != null && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditMaeId(null)
                      setEditMaeInicial(null)
                    }}
                    className="mt-2 cursor-pointer text-sm font-semibold text-atencao underline"
                  >
                    Remover vínculo com a mãe
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <Botao largura="auto" onClick={aoSalvarDados} disabled={salvandoDados}>
                  {salvandoDados ? 'Salvando…' : 'Salvar dados'}
                </Botao>
                <Botao
                  largura="auto"
                  variante="secundario"
                  onClick={() => setEditandoDados(false)}
                >
                  Cancelar
                </Botao>
              </div>
            </div>
          </Cartao>
        )}

        {(animal.categoria === 'bezerro' || animal.categoria === 'bezerra') &&
          animal.situacao === 'ativo' && (
            <Cartao>
              <p className="mb-2 text-lg font-semibold">Peso de venda (180kg)</p>
              <p className="text-lg">
                {projecaoPeso == null
                  ? 'não disponível'
                  : projecaoPeso.jaAtingiu
                    ? 'já atingiu — pronto para vender'
                    : `previsão: ${format(parseISO(projecaoPeso.dataPrevista), 'dd/MM/yyyy')}${
                        projecaoPeso.estimativa ? ' (estimativa)' : ''
                      }`}
              </p>
            </Cartao>
          )}

        {desempenho && (
          <Cartao>
            <p className="mb-2 text-lg font-semibold">Desempenho reprodutivo</p>
            <ul className="flex flex-col gap-1 text-lg">
              <li>
                Intervalo médio entre partos:{' '}
                {desempenho.intervaloMedioEntrePartos != null
                  ? formatarMesesEDias(desempenho.intervaloMedioEntrePartos)
                  : 'não disponível'}
              </li>
              <li>Total de crias: {desempenho.totalCrias}</li>
              <li>Anos seguidos sem parir: {desempenho.anosConsecutivosSemParir}</li>
              <li>
                Dias médios até 180kg das crias:{' '}
                {desempenho.diasMediosAte180kg != null
                  ? `${Math.round(desempenho.diasMediosAte180kg)} dias`
                  : 'não disponível'}
              </li>
              <li>
                Arrobas produzidas este ano:{' '}
                <span className="whitespace-nowrap">
                  {desempenho.arrobasProduzidasNoAno.toFixed(1)} @
                </span>
              </li>
            </ul>
          </Cartao>
        )}

        {crias.length > 0 && (
          <Cartao className="lg:col-span-2">
            <p className="mb-2 text-lg font-semibold">Crias</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-base">
                <thead>
                  <tr className="border-b border-borda text-texto-suave">
                    <th className="py-2 pr-2">Número</th>
                    <th className="py-2 pr-2">Sexo</th>
                    <th className="py-2 pr-2">Nasceu em</th>
                    <th className="py-2 pr-2">Idade</th>
                    <th className="py-2 pr-2">Peso</th>
                    <th className="py-2 pr-2">Data da pesagem</th>
                  </tr>
                </thead>
                <tbody>
                  {crias.map((c) => (
                    <tr key={c.animal.id} className="border-b border-borda last:border-0">
                      <td className="py-2 pr-2">
                        <button
                          type="button"
                          onClick={() => navigate(`/animais/${c.animal.id}`)}
                          className="cursor-pointer font-semibold text-marrom-escuro underline"
                        >
                          {c.numero || '(sem número)'}
                        </button>
                      </td>
                      <td className="py-2 pr-2">
                        {c.animal.sexo === 'M'
                          ? 'macho'
                          : c.animal.sexo === 'F'
                            ? 'fêmea'
                            : 'não informado'}
                      </td>
                      <td className="py-2 pr-2">
                        {c.animal.dataNascimento ? formatarDataNascimento(c.animal.dataNascimento) : '—'}
                      </td>
                      <td className="py-2 pr-2">
                        {c.idadeEmMeses != null ? formatarIdadeEmMeses(c.idadeEmMeses) : 'não disponível'}
                      </td>
                      <td className="py-2 pr-2">
                        {c.pesoUltimaPesagemKg != null ? `${c.pesoUltimaPesagemKg} kg` : 'sem peso ainda'}
                      </td>
                      <td className="py-2 pr-2">
                        {c.dataUltimaPesagem != null
                          ? format(parseISO(c.dataUltimaPesagem), 'dd/MM/yyyy')
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Cartao>
        )}

        <Cartao>
          <p className="mb-2 text-lg font-semibold">Situação</p>
          <div className="flex flex-wrap gap-2">
            {SITUACOES.map((s) => (
              <button
                key={s.valor}
                type="button"
                onClick={() => aoMudarSituacao(s.valor)}
                className={`min-h-12 cursor-pointer rounded-xl border-2 px-4 text-lg font-medium ${
                  animal.situacao === s.valor
                    ? 'border-verde bg-verde-claro text-verde-escuro'
                    : 'border-borda bg-white text-texto hover:bg-marrom-claro'
                }`}
              >
                {s.rotulo}
              </button>
            ))}
          </div>
        </Cartao>

        {pesagens.length > 0 && (
          <Cartao>
            <p className="mb-2 text-lg font-semibold">Pesagens</p>
            <ul className="divide-y divide-borda">
              {pesagens.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-lg">
                  <span>
                    {p.data ? formatarDataNascimento(p.data) : 'sem data'}:{' '}
                    {p.pesoKg != null ? `${p.pesoKg} kg` : 'sem peso'}
                  </span>
                  {p.id != null && (
                    confirmandoRemover?.tipo === 'pesagem' && confirmandoRemover.id === p.id ? (
                      <span className="inline-flex items-center gap-2 text-sm">
                        <button
                          type="button"
                          onClick={aoConfirmarRemocao}
                          className="cursor-pointer rounded-lg bg-atencao px-2.5 py-1 font-semibold text-white"
                        >
                          Sim, remover
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmandoRemover(null)}
                          className="cursor-pointer font-semibold text-texto-suave underline"
                        >
                          Cancelar
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmandoRemover({ tipo: 'pesagem', id: p.id! })}
                        className="cursor-pointer text-sm font-semibold text-atencao underline"
                      >
                        Remover
                      </button>
                    )
                  )}
                </li>
              ))}
            </ul>
            {ganhoDiario != null && (
              <p className="mt-2 text-base text-texto-suave">
                Ganho médio: {ganhoDiario.toFixed(2)} kg/dia
              </p>
            )}
          </Cartao>
        )}

        {vendas.length > 0 && (
          <Cartao>
            <p className="mb-2 text-lg font-semibold">Vendas</p>
            <ul className="divide-y divide-borda">
              {vendas.map((v) => (
                <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-lg">
                  <span>
                    {v.data ? formatarDataNascimento(v.data) : 'sem data'} · {v.pesoKg ?? '—'} kg ·{' '}
                    {v.comprador ?? 'comprador não informado'}
                  </span>
                  {v.id != null && (
                    confirmandoRemover?.tipo === 'venda' && confirmandoRemover.id === v.id ? (
                      <span className="inline-flex items-center gap-2 text-sm">
                        <button
                          type="button"
                          onClick={aoConfirmarRemocao}
                          className="cursor-pointer rounded-lg bg-atencao px-2.5 py-1 font-semibold text-white"
                        >
                          Sim, remover
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmandoRemover(null)}
                          className="cursor-pointer font-semibold text-texto-suave underline"
                        >
                          Cancelar
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmandoRemover({ tipo: 'venda', id: v.id! })}
                        className="cursor-pointer text-sm font-semibold text-atencao underline"
                      >
                        Remover
                      </button>
                    )
                  )}
                </li>
              ))}
            </ul>
          </Cartao>
        )}

        {mortes.length > 0 && (
          <Cartao>
            <p className="mb-2 text-lg font-semibold">Morte</p>
            <ul className="divide-y divide-borda">
              {mortes.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-lg">
                  <span>
                    {m.data ? formatarDataNascimento(m.data) : 'sem data'} ·{' '}
                    {m.causaProvavel ?? 'causa não informada'}
                  </span>
                  {m.id != null && (
                    confirmandoRemover?.tipo === 'morte' && confirmandoRemover.id === m.id ? (
                      <span className="inline-flex items-center gap-2 text-sm">
                        <button
                          type="button"
                          onClick={aoConfirmarRemocao}
                          className="cursor-pointer rounded-lg bg-atencao px-2.5 py-1 font-semibold text-white"
                        >
                          Sim, remover
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmandoRemover(null)}
                          className="cursor-pointer font-semibold text-texto-suave underline"
                        >
                          Cancelar
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmandoRemover({ tipo: 'morte', id: m.id! })}
                        className="cursor-pointer text-sm font-semibold text-atencao underline"
                      >
                        Remover
                      </button>
                    )
                  )}
                </li>
              ))}
            </ul>
          </Cartao>
        )}

        {mudancas.length > 0 && (
          <Cartao>
            <p className="mb-2 text-lg font-semibold">Histórico de categoria</p>
            <ul className="flex flex-col gap-1">
              {mudancas.map((m) => (
                <li key={m.id} className="text-lg">
                  {m.data ?? 'sem data'}: {m.categoriaAnterior ?? '—'} → {m.categoriaNova}
                </li>
              ))}
            </ul>
          </Cartao>
        )}

        <Cartao className="lg:col-span-2">
          <CampoTexto
            rotulo="Observações"
            valor={observacoes}
            aoAlterar={setObservacoes}
            placeholder="Opcional"
          />
          <Botao variante="secundario" largura="auto" className="mt-3" onClick={aoSalvarObservacoes}>
            Salvar observações
          </Botao>
        </Cartao>
      </div>
    </PaginaBase>
  )
}
