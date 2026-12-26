export class SoundBank {
  private streams = new Map<string, HTMLAudioElement>()
  private music: HTMLAudioElement | null = null
  private current = ''
  enabled = true

  constructor() {
    for (const name of ['jump', 'kick', 'bite', 'hit', 'eat', 'poop', 'grow', 'collect', 'hurt', 'checkpoint', 'goal']) {
      const stream = new Audio(`${import.meta.env.BASE_URL}assets/audio/${name}.webm`)
      stream.preload = 'none'
      this.streams.set(name, stream)
    }
    window.addEventListener('pointerdown', this.unlock, { passive: true })
    window.addEventListener('keydown', this.unlock, { passive: true })
  }

  private unlock = (): void => {
    if (this.music && this.enabled) void this.music.play().catch(() => undefined)
  }

  setMusic(name: string): void {
    if (this.current === name) return
    this.current = name
    this.music?.pause()
    this.music = new Audio(`${import.meta.env.BASE_URL}assets/audio/${name}.webm`)
    this.music.preload = 'none'
    this.music.loop = true
    this.music.volume = 0.30
    if (this.enabled) void this.music.play().catch(() => undefined)
  }

  playSfx(name: string, volume = -8, pitch = 1): void {
    if (!this.enabled) return
    const source = this.streams.get(name)
    if (!source) return
    source.currentTime = 0
    source.volume = Math.min(1, Math.pow(10, volume / 20))
    source.playbackRate = pitch
    void source.play().catch(() => undefined)
  }

  setEnabled(value: boolean): void {
    this.enabled = value
    this.music?.pause()
    if (!value) this.streams.forEach((stream) => stream.pause())
    else if (this.music) void this.music.play().catch(() => undefined)
  }

  dispose(): void {
    this.music?.pause()
    this.streams.forEach((stream) => stream.pause())
    window.removeEventListener('pointerdown', this.unlock)
    window.removeEventListener('keydown', this.unlock)
  }
}
