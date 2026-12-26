import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'

const base = process.env.GAME_URL ?? 'http://127.0.0.1:4173'
await mkdir('verification-rain', { recursive: true })
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
page.on('pageerror', error => errors.push(error.message))
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
await page.goto(`${base}/?level=3`)
await page.waitForFunction(() => window.__GAME_READY__ && window.__rabbitGame?.mode === 'playing')
const rain = await page.evaluate(async () => {
  const game = window.__rabbitGame
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
  const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }))
  const place = x => {
    const ground = game.groundParts.find(body => body.active && x >= body.left && x <= body.right)
    game.player.x = x
    game.player.y = ground?.top ?? 0
    game.player.vx = 0
    game.player.vy = 0
    game.player.facing = 1
    game.player.onFloor = Boolean(ground)
    game.player.floor = ground ?? null
    game.player.sync()
  }
  const reset = () => {
    game.restartLevel()
    game.enemies.forEach(enemy => { enemy.phasePause = 999 })
  }
  const output = {}

  reset()
  place(3)
  key('keydown', 'KeyJ')
  key('keyup', 'KeyJ')
  for (let attempt = 0; attempt < 24 && game.player.fullness === 0; attempt++) await wait(50)
  output.shortTap = game.player.fullness === 1 && game.grassStates[0].eaten
  output.shortTapDebug = { fullness: game.player.fullness, eaten: game.grassStates[0].eaten, action: game.player.action, mode: game.mode, x: game.player.x, y: game.player.y, onFloor: game.player.onFloor }

  reset()
  place(76)
  key('keydown', 'KeyJ')
  await wait(1000)
  output.chargeHud = game.player.action === 'bite_charge' && game.hud.chargeMeter.classList.contains('ready') && game.hud.chargeMeter.style.display !== 'none'
  output.touchCharge = game.hud.touch.querySelector('[data-action="interact"]').style.getPropertyValue('--charge') === '100%'
  output.dandelionCharge = game.player.onFloor
  key('keyup', 'KeyJ')
  await wait(60)
  output.dash = game.player.action === 'bite_dash'

  reset()
  place(226.7)
  const boss = game.enemies.find(enemy => enemy.boss)
  await wait(80)
  output.bossBarFull = boss.healthBar.visible && boss.healthSegments.filter(segment => segment.visible).length === 3
  boss.receiveAttack('bite')
  await wait(60)
  output.bossBarDamaged = boss.hits === 1 && boss.healthSegments.filter(segment => segment.visible).length === 2
  output.bossShield = boss.shieldLabel.visible
  boss.hits = 2
  boss.invulnerability = 0
  boss.receiveAttack('bite')
  await wait(6500)
  output.rainClear = boss.defeated && game.rainCleared && !game.isStorm() && game.rainMeshes.every(drop => !drop.visible)

  const reed = game.scene.children.find(object => object.position.x === 5.8 && object.position.y === 0.08)
  const lily = game.scene.children.find(object => object.position.x === 6 && object.position.y === -0.06)
  const before = [reed?.position.x, lily?.position.x]
  game.camera.position.x = 25
  game.updateScenery()
  game.camera.position.x = 80
  game.updateScenery()
  output.fixedScenery = reed?.parent === game.scene && lily?.parent === game.scene && before[0] === reed.position.x && before[1] === lily.position.x
  output.layout = game.level.nurseries[3].platformX === 124.5 && !game.level.grass.includes(124)
  output.softShadow = game.sun.shadow.intensity === 0.62
  return output
})

await page.setViewportSize({ width: 390, height: 844 })
const threat = await page.evaluate(() => {
  const game = window.__rabbitGame
  game.restartLevel()
  game.player.x = 0
  game.camera.position.x = 0
  const enemy = game.enemies[0]
  enemy.x = 5
  enemy.state = 'windup'
  game.updateThreatIndicator()
  return {
    visible: game.hud.threatIndicator.style.display !== 'none',
    side: game.hud.threatIndicator.dataset.side,
  }
})
await page.screenshot({ path: 'verification-rain/mobile-threat.png' })

const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
mobile.on('pageerror', error => errors.push(error.message))
mobile.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
await mobile.goto(`${base}/?level=3`)
await mobile.waitForFunction(() => window.__GAME_READY__ && window.__rabbitGame?.mode === 'playing')
await mobile.waitForTimeout(250)
const interact = mobile.locator('[data-action="interact"]')
const bounds = await interact.boundingBox()
if (!bounds) throw new Error('Touch interact button is unavailable')
const x = bounds.x + bounds.width / 2
const y = bounds.y + bounds.height / 2
const cdp = await mobile.context().newCDPSession(mobile)
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
await mobile.waitForTimeout(700)
const charging = await mobile.evaluate(({ x, y }) => ({
  action: window.__rabbitGame.player.action,
  selection: document.getSelection()?.toString() ?? '',
  userSelect: getComputedStyle(document.querySelector('[data-action="interact"]')).userSelect,
  mode: window.__rabbitGame.mode,
  onFloor: window.__rabbitGame.player.onFloor,
  touchKeys: [...window.__rabbitGame.touchKeys],
  pending: { ...window.__rabbitGame.pending },
  hitElement: document.elementFromPoint(x, y)?.outerHTML ?? '',
}), { x, y })
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
await mobile.waitForTimeout(80)
const releasedAction = await mobile.evaluate(() => window.__rabbitGame.player.action)
const touchHold = charging.action === 'bite_charge' && charging.selection === '' && charging.userSelect === 'none' && releasedAction === 'bite_dash'
await mobile.close()

await page.goto(`${base}/?level=1`)
await page.waitForFunction(() => window.__GAME_READY__)
await page.keyboard.press('Space')
await page.waitForTimeout(250)
const shell = await page.evaluate(async () => {
  const game = window.__rabbitGame
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
  const enemy = game.enemies.find(candidate => candidate.kind === 'shell')
  enemy.phasePause = 999
  enemy.x = 39
  enemy.visual.position.x = 39
  game.player.x = 36.8
  const ground = game.groundParts.find(body => game.player.x >= body.left && game.player.x <= body.right)
  game.player.y = 0
  game.player.onFloor = true
  game.player.floor = ground
  game.player.facing = 1
  game.player.sync()
  game.camera.position.set(38, 4.8, 12)
  game.camera.lookAt(38, 1.5, 0)
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyK', bubbles: true }))
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyK', bubbles: true }))
  await wait(320)
  return { hits: enemy.hits, visible: enemy.healthBar.visible, remaining: enemy.healthSegments.filter(segment => segment.visible).length }
})
await page.screenshot({ path: 'verification-rain/shell-health.png' })
const failed = [
  ...Object.entries({ ...rain, threat: threat.visible && threat.side === 'right', touchHold, shell: shell.hits === 1 && shell.visible && shell.remaining === 1 }),
  ...errors.map((error, index) => [`console-${index}`, false]),
].filter(([, passed]) => !passed)
console.log(JSON.stringify({ rain, threat, touch: { ...charging, releasedAction, passed: touchHold }, shell, errors }, null, 2))
await browser.close()
if (failed.length) throw new Error(`Failed checks: ${failed.map(([name]) => name).join(', ')}`)
console.log('RAIN SYSTEMS OK')
