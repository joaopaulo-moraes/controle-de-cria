import { useEffect, useState } from 'react'
import { check, type Update } from '@tauri-apps/plugin-updater'
import { relaunch } from '@tauri-apps/plugin-process'
import { estaNoDesktop } from '../desktop/ambiente'
import { salvarAgoraNoDisco } from '../db/sincronizacaoDisco'

type EstadoAtualizacao = 'inativo' | 'baixando' | 'instalando' | 'erro'

export function BarraAtualizacao() {
  const [atualizacao, setAtualizacao] = useState<Update | null>(null)
  const [dispensada, setDispensada] = useState(false)
  const [estado, setEstado] = useState<EstadoAtualizacao>('inativo')
  const [progressoPct, setProgressoPct] = useState<number | null>(null)
  const [mensagemErro, setMensagemErro] = useState<string | null>(null)

  useEffect(() => {
    if (!estaNoDesktop()) return
    let ativo = true

    const temporizador = window.setTimeout(async () => {
      try {
        const encontrada = await check()
        if (ativo && encontrada?.available) {
          setAtualizacao(encontrada)
        }
      } catch {
        // Sem internet ou GitHub indisponível: silêncio total, uso offline normal.
      }
    }, 2000)

    return () => {
      ativo = false
      window.clearTimeout(temporizador)
    }
  }, [])

  if (!estaNoDesktop() || !atualizacao || dispensada) return null

  async function aoAtualizarAgora() {
    if (!atualizacao || estado === 'baixando' || estado === 'instalando') return
    setEstado('baixando')
    setMensagemErro(null)
    setProgressoPct(0)

    try {
      await salvarAgoraNoDisco(true)

      let totalBytes = 0
      let baixadoBytes = 0
      await atualizacao.downloadAndInstall((evento) => {
        if (evento.event === 'Started') {
          totalBytes = evento.data.contentLength ?? 0
          setProgressoPct(0)
        } else if (evento.event === 'Progress') {
          baixadoBytes += evento.data.chunkLength
          if (totalBytes > 0) {
            setProgressoPct(Math.min(100, Math.round((baixadoBytes / totalBytes) * 100)))
          }
        } else if (evento.event === 'Finished') {
          setEstado('instalando')
          setProgressoPct(100)
        }
      })

      setEstado('instalando')
      await relaunch()
    } catch {
      setEstado('erro')
      setMensagemErro(
        'Não foi possível baixar a atualização agora. Verifique a internet e tente novamente — seus dados estão salvos.',
      )
    }
  }

  return (
    <div
      role="status"
      className="border-b-2 border-verde/30 bg-verde-claro px-4 py-3 text-verde-escuro md:px-8"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-base font-semibold">
            {estado === 'baixando'
              ? `Baixando atualização… ${progressoPct != null ? `${progressoPct}%` : ''}`
              : estado === 'instalando'
                ? 'Instalando e reiniciando o programa…'
                : `Nova versão disponível (v${atualizacao.version}) — seus dados em Documentos ficam intactos.`}
          </p>
          {estado === 'erro' && mensagemErro && (
            <p className="mt-1 text-sm text-atencao">{mensagemErro}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={aoAtualizarAgora}
            disabled={estado === 'baixando' || estado === 'instalando'}
            className="min-h-11 cursor-pointer rounded-xl bg-verde px-5 py-2 text-base font-semibold text-white transition-colors hover:bg-verde-escuro disabled:opacity-60"
          >
            {estado === 'baixando' || estado === 'instalando' ? 'Atualizando…' : 'Atualizar agora'}
          </button>
          {estado !== 'baixando' && estado !== 'instalando' && (
            <button
              type="button"
              onClick={() => setDispensada(true)}
              className="min-h-11 cursor-pointer rounded-xl border-2 border-borda bg-white px-4 py-2 text-base font-semibold text-texto hover:bg-marrom-claro"
            >
              Depois
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
