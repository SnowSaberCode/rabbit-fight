import * as THREE from 'three'
import type { Game } from './game'
import type { EnemyKind } from './types'
import { cylinder, defeatEffect, glow, hitEffect, label, shellBurst, sphere } from './visuals'

export type AttackResult = 'hit' | 'immune' | 'ignored'

export class Enemy {
  x: number
  y = 0.08
  direction = 1
  state = 'patrol'
  timer = 0
  defeated = false
  hits = 0
  invulnerability = 0
  phasePause = 0
  attackCooldown = 1.5
  attackCharge = 0
  dashTime = 0
  spikeOpen = false
  spikeTimer = 1.4
  deathTime = 0
  hitPulse = 0
  hitDirection = 1
  cracks: THREE.Group | null = null
  shellCover: THREE.Group | null = null
  shellPlates: THREE.Mesh[] = []
  grassLeaves: Array<{ mesh: THREE.Object3D, base: number }> = []
  mouth: THREE.Mesh | null = null
  baseScale = 1
  visual: THREE.Group
  body: THREE.Mesh
  nameLabel: ReturnType<typeof label>
  warning: ReturnType<typeof label>
  spikes: THREE.Object3D[] = []
  healthBar: THREE.Group | null = null
  shieldLabel: ReturnType<typeof label> | null = null
  private healthSegments: THREE.Mesh[] = []
  private armorHits = 0

  constructor(public game: Game, public kind: EnemyKind, x: number, public left: number, public right: number, public boss = false) {
    this.x = x
    this.visual = new THREE.Group()
    this.visual.position.set(x, this.y, 0)
    game.scene.add(this.visual)
    const color = boss ? (game.level.id === 4 ? '#a6c8d2' : '#91b5a5') : kind === 'grass' ? '#b4a364' : kind === 'dust' ? '#929b9b' : '#776454'
    this.body = sphere(this.visual, 0.48, [0, 0.50, 0], color, [1.05, 1, 0.88])
    this.body.material = (this.body.material as THREE.MeshStandardMaterial).clone()
    if (kind === 'shell' && !boss) {
      this.cracks = new THREE.Group()
      this.cracks.visible = false
      this.visual.add(this.cracks)
      for (const side of [-1, 1]) {
        const points = [
          [-0.06, 0.94], [0.02, 0.84], [-0.05, 0.75], [0.06, 0.66],
          [0.01, 0.57], [0.10, 0.47], [0.06, 0.37], [0.14, 0.28],
        ].map(([x, y]) => new THREE.Vector3(x, y, side * 0.62))
        const crack = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: '#3c332d', transparent: true, opacity: 0.95 }))
        this.cracks.add(crack)
        const branchPoints = [
          new THREE.Vector3(-0.05, 0.75, side * 0.62),
          new THREE.Vector3(0.13, 0.78, side * 0.62),
          new THREE.Vector3(0.22, 0.72, side * 0.62),
        ]
        this.cracks.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(branchPoints), crack.material))
      }
    }
    if (boss) this.visual.scale.setScalar(1.24)
    this.baseScale = boss ? 1.24 : 1
    for (const side of [-1, 1]) {
      sphere(this.visual, 0.065, [0.34, 0.59, side * 0.28], '#262521', [1, 1, 0.55])
      sphere(this.visual, 0.018, [0.365, 0.625, side * 0.315], '#ffffff', [1, 1, 0.45])
      sphere(this.visual, 0.065, [0.38, 0.43, side * 0.25], '#d9a5a0', [1, 0.65, 0.40])
      sphere(this.visual, 0.14, [side * 0.25, 0.13, 0.12], color, [1.1, 0.55, 0.85])
    }
    if (kind === 'shell' || boss) {
      if (boss) {
        sphere(this.visual, 0.58, [-0.13, 0.60, -0.05], color, [1.05, 1, 1])
        if (game.level.id === 3) {
          glow(this.visual, [0.10, 0.63, -0.28], '#b8d9c5', 1.25, 0.28)
          for (let index = 0; index < 3; index++) {
            const leaf = sphere(this.visual, 0.34, [-0.34 + index * 0.26, 0.45 + (index % 2) * 0.10, -0.30], '#6f9781', [0.75, 1.20, 0.55])
            leaf.rotation.z = -0.45 + index * 0.42
          }
        }
      } else {
        const cover = new THREE.Group()
        cover.position.set(-0.13, 0.60, -0.05)
        this.visual.add(cover)
        this.shellCover = cover
        for (let index = 0; index < 3; index++) {
          const plate = sphere(cover, 0.40, [(index - 1) * 0.30, index === 1 ? 0.06 : 0, 0], color, [0.72, 0.68, 0.86])
          plate.rotation.z = (index - 1) * 0.08
          this.shellPlates.push(plate)
        }
      }
      const count = boss ? (game.level.id === 4 ? 6 : 3) : 4
      for (let i = 0; i < count; i++) {
        if (boss && game.level.id === 3) {
          const pearl = sphere(this.visual, 0.115, [-0.30 + i * 0.30, 1.15 + (i % 2) * 0.08, 0.12], '#c5ddd0', [0.85, 1.15, 0.85])
          this.spikes.push(pearl)
        } else {
          const shard = cylinder(this.visual, 0.02, 0.10, 0.40, [-0.4 + i * 0.20, 1.02 + (i % 2) * 0.08, 0.10], '#d3e9e8')
          shard.rotation.z = -0.3 + i * 0.16
          this.spikes.push(shard)
        }
      }
    } else if (kind === 'mushroom') {
      sphere(this.visual, 0.55, [0, 0.72, 0], '#a2c7c3', [1.2, 0.58, 1])
      for (let i = 0; i < 7; i++) {
        const angle = i * Math.PI * 2 / 7
        const spike = cylinder(this.visual, 0, 0.08, 0.45, [Math.cos(angle) * 0.44, 0.80, Math.sin(angle) * 0.32], '#d9eeea')
        spike.rotation.z = Math.cos(angle) * 0.70
        spike.visible = false
        this.spikes.push(spike)
      }
    } else if (kind === 'firefly') {
      glow(this.visual, [-0.25, 0.58, -0.18], '#ead88d', 1.05, 0.40)
      sphere(this.visual, 0.15, [-0.34, 0.53, 0], '#e3cb75', [1, 1, 0.8])
      for (const side of [-1, 1]) {
        const wing = sphere(this.visual, 0.28, [-0.06, 0.65, side * 0.42], '#d8d0e8', [1.25, 0.50, 0.85])
        wing.rotation.x = side * 0.45
      }
    } else if (kind === 'grass') {
      for (let index = 0; index < 4; index++) {
        const angle = index * Math.PI / 2 + 0.35
        const blade = cylinder(this.visual, 0, 0.07, 0.44, [Math.cos(angle) * 0.24, 0.83 + (index % 2) * 0.08, Math.sin(angle) * 0.16], index % 2 ? '#a7b76a' : '#c8b675')
        blade.rotation.z = Math.cos(angle) * 0.35
        this.grassLeaves.push({ mesh: blade, base: blade.rotation.z })
      }
      for (const side of [-1, 1]) {
        const brow = sphere(this.visual, 0.035, [0.35, 0.70, side * 0.22], '#62563b', [1.1, 0.35, 0.45])
        brow.rotation.z = side * 0.25
      }
    }
    if (kind === 'dust') {
      this.mouth = sphere(this.visual, 0.08, [0.40, 0.42, 0.05], '#454341', [0.55, 0.75, 0.55])
    }
    const title = boss ? (game.level.id === 4 ? '霜星守望者 · 冰甲 0 / 6' : '雨瞳苔灵 · 雨甲 0 / 3') : kind === 'grass' ? '草团 · 冲撞' : kind === 'dust' ? '尘团 · 吐尘球' : kind === 'shell' ? '硬壳 · 后踢两次' : kind === 'mushroom' ? '雨菇团 · 收伞后攻击' : '雷萤 · 预警冲刺'
    this.nameLabel = label(this.visual, title, [0, boss ? 2.25 : 1.65, 0], '#f0e4c4', boss ? 18 : 14)
    this.warning = label(this.visual, '!', [0, 1.30, 0], '#ead79c', 26)
    this.warning.visible = false
    this.armorHits = boss ? (game.level.id === 4 ? 6 : 3) : kind === 'shell' ? 2 : 0
    if (this.armorHits > 0) {
      if (!boss) this.warning.position.y = 1.95
      this.healthBar = new THREE.Group()
      this.healthBar.position.set(0, boss ? 1.85 : 1.30, 0.65)
      this.healthBar.visible = false
      this.visual.add(this.healthBar)
      const width = Math.max(0.84, this.armorHits * 0.22)
      const back = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.08, 0.14), new THREE.MeshBasicMaterial({ color: '#3f4541', transparent: true, opacity: 0.82, depthTest: false, depthWrite: false }))
      back.renderOrder = 20
      this.healthBar.add(back)
      const segmentWidth = width / this.armorHits
      for (let index = 0; index < this.armorHits; index++) {
        const x = (index - (this.armorHits - 1) / 2) * segmentWidth
        const empty = new THREE.Mesh(new THREE.PlaneGeometry(segmentWidth - 0.035, 0.075), new THREE.MeshBasicMaterial({ color: '#777268', depthTest: false, depthWrite: false }))
        empty.position.set(x, 0, 0.01)
        empty.renderOrder = 21
        this.healthBar.add(empty)
        const fill = new THREE.Mesh(new THREE.PlaneGeometry(segmentWidth - 0.065, 0.052), new THREE.MeshBasicMaterial({ color: boss ? '#b7d8c5' : '#edca7d', depthTest: false, depthWrite: false }))
        fill.position.set(x, 0, 0.02)
        fill.renderOrder = 22
        this.healthBar.add(fill)
        this.healthSegments.push(fill)
      }
    }
    if (kind === 'mushroom' || boss) {
      this.shieldLabel = label(this.visual, '防', [0, boss ? 2.62 : 1.95, 0], '#d5eee4', 12)
      this.shieldLabel.element.classList.add('enemy-shield')
      this.shieldLabel.visible = false
    }
  }

  update(dt: number, showLabel = true): void {
    if (this.defeated) {
      this.deathTime += dt
      const progress = Math.min(1, this.deathTime / 0.55)
      const bodyMaterial = this.body.material as THREE.MeshStandardMaterial
      bodyMaterial.transparent = true
      bodyMaterial.opacity = 1 - progress
      if (this.kind === 'grass') {
        this.visual.scale.x = this.baseScale * (1 + Math.sin(progress * Math.PI) * 0.16) * (1 - progress * 0.35)
        this.visual.scale.y = this.baseScale * Math.max(0.05, 1 - progress * 0.90)
        this.visual.rotation.z = Math.sin(progress * Math.PI * 3) * 0.12
      } else if (this.kind === 'dust') {
        const scale = progress < 0.18 ? 1 + progress * 0.8 : Math.max(0.02, 1 - (progress - 0.18) / 0.82)
        this.visual.scale.setScalar(this.baseScale * scale)
        this.visual.position.y = this.y + progress * 0.24
      } else {
        this.visual.scale.setScalar(this.baseScale * Math.max(0.05, 1 - progress * 0.80))
        if (this.kind === 'shell') this.visual.rotation.z = Math.sin(progress * Math.PI * 4) * 0.10
      }
      if (this.deathTime > 0.55) this.visual.visible = false
      return
    }
    if (!this.game.isPlaying()) return
    this.hitPulse = Math.max(0, this.hitPulse - dt)
    const recoil = Math.sin(this.hitPulse / 0.18 * Math.PI) * this.hitDirection * 0.34
    this.visual.position.x = this.x + recoil
    const bodyMaterial = this.body.material as THREE.MeshStandardMaterial
    bodyMaterial.emissive.set('#ffe9b0')
    bodyMaterial.emissiveIntensity = this.hitPulse / 0.18 * 0.75
    this.invulnerability = Math.max(0, this.invulnerability - dt)
    this.nameLabel.visible = showLabel
    if (this.healthBar) {
      const remaining = Math.max(0, this.armorHits - this.hits)
      this.healthBar.visible = (this.boss || this.hits > 0) && Math.abs(this.x - this.game.player.x) < (this.boss ? 6 : 4.2)
      this.healthSegments.forEach((segment, index) => { segment.visible = index < remaining })
    }
    if (this.shieldLabel) this.shieldLabel.visible = showLabel && (this.kind === 'mushroom' ? this.spikeOpen : this.invulnerability > 0)
    if (this.phasePause > 0) {
      this.phasePause -= dt
      this.attackCharge = 0
      this.warning.visible = false
      return
    }
    this.attackCooldown = Math.max(0, this.attackCooldown - dt)
    this.spikeTimer -= dt
    if (this.kind === 'mushroom' && this.spikeTimer <= 0) {
      this.spikeOpen = !this.spikeOpen
      this.spikeTimer = this.spikeOpen ? 1.1 : 1.6
      this.spikes.forEach((spike) => { spike.visible = this.spikeOpen })
      this.warning.visible = this.spikeOpen
    }
    const difference = this.game.player.x - this.x
    if (this.boss) this.updateBossAttacks(dt, difference)
    else if (this.kind === 'firefly') this.updateFirefly(dt, difference)
    else this.updatePatrol(dt, difference)
    if (this.kind === 'firefly') this.visual.position.y = this.y + 0.45 + Math.sin(this.game.time * 3) * 0.16
    this.updatePresentation(dt)
    this.visual.rotation.y = THREE.MathUtils.lerp(this.visual.rotation.y, this.direction > 0 ? 0 : Math.PI, Math.min(1, dt * 8))
    const biteProtected = this.game.player.action === 'bite_dash' && this.game.player.biteHitEnemies.has(this)
    if (!biteProtected && this.state !== 'windup' && Math.abs(this.x - this.game.player.x) < 0.85 && Math.abs(this.game.player.y - this.y) < 1.2) {
      this.game.player.takeDamage(this.x)
    }
  }

  private updatePresentation(dt: number): void {
    let scaleX = this.baseScale
    let scaleY = this.baseScale
    let roll = 0
    if (this.boss && this.game.level.id === 3 && this.attackCharge > 0) {
      scaleX = this.baseScale * 1.06
      scaleY = this.baseScale * 1.10
    } else if (this.kind === 'grass' && this.state === 'windup') {
      scaleX = this.baseScale * 1.12
      scaleY = this.baseScale * 0.88
      this.warning.element.textContent = this.direction > 0 ? '→' : '←'
    } else if (this.kind === 'grass' && this.state === 'charge') {
      scaleX = this.baseScale * 1.14
      scaleY = this.baseScale * 0.94
    } else if (this.kind === 'grass' && this.state === 'recover') {
      roll = Math.sin(this.game.time * 24) * 0.12
    } else if (this.kind === 'dust' && this.state === 'inhale') {
      scaleX = this.baseScale * 1.12
      scaleY = this.baseScale * 1.14
    }
    this.visual.scale.x = THREE.MathUtils.lerp(this.visual.scale.x, scaleX, Math.min(1, dt * 14))
    this.visual.scale.y = THREE.MathUtils.lerp(this.visual.scale.y, scaleY, Math.min(1, dt * 14))
    this.visual.rotation.z = THREE.MathUtils.lerp(this.visual.rotation.z, roll, Math.min(1, dt * 12))
    for (const leaf of this.grassLeaves) leaf.mesh.rotation.z = leaf.base + Math.sin(this.game.time * 3 + leaf.base) * 0.08
    if (this.mouth) this.mouth.scale.setScalar(this.state === 'inhale' ? 1.5 : 1)
  }

  private updatePatrol(dt: number, difference: number): void {
    if (this.state === 'inhale') {
      this.timer -= dt
      if (this.timer <= 0) {
        this.game.spawnWave(this.x + this.direction * 0.6, 0.55, this.direction, false)
        this.attackCooldown = this.game.level.id === 1 ? 3.3 : 2.7
        this.state = 'recover'
        this.timer = 0.65
      }
      return
    }
    if (this.state === 'windup') {
      this.timer -= dt
      if (this.timer <= 0) {
        this.state = 'charge'
        this.timer = 0.32
        this.warning.visible = false
      }
      return
    }
    if (this.state === 'charge') {
      this.x += this.direction * (this.kind === 'grass' ? 3.1 : 1.8) * dt
      this.timer -= dt
      if (this.timer <= 0) {
        this.state = 'recover'
        this.timer = 0.65
      }
      return
    }
    if (this.state === 'recover') {
      this.timer -= dt
      if (this.timer <= 0) this.state = 'patrol'
      return
    }
    if (this.kind === 'dust' && this.attackCooldown <= 0 && Math.abs(difference) > 2.2 && Math.abs(difference) < 6.4) {
      this.state = 'inhale'
      this.timer = this.game.level.id === 1 ? 0.55 : 0.35
      this.direction = Math.sign(difference) || this.direction
    }
    else if (Math.abs(difference) < 2.8) {
      this.state = 'windup'
      this.timer = 0.48
      this.direction = Math.sign(difference) || this.direction
      this.warning.visible = true
    } else {
      this.x += this.direction * 0.85 * dt
    }
    this.clampPatrol()
  }

  private updateFirefly(dt: number, difference: number): void {
    if (this.dashTime > 0) {
      this.dashTime -= dt
      this.x += this.direction * 6 * dt
      if (this.dashTime <= 0) {
        this.state = 'recover'
        this.timer = 0.7
      }
      return
    }
    if (this.state === 'windup') {
      this.timer -= dt
      if (this.timer <= 0) {
        this.dashTime = 0.42
        this.state = 'charge'
        this.warning.visible = false
      }
      return
    }
    if (this.state === 'recover') {
      this.timer -= dt
      if (this.timer <= 0) this.state = 'patrol'
      return
    }
    this.x += this.direction * 0.7 * dt
    this.clampPatrol()
    if (this.attackCooldown <= 0 && Math.abs(difference) < 5.5) {
      this.direction = Math.sign(difference) || 1
      this.state = 'windup'
      this.timer = 0.65
      this.warning.visible = true
      this.attackCooldown = 3.2
    }
  }

  private updateBossAttacks(dt: number, difference: number): void {
    if (this.game.level.id === 3) {
      this.updateRainBossAttacks(dt, difference)
      return
    }
    const threshold = 2
    if (this.attackCharge > 0) {
      this.attackCharge -= dt
      if (this.attackCharge <= 0) {
        const elevated = this.hits >= threshold && this.game.waveSerial++ % 2 === 1
        this.game.spawnWave(this.x + this.direction * 0.8, 0.24, this.direction, elevated)
      }
    } else if (this.attackCooldown <= 0 && Math.abs(difference) < 7) {
      this.attackCharge = 0.85
      this.attackCooldown = this.hits < threshold ? 3.0 : 2.35
      this.direction = Math.sign(difference) || -1
    }
    if (this.game.level.id === 4 && this.hits >= threshold && this.attackCooldown <= 0.2 && this.game.strikeCooldown <= 0) {
      this.game.spawnStrike(this.game.player.x)
      this.game.strikeCooldown = this.game.level.id === 4 ? 3.0 : 2.4
    }
    this.updatePatrol(dt, difference)
  }

  private updateRainBossAttacks(dt: number, difference: number): void {
    if (this.attackCharge > 0) {
      this.attackCharge -= dt
      if (this.attackCharge <= 0) {
        const elevated = this.hits > 0 && this.game.waveSerial++ % 2 === 1
        this.game.spawnWave(this.x + this.direction * 0.8, 0.24, this.direction, elevated)
        this.attackCharge = 0
        this.warning.visible = false
      }
      return
    }
    if (this.attackCooldown <= 0 && Math.abs(difference) < 7.5) {
      const elevated = this.hits > 0 && this.game.waveSerial % 2 === 1
      this.attackCharge = this.hits === 0 ? 0.85 : this.hits === 1 ? 0.75 : 0.65
      this.attackCooldown = this.hits === 0 ? 3.1 : this.hits === 1 ? 2.65 : 2.15
      this.direction = Math.sign(difference) || -1
      this.state = 'patrol'
      this.timer = 0
      this.warning.element.textContent = elevated ? '高位水弹' : '低位水弹'
      this.warning.visible = true
      return
    }
    this.updatePatrol(dt, difference)
  }

  private clampPatrol(): void {
    if (this.x <= this.left) this.direction = 1
    else if (this.x >= this.right) this.direction = -1
    this.x = THREE.MathUtils.clamp(this.x, this.left, this.right)
  }

  private beginDefeat(): void {
    this.defeated = true
    this.game.noteEnemyDefeated()
    this.deathTime = 0
    this.warning.visible = false
    this.nameLabel.visible = false
    if (this.healthBar) this.healthBar.visible = false
    if (this.shieldLabel) this.shieldLabel.visible = false
    this.spikes.forEach((spike) => { spike.visible = false })
    defeatEffect(this.game.scene, [this.x, this.y + 0.48, 0.35], this.kind)
    if (this.kind === 'shell') {
      if (this.shellCover) this.shellCover.visible = false
      if (this.cracks) this.cracks.visible = false
      shellBurst(this.game.scene, [this.x, this.y + 0.72, 0.45])
    }
  }

  receiveAttack(source: 'kick' | 'bite' = 'kick'): AttackResult {
    if (this.defeated || this.invulnerability > 0) return 'ignored'
    if (this.kind === 'mushroom' && this.spikeOpen) {
      this.game.hud.showMessage(source === 'bite' ? '雨菇张伞防御，等收伞再冲咬' : '雨菇张伞防御，等收伞再后踢')
      return 'immune'
    }
    this.hitPulse = 0.18
    this.hitDirection = this.x >= this.game.player.x ? 1 : -1
    if (source === 'bite' && !this.boss) {
      this.beginDefeat()
      return 'hit'
    }
    if (this.kind === 'shell' && !this.boss && this.hits === 0) {
      this.hits = 1
      this.invulnerability = 0.35
      if (this.cracks) this.cracks.visible = true
      if (this.shellCover) {
        this.shellCover.rotation.z = 0.18
        this.shellCover.position.x = -0.22
        this.shellCover.scale.y = 0.90
        if (this.cracks) {
          this.shellCover.add(this.cracks)
          this.cracks.position.set(0.13, -0.60, 0.05)
        }
        if (this.shellPlates[0]) this.shellPlates[0].rotation.z = 0.28
        if (this.shellPlates[1]) {
          this.shellPlates[1].position.y += 0.10
          this.shellPlates[1].rotation.z = -0.20
        }
      }
      shellBurst(this.game.scene, [this.x, 0.85, 0.45])
      this.nameLabel.element.textContent = '硬壳 · 壳已裂，再踢一次'
      this.state = 'recover'
      this.timer = 0.85
      hitEffect(this.game.scene, [this.x, 0.7, 0.4])
      this.game.hud.showMessage('硬壳裂开了，再后踢一次')
      return 'hit'
    }
    if (!this.boss) {
      this.beginDefeat()
      return 'hit'
    }
    this.hits++
    this.invulnerability = 0.75
    this.phasePause = 1.0
    this.state = 'recover'
    this.timer = 0.85
    hitEffect(this.game.scene, [this.x, 0.8, 0.5])
    const shard = this.spikes.pop()
    if (shard) shard.visible = false
    const required = this.game.level.id === 4 ? 6 : 3
    this.nameLabel.element.textContent = `${this.game.level.id === 4 ? '霜星守望者' : '雨瞳苔灵'} · ${this.hits} / ${required}`
    if (this.hits === (this.game.level.id === 4 ? 2 : 1)) {
      if (this.game.level.id === 3) this.game.rainBossPhase = 1
      this.game.hud.showMessage(this.game.level.id === 4 ? '第二阶段：留意落冰与寒潮！' : '第二阶段：潮汐上涨，留意高低水弹！')
    } else if (this.hits === (this.game.level.id === 4 ? 4 : 2)) {
      if (this.game.level.id === 3) this.game.rainBossPhase = 2
      this.game.openBossArena()
      this.x = this.game.level.id === 4 ? 216 : 234
      this.left = this.x - 2
      this.right = this.x + 3
    } else if (this.hits >= required) {
      if (this.game.level.id === 3) this.game.clearRain()
      this.beginDefeat()
      this.game.hud.showMessage(this.game.level.id === 3 ? '雨眼放晴了，去踢响雨铃吧！' : '守卫安静下来了，去踢响雨铃吧！')
    } else {
      this.game.hud.showMessage(`还需要 ${required - this.hits} 次有效攻击`)
    }
    return 'hit'
  }
}

export class Wave {
  constructor(public game: Game, public x: number, public y: number, public direction: number, public elevated: boolean) {
    const color = elevated ? '#b2b5d4' : '#9ec8d3'
    this.visual = new THREE.Group()
    this.visual.position.set(x, y + (elevated ? 0.62 : 0), 0.15)
    game.scene.add(this.visual)
    sphere(this.visual, 0.24, [0, 0, 0], color, [2.6, 0.55, 0.8])
    sphere(this.visual, 0.11, [-direction * 0.38, 0.04, -0.02], color, [1.5, 0.55, 0.65])
    if (game.level.id === 1) {
      const trail = sphere(this.visual, 0.14, [-direction * 0.48, 0, -0.08], '#c9c0aa', [2.2, 0.28, 0.45])
      trail.castShadow = false
    }
  }
  visual: THREE.Group
  life = 3
  update(dt: number): boolean {
    if (!this.game.isPlaying()) return true
    this.life -= dt
    this.x += this.direction * 4.0 * dt
    this.visual.position.x = this.x
    const inHeight = this.elevated ? this.game.player.y > 0.48 : this.game.player.y < 0.82
    if (inHeight && Math.abs(this.game.player.x - this.x) < 0.60) {
      this.game.player.takeDamage(this.x)
      this.game.scene.remove(this.visual)
      return true
    }
    if (this.life <= 0) this.game.scene.remove(this.visual)
    return this.life <= 0
  }
}

export class Icicle {
  visual = new THREE.Group()
  state = 'waiting'
  waiting: number
  warningTime = 0
  fallSpeed = 0
  private spike: THREE.Mesh
  private marker: THREE.Mesh
  private warning: ReturnType<typeof label>

  constructor(public game: Game, public x: number, public originY = 4.8) {
    this.waiting = 2.2 + (Math.abs(x) * 0.17) % 1.8
    this.visual.position.set(x, originY, 0)
    game.scene.add(this.visual)
    this.spike = cylinder(this.visual, 0.17, 0, 1.30, [0, 0, 0], '#b9dce2')
    sphere(this.spike, 0.17, [0, 0.56, 0], '#d8ece9', [1, 0.55, 1])
    this.marker = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 6, 28), new THREE.MeshBasicMaterial({ color: '#e8d6a6' }))
    this.marker.rotation.x = Math.PI / 2
    this.marker.position.set(0, 0.12 - originY, 0.35)
    this.marker.visible = false
    this.visual.add(this.marker)
    this.warning = label(this.visual, '落冰 · 躲开', [0, -1.15, 0], '#f0dfba', 15)
    this.warning.visible = false
  }

  update(dt: number): void {
    if (!this.game.isPlaying()) return
    if (this.state === 'waiting') {
      this.waiting -= dt
      if (this.waiting <= 0) {
        this.state = 'warning'
        this.warningTime = 0.90
        this.marker.visible = true
        this.warning.visible = true
      }
    } else if (this.state === 'warning') {
      this.warningTime -= dt
      this.marker.scale.setScalar(1 + Math.sin(this.warningTime * 24) * 0.16)
      this.spike.position.x = Math.sin(this.warningTime * 42) * 0.035
      if (this.warningTime <= 0) {
        this.state = 'falling'
        this.warning.visible = false
        this.spike.position.x = 0
        this.fallSpeed = 1
      }
    } else if (this.state === 'falling') {
      this.fallSpeed += 23 * dt
      this.visual.position.y -= this.fallSpeed * dt
      if (this.visual.position.y <= 1.20) {
        if (Math.abs(this.game.player.x - this.x) < 0.68 && this.game.player.y < 1.20) this.game.player.takeDamage(this.x)
        this.state = 'waiting'
        this.waiting = 3.4
        this.visual.position.y = this.originY
        this.marker.visible = false
        this.warning.visible = false
        hitEffect(this.game.scene, [this.x, 0.20, 0.20], '#c8e5e6')
      }
    }
  }
}

export class Strike {
  age = 0
  visual: THREE.Group
  constructor(public game: Game, public x: number) {
    this.visual = new THREE.Group()
    this.visual.position.set(x, 0.12, 0.20)
    game.scene.add(this.visual)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.045, 6, 32), new THREE.MeshBasicMaterial({ color: '#ead78d' }))
    ring.rotation.x = Math.PI / 2
    this.visual.add(ring)
    label(this.visual, '落雷 · 躲开', [0, 0.85, 0], '#f1dfa5', 15)
  }
  update(dt: number): boolean {
    if (!this.game.isPlaying()) return true
    this.age += dt
    this.visual.scale.setScalar(1 + Math.sin(this.age * 24) * 0.12)
    if (this.age >= 0.95) {
      if (Math.abs(this.game.player.x - this.x) < 0.72 && this.game.player.y < 1.25) this.game.player.takeDamage(this.x)
      return true
    }
    return false
  }
}
