import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'

const base = process.env.GAME_URL ?? 'http://127.0.0.1:4173'
await mkdir('verification-meadow', { recursive: true })
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
page.on('pageerror', error => errors.push(error.message))
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
await page.goto(`${base}/?level=1`)
await page.waitForFunction(() => window.__GAME_READY__)
await page.keyboard.press('Space')
await page.waitForTimeout(250)
const result = await page.evaluate(async () => {
  const game = window.__rabbitGame
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
  const tap = code => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }))
    window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }))
  }
  const place = x => {
    const ground = game.groundParts.find(body => body.active && x >= body.left && x <= body.right)
    game.player.x = x
    game.player.y = ground?.top ?? 0
    game.player.onFloor = Boolean(ground)
    game.player.floor = ground ?? null
    game.player.sync()
  }
  game.restartLevel()
  place(14)
  game.interact()
  const grassFirst = game.grassStates.find(grass => grass.x === 14).eaten && !game.budStates[0].bloomed
  place(12.5)
  game.interact()
  const budSecond = game.budStates[0].bloomed
  const dust = game.enemies.find(enemy => enemy.kind === 'dust')
  place(54)
  dust.attackCooldown = 0
  dust.state = 'patrol'
  dust.update(0)
  const dustWarning = dust.state === 'inhale' && dust.timer > 0.50
  const dustDebug = { state: dust.state, timer: dust.timer, cooldown: dust.attackCooldown, x: dust.x, playerX: game.player.x }
  game.restartLevel()
  place(3)
  game.setTouchMove(1)
  await wait(150)
  const speedBeforeChew = game.player.vx
  const chewPressX = game.player.x
  tap('KeyJ')
  await wait(50)
  const chewKeepsSpeed = game.player.vx > 3.0 && game.player.vx >= speedBeforeChew * 0.7
  const chewStartX = game.player.x
  await wait(220)
  game.setTouchMove(0)
  const chewMoves = game.player.x > chewStartX + 0.2
  const movingEat = game.grassStates.find(grass => grass.x === 3).eaten
  const movingEatDebug = { chewPressX, interactionX: game.player.interactionX, action: game.player.action, actionTimer: game.player.actionTimer, attackPending: game.player.attackPending }
  await wait(500)
  place(5)
  const kickStartX = game.player.x
  tap('KeyK')
  game.setTouchMove(1)
  await wait(250)
  game.setTouchMove(0)
  const kickMoves = game.player.x > kickStartX + 0.1
  await wait(300)
  place(36.8)
  game.player.facing = 1
  const shell = game.enemies.find(enemy => enemy.kind === 'shell')
  shell.phasePause = 999
  shell.x = 39
  shell.visual.position.x = 39
  tap('KeyK')
  await wait(80)
  tap('KeyK')
  await wait(950)
  const doubleKick = shell.defeated
  place(16.7)
  game.player.fullness = 1
  game.player.facing = 1
  game.spawnPoop()
  await wait(550)
  const roots = game.nurseryStates[0].roots
  const rootsGrow = roots.visible && roots.scale.x > 0.95 && game.nurseryStates[0].platform.active
  const layout = game.level.checkpoints.at(-1) === 141.5 && !game.level.grass.includes(149) && game.level.nurseries[1].x === 29.8
  for (const spec of game.level.nurseries) {
    place(spec.x)
    game.player.fullness = 1
    game.player.facing = 1
    game.spawnPoop()
  }
  for (const bud of game.budStates) {
    place(bud.x)
    game.interact()
  }
  for (const clover of game.cloverStates) {
    game.player.x = clover.mesh.position.x
    game.player.y = clover.mesh.position.y - 0.7
    game.player.onFloor = true
    game.updateCollectibles()
  }
  const allNurseries = game.grownNurseries === 6
  const allBuds = game.openedBuds === 3
  const allClovers = game.clovers === 5
  return { grassFirst, budSecond, dustWarning, dustDebug, chewKeepsSpeed, chewMoves, movingEat, movingEatDebug, kickMoves, doubleKick, rootsGrow, layout, allNurseries, allBuds, allClovers }
})
await page.evaluate(() => {
  const game = window.__rabbitGame
  game.mode = 'paused'
  game.hud.message.style.display = 'none'
  game.hud.hint.style.display = 'none'
  game.camera.position.set(19, 4.8, 12)
  game.camera.lookAt(19, 1.5, 0)
})
await page.screenshot({ path: 'verification-meadow/bridge-roots.png' })
await page.evaluate(() => {
  const game = window.__rabbitGame
  game.camera.position.set(140, 4.8, 12)
  game.camera.lookAt(140, 1.5, 0)
})
await page.screenshot({ path: 'verification-meadow/ending.png' })
const failed = [...Object.entries(result), ...errors.map((error, index) => [`console-${index}`, false])].filter(([, passed]) => !passed)
console.log(JSON.stringify({ result, errors }, null, 2))
await browser.close()
if (failed.length) throw new Error(`Failed checks: ${failed.map(([name]) => name).join(', ')}`)
console.log('MEADOW SYSTEMS OK')
