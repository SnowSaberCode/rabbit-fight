import type { Game } from './game'

export class HUD {
  root: HTMLDivElement
  stats: HTMLDivElement
  objectives: HTMLDivElement
  message: HTMLDivElement
  region: HTMLDivElement
  hint: HTMLDivElement
  start: HTMLDivElement
  pause: HTMLDivElement
  result: HTMLDivElement
  defeat: HTMLDivElement
  quit: HTMLDivElement
  touch: HTMLDivElement
  continueButton: HTMLButtonElement
  private startButton!: HTMLButtonElement
  private loadingNote!: HTMLParagraphElement
  soundButton: HTMLButtonElement
  valleyButton: HTMLButtonElement
  frostButton: HTMLButtonElement
  rainButton: HTMLButtonElement
  moonReturnButton: HTMLButtonElement
  private chargeMeter: HTMLDivElement
  private chargeFill: HTMLDivElement
  private threatIndicator: HTMLDivElement
  private listeners: Array<() => void> = []

  constructor(public game: Game) {
    this.root = document.createElement('div')
    this.root.id = 'hud-root'
    this.stats = this.panel('hud-stats')
    this.objectives = this.panel('hud-objectives')
    this.message = this.panel('hud-message')
    this.region = this.panel('hud-region')
    this.hint = this.panel('hud-hint')
    this.message.style.display = 'none'
    this.region.style.display = 'none'
    this.hint.style.display = 'none'
    this.start = this.overlay('start-overlay')
    this.pause = this.overlay('pause-overlay')
    this.result = this.overlay('result-overlay')
    this.defeat = this.overlay('defeat-overlay')
    this.quit = this.overlay('quit-overlay')
    this.continueButton = document.createElement('button')
    this.soundButton = document.createElement('button')
    this.valleyButton = document.createElement('button')
    this.frostButton = document.createElement('button')
    this.rainButton = document.createElement('button')
    this.moonReturnButton = this.button('月光回返', () => this.game.tryMoonReturn())
    this.moonReturnButton.id = 'moon-return'
    this.moonReturnButton.style.display = 'none'
    this.root.append(this.moonReturnButton)
    this.buildStart()
    this.buildPause()
    this.touch = this.buildTouch()
    this.chargeMeter = document.createElement('div')
    this.chargeMeter.id = 'charge-meter'
    this.chargeMeter.style.display = 'none'
    this.chargeFill = document.createElement('div')
    this.chargeMeter.append(this.chargeFill)
    this.threatIndicator = document.createElement('div')
    this.threatIndicator.id = 'threat-indicator'
    this.threatIndicator.style.display = 'none'
    this.root.append(this.chargeMeter, this.threatIndicator)
    this.updateStats()
    this.updateObjectives()
    document.body.append(this.root)
  }

  private panel(id: string): HTMLDivElement {
    const element = document.createElement('div')
    element.id = id
    element.className = 'hud-panel'
    this.root.append(element)
    return element
  }

  private overlay(id: string): HTMLDivElement {
    const element = document.createElement('div')
    element.id = id
    element.className = 'menu-overlay'
    element.style.display = 'none'
    this.root.append(element)
    return element
  }

  private button(text: string, callback: () => void, primary = false): HTMLButtonElement {
    const button = document.createElement('button')
    button.textContent = text
    button.className = primary ? 'primary' : 'secondary'
    const listener = (event: Event) => {
      event.preventDefault()
      callback()
    }
    button.addEventListener('click', listener)
    this.listeners.push(() => button.removeEventListener('click', listener))
    return button
  }

  private buildStart(): void {
    const card = document.createElement('div')
    card.className = 'start-card'
    const preview = document.createElement('div')
    preview.className = 'start-preview'
    const previewImage = document.createElement('img')
    previewImage.src = `${import.meta.env.BASE_URL}assets/models/preview.webp`
    previewImage.alt = '萝小草'
    preview.append(previewImage)
    const content = document.createElement('div')
    content.className = 'start-content'
    const eyebrow = document.createElement('p')
    eyebrow.textContent = this.game.level.tagline
    const title = document.createElement('h1')
    title.textContent = '萝小草'
    const subtitle = document.createElement('h2')
    subtitle.textContent = this.game.level.title
    const description = document.createElement('p')
    description.textContent = this.game.level.description
    this.loadingNote = document.createElement('p')
    this.loadingNote.className = 'loading-note'
    this.loadingNote.setAttribute('role', 'status')
    this.startButton = this.button('正在准备草原…', () => this.game.startNewGame(), true)
    this.startButton.disabled = true
    this.continueButton = this.button('继续游戏 · Enter', () => this.game.continueGame(), true)
    this.continueButton.style.display = 'none'
    const quitButton = this.button('退出游戏', () => this.game.quitGame())
    content.append(eyebrow, title, subtitle, description, this.loadingNote, this.continueButton, this.startButton, quitButton)
    card.append(preview, content)
    this.start.append(card)
  }

  private buildPause(): void {
    const card = document.createElement('div')
    card.className = 'pause-card'
    const title = document.createElement('h2')
    title.textContent = '休息一下'
    const subtitle = document.createElement('p')
    subtitle.textContent = '萝小草在草原边等你回来'
    const resume = this.button('继续游戏', () => this.game.togglePause(), true)
    this.soundButton = this.button('', () => {
      this.game.soundEnabled = !this.game.soundEnabled
      this.game.savePreferences()
      this.updateSettings()
    })
    const motion = this.button('镜头反馈', () => {
      this.game.cameraFeedback = !this.game.cameraFeedback
      this.game.savePreferences()
    })
    const restart = this.button('重新开始', () => this.game.restartLevel())
    const main = this.button('返回主页面', () => this.game.returnToMainMenu())
    const level = this.button('第一关 · 珍珠草原', () => this.game.goToMeadow())
    this.valleyButton = this.button('', () => this.game.goToValley())
    this.frostButton = this.button('', () => this.game.goToFrost())
    this.rainButton = this.button('', () => this.game.goToRain())
    const note = document.createElement('p')
    note.textContent = 'Esc 继续游戏 · F11 切换全屏'
    card.append(title, subtitle, resume, this.soundButton, motion, restart, main, level, this.valleyButton, this.frostButton, this.rainButton, note)
    this.pause.append(card)
  }

  private buildTouch(): HTMLDivElement {
    const root = document.createElement('div')
    root.id = 'touch-controls'
    const preventMenu = (event: Event) => event.preventDefault()
    root.addEventListener('contextmenu', preventMenu)
    this.listeners.push(() => root.removeEventListener('contextmenu', preventMenu))
    const dial = document.createElement('div')
    dial.className = 'touch-dial'
    dial.setAttribute('aria-label', '移动转盘')
    const knob = document.createElement('div')
    knob.className = 'touch-dial-knob'
    dial.append(knob)
    let dialPointer: number | null = null
    const move = (event: PointerEvent) => {
      if (dialPointer !== event.pointerId) return
      event.preventDefault()
      const bounds = dial.getBoundingClientRect()
      const offset = Math.max(-42, Math.min(42, event.clientX - bounds.left - bounds.width / 2))
      knob.style.transform = `translateX(${offset}px)`
      this.game.setTouchMove(Math.abs(offset) < 8 ? 0 : offset / 42)
    }
    const down = (event: PointerEvent) => {
      event.preventDefault()
      dialPointer = event.pointerId
      dial.setPointerCapture(event.pointerId)
      move(event)
    }
    const up = (event: PointerEvent) => {
      if (dialPointer !== event.pointerId) return
      dialPointer = null
      knob.style.transform = ''
      this.game.setTouchMove(0)
    }
    dial.addEventListener('pointerdown', down)
    dial.addEventListener('pointermove', move)
    dial.addEventListener('pointerup', up)
    dial.addEventListener('pointercancel', up)
    this.listeners.push(() => {
      dial.removeEventListener('pointerdown', down)
      dial.removeEventListener('pointermove', move)
      dial.removeEventListener('pointerup', up)
      dial.removeEventListener('pointercancel', up)
    })
    const actions = document.createElement('div')
    actions.className = 'touch-actions'
    actions.append(
      this.touchButton('吃草', 'interact'),
      this.touchButton('后踢', 'kick'),
      this.touchButton('跳跃', 'jump'),
      this.touchButton('施肥\n下踢', 'poop'),
      this.touchButton('Ⅱ', 'pause'),
    )
    root.append(dial, actions)
    this.root.append(root)
    return root
  }

  private touchButton(text: string, action: string): HTMLButtonElement {
    const button = document.createElement('button')
    button.textContent = text
    button.dataset.action = action
    const down = (event: PointerEvent) => {
      event.preventDefault()
      this.game.setTouchAction(action, true)
    }
    const up = (event: PointerEvent) => {
      event.preventDefault()
      this.game.setTouchAction(action, false)
    }
    button.addEventListener('pointerdown', down)
    button.addEventListener('pointerup', up)
    button.addEventListener('pointercancel', up)
    button.addEventListener('pointerleave', up)
    this.listeners.push(() => {
      button.removeEventListener('pointerdown', down)
      button.removeEventListener('pointerup', up)
      button.removeEventListener('pointercancel', up)
      button.removeEventListener('pointerleave', up)
    })
    return button
  }

  updateStats(): void {
    const airJump = this.game.doubleJumpUnlocked && this.game.level.id > 1 ? `<span class="air-jump">${this.game.player.airJumpsUsed ? '◇' : '◆'} 月影</span>` : ''
    const bite = this.game.biteUnlocked && this.game.level.id > 2 ? '<span class="bite-skill">◆ 冲咬</span>' : ''
    this.stats.innerHTML = `<strong>萝小草</strong><span class="health">${'♥'.repeat(this.game.player.health)}${'♡'.repeat(Math.max(0, 3 - this.game.player.health))}</span><br><span>饱饱 ${'●'.repeat(this.game.player.fullness)}${'○'.repeat(Math.max(0, 3 - this.game.player.fullness))}${airJump}${bite}</span>`
    const interactButton = this.touch.querySelector<HTMLButtonElement>('[data-action="interact"]')
    if (interactButton) interactButton.textContent = this.game.biteUnlocked && this.game.level.id > 2 ? '吃草\n蓄力咬' : '吃草'
  }

  updateObjectives(): void {
    if (this.game.level.id === 2) {
      const nextX = this.game.nextMoonBudX()
      const direction = nextX === null ? '花径已点亮' : `${nextX < this.game.player.x ? '←' : '→'} ${Math.max(0, Math.round(Math.abs(nextX - this.game.player.x)))}m`
      this.objectives.innerHTML = `<span class="objective-moon">月华花 ${this.game.openedBuds} / 5 · ${direction}</span><span class="objective-secondary">✿ ${this.game.clovers} / 5　苗圃 ${this.game.grownNurseries} / ${this.game.level.nurseries.length}</span>`
      return
    }
    if (this.game.level.id === 3) {
      const phase = this.game.rainTime % 10
      const weather = this.game.rainCleared ? '放晴' : phase >= 6 ? '暴雨' : phase >= 5 ? '将雨' : '雨歇'
      this.objectives.innerHTML = `<span class="rain-status">${weather}</span><span class="objective-secondary">✿ ${this.game.clovers} / 5　苗圃 ${this.game.grownNurseries} / ${this.game.level.nurseries.length}</span>`
      return
    }
    this.objectives.innerHTML = `✿ ${this.game.clovers} / 5　🌱 ${this.game.grownNurseries} / ${this.game.level.nurseries.length}`
  }

  updateSettings(): void {
    this.soundButton.textContent = this.game.soundEnabled ? '声音：开启' : '声音：关闭'
    const levels = [
      { button: this.valleyButton, unlocked: this.game.valleyUnlocked, title: '第二关 · 月蚀荆棘林', requirement: '完成第一关解锁' },
      { button: this.frostButton, unlocked: this.game.frostUnlocked, title: '第三关 · 雨啸泽国', requirement: '完成第二关解锁' },
      { button: this.rainButton, unlocked: this.game.rainUnlocked, title: '第四关 · 霜星洞窟', requirement: '完成第三关解锁' },
    ]
    levels.forEach(({ button, unlocked, title, requirement }) => {
      button.textContent = unlocked ? title : `${title} · 未解锁`
      button.title = unlocked ? '' : requirement
      button.disabled = !unlocked
    })
  }

  showMessage(text: string, duration = 2.2): void {
    this.message.textContent = text
    this.message.style.display = ''
    this.game.messageTimer = duration
  }

  updateCharge(value: number, visible: boolean): void {
    const progress = Math.max(0, Math.min(1, value))
    this.chargeMeter.style.display = visible ? '' : 'none'
    this.chargeFill.style.transform = `scaleX(${progress})`
    this.chargeMeter.classList.toggle('ready', progress >= 1)
    const button = this.touch.querySelector<HTMLButtonElement>('[data-action="interact"]')
    if (!button) return
    button.style.setProperty('--charge', `${Math.round(progress * 100)}%`)
    button.classList.toggle('charging', visible)
  }

  updateThreat(direction: -1 | 0 | 1): void {
    this.threatIndicator.style.display = direction === 0 ? 'none' : ''
    if (direction === 0) return
    this.threatIndicator.textContent = direction < 0 ? '← 来袭' : '来袭 →'
    this.threatIndicator.dataset.side = direction < 0 ? 'left' : 'right'
  }

  setMoonReturn(visible: boolean): void {
    this.moonReturnButton.style.display = visible ? '' : 'none'
  }

  showRegion(name: string, goal: string): void {
    this.region.innerHTML = `<strong>${name}</strong><span>${goal}</span>`
    this.region.style.display = ''
    this.game.regionTimer = 3.4
  }

  showHint(text: string): void {
    this.hint.textContent = text
    this.hint.style.display = text ? '' : 'none'
  }

  hideOverlays(): void {
    this.start.style.display = 'none'
    this.pause.style.display = 'none'
    this.result.style.display = 'none'
    this.defeat.style.display = 'none'
    this.quit.style.display = 'none'
  }

  showQuit(): void {
    this.hideOverlays()
    const card = document.createElement('div')
    card.className = 'pause-card'
    const title = document.createElement('h2')
    title.textContent = '游戏已退出'
    const note = document.createElement('p')
    note.textContent = '萝小草在草原边等你回来。'
    const back = this.button('返回开始页', () => this.showStart(this.game.sessionStarted), true)
    card.append(title, note, back)
    this.quit.replaceChildren(card)
    this.quit.style.display = ''
  }

  setLoading(loading: boolean): void {
    this.startButton.disabled = loading
    this.startButton.textContent = loading ? '正在准备草原…' : '开始游戏 · Enter'
    this.loadingNote.textContent = loading ? '第一次需要下载兔子模型，请稍候…' : ''
    this.loadingNote.style.display = loading ? '' : 'none'
  }

  showLoadingError(): void {
    this.startButton.disabled = true
    this.startButton.textContent = '加载未完成'
    this.loadingNote.textContent = '兔子模型加载失败，请检查网络后刷新重试。'
    this.loadingNote.style.display = ''
  }

  showStart(continueAvailable: boolean): void {
    this.hideOverlays()
    this.continueButton.style.display = continueAvailable ? '' : 'none'
    this.start.style.display = ''
  }

  showPause(): void {
    this.updateSettings()
    this.pause.style.display = ''
  }

  showResult(): void {
    const card = document.createElement('div')
    card.className = 'result-card'
    const title = document.createElement('h2')
    const allComplete = this.game.clovers === 5 && this.game.grownNurseries === this.game.level.nurseries.length && this.game.openedBuds === this.game.level.budTotal
    title.textContent = allComplete && this.game.level.id === 1 ? '草原全收集！' : '雨铃响啦！'
    const subtitle = document.createElement('p')
    subtitle.textContent = this.game.level.resultSubtitle
    const stats = document.createElement('div')
    stats.className = 'result-badges'
    const badges = [
      { label: '三叶草', value: this.game.clovers, total: 5 },
      { label: '苗圃', value: this.game.grownNurseries, total: this.game.level.nurseries.length },
      { label: '花苞', value: this.game.openedBuds, total: this.game.level.budTotal },
    ]
    badges.forEach(({ label, value, total }) => {
      const badge = document.createElement('span')
      badge.className = value === total ? 'complete' : ''
      badge.textContent = `${value === total ? '✓ ' : ''}${label} ${value} / ${total}`
      stats.append(badge)
    })
    const next = this.button(this.game.level.id === 1 ? '进入第二关' : this.game.level.id === 2 ? '进入第三关' : this.game.level.id === 3 ? '进入第四关' : '再玩一次', () => this.game.resultAction(), true)
    const restart = this.button('重玩本关', () => this.game.restartLevel())
    card.append(title, subtitle, stats, next, restart)
    this.result.replaceChildren(card)
    this.result.style.display = ''
  }

  showGemReward(): void {
    const card = document.createElement('div')
    card.className = 'result-card gem-card'
    const icon = document.createElement('div')
    icon.className = 'gem-icon'
    const title = document.createElement('h2')
    title.textContent = '获得月露宝石'
    const skill = document.createElement('h3')
    skill.textContent = '月影二跃'
    const note = document.createElement('p')
    note.textContent = '在空中再按一次跳跃，就能再次跃起。之后的关卡都可以使用。'
    const next = this.button('镶嵌宝石，进入第二关', () => this.game.resultAction(), true)
    const restart = this.button('先留在这里 · 重玩第一关', () => this.game.restartLevel())
    card.append(icon, title, skill, note, next, restart)
    this.result.replaceChildren(card)
    this.result.style.display = ''
  }

  showBiteReward(): void {
    const card = document.createElement('div')
    card.className = 'result-card gem-card'
    const icon = document.createElement('div')
    icon.className = 'gem-icon'
    const title = document.createElement('h2')
    title.textContent = '获得雨牙宝石'
    const skill = document.createElement('h3')
    skill.textContent = '蓄力冲咬'
    const note = document.createElement('p')
    note.textContent = '第三关起，按住 J 蓄力，松开向前冲咬；手机按住「吃草」按钮即可。短按仍用来吃草。'
    const next = this.button('镶嵌宝石，进入雨啸泽国', () => this.game.resultAction(), true)
    const restart = this.button('先留在这里 · 重玩第二关', () => this.game.restartLevel())
    card.append(icon, title, skill, note, next, restart)
    this.result.replaceChildren(card)
    this.result.style.display = ''
  }

  showDefeat(): void {
    const card = document.createElement('div')
    card.className = 'defeat-card'
    const title = document.createElement('h2')
    title.textContent = '萝小草累趴啦……'
    const note = document.createElement('p')
    note.textContent = '三叶草、花苞和已唤醒的苗圃都会保留'
    const continueButton = this.button('从检查点继续', () => this.game.continueFromRest(), true)
    const restart = this.button('重新开始本关', () => this.game.restartLevel())
    card.append(title, note, continueButton, restart)
    this.defeat.replaceChildren(card)
    this.defeat.style.display = ''
  }

  dispose(): void {
    this.listeners.forEach((off) => off())
    this.root.remove()
  }
}
