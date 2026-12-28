import type { ButtonHTMLAttributes, ReactNode } from 'react'

interface BotaoProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
  variante?: 'primario' | 'secundario' | 'atencao' | 'neutro'
  largura?: 'cheia' | 'auto'
}

const estilosPorVariante: Record<string, string> = {
  primario: 'bg-marrom text-white hover:bg-marrom-escuro active:bg-marrom-escuro',
  secundario:
    'bg-white text-marrom border-2 border-marrom hover:bg-marrom-claro active:bg-marrom-claro',
  atencao: 'bg-atencao text-white hover:opacity-90 active:opacity-90',
  neutro: 'bg-marrom-claro text-texto hover:bg-dourado-claro active:opacity-90',
}

export function Botao({
  children,
  variante = 'primario',
  largura = 'cheia',
  className = '',
  ...props
}: BotaoProps) {
  const tamanho =
    largura === 'auto'
      ? 'min-h-12 w-auto rounded-xl px-5 py-2.5 text-lg'
      : 'min-h-16 w-full rounded-2xl px-6 py-4 text-xl'

  return (
    <button
      type="button"
      className={`cursor-pointer text-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${tamanho} ${estilosPorVariante[variante]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
