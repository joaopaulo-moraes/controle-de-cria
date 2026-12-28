import { useLocation, useNavigate } from 'react-router-dom'
import type { AbaSecao } from '../utilitarios/navegacao'

export function AbasSecao({ abas }: { abas: AbaSecao[] }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()

  return (
    <nav aria-label="Abas da seção" className="mb-6 flex flex-wrap gap-2">
      {abas.map((aba) => {
        const ativa = pathname === aba.para
        return (
          <button
            key={aba.para}
            type="button"
            onClick={() => navigate(aba.para)}
            aria-current={ativa ? 'page' : undefined}
            className={`min-h-12 cursor-pointer rounded-xl border-2 px-5 py-2.5 text-lg font-semibold transition-colors ${
              ativa
                ? 'border-marrom bg-marrom text-white shadow-sm'
                : 'border-borda bg-white text-texto hover:bg-marrom-claro'
            }`}
          >
            {aba.rotulo}
          </button>
        )
      })}
    </nav>
  )
}
