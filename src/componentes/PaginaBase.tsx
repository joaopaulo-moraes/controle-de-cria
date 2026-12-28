import type { ReactNode } from 'react'

export function PaginaBase({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-6 md:px-8 md:py-8">
      {children}
    </div>
  )
}
