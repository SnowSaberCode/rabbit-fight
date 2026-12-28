import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'

const level = Math.max(1, Math.min(4, Number(process.argv[2] ?? 1)))
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
await page.goto(`http://127.0.0.1:4173/?level=${level}`)
await page.waitForFunction(() => window.__GAME_READY__)
await page.keyboard.press('Enter')
const timeout = Number(process.env.PLAYTEST_TIMEOUT ?? 90000)
const result = await page.evaluate(async (timeout) => {
  const game = window.__rabbitGame
  if (game.level.id > 1) game.doubleJumpUnlocked = true
  const press = (code) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }))
    window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }))
  }
  const bite = () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ', bubbles: true }))
    window.setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyJ', bubbles: true })), 340)
  }
  let bites = 0
  let lastKick = 0
  let lastAction = 0
  let lastJump = 0
  let combatFacing = 1
  let combatUntil = 0
  const shouldBite = (enemy) => game.level.id > 2 && Math.abs(enemy.x - game.player.x) > 2.2 && (enemy.kind === 'firefly' || (enemy.boss && enemy.hits < 1))
  let jumps = 0
  const start = performance.now()
  const trail = []
  while (performance.now() - start < timeout && game.mode === 'playing') {
    const now = performance.now()
    const x = game.player.x
    const grass = game.player.onFloor && game.grassStates.find((state) => !state.eaten && Math.abs(state.x - x) < 1.1 && Math.abs(state.y - game.player.y) < 1.4)
    const bud = game.player.onFloor && game.budStates.find((state) => !state.bloomed && Math.abs(state.x - x) < 1.4 && Math.abs(game.budHeight(state.x) - game.player.y) < 1.65)
    const nursery = game.player.onFloor && game.level.nurseries.find((spec, index) => !game.nurseryStates[index].fertilized && Math.abs(spec.x - x) < 2.2)
    const lightningDanger = game.strikes.some((strike) => Math.abs(strike.x - x) < 1.25) || game.icicles.some((icicle) => icicle.state === 'warning' && Math.abs(icicle.x - x) < 1.25)
    const dashDanger = game.enemies.some((enemy) => !enemy.defeated && enemy.kind === 'firefly' && (enemy.state === 'windup' || enemy.state === 'charge') && Math.abs(enemy.x - x) < 3.0)
    const waveDanger = game.waves.some((wave) => !wave.elevated && Math.abs(wave.x - x) < 1.4)
    const phaseExpiring = game.player.floor?.phase && (game.time + game.player.floor.phase.offset) % game.player.floor.phase.period > game.player.floor.phase.duration - 0.75
    const jumpDanger = lightningDanger || dashDanger || waveDanger || phaseExpiring
    const phaseWait = game.player.onFloor && game.phasePlatforms.some((platform) => !platform.active && platform.left > x && platform.left < x + 3.5 && Math.abs(platform.top - game.player.y) < 1.0)
    const phaseBrake = !game.player.onFloor && game.phasePlatforms.some((platform) => platform.active && Math.abs(platform.baseX - x) < 0.45 && game.player.y >= platform.top)
    const livingBoss = game.enemies.find((enemy) => enemy.boss && !enemy.defeated)
    const nextMoonBud = game.level.id === 2 && game.budStates.find((state) => !state.bloomed)
    const mustReturn = false
    const waiting = !mustReturn && !jumpDanger && !phaseWait && (phaseBrake || Boolean(grass || bud || (nursery && game.player.fullness > 0)))
    const huntingBoss = livingBoss && x > (game.level.id === 3 ? 198 : 205)
    const bossDirection = huntingBoss && Math.abs(livingBoss.x - x) > 1.55 ? Math.sign(livingBoss.x - x) : 0
    const combatEnemy = game.enemies.find((enemy) => !enemy.defeated && Math.abs(enemy.x - x) < (shouldBite(enemy) ? 4.1 : 2.55) && Math.abs(enemy.y - game.player.y) < 1.65)
    const moveDirection = combatEnemy ? (Math.sign(combatEnemy.x - x) || 1) : (mustReturn ? -1 : (huntingBoss ? bossDirection : 1))
    if (combatEnemy) {
      if (now > combatUntil) {
        combatFacing = Math.sign(combatEnemy.x - x) || 1
        combatUntil = now + 450
      }
      game.player.facing = combatFacing
      game.setTouchAction('right', false)
      game.setTouchAction('left', false)
    } else {
      game.setTouchAction('right', moveDirection > 0 && !waiting)
      game.setTouchAction('left', moveDirection < 0 && !waiting)
    }
    if (!mustReturn && (grass || bud) && now - lastAction > 800) {
      press('KeyJ')
      lastAction = now
    } else if (!mustReturn && nursery && game.player.fullness > 0 && now - lastAction > 700) {
      press('KeyS')
      lastAction = now
    }
    if (combatEnemy && Math.abs(combatEnemy.x - x) < (shouldBite(combatEnemy) ? 4.1 : 2.55) && now - lastKick > 650) {
      const useBite = shouldBite(combatEnemy)
      if (useBite) {
        bite()
        bites++
        lastKick = now + 500
      } else {
        press('KeyK')
        lastKick = now
      }
    }
    const obstacle = game.platforms.some((platform) => platform.active && platform.left > x && platform.left < x + 0.65 && platform.top > game.player.y + 0.2 && platform.bottom < game.player.y + 1.4)
    const gap = game.player.onFloor && !game.platforms.some((platform) => platform.active && x + 0.65 > platform.left && x + 0.65 < platform.right && Math.abs(platform.top - game.player.y) < 0.25)
    const nextJumpTarget = game.platforms.filter((platform) => platform.active && platform.left > x - 0.2).sort((a, b) => a.left - b.left)[0]
    const doubleJumpNeeded = nextJumpTarget && Math.abs(nextJumpTarget.left - x) < 4.5 && game.player.y < nextJumpTarget.top + 0.1 && (!game.player.floor || nextJumpTarget.top - game.player.floor.top > 1.7)
    if (game.level.id > 1 && doubleJumpNeeded && !game.player.onFloor && game.player.vy < 0.5 && game.player.airJumpsUsed < 1) {
      press('Space')
      jumps++
    }
    if (game.player.onFloor && (jumpDanger || (!waiting && (obstacle || gap))) && now - lastJump > 120) {
      press('Space')
      lastJump = now
      jumps++
    }
    const atGoal = !livingBoss && (game.level.id === 2 ? x > game.level.goalX - 1 && game.player.y > 2.1 : x > game.level.goalX - 2.5)
    if (atGoal) {
      game.setTouchAction('right', false)
      if (now - lastKick > 650) {
        press('KeyK')
        lastKick = now
      }
    }
    if (Math.floor((now - start) / 1000) !== trail.length) {
      trail.push({ second: Math.floor((now - start) / 1000), x: Number(x.toFixed(2)), y: Number(game.player.y.toFixed(2)), hp: game.player.health })
    }
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  game.setTouchAction('right', false)
  return {
    mode: game.mode,
    level: game.level.id,
    x: game.player.x,
    y: game.player.y,
    health: game.player.health,
    fullness: game.player.fullness,
    nurseries: game.grownNurseries,
    clovers: game.clovers,
    buds: game.openedBuds,
    checkpoint: game.respawnPoint.x,
    boss: game.enemies.filter((enemy) => enemy.boss).map((enemy) => ({ hits: enemy.hits, defeated: enemy.defeated })),
    actors: game.enemies.map((enemy) => ({ kind: enemy.kind, x: enemy.x, state: enemy.state, defeated: enemy.defeated })),
    playerAction: game.player.action,
    jumps,
    bites,
    elapsed: (performance.now() - start) / 1000,
    message: game.hud.message.textContent,
    trail: game.mode === 'result' ? trail.filter((entry) => entry.second % 10 === 0) : trail,
  }
}, timeout)
await mkdir('artifacts', { recursive: true })
await page.screenshot({ path: `artifacts/threejs-level${level}-playtest.png` })
console.log(JSON.stringify({ result, errors }, null, 2))
await browser.close()
if (result.mode !== 'result' || errors.length) process.exitCode = 1
