/**
 * Indica se o aplicativo está rodando dentro do programa instalado no
 * computador (Tauri v2) em vez de uma aba comum do navegador.
 */
export function estaNoDesktop(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}
