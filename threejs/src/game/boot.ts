import { Game } from './game'
import type { LevelId } from './types'

declare global {
  interface Window {
    __gameProbe?: () => { x: number; y: number; z: number }
    __GAME_READY__?: boolean
    __rabbitGame?: Game
  }
}

let session: Game | null = null

export function startGame(canvas: HTMLCanvasElement): void {
  stopGame()
  const requested = Number(new URLSearchParams(window.location.search).get('level') ?? '1')
  const level = Math.min(4, Math.max(1, requested)) as LevelId
  session = new Game(canvas, level)
  window.__rabbitGame = session
  window.__gameProbe = () => ({ x: session!.player.x, y: session!.player.y, z: 0 })
}

export function stopGame(): void {
  session?.dispose()
  session = null
  delete window.__rabbitGame
  delete window.__gameProbe
}
