import { format } from 'date-fns'
import { db } from '../db'
import type {
  Animal,
  Categoria,
  Identificacao,
  Pesagem,
  Situacao,
  Sexo,
  Venda,
} from '../db'
import { kgParaArroba } from '../dominio/arroba'
import { obterUltimaPesagemValida } from '../dominio/ganhoPeso'
import { calcularIdadeEmMeses, IDADE_TRANSICAO_NOVILHA_MESES } from '../dominio/idade'
import {
  buscarAnimaisPorNumero,
  type AnimalComId,
  type ResultadoBusca,
} from '../dominio/identificacao'
import {
  contarResumoRebanho,
  type ItemRebanho,
  type ResumoRebanho,
} from '../dominio/rebanho'
import { formatarReais } from '../utilitarios/despesas'

/**
 * Único módulo de acesso a dados do aplicativo. Nenhuma tela deve importar
 * `db` diretamente — tudo passa por aqui, inclusive o controle do "desfazer
 * último lançamento".
 */

function agora(): number {
  return Date.now()
}

function novoId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${agora()}-${Math.random().toString(36).slice(2)}`
}

async function registrarUltimaAcao(
  tipo: string,
  payload: unknown,
  descricao: string,
) {
  await db.ultimaAcao.put({
    id: 1,
    tipo,
    payload: JSON.stringify(payload),
    descricao,
    timestamp: agora(),
  })
}

// ---------------------------------------------------------------------------
// Consulta
// ---------------------------------------------------------------------------

export async function listarAnimais(): Promise<AnimalComId[]> {
  const todos = await db.animais.toArray()
  return todos as AnimalComId[]
}

export async function obterAnimal(id: number): Promise<AnimalComId | undefined> {
  return (await db.animais.get(id)) as AnimalComId | undefined
}

export async function listarCriasDoAnimal(maeId: number): Promise<AnimalComId[]> {
  const crias = await db.animais.where('maeId').equals(maeId).toArray()
  return crias.sort((a, b) => (a.dataNascimento ?? '').localeCompare(b.dataNascimento ?? '')) as AnimalComId[]
}

export async function listarIdentificacoes(animalId: number): Promise<Identificacao[]> {
  const lista = await db.identificacoes.where('animalId').equals(animalId).toArray()
  return lista.sort((a, b) => (a.dataInicio ?? '').localeCompare(b.dataInicio ?? ''))
}

export async function identificacaoAtiva(animalId: number): Promise<Identificacao | undefined> {
  const lista = await listarIdentificacoes(animalId)
  return [...lista].reverse().find((i) => i.ativa) ?? lista[lista.length - 1]
}

export async function buscarPorNumero(termo: string): Promise<ResultadoBusca[]> {
  const [animais, identificacoes] = await Promise.all([
    listarAnimais(),
    db.identificacoes.toArray(),
  ])
  return buscarAnimaisPorNumero(termo, animais, identificacoes)
}

export async function listarPesagens(animalId: number) {
  const lista = await db.pesagens.where('animalId').equals(animalId).toArray()
  return lista.sort((a, b) => (a.data ?? '').localeCompare(b.data ?? ''))
}

export async function listarVendas(animalId: number) {
  return db.vendas.where('animalId').equals(animalId).toArray()
}

export async function listarMortes(animalId: number) {
  return db.mortes.where('animalId').equals(animalId).toArray()
}

export async function listarTodasPesagens() {
  return db.pesagens.toArray()
}

export async function listarTodasVendas() {
  return db.vendas.toArray()
}

export async function listarTodasMortes() {
  return db.mortes.toArray()
}

export async function listarMudancasCategoria(animalId: number) {
  return db.mudancasCategoria.where('animalId').equals(animalId).toArray()
}

export async function obterUltimaAcao() {
  return db.ultimaAcao.get(1)
}

export async function obterConfiguracoes() {
  return (await db.configuracoes.get(1)) ?? { id: 1 }
}

export async function salvarConfiguracoes(dados: Partial<{
  ultimoBackupEm: number
  valorReferenciaNovilhaPorCabeca: number
  prazoDiluicaoPadraoAnos: number
}>) {
  const atual = await obterConfiguracoes()
  await db.configuracoes.put({ ...atual, ...dados, id: 1 })
}

function extrairNumeroAtual(lista: Identificacao[]): string {
  const ordenada = [...lista].sort((a, b) => (a.dataInicio ?? '').localeCompare(b.dataInicio ?? ''))
  const atual = [...ordenada].reverse().find((i) => i.ativa) ?? ordenada[ordenada.length - 1]
  return atual?.numero.trim() ?? ''
}

export async function obterResumoRebanho(): Promise<ResumoRebanho> {
  const animais = await db.animais.toArray()
  return contarResumoRebanho(animais)
}

export async function listarRebanhoCompleto(hoje: Date = new Date()): Promise<ItemRebanho[]> {
  const [animais, identificacoes, pesagens] = await Promise.all([
    listarAnimais(),
    db.identificacoes.toArray(),
    db.pesagens.toArray(),
  ])

  const identificacoesPorAnimal = new Map<number, Identificacao[]>()
  for (const ident of identificacoes) {
    const lista = identificacoesPorAnimal.get(ident.animalId) ?? []
    lista.push(ident)
    identificacoesPorAnimal.set(ident.animalId, lista)
  }

  const pesagensPorAnimal = new Map<number, Pesagem[]>()
  for (const pesagem of pesagens) {
    const lista = pesagensPorAnimal.get(pesagem.animalId) ?? []
    lista.push(pesagem)
    pesagensPorAnimal.set(pesagem.animalId, lista)
  }

  const criasPorMae = new Map<number, number>()
  for (const animal of animais) {
    if (animal.maeId == null) continue
    criasPorMae.set(animal.maeId, (criasPorMae.get(animal.maeId) ?? 0) + 1)
  }

  return animais.map((animal) => {
    const idents = (identificacoesPorAnimal.get(animal.id) ?? []).sort((a, b) =>
      (a.dataInicio ?? '').localeCompare(b.dataInicio ?? ''),
    )
    const atual = [...idents].reverse().find((i) => i.ativa) ?? idents[idents.length - 1]
    const numero = atual?.numero.trim() ?? ''
    const anterioresSet = new Set<string>()
    for (const ident of idents) {
      const limpo = ident.numero.trim()
      if (limpo && limpo !== numero) anterioresSet.add(limpo)
    }
    const ultimaPesagem = obterUltimaPesagemValida(pesagensPorAnimal.get(animal.id) ?? [])

    return {
      id: animal.id,
      numero,
      numerosAnteriores: [...anterioresSet],
      categoria: animal.categoria,
      sexo: animal.sexo,
      situacao: animal.situacao,
      dataNascimento: animal.dataNascimento,
      anoNascimentoAproximado: animal.anoNascimentoAproximado,
      idadeEmMeses: calcularIdadeEmMeses(animal.dataNascimento, hoje),
      pesoUltimaPesagemKg: ultimaPesagem?.pesoKg ?? null,
      dataUltimaPesagem: ultimaPesagem?.data ?? null,
      totalCrias: criasPorMae.get(animal.id) ?? 0,
    }
  })
}

export interface LancamentoRecente {
  chave: string
  tipo: 'nascimento' | 'cadastro' | 'pesagem' | 'venda' | 'morte' | 'despesa'
  titulo: string
  detalhe: string
  data?: string
  criadoEm: number
  rota?: string
}

export async function listarUltimosLancamentos(limite = 6): Promise<LancamentoRecente[]> {
  const [animais, identificacoes, pesagens, vendas, mortes, despesas] = await Promise.all([
    listarAnimais(),
    db.identificacoes.toArray(),
    db.pesagens.toArray(),
    db.vendas.toArray(),
    db.mortes.toArray(),
    db.despesas.toArray(),
  ])

  const identificacoesPorAnimal = new Map<number, Identificacao[]>()
  for (const ident of identificacoes) {
    const lista = identificacoesPorAnimal.get(ident.animalId) ?? []
    lista.push(ident)
    identificacoesPorAnimal.set(ident.animalId, lista)
  }

  const numeroDe = (animalId: number) =>
    extrairNumeroAtual(identificacoesPorAnimal.get(animalId) ?? []) || '(sem número)'

  const itens: LancamentoRecente[] = []

  for (const animal of animais) {
    if (animal.origem === 'cadastro_inicial') continue
    const ehNascimento =
      animal.maeId != null || animal.categoria === 'bezerro' || animal.categoria === 'bezerra'
    const numero = numeroDe(animal.id)
    const sexoTexto = animal.sexo === 'M' ? 'macho' : animal.sexo === 'F' ? 'fêmea' : ''
    itens.push({
      chave: `animal-${animal.id}`,
      tipo: ehNascimento ? 'nascimento' : 'cadastro',
      titulo: ehNascimento ? `Nascimento · ${numero}` : `Cadastro · ${numero}`,
      detalhe: ehNascimento
        ? sexoTexto
          ? `Bezerro ${sexoTexto}`
          : 'Cria registrada'
        : animal.categoria
          ? `Categoria: ${animal.categoria}`
          : 'Animal cadastrado',
      data: animal.dataNascimento,
      criadoEm: animal.criadoEm,
      rota: `/animais/${animal.id}`,
    })
  }

  for (const pesagem of pesagens) {
    if (
      pesagem.observacoes === 'Pesagem de venda' ||
      pesagem.observacoes === 'Pesagem ao nascer'
    ) {
      continue
    }
    const numero = numeroDe(pesagem.animalId)
    itens.push({
      chave: `pesagem-${pesagem.id ?? pesagem.criadoEm}`,
      tipo: 'pesagem',
      titulo: `Pesagem · ${numero}`,
      detalhe: pesagem.pesoKg != null ? `${pesagem.pesoKg} kg` : 'Sem peso informado',
      data: pesagem.data,
      criadoEm: pesagem.criadoEm,
      rota: `/animais/${pesagem.animalId}`,
    })
  }

  const vendasPorLote = new Map<string, Venda[]>()
  for (const venda of vendas) {
    if (venda.loteId) {
      const grupo = vendasPorLote.get(venda.loteId) ?? []
      grupo.push(venda)
      vendasPorLote.set(venda.loteId, grupo)
      continue
    }
    const numero = numeroDe(venda.animalId)
    const detalhes: string[] = []
    if (venda.pesoKg != null) detalhes.push(`${venda.pesoKg} kg`)
    if (venda.valorTotal != null) detalhes.push(formatarReais(venda.valorTotal))
    itens.push({
      chave: `venda-${venda.id ?? venda.criadoEm}`,
      tipo: 'venda',
      titulo: `Venda · ${numero}`,
      detalhe: detalhes.length > 0 ? detalhes.join(' · ') : venda.comprador || 'Venda registrada',
      data: venda.data,
      criadoEm: venda.criadoEm,
      rota: `/animais/${venda.animalId}`,
    })
  }

  for (const [loteId, grupo] of vendasPorLote) {
    const primeira = grupo[0]
    const totalValor = grupo.reduce((soma, v) => soma + (v.valorTotal ?? 0), 0)
    const criadoEm = Math.max(...grupo.map((v) => v.criadoEm))
    const detalhes: string[] = []
    if (totalValor > 0) detalhes.push(formatarReais(totalValor))
    if (primeira.comprador) detalhes.push(primeira.comprador)
    itens.push({
      chave: `venda-lote-${loteId}`,
      tipo: 'venda',
      titulo: `Venda de ${grupo.length} animais`,
      detalhe: detalhes.length > 0 ? detalhes.join(' · ') : 'Venda em lote',
      data: primeira.data,
      criadoEm,
      rota: '/rebanho?filtro=saidas',
    })
  }

  for (const morte of mortes) {
    const numero = numeroDe(morte.animalId)
    itens.push({
      chave: `morte-${morte.id ?? morte.criadoEm}`,
      tipo: 'morte',
      titulo: `Morte · ${numero}`,
      detalhe: morte.causaProvavel || 'Causa não informada',
      data: morte.data,
      criadoEm: morte.criadoEm,
      rota: `/animais/${morte.animalId}`,
    })
  }

  for (const despesa of despesas) {
    itens.push({
      chave: `despesa-${despesa.id ?? despesa.criadoEm}`,
      tipo: 'despesa',
      titulo: `Despesa · ${despesa.nome}`,
      detalhe: despesa.valor != null ? formatarReais(despesa.valor) : 'Sem valor informado',
      data: despesa.data,
      criadoEm: despesa.criadoEm,
      rota: '/financeiro/numeros',
    })
  }

  return itens.sort((a, b) => b.criadoEm - a.criadoEm).slice(0, limite)
}

// ---------------------------------------------------------------------------
// Cadastro de animal avulso
// ---------------------------------------------------------------------------

export interface DadosCadastroAnimal {
  numero: string
  categoria?: Categoria
  sexo?: Sexo
  situacao?: Situacao
  dataNascimento?: string
  maeId?: number
  observacoes?: string
}

export async function cadastrarAnimal(dados: DadosCadastroAnimal): Promise<number> {
  return db.transaction('rw', db.animais, db.identificacoes, db.ultimaAcao, async () => {
    const timestamp = agora()
    const animalId = await db.animais.add({
      categoria: dados.categoria,
      sexo: dados.sexo,
      situacao: dados.situacao ?? 'ativo',
      dataNascimento: dados.dataNascimento,
      maeId: dados.maeId,
      observacoes: dados.observacoes,
      origem: 'lancamento',
      criadoEm: timestamp,
      atualizadoEm: timestamp,
    })

    const tipoIdentificacao =
      dados.categoria === 'novilha' || dados.categoria === 'vaca' || dados.categoria === 'touro'
        ? 'numero_proprio'
        : 'tatuagem'

    const identificacaoId = await db.identificacoes.add({
      animalId,
      numero: dados.numero.trim(),
      tipo: tipoIdentificacao,
      dataInicio: dados.dataNascimento,
      ativa: true,
      criadoEm: timestamp,
    })

    await registrarUltimaAcao(
      'cadastro_animal',
      { animalId, identificacaoId },
      `Cadastro do animal ${dados.numero.trim()}`,
    )

    return animalId
  })
}

// ---------------------------------------------------------------------------
// Nascimento
// ---------------------------------------------------------------------------

export interface DadosNascimento {
  numero?: string
  maeId?: number
  sexo?: Sexo
  data?: string
  pesoKg?: number
  observacoes?: string
}

export async function registrarNascimento(dados: DadosNascimento): Promise<number> {
  return db.transaction(
    'rw',
    db.animais,
    db.identificacoes,
    db.pesagens,
    db.ultimaAcao,
    async () => {
      const timestamp = agora()
      const numeroLimpo = dados.numero?.trim() ?? ''
      const categoria: Categoria | undefined =
        dados.sexo === 'M' ? 'bezerro' : dados.sexo === 'F' ? 'bezerra' : undefined

      const animalId = await db.animais.add({
        categoria,
        sexo: dados.sexo,
        situacao: 'ativo',
        dataNascimento: dados.data,
        maeId: dados.maeId,
        observacoes: dados.observacoes,
        origem: 'lancamento',
        criadoEm: timestamp,
        atualizadoEm: timestamp,
      })

      let identificacaoId: number | undefined
      if (numeroLimpo.length > 0) {
        identificacaoId = await db.identificacoes.add({
          animalId,
          numero: numeroLimpo,
          tipo: 'tatuagem',
          dataInicio: dados.data,
          ativa: true,
          criadoEm: timestamp,
        })
      }

      let pesagemId: number | undefined
      if (dados.pesoKg != null) {
        pesagemId = await db.pesagens.add({
          animalId,
          data: dados.data,
          pesoKg: dados.pesoKg,
          observacoes: 'Pesagem ao nascer',
          criadoEm: timestamp,
        })
      }

      const descricao = numeroLimpo
        ? `Nascimento do bezerro ${numeroLimpo}`
        : dados.sexo === 'F'
          ? 'Nascimento de bezerra sem tatuagem'
          : 'Nascimento de bezerro sem número'

      await registrarUltimaAcao(
        'nascimento',
        { animalId, identificacaoId, pesagemId },
        descricao,
      )

      return animalId
    },
  )
}

// ---------------------------------------------------------------------------
// Pesagem
// ---------------------------------------------------------------------------

export interface DadosPesagem {
  animalId: number
  data?: string
  pesoKg?: number
  observacoes?: string
}

export async function registrarPesagem(dados: DadosPesagem): Promise<number> {
  return db.transaction('rw', db.pesagens, db.ultimaAcao, async () => {
    const timestamp = agora()
    const pesagemId = await db.pesagens.add({
      animalId: dados.animalId,
      data: dados.data,
      pesoKg: dados.pesoKg,
      observacoes: dados.observacoes,
      criadoEm: timestamp,
    })

    await registrarUltimaAcao(
      'pesagem',
      { pesagemId },
      dados.pesoKg != null ? `Pesagem de ${dados.pesoKg} kg` : 'Pesagem',
    )

    return pesagemId
  })
}

// ---------------------------------------------------------------------------
// Venda
// ---------------------------------------------------------------------------

export interface ItemVenda {
  animalId: number
  pesoKg?: number
  arrobas?: number
  valorTotal?: number
}

export interface DadosVenda {
  data?: string
  comprador?: string
  precoPorArroba?: number
  observacoes?: string
  itens: ItemVenda[]
}

export async function registrarVenda(dados: DadosVenda): Promise<number[]> {
  return db.transaction('rw', db.vendas, db.animais, db.pesagens, db.ultimaAcao, async () => {
    const timestamp = agora()
    const loteId = dados.itens.length > 1 ? novoId() : undefined
    const vendaIds: number[] = []
    const pesagemIds: number[] = []
    const animaisAnteriores: { id: number; situacaoAnterior: Situacao }[] = []

    for (const item of dados.itens) {
      const animal = await db.animais.get(item.animalId)
      if (!animal) continue

      const arrobas = item.arrobas ?? (item.pesoKg != null ? kgParaArroba(item.pesoKg) : undefined)
      const valorTotal =
        item.valorTotal ??
        (arrobas != null && dados.precoPorArroba != null ? arrobas * dados.precoPorArroba : undefined)

      const vendaId = await db.vendas.add({
        loteId,
        animalId: item.animalId,
        data: dados.data,
        pesoKg: item.pesoKg,
        arrobas,
        precoPorArroba: dados.precoPorArroba,
        valorTotal,
        comprador: dados.comprador,
        observacoes: dados.observacoes,
        criadoEm: timestamp,
      })
      vendaIds.push(vendaId)

      // A pesagem de venda entra no histórico de peso do animal como
      // qualquer outra pesagem — é o que alimenta o ganho de peso e a
      // projeção dos 180kg.
      if (item.pesoKg != null) {
        const pesagemId = await db.pesagens.add({
          animalId: item.animalId,
          data: dados.data,
          pesoKg: item.pesoKg,
          observacoes: 'Pesagem de venda',
          criadoEm: timestamp,
        })
        pesagemIds.push(pesagemId)
      }

      animaisAnteriores.push({ id: item.animalId, situacaoAnterior: animal.situacao })
      await db.animais.update(item.animalId, { situacao: 'vendido', atualizadoEm: timestamp })
    }

    await registrarUltimaAcao(
      'venda',
      { vendaIds, pesagemIds, animaisAnteriores },
      vendaIds.length > 1 ? `Venda de ${vendaIds.length} animais` : 'Venda de 1 animal',
    )

    return vendaIds
  })
}

// ---------------------------------------------------------------------------
// Morte
// ---------------------------------------------------------------------------

export interface DadosMorte {
  animalId: number
  data?: string
  causaProvavel?: string
  observacoes?: string
}

export async function registrarMorte(dados: DadosMorte): Promise<number> {
  return db.transaction('rw', db.mortes, db.animais, db.ultimaAcao, async () => {
    const timestamp = agora()
    const animal = await db.animais.get(dados.animalId)
    const situacaoAnterior: Situacao = animal?.situacao ?? 'ativo'

    const morteId = await db.mortes.add({
      animalId: dados.animalId,
      data: dados.data,
      causaProvavel: dados.causaProvavel,
      observacoes: dados.observacoes,
      criadoEm: timestamp,
    })

    await db.animais.update(dados.animalId, { situacao: 'morto', atualizadoEm: timestamp })

    await registrarUltimaAcao(
      'morte',
      { morteId, animalId: dados.animalId, situacaoAnterior },
      'Morte registrada',
    )

    return morteId
  })
}

// ---------------------------------------------------------------------------
// Transição automática de categoria (bezerra → novilha aos 8 meses)
// ---------------------------------------------------------------------------

export interface TransicaoAutomatica {
  animalId: number
  numero: string
}

/**
 * A bezerra já nasce com o número definitivo dela (a tatuagem), então não
 * existe mais uma etapa manual de "virar novilha" — isso acontece sozinho
 * quando ela completa 8 meses. Como o app não tem servidor/cron, essa
 * verificação roda toda vez que a tela inicial é aberta.
 */
export async function aplicarTransicoesAutomaticasDeCategoria(
  hoje: Date = new Date(),
): Promise<TransicaoAutomatica[]> {
  return db.transaction('rw', db.animais, db.identificacoes, db.mudancasCategoria, async () => {
    const bezerras = await db.animais.where('categoria').equals('bezerra').toArray()
    const timestamp = agora()
    const transicoes: TransicaoAutomatica[] = []

    for (const bezerra of bezerras) {
      if (bezerra.id == null || bezerra.situacao !== 'ativo') continue

      const idadeMeses = calcularIdadeEmMeses(bezerra.dataNascimento, hoje)
      if (idadeMeses == null || idadeMeses < IDADE_TRANSICAO_NOVILHA_MESES) continue

      await db.mudancasCategoria.add({
        animalId: bezerra.id,
        categoriaAnterior: 'bezerra',
        categoriaNova: 'novilha',
        data: format(hoje, 'yyyy-MM-dd'),
        criadoEm: timestamp,
      })

      await db.animais.update(bezerra.id, { categoria: 'novilha', atualizadoEm: timestamp })

      const identificacao = await identificacaoAtiva(bezerra.id)
      transicoes.push({ animalId: bezerra.id, numero: identificacao?.numero ?? '?' })
    }

    return transicoes
  })
}

const IDADE_MINIMA_CORRECAO_HISTORICA_MESES = 12

/**
 * No cadastro inicial, uma cria lançada sem número quer dizer que ela não
 * ficou na fazenda (o campo é "Número, se ficou") — mas o cadastro inicial
 * não pergunta o destino, então ela ficava marcada como "ativo" pra sempre.
 * Aqui, todo bezerro macho antigo (mais de 12 meses) nessa situação é
 * corrigido pra "vendido" automaticamente — é o destino mais comum. Fêmeas e
 * casos mais recentes ficam de fora, pra corrigir na ficha do animal quando
 * for diferente (ex.: morte).
 */
export async function corrigirBezerrosHistoricosSemNumero(
  hoje: Date = new Date(),
): Promise<number> {
  return db.transaction('rw', db.animais, db.identificacoes, async () => {
    const [candidatos, identificacoes] = await Promise.all([
      db.animais.where('origem').equals('cadastro_inicial').toArray(),
      db.identificacoes.toArray(),
    ])
    const comIdentificacao = new Set(identificacoes.map((i) => i.animalId))
    const timestamp = agora()
    let corrigidos = 0

    for (const animal of candidatos) {
      if (animal.id == null || animal.situacao !== 'ativo') continue
      if (animal.sexo !== 'M') continue
      if (comIdentificacao.has(animal.id)) continue

      const idadeMeses = calcularIdadeEmMeses(animal.dataNascimento, hoje)
      if (idadeMeses == null || idadeMeses < IDADE_MINIMA_CORRECAO_HISTORICA_MESES) continue

      await db.animais.update(animal.id, { situacao: 'vendido', atualizadoEm: timestamp })
      corrigidos++
    }

    return corrigidos
  })
}

// ---------------------------------------------------------------------------
// Edição livre da ficha do animal (correção, não passa pelo desfazer)
// ---------------------------------------------------------------------------

export async function atualizarAnimal(id: number, alteracoes: Partial<Animal>): Promise<void> {
  await db.animais.update(id, { ...alteracoes, atualizadoEm: agora() })
}

export async function atualizarFichaAnimal(
  animalId: number,
  dados: {
    numero?: string
    categoria?: Categoria
    sexo?: Sexo
    dataNascimento?: string
    maeId?: number | null
  },
): Promise<void> {
  await db.transaction('rw', db.animais, db.identificacoes, async () => {
    const timestamp = agora()
    const alteracoes: Partial<Animal> = { atualizadoEm: timestamp }
    if ('categoria' in dados) alteracoes.categoria = dados.categoria
    if ('sexo' in dados) alteracoes.sexo = dados.sexo
    if ('dataNascimento' in dados) alteracoes.dataNascimento = dados.dataNascimento
    if ('maeId' in dados) alteracoes.maeId = dados.maeId === null ? undefined : dados.maeId

    await db.animais.update(animalId, alteracoes)

    const numeroLimpo = dados.numero?.trim()
    if (numeroLimpo) {
      const identificacoes = await db.identificacoes.where('animalId').equals(animalId).toArray()
      const ordenada = [...identificacoes].sort((a, b) =>
        (a.dataInicio ?? '').localeCompare(b.dataInicio ?? ''),
      )
      const ativa = [...ordenada].reverse().find((i) => i.ativa) ?? ordenada[ordenada.length - 1]
      if (ativa?.id != null) {
        await db.identificacoes.update(ativa.id, { numero: numeroLimpo })
      } else {
        const tipo =
          dados.categoria === 'novilha' || dados.categoria === 'vaca' || dados.categoria === 'touro'
            ? 'numero_proprio'
            : 'tatuagem'
        await db.identificacoes.add({
          animalId,
          numero: numeroLimpo,
          tipo,
          dataInicio: dados.dataNascimento,
          ativa: true,
          criadoEm: timestamp,
        })
      }
    }
  })
}

export async function removerPesagem(pesagemId: number): Promise<void> {
  await db.pesagens.delete(pesagemId)
}

export async function removerVenda(vendaId: number): Promise<void> {
  await db.transaction('rw', db.vendas, db.animais, async () => {
    const venda = await db.vendas.get(vendaId)
    if (!venda) return
    await db.vendas.delete(vendaId)

    const restantes = await db.vendas.where('animalId').equals(venda.animalId).count()
    const animal = await db.animais.get(venda.animalId)
    if (restantes === 0 && animal?.situacao === 'vendido') {
      await db.animais.update(venda.animalId, { situacao: 'ativo', atualizadoEm: agora() })
    }
  })
}

export async function removerMorte(morteId: number): Promise<void> {
  await db.transaction('rw', db.mortes, db.animais, async () => {
    const morte = await db.mortes.get(morteId)
    if (!morte) return
    await db.mortes.delete(morteId)

    const restantes = await db.mortes.where('animalId').equals(morte.animalId).count()
    const animal = await db.animais.get(morte.animalId)
    if (restantes === 0 && animal?.situacao === 'morto') {
      await db.animais.update(morte.animalId, { situacao: 'ativo', atualizadoEm: agora() })
    }
  })
}

// ---------------------------------------------------------------------------
// Desfazer último lançamento
// ---------------------------------------------------------------------------

export async function desfazerUltimoLancamento(): Promise<boolean> {
  const ultima = await db.ultimaAcao.get(1)
  if (!ultima) return false

  const payload = JSON.parse(ultima.payload) as Record<string, unknown>

  await db.transaction(
    'rw',
    [
      db.animais,
      db.identificacoes,
      db.pesagens,
      db.vendas,
      db.mortes,
      db.mudancasCategoria,
      db.despesas,
      db.ultimaAcao,
    ],
    async () => {
      switch (ultima.tipo) {
        case 'cadastro_animal': {
          const { animalId, identificacaoId } = payload as {
            animalId: number
            identificacaoId: number
          }
          await db.identificacoes.delete(identificacaoId)
          await db.animais.delete(animalId)
          break
        }
        case 'nascimento': {
          const { animalId, identificacaoId, pesagemId } = payload as {
            animalId: number
            identificacaoId?: number
            pesagemId?: number
          }
          if (identificacaoId != null) await db.identificacoes.delete(identificacaoId)
          if (pesagemId != null) await db.pesagens.delete(pesagemId)
          await db.animais.delete(animalId)
          break
        }
        case 'pesagem': {
          const { pesagemId } = payload as { pesagemId: number }
          await db.pesagens.delete(pesagemId)
          break
        }
        case 'venda': {
          const { vendaIds, pesagemIds, animaisAnteriores } = payload as {
            vendaIds: number[]
            pesagemIds?: number[]
            animaisAnteriores: { id: number; situacaoAnterior: Situacao }[]
          }
          await db.vendas.bulkDelete(vendaIds)
          if (pesagemIds?.length) await db.pesagens.bulkDelete(pesagemIds)
          for (const { id, situacaoAnterior } of animaisAnteriores) {
            await db.animais.update(id, { situacao: situacaoAnterior, atualizadoEm: agora() })
          }
          break
        }
        case 'morte': {
          const { morteId, animalId, situacaoAnterior } = payload as {
            morteId: number
            animalId: number
            situacaoAnterior: Situacao
          }
          await db.mortes.delete(morteId)
          await db.animais.update(animalId, { situacao: situacaoAnterior, atualizadoEm: agora() })
          break
        }
        case 'despesa': {
          const { despesaId } = payload as { despesaId: number }
          await db.despesas.delete(despesaId)
          break
        }
      }

      await db.ultimaAcao.delete(1)
    },
  )

  return true
}
