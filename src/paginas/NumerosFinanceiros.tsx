import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Cabecalho } from '../componentes/Cabecalho'
import { PaginaBase } from '../componentes/PaginaBase'
import { AbasSecao } from '../componentes/AbasSecao'
import { Cartao } from '../componentes/Cartao'
import { CartaoIndicador } from '../componentes/CartaoIndicador'
import {
  obterIndicadoresEconomicos,
  type IndicadoresEconomicos,
} from '../repositorio/indicadoresEconomicos'
import {
  COMPORTAMENTOS_DESPESA,
  ROTULO_CATEGORIA_DESPESA,
  ROTULO_COMPORTAMENTO_DESPESA,
  formatarReais,
} from '../utilitarios/despesas'
import { ABAS_FINANCEIRO } from '../utilitarios/navegacao'
import type { CategoriaDespesa } from '../db'

const ANO_ATUAL = new Date().getFullYear()
const ANOS_DISPONIVEIS = Array.from({ length: 6 }, (_, i) => ANO_ATUAL - i)

export function NumerosFinanceiros() {
  const navigate = useNavigate()
  const [ano, setAno] = useState(ANO_ATUAL)
  const [dados, setDados] = useState<IndicadoresEconomicos | null>(null)

  useEffect(() => {
    setDados(null)
    obterIndicadoresEconomicos(ano).then(setDados)
  }, [ano])

  return (
    <PaginaBase>
      <Cabecalho titulo="Despesas e custos" />
      <AbasSecao abas={ABAS_FINANCEIRO} />

      <div className="mb-4 flex flex-wrap gap-2">
        {ANOS_DISPONIVEIS.map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => setAno(a)}
            className={`min-h-10 cursor-pointer rounded-lg border-2 px-3 text-base font-medium transition-colors ${
              ano === a
                ? 'border-verde bg-verde-claro text-verde-escuro'
                : 'border-borda bg-white text-texto hover:bg-marrom-claro'
            }`}
          >
            {a}
          </button>
        ))}
      </div>

      {!dados && <p className="text-lg text-texto-suave">Carregando…</p>}

      {dados && (
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4">
          <Cartao className="lg:col-span-2">
            <p className="mb-3 text-lg font-bold text-marrom-escuro">
              Resultado do ano ({dados.anoAtual})
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-fundo/60 p-4">
                <p className="text-sm font-medium text-texto-suave">Receita de bezerros</p>
                <p className="mt-1 whitespace-nowrap text-2xl font-bold text-verde-escuro">
                  {formatarReais(dados.receitaBezerros)}
                </p>
                <p className="mt-1 text-sm text-texto-suave">
                  {dados.totalBezerrosVendidos}{' '}
                  {dados.totalBezerrosVendidos === 1 ? 'bezerro vendido' : 'bezerros vendidos'}
                </p>
              </div>

              <div className="rounded-xl bg-fundo/60 p-4">
                <p className="text-sm font-medium text-texto-suave">Descarte de vacas / novilhas</p>
                <p className="mt-1 whitespace-nowrap text-2xl font-bold text-marrom-escuro">
                  {formatarReais(dados.receitaDescarteMatrizes)}
                </p>
                <p className="mt-1 text-sm text-texto-suave">
                  {dados.totalDescarteMatrizesVendidas}{' '}
                  {dados.totalDescarteMatrizesVendidas === 1 ? 'matriz vendida' : 'matrizes vendidas'}
                </p>
              </div>

              <div className="rounded-xl bg-fundo/60 p-4">
                <p className="text-sm font-medium text-texto-suave">Despesa pecuária</p>
                <p className="mt-1 whitespace-nowrap text-2xl font-bold text-marrom-escuro">
                  {formatarReais(dados.despesaPecuariaTotal)}
                </p>
                <p className="mt-1 text-sm text-texto-suave">
                  {dados.despesaNaoPecuariaTotal > 0
                    ? `+ ${formatarReais(dados.despesaNaoPecuariaTotal)} não pecuário`
                    : 'Sem não pecuário'}
                </p>
              </div>

              <div
                className={`rounded-xl border p-4 ${
                  dados.saldoTotal >= 0
                    ? 'border-verde/30 bg-verde-claro'
                    : 'border-atencao/30 bg-atencao-claro'
                }`}
              >
                <p className="text-sm font-medium text-texto-suave">Saldo total</p>
                <p
                  className={`mt-1 whitespace-nowrap text-2xl font-bold ${
                    dados.saldoTotal >= 0 ? 'text-verde-escuro' : 'text-atencao'
                  }`}
                >
                  {formatarReais(dados.saldoTotal)}
                </p>
                <p className="mt-1 text-sm text-texto-suave">Receita total − despesa pecuária</p>
              </div>
            </div>

            {dados.receitaOutrasVendas > 0 && (
              <p className="mt-3 text-sm text-texto-suave">
                Inclui também {formatarReais(dados.receitaOutrasVendas)} de outras vendas.
              </p>
            )}

            <p className="mt-3 border-t border-borda pt-3 text-base text-texto">
              <b>Saldo só da cria (bezerros − despesa pecuária):</b>{' '}
              <span
                className={`font-bold ${
                  dados.saldoApenasCria >= 0 ? 'text-verde-escuro' : 'text-atencao'
                }`}
              >
                {formatarReais(dados.saldoApenasCria)}
              </span>
              <span className="text-texto-suave">
                {' '}
                — separa o resultado recorrente dos bezerros do dinheiro gerado pela venda de vacas
                de descarte.
              </span>
            </p>
          </Cartao>

          <CartaoIndicador
            titulo={`Gasto pecuário em ${dados.anoAtual}`}
            valor={formatarReais(dados.despesaPecuariaTotal)}
            explicacao={
              dados.despesaNaoPecuariaTotal > 0
                ? `Não inclui ${formatarReais(dados.despesaNaoPecuariaTotal)} de despesas não pecuárias, lançadas à parte.`
                : 'Sem despesas não pecuárias lançadas neste ano.'
            }
          />

          <CartaoIndicador
            titulo="Custo por matriz"
            valor={dados.custoPorMatriz != null ? formatarReais(dados.custoPorMatriz) : 'não disponível'}
            explicacao={`Considerando ${dados.totalMatrizesAtivas} matrizes ativas no ano.`}
          />

          <CartaoIndicador
            titulo="Custo por bezerro vendido"
            valor={
              dados.custoPorBezerroVendido != null
                ? formatarReais(dados.custoPorBezerroVendido)
                : 'não disponível'
            }
            explicacao={`Considerando ${dados.totalBezerrosVendidos} bezerros vendidos no ano.`}
          />

          <Cartao>
            <p className="mb-2 text-base font-medium text-texto-suave">
              Custo por arroba vs. preço recebido
            </p>
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <span className="break-words text-2xl font-bold text-marrom-escuro">
                {dados.custoPorArroba != null ? formatarReais(dados.custoPorArroba) : 'não disponível'}
              </span>
              <span className="text-lg text-texto-suave">custo</span>
            </div>
            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3">
              <span className="break-words text-2xl font-bold text-verde-escuro">
                {dados.precoMedioRecebidoPorArroba != null
                  ? formatarReais(dados.precoMedioRecebidoPorArroba)
                  : 'não disponível'}
              </span>
              <span className="text-lg text-texto-suave">recebido</span>
            </div>
            <p className="mt-2 text-base text-texto-suave">
              Considerando {dados.totalArrobasVendidas.toFixed(1)} arrobas vendidas no ano.
            </p>
          </Cartao>

          {dados.avisoOutrosAlto && (
            <p className="rounded-xl bg-atencao-claro p-4 text-base text-atencao lg:col-span-2">
              {Math.round(dados.percentualOutros)}% do gasto está classificado como "Outros" — acima
              de 10%. Os números acima perdem confiabilidade enquanto isso não for detalhado em{' '}
              <button
                type="button"
                onClick={() => navigate(`/financeiro/lista?categoria=outros&ano=${dados.anoAtual}`)}
                className="cursor-pointer font-semibold underline"
              >
                Despesas lançadas
              </button>{' '}
              ou ajustado em{' '}
              <button
                type="button"
                onClick={() => navigate('/financeiro/itens')}
                className="cursor-pointer font-semibold underline"
              >
                Classificação de itens
              </button>
              .
            </p>
          )}

          <Cartao className="lg:col-span-2">
            <p className="mb-3 text-lg font-semibold">
              Gasto por tipo (Custeio, Estrutura e Investimento)
            </p>
            {dados.despesaPecuariaTotal <= 0 ? (
              <p className="text-base text-texto-suave">Nenhuma despesa pecuária lançada neste ano.</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {COMPORTAMENTOS_DESPESA.map((tipo) => {
                  const valor = dados.despesasPorComportamento[tipo]
                  const percentual = Math.round((valor / dados.despesaPecuariaTotal) * 100)
                  return (
                    <div key={tipo} className="rounded-xl bg-fundo/60 p-4">
                      <p className="text-sm font-medium text-texto-suave">
                        {ROTULO_COMPORTAMENTO_DESPESA[tipo]}
                      </p>
                      <p className="mt-1 whitespace-nowrap text-lg font-bold text-marrom-escuro">
                        {formatarReais(valor)}
                      </p>
                      <p className="mt-1 text-sm text-texto-suave">{percentual}% do gasto pecuário</p>
                    </div>
                  )
                })}
              </div>
            )}
          </Cartao>

          <Cartao className="lg:col-span-2">
            <p className="mb-3 text-lg font-semibold">Participação por categoria</p>
            {dados.participacaoPorCategoria.length === 0 ? (
              <p className="text-base text-texto-suave">Nenhuma despesa pecuária lançada neste ano.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {dados.participacaoPorCategoria.map((p) => (
                  <li key={p.categoria} className="flex items-center justify-between text-lg">
                    <span>{ROTULO_CATEGORIA_DESPESA[p.categoria as CategoriaDespesa]}</span>
                    <span className="text-texto-suave">
                      {Math.round(p.percentual)}% · {formatarReais(p.valor)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Cartao>
        </div>
      )}
    </PaginaBase>
  )
}
