import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'

interface CabecalhoProps {
  titulo: string
  subtitulo?: string
  mostrarVoltar?: boolean
  acoes?: ReactNode
}

export function Cabecalho({
  titulo,
  subtitulo,
  mostrarVoltar = false,
  acoes,
}: CabecalhoProps) {
  const navigate = useNavigate()

  function voltar() {
    if (window.history.length > 1) {
      navigate(-1)
    } else {
      navigate('/')
    }
  }

  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-borda pb-4">
      <div className="flex flex-wrap items-center gap-4">
        {mostrarVoltar && (
          <button
            type="button"
            onClick={voltar}
            className="min-h-11 shrink-0 cursor-pointer rounded-xl border-2 border-borda bg-white px-4 py-2 text-base font-semibold text-texto transition-colors hover:bg-marrom-claro"
          >
            ← Voltar
          </button>
        )}
        <div>
          <h1 className="text-3xl font-bold text-marrom-escuro">{titulo}</h1>
          {subtitulo && <p className="mt-1 text-base text-texto-suave">{subtitulo}</p>}
        </div>
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </header>
  )
}
