import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Game, PlayerInput } from './game'
import type { PlatformRuntime } from './types'
import type { Enemy } from './entities'
import { glow, hitEffect } from './visuals'

const SPEED = 5.5
const JUMP_SPEED = 11
const GRAVITY = 30
const HEIGHT = 1.4
const RADIUS = 0.42

export class Player {
  x = 0
  y = 0.15
  vx = 0
  vy = 0
  facing = 1
  health = 3
  fullness = 0
  onFloor = false
  floor: PlatformRuntime | null = null
  invulnerability = 0
  action = ''
  actionTimer = 0
  actionElapsed = 0
  attackPending = false
  dropKicking = false
  jumpBuffer = 0
  coyoteTimer = 0
  landingTimer = 0
  airJumpsUsed = 0
  lockedJumpHintCooldown = 0
  bufferedAction: 'kick' | 'interact' | '' = ''
  bufferedActionTimer = 0
  model: THREE.Group | null = null
  mixer: THREE.AnimationMixer | null = null
  animations = new Map<string, THREE.AnimationAction>()
  currentAnimation = ''
  private earBones: THREE.Bone[] = []
  private earOffsets: number[] = []
  biteCharge = 0
  biteAttemptedEnemies = new Set<Enemy>()
  biteHitEnemies = new Set<Enemy>()
  private chargeGlow: THREE.Sprite | null = null
  private interactHeldTime = 0
  private chargeReadyNotified = false
  private interactionX = 0

  constructor(public game: Game) {}

  async load(): Promise<void> {
    const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}assets/models/luoxiaocao.glb`)
    this.model = gltf.scene
    this.model.scale.setScalar(0.85)
    this.earBones = ['earL', 'earR'].map((name) => this.model?.getObjectByName(name)).filter((bone): bone is THREE.Bone => bone instanceof THREE.Bone)
    this.earOffsets = this.earBones.map(() => 0)
    this.chargeGlow = glow(this.model, [0.62, 0.62, 0.15], '#f2d394', 1.1, 0.30)
    this.chargeGlow.visible = false
    this.game.scene.add(this.model)
    this.mixer = new THREE.AnimationMixer(this.model)
    gltf.animations.forEach((clip) => {
      if (!this.mixer || !this.model) return
      const action = this.mixer.clipAction(clip, this.model)
      if (['idle', 'hop', 'jump_rise', 'fall', 'drop_kick', 'chew'].includes(clip.name)) action.setLoop(THREE.LoopRepeat, Infinity)
      this.animations.set(clip.name, action)
    })
    this.play('idle')
    this.sync()
  }

  get position(): THREE.Vector3 {
    return new THREE.Vector3(this.x, this.y, 0)
  }

  private play(name: string): void {
    if (this.currentAnimation === name) return
    const next = this.animations.get(name)
    if (!next) return
    this.animations.get(this.currentAnimation)?.fadeOut(0.10)
    next.reset().fadeIn(0.10).play()
    this.currentAnimation = name
  }

  update(dt: number, input: PlayerInput): void {
    if (input.interact) this.interactHeldTime = 0
    if (input.interactHeld) this.interactHeldTime += dt
    this.invulnerability = Math.max(0, this.invulnerability - dt)
    this.lockedJumpHintCooldown = Math.max(0, this.lockedJumpHintCooldown - dt)
    this.landingTimer = Math.max(0, this.landingTimer - dt)
    if (this.model) this.model.visible = this.invulnerability <= 0 || Math.floor(this.invulnerability * 14) % 2 === 0
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt)
    this.bufferedActionTimer = Math.max(0, this.bufferedActionTimer - dt)
    if (this.bufferedActionTimer <= 0) this.bufferedAction = ''
    if (input.jump) this.jumpBuffer = 0.15
    if (this.actionTimer > 0) {
      if (input.kick) {
        this.bufferedAction = 'kick'
        this.bufferedActionTimer = Math.max(0.18, this.actionTimer + 0.12)
      } else if (input.interact) {
        this.bufferedAction = 'interact'
        this.bufferedActionTimer = Math.max(0.18, this.actionTimer + 0.12)
      }
    }
    this.coyoteTimer = this.onFloor ? 0.12 : Math.max(0, this.coyoteTimer - dt)
    this.actionElapsed += dt
    if (this.action === 'bite_charge') this.biteCharge = Math.min(1, this.actionElapsed / 0.90)
    if (this.action === 'bite_charge' && this.biteCharge >= 1 && !this.chargeReadyNotified) {
      this.chargeReadyNotified = true
      this.game.sound.playSfx('collect', -14, 1.35)
    }
    if (this.actionTimer > 0) {
      this.actionTimer -= dt
      if (this.attackPending && this.actionElapsed >= (this.action === 'chew' ? 0.12 : 0.16)) {
        this.attackPending = false
        if (this.action === 'chew') this.game.finishInteraction(this.interactionX)
        else this.game.performAttack('kick')
      }
      if (this.actionTimer <= 0) {
        if (this.action === 'bite_dash') this.vx = 0
        this.action = ''
      }
    }
    let locked = this.action === 'bite_charge' || (this.action === 'hind_kick' && this.attackPending) || (this.actionTimer > 0 && ['poop', 'hurt', 'bite_dash'].includes(this.action))
    if (!locked && this.bufferedAction && this.actionTimer <= 0) {
      const action = this.bufferedAction
      this.bufferedAction = ''
      this.bufferedActionTimer = 0
      if (action === 'kick') this.startAction('hind_kick', 0.46, true)
      else if (this.onFloor) {
        if (this.game.biteUnlocked && this.game.level.id > 2) {
          this.startBiteCharge()
          if (!input.interactHeld) this.releaseBite()
        } else this.startAction('chew', 0.36, true)
      }
      locked = this.action === 'bite_charge' || (this.action === 'hind_kick' && this.attackPending) || (this.actionTimer > 0 && ['poop', 'hurt', 'bite_dash'].includes(this.action))
    }
    let direction = 0
    if (!locked) {
      direction = input.move
      if (direction !== 0) this.facing = direction > 0 ? 1 : -1
      if (input.jumpReleased && this.vy > 4) this.vy *= 0.5
      if (input.kick && this.action !== 'hind_kick') this.startAction('hind_kick', 0.46, true)
      if (input.interact && this.onFloor) {
        if (this.game.biteUnlocked && this.game.level.id > 2) this.startBiteCharge()
        else this.startAction('chew', 0.36, true)
      }
      if (input.poop) {
        if (!this.onFloor) {
          this.dropKicking = true
          this.action = 'drop_kick'
          this.vy = -16
        } else if (this.fullness > 0) {
          this.fullness--
          this.startAction('poop', 0.48, false)
          this.game.spawnPoop()
          this.game.hud.updateStats()
        } else {
          this.game.hud.showMessage('先吃点嫩草吧')
        }
      }
    }
    locked = this.action === 'bite_charge' || (this.action === 'hind_kick' && this.attackPending) || (this.actionTimer > 0 && ['poop', 'hurt', 'bite_dash'].includes(this.action))
    if (this.action === 'bite_charge' && (input.interactReleased || !input.interactHeld)) this.releaseBite()
    const jumpLocked = this.action === 'bite_charge' || (this.actionTimer > 0 && ['poop', 'hurt', 'bite_dash'].includes(this.action))
    if (this.jumpBuffer > 0 && this.coyoteTimer <= 0 && this.game.level.id > 1 && !this.game.doubleJumpUnlocked && this.lockedJumpHintCooldown <= 0) {
      this.game.hud.showMessage('先完成第一关，获得月露宝石')
      this.lockedJumpHintCooldown = 2.0
      this.jumpBuffer = 0
    }
    if (this.jumpBuffer > 0 && !jumpLocked) {
      if (this.coyoteTimer > 0) {
        this.jumpBuffer = 0
        this.coyoteTimer = 0
        if (this.action === 'chew') {
          this.action = ''
          this.actionTimer = 0
        }
        this.vy = JUMP_SPEED
        this.onFloor = false
        this.floor = null
        this.game.sound.playSfx('jump', -12)
      } else if (this.game.doubleJumpUnlocked && this.game.level.id > 1 && this.airJumpsUsed < 1) {
        this.jumpBuffer = 0
        this.airJumpsUsed++
        if (this.action === 'chew') {
          this.action = ''
          this.actionTimer = 0
        }
        this.vy = 10.0
        this.onFloor = false
        this.floor = null
        this.game.playDoubleJumpEffect()
      }
    }
    const profile = this.game.getMovementProfile(this)
    if (direction === 0) this.vx = this.moveToward(this.vx, 0, profile.friction * dt)
    else this.vx = this.moveToward(this.vx, direction * SPEED, profile.acceleration * dt)
    this.vx += this.game.getWindSpeed(this.x) * dt
    if (this.action === 'bite_dash') this.vx = this.facing * (9 + this.biteCharge * 3)
    this.vy = Math.max(this.vy - GRAVITY * dt, -18)
    if (this.dropKicking) this.vy = -16
    const impactSpeed = Math.max(0, -this.vy)
    this.moveAndCollide(dt, impactSpeed)
    if (this.action === 'bite_dash') this.game.performBiteAttack()
    if (this.dropKicking && this.onFloor) {
      this.dropKicking = false
      this.action = ''
      this.vy = 3.5
      this.game.performAttack('drop_kick')
    }
    if (this.y < -6) this.game.playerFell()
    this.updateVisual(dt)
  }

  private moveAndCollide(dt: number, impactSpeed: number): void {
    const previousY = this.y
    let nextX = this.x + this.vx * dt
    for (const platform of this.game.platforms) {
      if (!platform.active) continue
      const verticalOverlap = this.y < platform.top && this.y + HEIGHT > platform.bottom
      if (!verticalOverlap) continue
      if (nextX + RADIUS > platform.left && nextX - RADIUS < platform.right) {
        if (this.vx > 0 && this.x + RADIUS <= platform.left) nextX = platform.left - RADIUS
        else if (this.vx < 0 && this.x - RADIUS >= platform.right) nextX = platform.right + RADIUS
        this.vx = 0
      }
    }
    this.x = nextX
    const nextY = this.y + this.vy * dt
    let landing: PlatformRuntime | null = null
    if (this.vy <= 0) {
      for (const platform of this.game.platforms) {
        if (!platform.active || this.x + RADIUS < platform.left || this.x - RADIUS > platform.right) continue
        if (previousY >= platform.top - 0.08 && nextY <= platform.top && previousY + HEIGHT > platform.bottom) {
          if (!landing || platform.top > landing.top) landing = platform
        }
      }
    } else {
      for (const platform of this.game.platforms) {
        if (!platform.active || this.x + RADIUS < platform.left || this.x - RADIUS > platform.right) continue
        if (previousY + HEIGHT <= platform.bottom && nextY + HEIGHT >= platform.bottom) {
          this.y = platform.bottom - HEIGHT
          this.vy = 0
          this.sync()
          return
        }
      }
    }
    if (landing) {
      const justLanded = !this.onFloor
      this.y = landing.top
      this.vy = 0
      this.onFloor = true
      this.floor = landing
      if (justLanded) {
        this.landingTimer = 0.16
        if (impactSpeed > 3 && !this.dropKicking) this.game.sound.playSfx('jump', -22, 0.72)
      }
      if (this.airJumpsUsed > 0) {
        this.airJumpsUsed = 0
        this.game.hud.updateStats()
      }
    } else {
      this.y = nextY
      this.onFloor = false
      this.floor = null
    }
    if (this.onFloor && this.floor) {
      if (!this.floor.active || this.x + RADIUS < this.floor.left || this.x - RADIUS > this.floor.right) {
        this.onFloor = false
        this.floor = null
      } else {
        this.y = this.floor.top
      }
    }
    this.sync()
  }

  private updateVisual(dt: number): void {
    if (!this.model) return
    const kicking = this.action === 'hind_kick' && this.actionTimer > 0
    const charging = this.action === 'bite_charge'
    const biting = this.action === 'bite_dash' && this.actionTimer > 0
    const visualFacing = kicking ? -this.facing : this.facing
    this.model.rotation.y = this.lerpAngle(this.model.rotation.y, visualFacing > 0 ? 0 : Math.PI, Math.min(1, dt * 18))
    const progress = this.actionElapsed / Math.max(0.001, this.actionElapsed + this.actionTimer)
    const pulse = this.actionTimer > 0 ? Math.sin(progress * Math.PI) : 0
    const windup = kicking && progress < 0.22 ? Math.sin(progress / 0.22 * Math.PI * 0.5) : 0
    const landingPulse = this.landingTimer > 0 ? Math.sin((1 - this.landingTimer / 0.16) * Math.PI) : 0
    const actionOffset = kicking ? this.facing * 0.25 * pulse : charging ? -this.facing * 0.10 * this.biteCharge : biting ? this.facing * 0.12 * pulse : 0
    this.model.position.x = THREE.MathUtils.lerp(this.model.position.x, this.x + actionOffset, Math.min(1, dt * 22))
    this.model.position.y = THREE.MathUtils.lerp(this.model.position.y, this.y + ((kicking || biting) ? 0.16 * pulse : 0), Math.min(1, dt * 22))
    const targetRoll = kicking ? -this.facing * (0.07 * windup + 0.13 * pulse) : charging ? -this.facing * this.biteCharge * 0.10 : biting ? -this.facing * 0.16 : 0
    this.model.rotation.z = THREE.MathUtils.lerp(this.model.rotation.z, targetRoll, Math.min(1, dt * 18))
    const baseScale = 0.85 * (kicking ? 1 + pulse * 0.055 : 1)
    const actionScaleX = charging ? 1 + this.biteCharge * 0.08 : biting ? 1.10 : 1
    const actionScaleY = charging ? 1 - this.biteCharge * 0.08 : biting ? 0.93 : 1
    const scaleXZ = baseScale * actionScaleX * (1 + landingPulse * 0.08)
    const scaleY = baseScale * actionScaleY * (1 - landingPulse * 0.14)
    this.model.scale.set(
      THREE.MathUtils.lerp(this.model.scale.x, scaleXZ, Math.min(1, dt * 18)),
      THREE.MathUtils.lerp(this.model.scale.y, scaleY, Math.min(1, dt * 18)),
      THREE.MathUtils.lerp(this.model.scale.z, scaleXZ, Math.min(1, dt * 18)),
    )
    if (this.chargeGlow) {
      this.chargeGlow.visible = charging
      ;(this.chargeGlow.material as THREE.SpriteMaterial).opacity = 0.15 + this.biteCharge * 0.35
      this.chargeGlow.scale.setScalar(0.70 + this.biteCharge * 0.80)
    }
    this.earBones.forEach((bone, index) => { bone.rotation.z -= this.earOffsets[index] })
    this.mixer?.update(dt)
    let earMotion = Math.sin(this.game.time * 2.1) * 0.025
    if (kicking) earMotion -= pulse * 0.20
    else if (charging) earMotion -= this.biteCharge * 0.18
    else if (biting) earMotion -= 0.10
    else if (this.action === 'chew') earMotion += Math.sin(this.actionElapsed * 16) * 0.045
    else if (!this.onFloor) earMotion += this.vy > 0 ? 0.12 : -0.12
    if (landingPulse > 0) earMotion += landingPulse * 0.15
    this.earBones.forEach((bone, index) => {
      const offset = earMotion + (index === 0 ? 1 : -1) * Math.sin(this.game.time * 1.7) * 0.018
      bone.rotation.z += offset
      this.earOffsets[index] = offset
    })
    if (this.action === 'hind_kick') this.play('hind_kick')
    else if (charging || biting) this.play('chew')
    else if (this.action === 'chew') this.play('chew')
    else if (this.action === 'poop') this.play('chew')
    else if (this.action === 'hurt') this.play('hurt')
    else if (this.dropKicking) this.play('drop_kick')
    else if (!this.onFloor) this.play(this.vy > 0 ? 'jump_rise' : 'fall')
    else if (Math.abs(this.vx) > 0.25) this.play('hop')
    else this.play('idle')
  }

  private startBiteCharge(): void {
    this.action = 'bite_charge'
    this.actionTimer = 0
    this.actionElapsed = 0
    this.attackPending = false
    this.biteCharge = 0
    this.chargeReadyNotified = false
    this.vx = 0
    this.game.sound.playSfx('eat', -18, 0.65)
  }

  private releaseBite(): void {
    if (this.action !== 'bite_charge') return
    const heldTime = Math.max(this.actionElapsed, this.interactHeldTime)
    this.interactHeldTime = 0
    if (heldTime < 0.22) {
      this.action = ''
      this.biteCharge = 0
      this.startAction('chew', 0.36, true)
      return
    }
    this.biteCharge = Math.min(1, heldTime / 0.90)
    this.biteAttemptedEnemies.clear()
    this.biteHitEnemies.clear()
    this.startAction('bite_dash', 0.30 + this.biteCharge * 0.08, false)
    this.game.sound.playSfx('bite', -4, 1.05 + this.biteCharge * 0.18)
  }

  private startAction(name: string, duration: number, attack: boolean): void {
    this.action = name
    this.actionTimer = duration
    this.actionElapsed = 0
    this.attackPending = attack
    if (name === 'chew') this.interactionX = this.x
    if (name !== 'chew') this.vx = 0
    if (!['bite_charge', 'bite_dash'].includes(name)) this.biteCharge = 0
    if (name === 'hind_kick') this.game.sound.playSfx('kick', -4)
  }

  bounce(speed = 14): void {
    this.vy = speed
    this.onFloor = false
    this.floor = null
    this.jumpBuffer = 0
    this.coyoteTimer = 0
  }

  takeDamage(sourceX: number): void {
    if (this.invulnerability > 0 || !this.game.isPlaying()) return
    this.health--
    this.invulnerability = 1.2
    this.game.hud.updateStats()
    this.game.sound.playSfx('hurt', -8)
    if (this.health <= 0) {
      this.game.playerDefeated()
      return
    }
    const direction = this.x >= sourceX ? 1 : -1
    this.bufferedAction = ''
    this.bufferedActionTimer = 0
    this.vx = direction * 4
    this.vy = 5.5
    this.startAction('hurt', 0.35, false)
  }

  respawn(at: THREE.Vector3): void {
    this.x = at.x
    this.y = at.y
    this.vx = 0
    this.vy = 0
    this.action = ''
    this.actionTimer = 0
    this.attackPending = false
    this.dropKicking = false
    this.biteCharge = 0
    this.interactHeldTime = 0
    this.chargeReadyNotified = false
    this.biteAttemptedEnemies.clear()
    this.biteHitEnemies.clear()
    if (this.chargeGlow) this.chargeGlow.visible = false
    this.jumpBuffer = 0
    this.coyoteTimer = 0
    this.landingTimer = 0
    this.airJumpsUsed = 0
    this.lockedJumpHintCooldown = 0
    this.bufferedAction = ''
    this.bufferedActionTimer = 0
    this.invulnerability = 1.0
    this.health = Math.max(1, this.health)
    this.onFloor = false
    this.floor = null
    this.game.hud.updateStats()
    this.sync()
    hitEffect(this.game.scene, [this.x, this.y + 0.45, 0.30], '#d9edbd')
  }

  sync(): void {
    this.model?.position.set(this.x, this.y, 0)
  }

  private moveToward(value: number, target: number, amount: number): number {
    if (value < target) return Math.min(target, value + amount)
    return Math.max(target, value - amount)
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let difference = (b - a) % (Math.PI * 2)
    if (difference > Math.PI) difference -= Math.PI * 2
    if (difference < -Math.PI) difference += Math.PI * 2
    return a + difference * t
  }
}
