import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Cabecalho } from '../componentes/Cabecalho'
import { PaginaBase } from '../componentes/PaginaBase'
import { AbasSecao } from '../componentes/AbasSecao'
import { Cartao } from '../componentes/Cartao'
import { obterIndicadoresReprodutivos } from '../repositorio/indicadores'
import { ordenarListaDescarte, type CandidatoDescarte } from '../dominio/listaDescarte'
import { formatarMesesEDias } from '../utilitarios/datas'
import { ABAS_NUMEROS } from '../utilitarios/navegacao'

interface CandidatoComNumero extends CandidatoDescarte {
  numero: string
}

export function ListaDescarte() {
  const navigate = useNavigate()
  const [candidatos, setCandidatos] = useState<CandidatoComNumero[] | null>(null)

  useEffect(() => {
    obterIndicadoresReprodutivos().then((dados) => {
      const lista: CandidatoComNumero[] = dados.desempenhoMatrizes.map((d) => ({
        matrizId: d.matrizId,
        numero: d.numero,
        intervaloMedioEntrePartos: d.intervaloMedioEntrePartos,
        anosConsecutivosSemParir: d.anosConsecutivosSemParir,
        diasMediosAte180kg: d.diasMediosAte180kg,
        temDadosSuficientes: d.temDadosSuficientes,
      }))
      setCandidatos(ordenarListaDescarte(lista) as CandidatoComNumero[])
    })
  }, [])

  return (
    <PaginaBase>
      <Cabecalho titulo="Os números" />
      <AbasSecao abas={ABAS_NUMEROS} />
      <p className="mb-6 text-lg text-texto-suave">
        Matrizes ordenadas da que rendeu pior para a que rendeu melhor, considerando o intervalo
        entre partos, anos seguidos sem parir e a velocidade para entregar um bezerro de 180kg. A
        decisão de descartar é sempre sua — isso é só um retrato do histórico.
      </p>

      {!candidatos && <p className="text-lg text-texto-suave">Carregando…</p>}

      {candidatos && candidatos.length === 0 && (
        <Cartao>
          <p className="text-lg text-texto-suave">Nenhuma matriz cadastrada ainda.</p>
        </Cartao>
      )}

      {candidatos && candidatos.length > 0 && (
        <Cartao>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-base">
              <thead>
                <tr className="border-b-2 border-borda text-texto-suave">
                  <th className="py-3 pr-3">#</th>
                  <th className="py-3 pr-4">Matriz</th>
                  <th className="py-3 pr-4">Intervalo entre partos</th>
                  <th className="py-3 pr-4">Anos sem parir</th>
                  <th className="py-3">Dias até 180kg</th>
                </tr>
              </thead>
              <tbody>
                {candidatos.map((c, indice) => (
                  <tr
                    key={c.matrizId}
                    onClick={() => navigate(`/animais/${c.matrizId}`)}
                    className="cursor-pointer border-b border-borda transition-colors last:border-0 hover:bg-verde-claro/60"
                  >
                    <td className="py-3 pr-3 text-texto-suave">{indice + 1}</td>
                    <td className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          navigate(`/animais/${c.matrizId}`)
                        }}
                        className="cursor-pointer font-bold text-marrom-escuro underline"
                      >
                        {c.numero || '(sem número)'}
                      </button>
                    </td>
                    {c.temDadosSuficientes ? (
                      <>
                        <td className="py-3 pr-4">
                          {c.intervaloMedioEntrePartos != null
                            ? formatarMesesEDias(c.intervaloMedioEntrePartos)
                            : 'não disponível'}
                        </td>
                        <td className="py-3 pr-4">
                          {c.anosConsecutivosSemParir > 0 ? c.anosConsecutivosSemParir : 'nenhum'}
                        </td>
                        <td className="py-3">
                          {c.diasMediosAte180kg != null
                            ? `${Math.round(c.diasMediosAte180kg)} dias`
                            : 'não disponível'}
                        </td>
                      </>
                    ) : (
                      <td colSpan={3} className="py-3 text-texto-suave">
                        Sem dados suficientes ainda
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Cartao>
      )}
    </PaginaBase>
  )
}
