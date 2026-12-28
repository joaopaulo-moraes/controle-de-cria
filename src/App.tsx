import { useEffect, useState } from 'react'
import { ConfirmacaoProvider } from './componentes/ConfirmacaoContexto'
import { Splash } from './componentes/Splash'
import { Botao } from './componentes/Botao'
import { Rotas } from './rotas'
import { estaNoDesktop } from './desktop/ambiente'
import { inicializarArmazenamentoDesktop } from './db/sincronizacaoDisco'

const DURACAO_SPLASH_MS = 700

function App() {
  const noDesktop = estaNoDesktop()
  const [mostrarSplash, setMostrarSplash] = useState(true)
  const [pronto, setPronto] = useState(!noDesktop)
  const [erroCarga, setErroCarga] = useState<string | null>(null)
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    const temporizador = window.setTimeout(() => setMostrarSplash(false), DURACAO_SPLASH_MS)
    return () => window.clearTimeout(temporizador)
  }, [])

  useEffect(() => {
    if (!noDesktop) return
    let ativo = true
    setErroCarga(null)
    setPronto(false)

    inicializarArmazenamentoDesktop()
      .then(() => {
        if (ativo) setPronto(true)
      })
      .catch((erro: unknown) => {
        if (!ativo) return
        setErroCarga(
          erro instanceof Error
            ? erro.message
            : 'Não foi possível ler o arquivo de dados na pasta Documentos.',
        )
      })

    return () => {
      ativo = false
    }
  }, [noDesktop, tentativa])

  if (erroCarga) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-fundo p-6">
        <div className="w-full max-w-xl rounded-2xl border-2 border-atencao bg-white p-6">
          <h1 className="text-2xl font-bold text-marrom-escuro">
            Não consegui abrir os dados da fazenda
          </h1>
          <p className="mt-3 text-base text-texto">{erroCarga}</p>
          <p className="mt-2 text-base text-texto-suave">
            Nenhum arquivo foi apagado. Confira se a pasta Documentos está acessível e tente
            novamente.
          </p>
          <Botao className="mt-5" onClick={() => setTentativa((t) => t + 1)}>
            Tentar novamente
          </Botao>
        </div>
      </div>
    )
  }

  return (
    <ConfirmacaoProvider>
      {(mostrarSplash || !pronto) && <Splash />}
      {pronto && <Rotas />}
    </ConfirmacaoProvider>
  )
}

export default App
