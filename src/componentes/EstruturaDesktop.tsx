import { useEffect, useState, type ReactNode } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { obterConfiguracoes } from '../repositorio'
import { estaNoDesktop } from '../desktop/ambiente'
import { obterStatusDesktop } from '../desktop/armazenamento'
import { MarcaDaguaLogo } from './MarcaDaguaLogo'
import { BarraAtualizacao } from './BarraAtualizacao'

const QUINZE_DIAS_EM_MS = 15 * 24 * 60 * 60 * 1000

interface ItemMenu {
  rotulo: string
  para: string
  icone: ReactNode
  ativo: (pathname: string) => boolean
  mostrarAvisoBackup?: boolean
}

function IconeInicio() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5 shrink-0" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5Z" />
    </svg>
  )
}

function IconeRebanho() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5 shrink-0" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h10" />
    </svg>
  )
}

function IconeNascimento() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5 shrink-0" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
    </svg>
  )
}

function IconePesagem() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5 shrink-0" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 10a4 4 0 0 1 8 0M12 10l2-2" />
    </svg>
  )
}

function IconeVenda() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5 shrink-0" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v18M16.5 7.5c0-1.66-2-2.5-4.5-2.5S7.5 6.34 7.5 8s1.5 2.5 4.5 3 4.5 1.34 4.5 3-2 3-4.5 3-4.5-1-4.5-2.5" />
    </svg>
  )
}

function IconeMorte() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5 shrink-0" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6" />
    </svg>
  )
}

function IconeNumeros() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5 shrink-0" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 20V11M12 20V5M19 20v-7" />
    </svg>
  )
}

function IconeDespesas() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5 shrink-0" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 8h6M9 12h6M9 16h4" />
    </svg>
  )
}

function IconeBackup() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5 shrink-0" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 12.5 11.5 14.5 15 10" />
    </svg>
  )
}

const ITENS_PRINCIPAIS: ItemMenu[] = [
  {
    rotulo: 'Início',
    para: '/',
    icone: <IconeInicio />,
    ativo: (p) => p === '/',
  },
  {
    rotulo: 'Rebanho',
    para: '/rebanho',
    icone: <IconeRebanho />,
    ativo: (p) => p === '/rebanho' || p.startsWith('/animais'),
  },
]

const ITENS_LANCAR: ItemMenu[] = [
  {
    rotulo: 'Nasceu um bezerro',
    para: '/nascimento',
    icone: <IconeNascimento />,
    ativo: (p) => p === '/nascimento',
  },
  {
    rotulo: 'Pesar',
    para: '/pesagem',
    icone: <IconePesagem />,
    ativo: (p) => p === '/pesagem',
  },
  {
    rotulo: 'Vendeu',
    para: '/venda',
    icone: <IconeVenda />,
    ativo: (p) => p === '/venda',
  },
  {
    rotulo: 'Morreu',
    para: '/morte',
    icone: <IconeMorte />,
    ativo: (p) => p === '/morte',
  },
]

const ITENS_ACOMPANHAMENTO: ItemMenu[] = [
  {
    rotulo: 'Os números',
    para: '/numeros',
    icone: <IconeNumeros />,
    ativo: (p) =>
      p === '/numeros' ||
      p === '/numeros/detalhado' ||
      p === '/descarte' ||
      p === '/numeros/monta',
  },
  {
    rotulo: 'Despesas e custos',
    para: '/financeiro/numeros',
    icone: <IconeDespesas />,
    ativo: (p) => p.startsWith('/financeiro'),
  },
]

const ITEM_BACKUP: ItemMenu = {
  rotulo: 'Cópia de segurança',
  para: '/backup',
  icone: <IconeBackup />,
  ativo: (p) => p === '/backup' || p === '/cadastro-inicial',
  mostrarAvisoBackup: true,
}

const TODOS_ITENS_ESTREITO: ItemMenu[] = [
  ...ITENS_PRINCIPAIS,
  ...ITENS_LANCAR,
  ...ITENS_ACOMPANHAMENTO,
  ITEM_BACKUP,
]

export function EstruturaDesktop() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [backupPendente, setBackupPendente] = useState(false)

  useEffect(() => {
    let ativo = true
    async function conferirBackup() {
      const [config, statusDesktop] = await Promise.all([
        obterConfiguracoes(),
        estaNoDesktop() ? obterStatusDesktop().catch(() => null) : Promise.resolve(null),
      ])
      if (!ativo) return
      const ultimo = Math.max(
        config.ultimoBackupEm ?? 0,
        statusDesktop?.ultimoBackupAutomaticoEm ?? 0,
      )
      setBackupPendente(!ultimo || Date.now() - ultimo > QUINZE_DIAS_EM_MS)
    }
    conferirBackup()
    window.addEventListener('controle-de-cria:dados-alterados', conferirBackup)
    return () => {
      ativo = false
      window.removeEventListener('controle-de-cria:dados-alterados', conferirBackup)
    }
  }, [pathname])

  function renderizarBotaoLateral(item: ItemMenu) {
    const selecionado = item.ativo(pathname)
    return (
      <button
        key={item.para}
        type="button"
        onClick={() => navigate(item.para)}
        aria-current={selecionado ? 'page' : undefined}
        className={`flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2 text-left text-base font-semibold transition-colors ${
          selecionado
            ? 'bg-marrom text-white shadow-sm'
            : 'text-texto hover:bg-marrom-claro'
        }`}
      >
        {item.icone}
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block">{item.rotulo}</span>
          {item.mostrarAvisoBackup && backupPendente && (
            <span className="mt-1 inline-block rounded-full bg-atencao-claro px-2.5 py-0.5 text-xs font-semibold text-atencao">
              Fazer cópia
            </span>
          )}
        </span>
      </button>
    )
  }

  return (
    <div className="min-h-screen md:flex">
      <aside
        aria-label="Menu principal"
        className="hidden md:sticky md:top-0 md:z-20 md:flex md:h-screen md:w-72 md:shrink-0 md:flex-col md:overflow-y-auto md:border-r-2 md:border-borda md:bg-superficie"
      >
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex cursor-pointer items-center gap-3 border-b border-borda px-4 py-3 text-left transition-colors hover:bg-marrom-claro/50"
        >
          <img
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt="Fazenda São Lourenço"
            className="h-12 w-auto shrink-0"
          />
          <div className="min-w-0">
            <p className="text-lg font-bold leading-tight text-marrom-escuro">Controle de Cria</p>
            <p className="text-xs text-texto-suave">Fazenda São Lourenço</p>
          </div>
        </button>

        <nav className="flex flex-1 flex-col gap-3 p-2.5">
          <div className="flex flex-col gap-0.5">
            {ITENS_PRINCIPAIS.map(renderizarBotaoLateral)}
          </div>

          <div>
            <p className="mb-1 px-3 text-xs font-bold uppercase tracking-wide text-texto-suave">
              Lançar do caderno
            </p>
            <div className="flex flex-col gap-0.5">
              {ITENS_LANCAR.map(renderizarBotaoLateral)}
            </div>
          </div>

          <div>
            <p className="mb-1 px-3 text-xs font-bold uppercase tracking-wide text-texto-suave">
              Acompanhamento
            </p>
            <div className="flex flex-col gap-0.5">
              {ITENS_ACOMPANHAMENTO.map(renderizarBotaoLateral)}
            </div>
          </div>
        </nav>

        <div className="mt-auto border-t border-borda p-2.5">
          {renderizarBotaoLateral(ITEM_BACKUP)}
        </div>
      </aside>

      <header className="border-b-2 border-borda bg-superficie px-4 py-3 md:hidden">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mb-3 flex cursor-pointer items-center gap-3 text-left"
        >
          <img
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt="Fazenda São Lourenço"
            className="h-10 w-auto shrink-0"
          />
          <div>
            <p className="text-lg font-bold leading-tight text-marrom-escuro">Controle de Cria</p>
            <p className="text-xs text-texto-suave">Fazenda São Lourenço</p>
          </div>
        </button>
        <nav aria-label="Menu de navegação" className="flex flex-wrap gap-2">
          {TODOS_ITENS_ESTREITO.map((item) => {
            const selecionado = item.ativo(pathname)
            return (
              <button
                key={item.para}
                type="button"
                onClick={() => navigate(item.para)}
                aria-current={selecionado ? 'page' : undefined}
                className={`min-h-11 cursor-pointer rounded-xl border-2 px-3 py-1.5 text-sm font-semibold transition-colors ${
                  selecionado
                    ? 'border-marrom bg-marrom text-white'
                    : 'border-borda bg-white text-texto hover:bg-marrom-claro'
                }`}
              >
                {item.rotulo}
              </button>
            )
          })}
        </nav>
      </header>

      <main className="relative min-w-0 flex-1">
        <MarcaDaguaLogo />
        <BarraAtualizacao />
        <Outlet />
      </main>
    </div>
  )
}
