import { format } from 'date-fns'
import { useNavigate } from 'react-router-dom'
import { Cartao } from './Cartao'
import { parseDataSegura } from '../utilitarios/datas'
import type { ItemHistoricoSessao } from '../utilitarios/navegacao'

interface HistoricoSessaoProps {
  itens: ItemHistoricoSessao[]
  titulo?: string
  textoVazio?: string
  aoDesfazerUltimo?: () => void
}

function formatarData(dataIso?: string): string | null {
  if (!dataIso) return null
  const data = parseDataSegura(dataIso)
  return data ? format(data, 'dd/MM/yyyy') : dataIso
}

export function HistoricoSessao({
  itens,
  titulo = 'Lançados agora',
  textoVazio = 'Assim que você salvar o primeiro lançamento, ele aparece aqui para conferência rápida.',
  aoDesfazerUltimo,
}: HistoricoSessaoProps) {
  const navigate = useNavigate()

  return (
    <Cartao className="lg:sticky lg:top-6">
      <h2 className="mb-3 text-xl font-bold text-marrom-escuro">
        {titulo} ({itens.length})
      </h2>

      {itens.length === 0 ? (
        <p className="text-base text-texto-suave">{textoVazio}</p>
      ) : (
        <ul className="divide-y divide-borda">
          {itens.map((item, indice) => {
            const dataTexto = formatarData(item.data)
            return (
              <li key={item.chave} className="py-3 first:pt-1 last:pb-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-marrom-escuro">{item.titulo}</p>
                    <p className="text-sm text-texto-suave">{item.detalhe}</p>
                  </div>
                  {dataTexto && (
                    <span className="shrink-0 text-sm text-texto-suave">{dataTexto}</span>
                  )}
                </div>

                {(item.rota || (indice === 0 && aoDesfazerUltimo)) && (
                  <div className="mt-2 flex flex-wrap gap-3">
                    {item.rota && (
                      <button
                        type="button"
                        onClick={() => navigate(item.rota!)}
                        className="cursor-pointer text-sm font-semibold text-verde-escuro underline"
                      >
                        Abrir ficha
                      </button>
                    )}
                    {indice === 0 && aoDesfazerUltimo && (
                      <button
                        type="button"
                        onClick={aoDesfazerUltimo}
                        className="cursor-pointer text-sm font-semibold text-atencao underline"
                      >
                        Desfazer último
                      </button>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Cartao>
  )
}
