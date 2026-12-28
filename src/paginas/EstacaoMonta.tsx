import { useEffect, useState } from 'react'
import { Cabecalho } from '../componentes/Cabecalho'
import { PaginaBase } from '../componentes/PaginaBase'
import { AbasSecao } from '../componentes/AbasSecao'
import { Cartao } from '../componentes/Cartao'
import { CartaoIndicador } from '../componentes/CartaoIndicador'
import { obterResumoRebanho } from '../repositorio'
import { obterIndicadoresReprodutivos } from '../repositorio/indicadores'
import { ABAS_NUMEROS } from '../utilitarios/navegacao'

interface BaseGestao {
  matrizesAtivas: number
  matrizesComIntervalo: number
  bezerrosComPeso: number
  totalBezerrosAtivos: number
}

export function EstacaoMonta() {
  const [base, setBase] = useState<BaseGestao | null>(null)

  useEffect(() => {
    Promise.all([obterResumoRebanho(), obterIndicadoresReprodutivos()]).then(
      ([resumo, indicadores]) => {
        setBase({
          matrizesAtivas: resumo.vacasAtivas + resumo.novilhasAtivas,
          matrizesComIntervalo: indicadores.desempenhoMatrizes.filter(
            (d) => d.intervaloMedioEntrePartos != null,
          ).length,
          bezerrosComPeso: indicadores.bezerrosProjecao.filter(
            (b) => b.pesoUltimaPesagemKg != null,
          ).length,
          totalBezerrosAtivos: indicadores.bezerrosProjecao.length,
        })
      },
    )
  }, [])

  return (
    <PaginaBase>
      <Cabecalho titulo="Os números" />
      <AbasSecao abas={ABAS_NUMEROS} />

      <div className="flex flex-col gap-5">
        <Cartao className="border-2 border-borda bg-superficie">
          <span className="inline-block rounded-full bg-dourado-claro px-3 py-1 text-sm font-semibold text-marrom-escuro">
            Espaço reservado para o futuro
          </span>
          <h2 className="mt-3 text-2xl font-bold text-marrom-escuro">Estação de monta e IATF</h2>
          <p className="mt-2 text-lg text-texto">
            A inseminação artificial (IATF) ainda não está em uso. Este espaço fica separado para
            quando a gestão do dia a dia estiver firme e vocês decidirem começar — sem poluir as
            telas de lançamento de hoje.
          </p>
          <p className="mt-3 text-base text-texto-suave">
            <b>Vacinas e remédios:</b> todas as vacinas atuais de bezerros e vacas ficam lançadas
            em <b>Despesas e custos → Sanidade</b>, sem relação com reprodução ou IATF.
          </p>
        </Cartao>

        <Cartao>
          <h3 className="mb-3 text-xl font-bold text-marrom-escuro">Base atual da gestão</h3>
          <p className="mb-4 text-base text-texto-suave">
            Antes de ligar uma estação de monta, estes são os dados já organizados no programa:
          </p>
          {!base ? (
            <p className="text-lg text-texto-suave">Carregando…</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <CartaoIndicador
                titulo="Matrizes ativas"
                valor={String(base.matrizesAtivas)}
                explicacao="Vacas e novilhas cadastradas no rebanho."
              />
              <CartaoIndicador
                titulo="Com intervalo entre partos"
                valor={String(base.matrizesComIntervalo)}
                explicacao="Matrizes com 2 ou mais crias com data lançada."
              />
              <CartaoIndicador
                titulo="Bezerros machos pesados"
                valor={
                  base.totalBezerrosAtivos > 0
                    ? `${base.bezerrosComPeso} de ${base.totalBezerrosAtivos}`
                    : 'não disponível'
                }
                explicacao="Machos ativos com pelo menos uma pesagem registrada."
              />
            </div>
          )}
        </Cartao>
      </div>
    </PaginaBase>
  )
}
