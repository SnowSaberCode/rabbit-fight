import * as THREE from 'three'
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js'
import { GameLoop } from './engine'
import { HUD } from './hud'
import { Player } from './player'
import { Enemy, Icicle, Strike, Wave } from './entities'
import { LEVELS } from './levels/data'
import { blobShadow, box, clover as makeClover, cylinder, dandelion as makeDandelion, dandelionEffect, doubleJumpEffect, flower, flowerBud as makeFlowerBud, glow, grass as makeGrass, hitEffect, kickEffect, label, platform, removeVisual, skyGradient, sphere, waterLilyPlatform } from './visuals'
import type { LevelId, LevelSpec, LeafSpec, PlatformRuntime, SaveData } from './types'
import { SoundBank } from './sound'
import { createScenery } from './scenery'
import type { SceneryLayer } from './scenery'

export interface PlayerInput {
  move: number
  jump: boolean
  jumpReleased: boolean
  kick: boolean
  interact: boolean
  interactHeld: boolean
  interactReleased: boolean
  poop: boolean
}

type Mode = 'title' | 'playing' | 'paused' | 'menu' | 'result' | 'defeat'

const MEADOW_STAGES = [
  { x: 0, name: '嫩芽坡', goal: '吃嫩草，给第一座苗圃施肥' },
  { x: 24.5, name: '嫩草小径', goal: '留意怪物预警，寻找嫩草与花苞' },
  { x: 52.5, name: '花树小径', goal: '借蒲公英寻找高处三叶草' },
  { x: 82, name: '草原深处', goal: '继续唤醒苗圃，沿花香前进' },
  { x: 130, name: '雨铃草坡', goal: '第二朵蒲公英通往最后的高台' },
  { x: 146.5, name: '雨铃前', goal: '面向雨铃，用后踢敲响它' },
]

interface NurseryState {
  fertilized: boolean
  platform: PlatformRuntime
  marker: ReturnType<typeof label>
  sprout: THREE.Group
  shelter: THREE.Group
  roots: THREE.Group
  soil: THREE.Mesh
  ripple: THREE.Mesh
  growth: number
}

interface DandelionState {
  x: number
  puff: THREE.Group
  marker: ReturnType<typeof label>
  cooldown: number
  discovered: boolean
  squash: number
}

export class Game {
  renderer: THREE.WebGLRenderer
  labelRenderer: CSS2DRenderer
  scene: THREE.Scene
  camera: THREE.OrthographicCamera
  player: Player
  hud: HUD
  sound = new SoundBank()
  level: LevelSpec
  platforms: PlatformRuntime[] = []
  leaves: Array<PlatformRuntime & { spec: LeafSpec }> = []
  phasePlatforms: PlatformRuntime[] = []
  private phaseRings: Array<{ body: PlatformRuntime, ring: THREE.Mesh }> = []
  enemies: Enemy[] = []
  waves: Wave[] = []
  strikes: Strike[] = []
  icicles: Icicle[] = []
  clovers = 0
  grownNurseries = 0
  openedBuds = 0
  time = 0
  rainTime = 0
  rainBossPhase = 0
  rainCleared = false
  waterLevel = 0
  strikeCooldown = 2.2
  waveSerial = 0
  messageTimer = 0
  regionTimer = 0
  soundEnabled = true
  cameraFeedback = true
  valleyUnlocked = true
  frostUnlocked = false
  rainUnlocked = false
  doubleJumpUnlocked = false
  biteUnlocked = false
  biteTutorialShown = false
  doubleJumpTutorialShown = false
  mode: Mode = 'title'
  sessionStarted = false
  respawnPoint = new THREE.Vector3(0, 0.15, 0)
  private loop: GameLoop
  private keys = new Set<string>()
  private touchKeys = new Set<string>()
  private touchMove = 0
  private pending: PlayerInput = { move: 0, jump: false, jumpReleased: false, kick: false, interact: false, interactHeld: false, interactReleased: false, poop: false }
  private nurseryStates: NurseryState[] = []
  private dandelionStates: DandelionState[] = []
  private budStates: Array<{ x: number, mesh: THREE.Group, bud: THREE.Group, blossom: THREE.Group, guideGlow: THREE.Sprite | null, bloomed: boolean, bloomTime: number, label: ReturnType<typeof label>, petals: Array<{ mesh: THREE.Object3D, base: THREE.Vector3 }> }> = []
  private cloverStates: Array<{ mesh: THREE.Group, collected: boolean }> = []
  private grassStates: Array<{ x: number, y: number, mesh: THREE.Group, marker: ReturnType<typeof label>, halo: THREE.Sprite, motes: THREE.Group, fullScale: number, eaten: boolean, regrow: number, eatTime: number }> = []
  private bossSafetyFloor: PlatformRuntime | null = null
  private bell: THREE.Group | null = null
  private bellClapper: THREE.Group | null = null
  private bellSwing = 0
  private celebration: Array<{ mesh: THREE.Mesh, vx: number, vy: number, life: number }> = []
  private rainMeshes: THREE.Mesh[] = []
  private rainLeafRings: Array<{ body: PlatformRuntime, ring: THREE.Mesh }> = []
  private rainRipples: Array<{ mesh: THREE.Mesh, phase: number }> = []
  private rainEyeMaterial: THREE.MeshBasicMaterial | null = null
  private sunBreak: THREE.Sprite | null = null
  private cloudStates: Array<{ mesh: THREE.Group, baseX: number, phase: number }> = []
  private parallaxLayers: SceneryLayer[] = []
  private crownStates: Array<{ mesh: THREE.Object3D, phase: number }> = []
  private loosePoops: Array<{ mesh: THREE.Mesh, start: THREE.Vector3, target: THREE.Vector3, age: number, absorbed: boolean }> = []
  private groundParts: PlatformRuntime[] = []
  private checkpointStates: Array<{ x: number, root: THREE.Group, light: THREE.Mesh, halo: THREE.Sprite, signFace: THREE.Mesh, activated: boolean, activationTime: number }> = []
  private sun: THREE.DirectionalLight | null = null
  private waterSurface: THREE.Group | null = null
  private playerShadow: THREE.Mesh | null = null
  private shadowY = 0
  private journeyStage = -1
  private objectiveTimer = 0
  private moonMissedIndex = -1
  private moonPathSegments: Array<{ index: number, objects: THREE.Object3D[] }> = []
  private moonAmbient: THREE.HemisphereLight | null = null
  private hitStop = 0
  private cameraShake = 0
  private hasEatenGrass = false
  private hasGrownNursery = false
  private hasDefeatedEnemy = false
  private ready = false
  private disposed = false

  constructor(public canvas: HTMLCanvasElement, initialLevel: LevelId = 1) {
    this.renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true, antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(window.innerWidth, window.innerHeight, false)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.12
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.labelRenderer = new CSS2DRenderer()
    this.labelRenderer.setSize(window.innerWidth, window.innerHeight)
    this.labelRenderer.domElement.id = 'label-layer'
    document.body.append(this.labelRenderer.domElement)
    this.camera = new THREE.OrthographicCamera(-7.55, 7.55, 4.25, -4.25, 0.05, 100)
    this.camera.position.set(2.5, 4.8, 12)
    this.camera.lookAt(2.5, 1.5, 0)
    this.level = LEVELS[initialLevel - 1]
    this.scene = new THREE.Scene()
    this.player = new Player(this)
    this.hud = new HUD(this)
    this.loop = new GameLoop({ update: (dt) => this.update(dt), render: () => this.render() })
    window.addEventListener('resize', this.onResize)
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.onBlur)
    this.onResize()
    this.loadPreferences()
    if (this.level.id > 1) {
      this.doubleJumpUnlocked = true
      if (this.level.id > 2) this.biteUnlocked = true
      this.savePreferences()
    }
    void this.initialize()
  }

  private async initialize(): Promise<void> {
    this.hud.showStart(false)
    this.hud.setLoading(true)
    try {
      await this.player.load()
      if (this.disposed) return
      this.buildLevel()
      this.ready = true
      this.hud.setLoading(false)
      this.loop.start()
      if (this.level.id === 1) this.hud.showStart(false)
      else this.startGame()
    } catch (error) {
      if (this.disposed) return
      console.error('Unable to initialize the game', error)
      this.hud.showLoadingError()
    }
  }

  private buildLevel(): void {
    document.body.dataset.level = String(this.level.id)
    this.labelRenderer.domElement.replaceChildren()
    this.journeyStage = -1
    this.hasEatenGrass = false
    this.hasGrownNursery = false
    this.hasDefeatedEnemy = false
    this.objectiveTimer = 0
    this.moonMissedIndex = -1
    this.moonPathSegments = []
    this.moonAmbient = null
    this.hitStop = 0
    this.regionTimer = 0
    this.hud.region.style.display = 'none'
    if (this.scene.background instanceof THREE.CanvasTexture) this.scene.background.dispose()
    this.scene = new THREE.Scene()
    const skyColors = this.level.id === 1 ? ['#d8e9ec', '#f3e7cb'] : this.level.id === 2 ? ['#111728', '#34364f'] : this.level.id === 4 ? ['#617f93', '#aec6c8'] : ['#435d6d', '#91aaa8']
    const rainPortrait = this.level.id === 3 && window.innerHeight > window.innerWidth
    this.scene.background = rainPortrait ? new THREE.Color(skyColors[0]) : skyGradient(skyColors[0], skyColors[1])
    this.canvas.style.background = this.level.background
    this.renderer.setClearColor(rainPortrait ? skyColors[0] : this.level.background, 1)
    this.scene.fog = new THREE.Fog(this.level.background, 27, 58)
    this.moonAmbient = new THREE.HemisphereLight(skyColors[0], this.level.earth, this.level.id === 2 ? 1.05 : 1.55)
    this.scene.add(this.moonAmbient)
    this.scene.add(new THREE.AmbientLight(0xfff8ed, this.level.id === 2 ? 0.20 : 0.28))
    const sun = new THREE.DirectionalLight(0xfff5e7, this.level.id === 2 ? 1.25 : 2.0)
    this.sun = sun
    sun.position.set(-5, 9, 7)
    sun.castShadow = true
    sun.shadow.intensity = this.level.id === 3 ? 0.62 : 0.82
    const shadowSize = window.innerWidth < 700 ? 1024 : 2048
    sun.shadow.mapSize.set(shadowSize, shadowSize)
    sun.shadow.bias = -0.0002
    sun.shadow.normalBias = 0.025
    sun.shadow.radius = 3
    sun.shadow.camera.left = -12
    sun.shadow.camera.right = 12
    sun.shadow.camera.top = 10
    sun.shadow.camera.bottom = -8
    this.scene.add(sun)
    this.scene.add(sun.target)
    const fill = new THREE.DirectionalLight(0xddeeff, this.level.id === 2 ? 0.25 : 0.42)
    fill.position.set(6, 3, 8)
    this.scene.add(fill)
    this.waterSurface = null
    this.rainLeafRings = []
    this.rainRipples = []
    this.rainEyeMaterial = null
    this.sunBreak = null
    this.rainBossPhase = 0
    this.rainCleared = false
    this.platforms = []
    this.leaves = []
    this.phasePlatforms = []
    this.phaseRings = []
    this.enemies = []
    this.waves = []
    this.strikes = []
    this.icicles = []
    this.nurseryStates = []
    this.dandelionStates = []
    this.budStates = []
    this.cloverStates = []
    this.grassStates = []
    this.groundParts = []
    this.checkpointStates = []
    this.loosePoops = []
    this.cloudStates = []
    this.parallaxLayers = []
    this.crownStates = []
    this.bossSafetyFloor = null
    this.bell = null
    this.bellClapper = null
    this.bellSwing = 0
    this.celebration = []
    this.respawnPoint.set(0, 0.15, 0)
    this.strikeCooldown = 2.2
    this.player.x = 0
    this.player.y = 0.15
    this.player.vx = 0
    this.player.vy = 0
    this.player.facing = 1
    this.player.action = ''
    this.player.biteCharge = 0
    this.player.actionTimer = 0
    this.player.attackPending = false
    this.player.dropKicking = false
    this.player.jumpBuffer = 0
    this.player.coyoteTimer = 0
    this.player.landingTimer = 0
    this.player.airJumpsUsed = 0
    this.player.lockedJumpHintCooldown = 0
    this.player.bufferedAction = ''
    this.player.bufferedActionTimer = 0
    this.player.invulnerability = 0
    this.player.onFloor = false
    this.player.floor = null
    this.player.sync()
    this.camera.position.set(this.getCameraLookAhead(), 4.8, 12)
    this.camera.lookAt(this.getCameraLookAhead(), 1.5, 0)
    for (const ground of this.level.grounds) {
      const body = platform(this.scene, ground, this.level.earth, this.level.turf)
      this.platforms.push(body)
      this.groundParts.push(body)
    }
    const leftEdge = this.level.grounds[0].x - this.level.grounds[0].w / 2
    const last = this.level.grounds[this.level.grounds.length - 1]
    const rightEdge = last.x + last.w / 2
    this.platforms.push(platform(this.scene, { x: leftEdge - 2, y: -0.5, w: 4, h: 1 }, this.level.earth, this.level.turf))
    this.platforms.push(platform(this.scene, { x: rightEdge + 2, y: -0.5, w: 4, h: 1 }, this.level.earth, this.level.turf))
    this.platforms.push(platform(this.scene, { x: leftEdge - 3.85, y: 1.5, w: 0.30, h: 4 }, this.level.earth, this.level.turf))
    this.platforms.push(platform(this.scene, { x: rightEdge + 3.85, y: 1.5, w: 0.30, h: 4 }, this.level.earth, this.level.turf))
    for (const spec of this.level.platforms) {
      const finalStepIndex = this.level.id === 2 && spec.x >= 163 ? Math.min(4, Math.round((spec.x - 163) / 5)) : -1
      const stepColors = ['#668e84', '#719b8d', '#82aa97', '#97b8a4', '#b0c6ae']
      const body = platform(this.scene, spec, finalStepIndex >= 0 ? '#514357' : this.level.earth, finalStepIndex >= 0 ? stepColors[finalStepIndex] : this.level.turf)
      if (finalStepIndex >= 0) {
        glow(body.mesh, [0, body.h / 2 + 0.18, -0.35], '#c5b2df', 1.0 + finalStepIndex * 0.15, 0.18)
        const stepFlower = flower(body.mesh, 0.95, body.h / 2 + 0.04, '#d2add4')
        stepFlower.scale.setScalar(0.45)
      }
      this.platforms.push(body)
      if ((this.level.id === 4 && spec.x === 209) || (this.level.id === 3 && spec.x === 227)) {
        body.active = false
        body.mesh.visible = false
        this.bossSafetyFloor = body
      }
    }
    for (const spec of this.level.phasePlatforms ?? []) {
      const body = platform(this.scene, spec, '#5e567c', '#b4a6d0')
      body.phase = { period: 6.5, duration: 4.6, offset: spec.offset }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.025, 6, 32), new THREE.MeshBasicMaterial({ color: '#eee1ff', transparent: true, depthWrite: false }))
      ring.rotation.x = Math.PI / 2
      ring.position.set(0, body.h / 2 + 0.24, 0.25)
      body.mesh.add(ring)
      this.phaseRings.push({ body, ring })
      body.mesh.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return
        child.material = (child.material as THREE.Material).clone()
        const phaseMaterial = child.material as THREE.Material
        phaseMaterial.transparent = true
        phaseMaterial.depthWrite = false
      })
      this.phasePlatforms.push(body)
      this.platforms.push(body)
    }
    if (this.phasePlatforms.length) label(this.scene, '月影桥', [44, 1.35, -0.3], '#d6cee8', 14)
    for (const spec of this.level.leaves) {
      const body = spec.waterDriven
        ? waterLilyPlatform(this.scene, { ...spec, stable: true }, '#709d87')
        : platform(this.scene, { ...spec, stable: true }, this.level.earth, this.level.turf)
      this.leaves.push({ ...body, spec })
      this.platforms.push(body)
      if (spec.waterDriven) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.025, 6, 32), new THREE.MeshBasicMaterial({ color: '#b8ded8', transparent: true, opacity: 0.25, depthWrite: false }))
        ring.rotation.x = Math.PI / 2
        ring.position.set(0, body.h / 2 + 0.18, 0.20)
        body.mesh.add(ring)
        this.rainLeafRings.push({ body, ring })
      }
    }
    const grassPositions = [...this.level.grass.map((x) => ({ x, y: 0.13 })), ...(this.level.highGrass ?? [])]
    grassPositions.forEach(({ x, y }) => {
      const mesh = makeGrass(this.scene, x, y, this.level.id === 1 ? '#7fa268' : '#8eb5a8', true)
      const fullScale = 1.22
      mesh.scale.setScalar(fullScale)
      const halo = glow(mesh, [0, 0.42, -0.22], '#d9e6a3', 1.45, 0.30)
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.025, 6, 32), new THREE.MeshBasicMaterial({ color: '#e0d99a', transparent: true, opacity: 0.72, depthWrite: false }))
      ring.rotation.x = Math.PI / 2
      ring.position.y = 0.025
      mesh.add(ring)
      const motes = new THREE.Group()
      mesh.add(motes)
      for (let mote = 0; mote < 4; mote++) {
        const angle = mote * Math.PI / 2
        glow(motes, [Math.cos(angle) * 0.42, 0.42 + mote * 0.11, Math.sin(angle) * 0.24], '#f2e6a9', 0.14, 0.65)
      }
      const marker = label(mesh, '可吃嫩草', [0, 1.08, 0], this.level.id === 1 ? '#405c46' : '#f2ecd8', 14)
      this.grassStates.push({ x, y, mesh, marker, halo, motes, fullScale, eaten: false, regrow: 0, eatTime: 0 })
    })
    this.level.nurseries.forEach((spec) => {
      const soil = cylinder(this.scene, 0.74, 0.82, 0.12, [spec.x, 0.16, 0], this.level.id === 4 ? '#8bb6c0' : '#776553')
      soil.name = `nursery-${spec.x}`
      const ripple = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.025, 6, 32), new THREE.MeshBasicMaterial({ color: '#d9e6a3', transparent: true, opacity: 0, depthWrite: false }))
      ripple.rotation.x = Math.PI / 2
      ripple.position.set(spec.x, 0.25, 0.18)
      ripple.visible = false
      this.scene.add(ripple)
      for (let pebble = 0; pebble < 7; pebble++) {
        const angle = pebble * Math.PI * 2 / 7
        sphere(this.scene, 0.075, [spec.x + Math.cos(angle) * 0.64, 0.24, Math.sin(angle) * 0.58], this.level.id === 4 ? '#c0d5d5' : '#b9a58a', [1.1, 0.65, 0.85])
      }
      const marker = label(this.scene, '＋', [spec.x, 0.94, 0], this.level.id === 1 ? '#6d6245' : '#d7cba6', 18)
      const sprout = makeGrass(this.scene, spec.x, 0.22, this.level.id === 1 ? '#7fa268' : '#8eb5a8', true)
      sprout.scale.setScalar(0.48)
      sprout.visible = false
      const shelter = new THREE.Group()
      shelter.position.set(spec.x, 0, -0.55)
      shelter.visible = false
      this.scene.add(shelter)
      if (this.level.id === 3) {
        for (const side of [-1, 1]) {
          cylinder(shelter, 0.025, 0.045, 1.25, [side * 0.68, 0.62, 0], '#69836b')
          const canopy = sphere(shelter, 0.72, [side * 0.42, 1.42, 0], side > 0 ? '#7fa28b' : '#729681', [1.15, 0.20, 0.72])
          canopy.rotation.z = side * 0.18
        }
        glow(shelter, [0, 0.85, -0.25], '#d5dfb0', 1.35, 0.20)
      }
      const roots = new THREE.Group()
      roots.position.set(spec.x, 0, 0)
      roots.visible = false
      this.scene.add(roots)
      if (this.level.id === 1) {
        const dx = spec.platformX - spec.x
        const dy = spec.platformY + spec.height / 2 + 0.08 - 0.22
        const length = Math.hypot(dx, dy)
        const vine = box(roots, [length, 0.035, 0.035], [dx / 2, 0.22 + dy / 2, 0.16], '#789666')
        vine.rotation.z = Math.atan2(dy, dx)
        for (let index = 1; index <= 4; index++) {
          const progress = index / 5
          const leaf = sphere(roots, 0.10, [dx * progress, 0.22 + dy * progress + 0.05, 0.17], index % 2 ? '#8fac78' : '#9bb883', [1.25, 0.45, 0.55])
          leaf.rotation.z = index % 2 ? 0.45 : -0.45
        }
      }
      const body = platform(this.scene, { x: spec.platformX, y: spec.platformY, w: spec.width, h: spec.height }, '#829ca6', this.level.id === 3 ? '#9dbb8f' : '#a9d0c4')
      body.active = false
      body.mesh.visible = false
      this.platforms.push(body)
      this.nurseryStates.push({ fertilized: false, platform: body, marker, sprout, shelter, roots, soil, ripple, growth: 0 })
    })
    this.level.clovers.forEach((at) => {
      const mesh = makeClover(this.scene, at)
      this.cloverStates.push({ mesh, collected: false })
    })
    this.level.buds.forEach((x) => {
      const y = this.budHeight(x)
      const { root, bud, blossom } = makeFlowerBud(this.scene, x, y, this.level.id === 1 ? '#edc7c6' : '#d2add4')
      const guideGlow = this.level.id === 2 ? glow(root, [0, 0.65, -0.25], '#cbb5e4', 1.2, 0.32) : null
      const budLabel = label(this.scene, this.level.id === 2 ? '月华花苞' : '花苞 · J 照料', [x, y + 1.45, 0], this.level.id === 1 ? '#6c5b50' : '#f2e5cf', 14)
      const petals = (blossom.children[0]?.children.slice(3, 9) ?? []).map((mesh) => ({ mesh, base: mesh.scale.clone() }))
      this.budStates.push({ x, mesh: root, bud, blossom, guideGlow, bloomed: false, bloomTime: 0, label: budLabel, petals })
    })
    this.level.dandelions.forEach((x) => {
      const { puff } = makeDandelion(this.scene, x, this.level.id === 1 ? 'meadow' : this.level.id === 2 ? 'moon' : this.level.id === 3 ? 'rain' : 'frost')
      const text = this.level.id === 1 ? '蒲公英 · 弹起后向右移动' : this.level.id === 2 ? '月光蒲公英 · 弹起后向右移动' : this.level.id === 3 ? '雨绒弹跳花 · 弹起后向右移动' : '霜花弹跳菇 · 弹起后向右移动'
      const marker = label(this.scene, text, [x, 1.55, 0], this.level.id === 1 ? '#4f644d' : '#f2ecd8', 14)
      this.dandelionStates.push({ x, puff, marker, cooldown: 0, discovered: false, squash: 0 })
    })
    this.level.enemies.forEach((spec) => this.enemies.push(new Enemy(this, spec.kind, spec.x, spec.left, spec.right, spec.boss ?? false)))
    if (this.level.id === 4) [44, 88, 132, 160].forEach((x) => this.icicles.push(new Icicle(this, x)))
    this.level.checkpoints.forEach((x) => {
      const groundY = this.groundParts.find((body) => x >= body.left + 0.2 && x <= body.right - 0.2)?.top ?? 0
      const root = new THREE.Group()
      root.position.set(x, groundY, -1.15)
      this.scene.add(root)
      cylinder(root, 0.045, 0.065, 1.05, [0, 0.525, 0], '#765b43')
      box(root, [0.88, 0.42, 0.12], [0, 1.04, 0], '#a8835c')
      const signFace = box(root, [0.74, 0.29, 0.135], [0, 1.04, 0.025], '#e4cf9d')
      for (let leaf = 0; leaf < 3; leaf++) {
        const angle = leaf * Math.PI * 2 / 3 + Math.PI / 2
        sphere(root, 0.048, [-0.20 + Math.cos(angle) * 0.055, 1.04 + Math.sin(angle) * 0.055, 0.105], '#8c9b62', [1, 1, 0.45])
      }
      box(root, [0.24, 0.035, 0.035], [0.16, 1.04, 0.105], '#b7a67c')
      if (this.level.id === 3) {
        const canopy = sphere(root, 0.42, [0, 1.66, -0.05], '#7fa28b', [1.25, 0.18, 0.72])
        canopy.rotation.z = -0.08
      }
      const light = sphere(root, 0.085, [0, 1.42, 0], '#f2dfa0', [1, 1, 0.75])
      const halo = glow(root, [0, 1.42, -0.15], '#f5dfa0', 0.85, 0.32)
      this.checkpointStates.push({ x, root, light, halo, signFace, activated: false, activationTime: -1 })
    })
    this.bell = new THREE.Group()
    this.bell.position.set(this.level.goalX, this.level.goalY, 0)
    this.scene.add(this.bell)
    cylinder(this.bell, 0.09, 0.12, 2.8, [-0.8, 1.4, 0], '#76583f')
    cylinder(this.bell, 0.09, 0.12, 2.8, [0.8, 1.4, 0], '#76583f')
    box(this.bell, [1.9, 0.16, 0.18], [0, 2.75, 0], '#8a6848')
    const clapper = new THREE.Group()
    clapper.position.y = 1.65
    this.bell.add(clapper)
    this.bellClapper = clapper
    cylinder(clapper, 0.30, 0.65, 0.85, [0, 0, 0], '#c5a65d')
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.60, 0.045, 8, 32), new THREE.MeshStandardMaterial({ color: '#e0bd6b', roughness: 0.55 }))
    rim.rotation.x = Math.PI / 2
    rim.position.set(0, -0.41, 0)
    clapper.add(rim)
    sphere(clapper, 0.11, [0, -0.50, 0], '#a98945')
    glow(clapper, [0, 0, -0.40], '#f5dc90', 2.2, 0.28)
    label(this.bell, '雨铃', [0, this.level.goalY > 1 ? 2.75 : 3.25, 0], '#ffe498', 20)
    this.buildMoonPath()
    this.buildScenery()
    if (this.player.model) this.scene.add(this.player.model)
    this.shadowY = 0
    this.playerShadow = blobShadow(this.scene)
    this.playerShadow.position.set(0, 0.025, 0)
    this.sound.setMusic(this.level.id === 1 ? 'meadow' : this.level.id === 2 ? 'thorn_forest' : this.level.id === 4 ? 'frost_exploration' : 'rain_exploration')
    this.hud.updateStats()
    this.hud.updateObjectives()
    this.onResize()
  }

  private budHeight(x: number): number {
    if (this.level.id === 2) {
      if (x === 74) return 2.95
      if (x === 177) return 4.94
    }
    return 0.10
  }

  private buildMoonPath(): void {
    if (this.level.id !== 2) return
    for (let index = 0; index < this.level.buds.length; index++) {
      const startX = this.level.buds[index]
      const endX = this.level.buds[index + 1] ?? this.level.goalX
      const startY = this.budHeight(startX) + 0.85
      const endY = this.level.buds[index + 1] === undefined ? this.level.goalY + 0.8 : this.budHeight(endX) + 0.85
      const objects: THREE.Object3D[] = []
      for (let step = 1; step <= 7; step++) {
        const progress = step / 8
        const x = THREE.MathUtils.lerp(startX, endX, progress)
        const y = THREE.MathUtils.lerp(startY, endY, progress) + Math.sin(progress * Math.PI) * 0.30
        const mote = glow(this.scene, [x, y, -0.35], '#d0b9e5', 0.22, 0.58)
        mote.visible = false
        objects.push(mote)
      }
      this.moonPathSegments.push({ index, objects })
    }
  }

  private buildScenery(): void {
    const runtime = createScenery(this.scene, this.level)
    this.parallaxLayers = runtime.layers
    this.cloudStates = runtime.clouds
    this.crownStates = runtime.crowns
    this.rainMeshes = runtime.rain
    this.waterSurface = runtime.water
    this.rainRipples = runtime.waterRipples
    this.rainEyeMaterial = runtime.rainEyeMaterial
    this.sunBreak = runtime.sunBreak
  }

  private update(dt: number): void {
    if (this.disposed) return
    this.time += dt
    this.updateScenery()
    this.updateFinishEffects(dt)
    if (this.messageTimer > 0) {
      this.messageTimer -= dt
      if (this.messageTimer <= 0) this.hud.message.style.display = 'none'
    }
    if (this.regionTimer > 0) {
      this.regionTimer -= dt
      if (this.regionTimer <= 0) this.hud.region.style.display = 'none'
    }
    if (!this.isPlaying()) {
      this.hud.updateCharge(0, false)
      this.hud.updateThreat(0)
      return
    }
    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt)
      this.updateCamera(dt)
      return
    }
    this.updateWeather(dt)
    this.updatePhasePlatforms(dt)
    this.updateLeaves()
    this.updateDandelions(dt)
    const digitalMove = (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchKeys.has('right') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchKeys.has('left') ? 1 : 0)
    this.pending.move = digitalMove || this.touchMove
    this.pending.interactHeld = this.keys.has('KeyJ') || this.touchKeys.has('interact')
    this.player.update(dt, this.pending)
    this.hud.updateCharge(this.player.biteCharge, this.player.action === 'bite_charge')
    this.updateJourney()
    this.updatePlayerShadow()
    this.pending = { move: this.pending.move, jump: false, jumpReleased: false, kick: false, interact: false, interactHeld: this.pending.interactHeld, interactReleased: false, poop: false }
    let labelEnemy: Enemy | null = null
    let labelDistance = Infinity
    for (const enemy of this.enemies) {
      if (enemy.defeated) continue
      const distance = Math.abs(enemy.x - this.player.x)
      if (distance < labelDistance && distance < (enemy.boss ? 6 : 4.2)) {
        labelEnemy = enemy
        labelDistance = distance
      }
    }
    this.enemies.forEach((enemy) => enemy.update(dt, enemy === labelEnemy))
    this.updateThreatIndicator()
    this.icicles.forEach((icicle) => icicle.update(dt))
    this.updateMusic()
    this.waves = this.waves.filter((wave) => !wave.update(dt))
    this.strikes = this.strikes.filter((strike) => {
      const done = strike.update(dt)
      if (done) removeVisual(this.scene, strike.visual)
      return !done
    })
    this.updateGrass(dt)
    this.updatePoops(dt)
    this.updateBuds(dt)
    this.updateMoonProgress(dt)
    this.updateCheckpoints(dt)
    this.updateCollectibles()
    if (this.level.id === 2 || this.level.id === 3) {
      this.objectiveTimer -= dt
      if (this.objectiveTimer <= 0) {
        this.objectiveTimer = 0.2
        this.hud.updateObjectives()
      }
    }
    this.updateHints()
    this.updateCamera(dt)
  }

  private updateScenery(): void {
    for (const layer of this.parallaxLayers) layer.group.position.x = this.camera.position.x * (1 - layer.factor)
    for (const cloud of this.cloudStates) cloud.mesh.position.x = cloud.baseX + Math.sin(this.time * 0.07 + cloud.phase) * 1.8
    for (const crown of this.crownStates) crown.mesh.rotation.z = Math.sin(this.time * 1.2 + crown.phase) * 0.018
  }

  private updateFinishEffects(dt: number): void {
    if (this.bellSwing > 0) {
      this.bellSwing = Math.max(0, this.bellSwing - dt * 0.65)
      if (this.bellClapper) this.bellClapper.rotation.z = Math.sin(this.time * 18) * this.bellSwing * 0.40
    }
    this.celebration = this.celebration.filter((petal) => {
      petal.life -= dt
      petal.vy -= dt * 1.5
      petal.mesh.position.x += petal.vx * dt
      petal.mesh.position.y += petal.vy * dt
      petal.mesh.rotation.z += dt * 4
      if (petal.life > 0) return true
      this.scene.remove(petal.mesh)
      return false
    })
  }

  private updateJourney(): void {
    if (this.level.id !== 1) return
    let next = 0
    for (let index = 0; index < MEADOW_STAGES.length; index++) {
      if (this.player.x >= MEADOW_STAGES[index].x) next = index
    }
    if (next === this.journeyStage) return
    this.journeyStage = next
    if (next > 0) {
      this.hud.showRegion(MEADOW_STAGES[next].name, MEADOW_STAGES[next].goal)
      this.regionTimer = 2.2
    } else {
      this.regionTimer = 0
      this.hud.region.style.display = 'none'
    }
  }

  private updateCheckpoints(dt: number): void {
    for (const x of this.level.checkpoints) {
      if (x <= this.respawnPoint.x || !this.player.onFloor || Math.abs(this.player.x - x) > 1.25) continue
      this.respawnPoint.set(x, 0.15, 0)
      this.activateCheckpointVisual(x)
      this.sound.playSfx('checkpoint', -9)
    }
    for (const checkpoint of this.checkpointStates) {
      if (checkpoint.activationTime < 0) continue
      checkpoint.activationTime += dt
      const progress = Math.min(1, checkpoint.activationTime / 0.55)
      const pulse = Math.sin(progress * Math.PI)
      checkpoint.root.scale.set(1 + pulse * 0.04, 1 + pulse * 0.10, 1)
      checkpoint.root.rotation.z = Math.sin(progress * Math.PI * 2) * 0.03
      checkpoint.light.position.y = 1.42 + pulse * 0.24
      ;(checkpoint.halo.material as THREE.SpriteMaterial).opacity = 0.32 + pulse * 0.38
      if (progress >= 1) {
        checkpoint.root.scale.set(1, 1, 1)
        checkpoint.root.rotation.z = 0
        checkpoint.light.position.y = 1.42
        ;(checkpoint.halo.material as THREE.SpriteMaterial).opacity = 0.32
      }
    }
  }

  private activateCheckpointVisual(x: number): void {
    const checkpoint = this.checkpointStates.find((state) => state.x === x)
    if (!checkpoint || checkpoint.activated) return
    checkpoint.activated = true
    checkpoint.activationTime = 0
    checkpoint.light.material = new THREE.MeshBasicMaterial({ color: '#a9d78d' })
    checkpoint.halo.material.color.set('#a9d78d')
    checkpoint.signFace.material = new THREE.MeshStandardMaterial({ color: '#c8d9a4', roughness: 0.78 })
  }

  private updatePlayerShadow(): void {
    if (!this.playerShadow) return
    if (this.player.onFloor && this.player.floor) this.shadowY = this.player.floor.top
    const height = Math.max(0, this.player.y - this.shadowY)
    this.playerShadow.position.set(this.player.x, this.shadowY + 0.025, 0)
    this.playerShadow.scale.setScalar(1 + Math.min(0.5, height * 0.15))
    const shadowMaterial = this.playerShadow.material as THREE.MeshBasicMaterial
    shadowMaterial.opacity = 0.28 / (1 + height * 1.4)
  }

  private updateWeather(dt: number): void {
    this.strikeCooldown -= dt
    if (this.level.id === 4 && this.player.x > 40 && this.time % 7 >= 5 && this.strikeCooldown <= 0 && !this.isRainSheltered(this.player.x)) {
      this.spawnStrike(this.player.x)
      this.strikeCooldown = 3.3
    }
    if (this.level.id !== 3) return
    if (!this.rainCleared) this.rainTime += dt
    const bossWater = this.rainCleared ? 0 : this.rainBossPhase === 1 ? 0.38 : this.rainBossPhase >= 2 ? 0.65 : 0
    const target = this.rainCleared ? 0 : Math.max(this.isStorm() ? 0.65 : 0, bossWater)
    this.waterLevel = THREE.MathUtils.lerp(this.waterLevel, target, Math.min(1, dt * 1.5))
    if (this.waterSurface) this.waterSurface.position.y = -0.72 + this.waterLevel * 0.95
    for (const ripple of this.rainRipples) {
      const cycle = (this.time * (this.isStorm() ? 0.85 : 0.45) + ripple.phase) % 1
      ripple.mesh.scale.setScalar(0.65 + cycle * 1.1)
      ;(ripple.mesh.material as THREE.MeshBasicMaterial).opacity = this.rainCleared ? 0.10 * (1 - cycle) : (0.16 + this.waterLevel * 0.20) * (1 - cycle)
    }
    if (this.rainEyeMaterial) this.rainEyeMaterial.opacity = THREE.MathUtils.lerp(this.rainEyeMaterial.opacity, this.rainCleared ? 0.08 : 0.30, Math.min(1, dt * 2))
    if (this.sunBreak) {
      this.sunBreak.visible = this.rainCleared
      this.sunBreak.material.opacity = THREE.MathUtils.lerp(this.sunBreak.material.opacity, this.rainCleared ? 0.48 : 0, Math.min(1, dt * 2))
    }
    this.rainMeshes.forEach((drop, index) => {
      const nearPlayer = Math.abs(drop.position.x - this.player.x) < 1.1
      drop.visible = !this.rainCleared && (this.isStorm() || index % 2 === 0) && (!nearPlayer || index % 3 !== 0)
      drop.position.y -= dt * 3.0
      if (drop.position.y < 0.1) drop.position.y = 6.4 + (index % 5) * 0.16
      drop.position.x = this.camera.position.x + ((index * 1.7) % 13) - 6
    })
  }

  private updateMusic(): void {
    if (this.level.id < 3) return
    const boss = this.enemies.find((enemy) => enemy.boss)
    const inBattle = boss && !boss.defeated && this.player.x > (this.level.id === 4 ? 190 : 202)
    const track = this.level.id === 4 ? 'frost' : 'rain'
    this.sound.setMusic(`${track}_${inBattle ? 'battle' : 'exploration'}`)
  }

  private updateDandelions(dt: number): void {
    for (const state of this.dandelionStates) {
      state.cooldown = Math.max(0, state.cooldown - dt)
      state.squash = Math.max(0, state.squash - dt)
      state.puff.rotation.z = Math.sin(this.time * 2 + state.x) * 0.055
      if (state.squash > 0) {
        const progress = 1 - state.squash / 0.4
        state.puff.scale.set(1.2 - progress * 0.2, 0.7 + progress * 0.3, 1.1 - progress * 0.1)
      } else {
        state.puff.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 12))
      }
      const difference = this.player.x - state.x
      state.marker.visible = Math.abs(difference) < 3.2
      const interacting = this.pending.interact || this.pending.interactHeld || this.player.action === 'bite_charge' || this.player.action === 'chew'
      if (state.cooldown > 0 || interacting || !this.player.onFloor || this.player.actionTimer > 0 || Math.abs(difference) > 0.68 || Math.abs(this.player.y - 0.10) > 0.30) continue
      state.cooldown = 0.85
      state.squash = 0.4
      this.player.bounce(14)
      this.sound.playSfx('jump', -9, 0.74)
      const target = this.cloverStates.find((clover) => !clover.collected && clover.mesh.position.x > state.x)
      const destination: THREE.Vector3Tuple = target ? [target.mesh.position.x, target.mesh.position.y, 0.1] : [state.x + 3, 3.4, 0.1]
      dandelionEffect(this.scene, [state.x, 1.0, 0.20], destination)
      if (!state.discovered) {
        state.discovered = true
        this.hud.showMessage('按住 D，落上右侧高台找金色三叶草！', 2.2)
      }
    }
  }

  private updatePhasePlatforms(dt: number): void {
    for (const body of this.phasePlatforms) {
      if (!body.phase) continue
      const cycle = (this.time + body.phase.offset) % body.phase.period
      const active = cycle < body.phase.duration
      const warning = active && cycle > body.phase.duration - 1.0
      body.active = active
      const opacity = active ? (warning ? 0.62 + Math.sin(this.time * 22) * 0.25 : 0.90) : 0.10
      body.mesh.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return
        ;(child.material as THREE.Material).opacity = opacity
        child.castShadow = active
      })
      if (!active && this.player.floor === body) {
        this.player.onFloor = false
        this.player.floor = null
      }
      body.mesh.position.y = THREE.MathUtils.lerp(body.mesh.position.y, body.baseY + (active ? 0 : -0.25), Math.min(1, dt * 9))
    }
    for (const { body, ring } of this.phaseRings) {
      if (!body.phase) continue
      const cycle = (this.time + body.phase.offset) % body.phase.period
      const active = body.active
      const progress = active ? Math.min(1, cycle / body.phase.duration) : 1
      ring.scale.setScalar(1.05 - progress * 0.72)
      ;(ring.material as THREE.MeshBasicMaterial).opacity = active ? 0.90 : 0.06
    }
  }

  private updateLeaves(): void {
    for (const leaf of this.leaves) {
      const oldX = leaf.mesh.position.x
      const oldY = leaf.mesh.position.y
      let x = leaf.baseX
      let y = leaf.baseY
      if (leaf.spec.waterDriven) {
        x += Math.sin(this.time * leaf.spec.speed + leaf.spec.phase) * leaf.spec.amplitude * 0.45
        y += this.waterLevel * leaf.spec.amplitude * 1.4 + Math.sin(this.time * leaf.spec.speed * 0.7 + leaf.spec.phase) * 0.04
      } else if (leaf.spec.vertical) y += Math.sin(this.time * leaf.spec.speed + leaf.spec.phase) * leaf.spec.amplitude
      else {
        x += Math.sin(this.time * leaf.spec.speed + leaf.spec.phase) * leaf.spec.amplitude
        y += Math.sin(this.time * leaf.spec.speed * 0.7 + leaf.spec.phase) * 0.055
      }
      const dx = x - oldX
      const dy = y - oldY
      if (this.player.floor === leaf) {
        this.player.x += dx
        this.player.y += dy
      }
      leaf.mesh.position.set(x, y, 0)
      leaf.left = x - leaf.w / 2
      leaf.right = x + leaf.w / 2
      leaf.top = y + leaf.h / 2
      leaf.bottom = y - leaf.h / 2
    }
    for (const { ring } of this.rainLeafRings) {
      ring.scale.setScalar(0.85 + this.waterLevel * 0.45)
      ;(ring.material as THREE.MeshBasicMaterial).opacity = 0.20 + this.waterLevel * 0.35
    }
  }

  private updateGrass(dt: number): void {
    const touch = window.matchMedia('(pointer: coarse)').matches
    let focusedGrass: (typeof this.grassStates)[number] | null = null
    let focusedDistance = 4.2
    for (const grass of this.grassStates) {
      if (grass.eaten) continue
      const distance = Math.abs(grass.x - this.player.x)
      if (distance < focusedDistance) {
        focusedGrass = grass
        focusedDistance = distance
      }
    }
    for (const grass of this.grassStates) {
      const distance = Math.abs(grass.x - this.player.x)
      grass.marker.visible = grass === focusedGrass
      grass.marker.element.textContent = distance < 2.1 ? (touch ? '吃嫩草' : 'J 吃嫩草') : '可吃嫩草'
      if (!grass.eaten) {
        ;(grass.halo.material as THREE.SpriteMaterial).opacity = 0.28 + Math.sin(this.time * 2.6 + grass.x) * 0.07
        grass.motes.rotation.y += dt * 0.8
        grass.motes.position.y = Math.sin(this.time * 2 + grass.x) * 0.06
      }
      if (grass.eaten) {
        grass.regrow -= dt
        if (grass.eatTime > 0) {
          grass.eatTime = Math.max(0, grass.eatTime - dt)
          const progress = 1 - grass.eatTime / 0.22
          grass.mesh.scale.set(
            grass.fullScale * (1 - progress * 0.30),
            grass.fullScale * Math.max(0.06, 1 - progress * 0.94),
            grass.fullScale * (1 - progress * 0.30),
          )
          grass.mesh.rotation.z = Math.sin(progress * Math.PI) * 0.18 * Math.sign(this.player.x - grass.x || 1)
        } else {
          grass.mesh.visible = false
        }
        if (grass.regrow <= 0) {
          grass.eaten = false
          grass.mesh.visible = true
          grass.mesh.scale.setScalar(0.05)
          grass.mesh.rotation.z = 0
          grass.halo.visible = true
          grass.motes.visible = true
        }
      } else if (grass.mesh.scale.x < grass.fullScale * 0.999) {
        const scale = THREE.MathUtils.lerp(grass.mesh.scale.x, grass.fullScale, Math.min(1, dt * 9))
        grass.mesh.scale.setScalar(scale)
      }
    }
    for (const nursery of this.nurseryStates) {
      if (!nursery.fertilized) continue
      if (nursery.growth < 1) {
        nursery.growth = Math.min(1, nursery.growth + dt / 0.36)
        const eased = 1 - Math.pow(1 - nursery.growth, 3)
        nursery.platform.mesh.scale.set(0.06 + eased * 0.94, 0.70 + eased * 0.30, 1)
        nursery.platform.mesh.position.y = nursery.platform.baseY - (1 - eased) * 0.10
        nursery.sprout.scale.setScalar(0.05 + eased * 0.43)
        nursery.shelter.scale.setScalar(0.05 + eased * 0.95)
        nursery.roots.scale.set(0.05 + eased * 0.95, 1, 1)
        nursery.soil.scale.set(1 + Math.sin(nursery.growth * Math.PI) * 0.08, 1, 1 + Math.sin(nursery.growth * Math.PI) * 0.08)
        nursery.ripple.visible = nursery.growth < 1
        nursery.ripple.scale.setScalar(0.70 + nursery.growth * 1.6)
        ;(nursery.ripple.material as THREE.MeshBasicMaterial).opacity = (1 - nursery.growth) * 0.55
      } else if (nursery.ripple.visible) {
        nursery.platform.mesh.scale.set(1, 1, 1)
        nursery.platform.mesh.position.y = nursery.platform.baseY
        nursery.sprout.scale.setScalar(0.48)
        nursery.shelter.scale.setScalar(1)
        nursery.roots.scale.set(1, 1, 1)
        nursery.soil.scale.set(1, 1, 1)
        nursery.ripple.visible = false
      }
    }
  }

  private updatePoops(dt: number): void {
    for (const poop of this.loosePoops) {
      poop.age = Math.min(0.34, poop.age + dt)
      const progress = poop.age / 0.34
      const eased = progress * progress * (3 - 2 * progress)
      poop.mesh.position.lerpVectors(poop.start, poop.target, eased)
      poop.mesh.position.y += Math.sin(progress * Math.PI) * 0.18
      poop.mesh.rotation.z += dt * 5
      const bounce = Math.sin(progress * Math.PI) * 0.12
      poop.mesh.scale.set(1 + bounce, 0.75 + bounce, 1 + bounce)
      if (poop.absorbed && progress >= 1) poop.mesh.visible = false
    }
  }

  private updateBuds(dt: number): void {
    const touch = window.matchMedia('(pointer: coarse)').matches
    const nextMoonBud = this.level.id === 2 ? this.budStates.find((state) => !state.bloomed) : null
    const moonIndex = nextMoonBud ? this.budStates.indexOf(nextMoonBud) + 1 : 5
    for (const state of this.budStates) {
      const distance = Math.abs(state.x - this.player.x)
      state.label.visible = !state.bloomed && distance < (this.level.id === 2 ? 5 : 3)
      if (this.level.id === 2) {
        state.label.element.textContent = state === nextMoonBud ? `月华花 ${moonIndex} / 5 · ${touch ? '点吃草照料' : 'J 照料'}` : `月华花苞 · ${touch ? '点吃草照料' : 'J 照料'}`
      } else {
        state.label.element.textContent = distance < 2.2 ? (touch ? '花苞 · 点吃草照料' : '花苞 · J 照料') : '花苞'
      }
      if (state.guideGlow) {
        state.guideGlow.visible = state === nextMoonBud
        ;(state.guideGlow.material as THREE.SpriteMaterial).opacity = 0.28 + Math.sin(this.time * 3) * 0.08
      }
      state.bud.rotation.z = Math.sin(this.time * 1.9 + state.x) * 0.045
      state.blossom.rotation.z = Math.sin(this.time * 1.7 + state.x) * 0.035
      if (!state.bloomed || state.bloomTime <= 0) continue
      state.bloomTime = Math.max(0, state.bloomTime - dt)
      const progress = 1 - state.bloomTime / 0.55
      state.blossom.scale.set(1, 0.65 + Math.min(1, progress * 1.5) * 0.35, 1)
      state.petals.forEach((petal, index) => {
        const local = THREE.MathUtils.clamp((progress - index * 0.055) / 0.70, 0, 1)
        const eased = 1 - Math.pow(1 - local, 3)
        const scale = Math.max(0.05, eased * (1 + Math.sin(local * Math.PI) * 0.12))
        petal.mesh.scale.copy(petal.base).multiplyScalar(scale)
      })
    }
  }

  private updateMoonProgress(dt: number): void {
    if (this.level.id !== 2) return
    for (const segment of this.moonPathSegments) {
      const visible = this.openedBuds > segment.index
      segment.objects.forEach((object) => { object.visible = visible })
    }
    if (this.moonAmbient) this.moonAmbient.intensity = THREE.MathUtils.lerp(this.moonAmbient.intensity, 1.05 + this.openedBuds * 0.08, Math.min(1, dt * 2))
    if (this.sun) this.sun.intensity = THREE.MathUtils.lerp(this.sun.intensity, 1.25 + this.openedBuds * 0.06, Math.min(1, dt * 2))
  }

  private updateCollectibles(): void {
    for (const clover of this.cloverStates) {
      if (clover.collected) continue
      clover.mesh.rotation.y += 0.025
      if (this.player.onFloor && clover.mesh.position.distanceTo(this.player.position.clone().add(new THREE.Vector3(0, 0.7, 0))) < 1.25) {
        clover.collected = true
        this.clovers++
        hitEffect(this.scene, [clover.mesh.position.x, clover.mesh.position.y, 0.2], '#f5d875')
        removeVisual(this.scene, clover.mesh)
        this.sound.playSfx('collect', -7)
        this.hud.updateObjectives()
        if (this.clovers === 5) this.hud.showMessage('金色三叶草全部找到啦！', 3)
      }
    }
  }

  private getCameraLookAhead(): number {
    const width = this.camera.right - this.camera.left
    const portrait = window.innerHeight > window.innerWidth
    if (portrait) {
      const threatAhead = this.enemies.some((enemy) => !enemy.defeated && (enemy.state === 'windup' || enemy.state === 'charge') && Math.sign(enemy.x - this.player.x) === this.player.facing && Math.abs(enemy.x - this.player.x) < 7)
      return (Math.min(2.2, width * 0.26) + (threatAhead ? 0.8 : 0)) * this.player.facing
    }
    return Math.min(2.2, width * 0.18)
  }

  private missingCloverHint(): string {
    const remaining = this.cloverStates.filter((state) => !state.collected)
    if (!remaining.length) return '三叶草全部找到了'
    const nearest = remaining.reduce((best, state) => Math.abs(state.mesh.position.x - this.player.x) < Math.abs(best.mesh.position.x - this.player.x) ? state : best)
    const x = nearest.mesh.position.x
    if (this.level.id === 2) {
      if (x < 20) return '入口小高台还有三叶草'
      if (x < 45) return '第一朵蒲公英的高台还有三叶草'
      if (x < 80) return '月影岛的高台还有三叶草'
      if (x > 105) return '浮叶谷的高台还有三叶草'
      return '第二朵蒲公英的高台还有三叶草'
    }
    if (x < 20) return '入口小高台还有三叶草'
    if (x < 45) return '第二处高台还有三叶草'
    if (x < 78) return '第一朵蒲公英的高台还有三叶草'
    if (x < 125) return '深处高台还有三叶草'
    return '第二朵蒲公英的高台还有三叶草'
  }

  private updateHints(): void {
    const touch = window.matchMedia('(pointer: coarse)').matches
    const eat = touch ? '点「吃草」' : 'J 吃嫩草'
    const kick = touch ? '点「后踢」' : 'K 后踢'
    let hint = ''
    if (!this.hasEatenGrass && this.grassStates.some((grass) => !grass.eaten && Math.abs(grass.x - this.player.x) < 1.75 && Math.abs(grass.y - this.player.y) < 1.4)) hint = `${eat}（恢复生命与饱饱值）`
    const nursery = this.nurseryStates.find((state, index) => !state.fertilized && Math.abs(this.level.nurseries[index].x - this.player.x) < 2.7)
    if (nursery) hint = this.player.fullness > 0 ? (touch ? '点「施肥」唤醒苗圃' : 'S 拉黑珍珠给苗圃施肥') : '苗圃需要肥料，先找嫩草吃'
    if (this.dandelionStates.some((state) => Math.abs(state.x - this.player.x) < 3.2)) hint = touch ? '走上去自动弹起 · 空中向右移动' : '走上去自动弹起 · 空中按 D 移向高台'
    const enemy = this.enemies.find((candidate) => !candidate.defeated && Math.abs(candidate.x - this.player.x) < 2.8)
    if (enemy) {
      if (enemy.kind === 'shell') hint = `硬壳目标 · ${kick}翻壳`
      else if (enemy.kind === 'dust') hint = touch ? '尘团吐球时跳跃躲开，追近后踢' : '尘团吐球时 Space 跳过，追近 K 后踢'
      else if (enemy.kind === 'mushroom') hint = '雨菇打开时先躲开，收伞后后踢'
      else hint = this.level.id === 3 ? '留意预警，躲开后后踢或蓄力冲咬' : '留意冲撞预警，躲开后再后踢'
    }
    if (this.level.id === 2) {
      const next = this.budStates.find((state) => !state.bloomed)
      if (next && next.x < this.player.x - 2) {
        const index = this.budStates.indexOf(next)
        hint = `第 ${index + 1} 朵月华花在身后 · 返回发光花苞`
        if (this.moonMissedIndex !== index) {
          this.moonMissedIndex = index
          this.hud.showMessage('身后还有未开放的月华花，沿柔光回去看看吧', 2.6)
        }
      } else {
        this.moonMissedIndex = -1
      }
    }
    if (this.bell && Math.abs(this.bell.position.x - this.player.x) < 3.2) {
      const boss = this.enemies.find((candidate) => candidate.boss && !candidate.defeated)
      hint = boss ? (this.level.id === 4 ? '先用六次后踢击碎守望者冰甲' : '用三次后踢或冲咬安抚雨瞳苔灵') : `${kick}雨铃`
      if (!boss && this.clovers < 5) hint += ` · ${this.missingCloverHint()}`
    }
    if (!hint && this.level.id === 1 && this.hasGrownNursery && !this.hasDefeatedEnemy && this.player.x > 23 && this.player.x < 36) hint = `${kick}反击 · 等草团冲撞后再靠近`
    if (!hint && this.level.id === 3 && this.player.x < 9) hint = '雨歇时荷叶更稳，将雨与暴雨时留意水位'
    else if (!hint && this.player.x < 6) hint = touch ? '左侧转盘移动 · 右侧按钮跳跃与后踢' : 'A / D 移动　Space 跳跃　J 吃草　K 后踢'
    this.hud.setMoonReturn(this.canMoonReturn())
    this.hud.showHint(hint)
  }

  private updateThreatIndicator(): void {
    const viewLeft = this.camera.position.x + this.camera.left
    const viewRight = this.camera.position.x + this.camera.right
    let direction: -1 | 0 | 1 = 0
    let nearest = 8
    for (const enemy of this.enemies) {
      if (enemy.defeated || (enemy.state !== 'windup' && enemy.state !== 'charge')) continue
      const distance = Math.abs(enemy.x - this.player.x)
      const offscreen = enemy.x < viewLeft || enemy.x > viewRight
      if (offscreen && distance < nearest) {
        nearest = distance
        direction = enemy.x < this.player.x ? -1 : 1
      }
    }
    for (const wave of this.waves) {
      const distance = Math.abs(wave.x - this.player.x)
      const offscreen = wave.x < viewLeft || wave.x > viewRight
      if (offscreen && distance < nearest) {
        nearest = distance
        direction = wave.x < this.player.x ? -1 : 1
      }
    }
    this.hud.updateThreat(direction)
  }

  private updateCamera(dt: number): void {
    const targetX = this.player.x + this.getCameraLookAhead()
    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, targetX, Math.min(1, dt * 3.5))
    this.cameraShake = Math.max(0, this.cameraShake - dt * 0.8)
    const shake = this.cameraFeedback ? Math.sin(this.time * 75) * this.cameraShake : 0
    const highRise = Math.max(0, this.player.y - 3) * 0.75
    this.camera.position.y = 4.8 + THREE.MathUtils.clamp(this.player.y * 0.16, 0, 1) + highRise + shake
    this.camera.lookAt(this.camera.position.x, 1.5 + THREE.MathUtils.clamp(this.player.y * 0.12, 0, 0.8) + highRise, 0)
    if (this.sun) {
      this.sun.position.x = this.camera.position.x - 5
      this.sun.target.position.x = this.camera.position.x
      this.sun.target.updateMatrixWorld()
    }
  }

  private render(): void {
    this.labelRenderer.domElement.style.display = this.mode === 'title' || this.mode === 'menu' ? 'none' : ''
    this.renderer.render(this.scene, this.camera)
    this.labelRenderer.render(this.scene, this.camera)
    window.__GAME_READY__ = true
  }

  isPlaying(): boolean {
    return this.mode === 'playing'
  }

  nextMoonBudX(): number | null {
    if (this.level.id !== 2) return null
    return this.budStates.find((state) => !state.bloomed)?.x ?? null
  }

  canMoonReturn(): boolean {
    if (this.level.id !== 2 || !this.isPlaying() || !this.player.onFloor || this.respawnPoint.x <= 0) return false
    if (Math.abs(this.player.x - this.respawnPoint.x) > 1.8) return false
    const next = this.nextMoonBudX()
    return next !== null && next < this.player.x - 2
  }

  tryMoonReturn(): void {
    if (!this.canMoonReturn()) return
    const next = this.nextMoonBudX()
    if (next === null) return
    this.player.respawn(new THREE.Vector3(next - 1.1, next > 160 ? 1.79 : 0.15, 0))
    this.camera.position.x = this.player.x + this.getCameraLookAhead()
    this.hud.showMessage('月光把你带回了未开放的花旁', 2.4)
  }

  startGame(): void {
    if (!this.ready) return
    this.sessionStarted = true
    this.mode = 'playing'
    this.hud.hideOverlays()
    if (this.level.id > 2 && this.biteUnlocked && !this.biteTutorialShown) {
      this.biteTutorialShown = true
      const touch = window.matchMedia('(pointer: coarse)').matches
      this.hud.showMessage(touch ? '蓄力冲咬：长按「吃草」蓄力，松开向前冲咬' : '蓄力冲咬：按住 J 蓄力，松开向前冲咬', 4.2)
    } else if (this.level.id === 2 && this.doubleJumpUnlocked && !this.doubleJumpTutorialShown) {
      this.doubleJumpTutorialShown = true
      this.hud.showMessage('月影二跃：在空中再按一次跳跃', 4.2)
    } else {
      this.hud.showMessage(this.level.startMessage, 3.5)
    }
  }

  startNewGame(): void {
    if (!this.ready) return
    if (!this.sessionStarted) {
      this.startGame()
      return
    }
    this.goToMeadow()
  }

  togglePause(): void {
    if (this.mode === 'playing') {
      this.mode = 'paused'
      this.hud.showPause()
    } else if (this.mode === 'paused') {
      this.mode = 'playing'
      this.hud.hideOverlays()
    }
  }

  returnToMainMenu(): void {
    if (!this.sessionStarted || this.mode === 'result') return
    this.mode = 'menu'
    this.player.vx = 0
    this.hud.showStart(true)
  }

  continueGame(): void {
    if (this.mode !== 'menu') return
    this.mode = 'playing'
    this.hud.hideOverlays()
  }

  quitGame(): void {
    this.mode = this.sessionStarted ? 'menu' : 'title'
    this.player.vx = 0
    this.hud.showQuit()
  }

  restartLevel(): void {
    this.clovers = 0
    this.grownNurseries = 0
    this.openedBuds = 0
    this.player.health = 3
    this.player.fullness = 0
    this.hud.updateStats()
    this.hud.updateObjectives()
    this.buildLevel()
    this.startGame()
  }

  goToMeadow(): void { this.loadLevel(1) }
  goToValley(): void {
    if (!this.valleyUnlocked) return
    this.loadLevel(2)
  }
  goToFrost(): void {
    if (!this.frostUnlocked) return
    this.loadLevel(3)
  }
  goToRain(): void {
    if (!this.rainUnlocked) return
    this.loadLevel(4)
  }

  private loadLevel(id: LevelId): void {
    this.level = LEVELS[id - 1]
    if (id > 1) {
      this.doubleJumpUnlocked = true
      if (id > 2) this.biteUnlocked = true
      this.savePreferences()
    }
    this.clovers = 0
    this.grownNurseries = 0
    this.openedBuds = 0
    this.time = 0
    this.rainTime = 0
    this.waterLevel = 0
    this.rainMeshes = []
    this.player.health = 3
    this.player.fullness = 0
    this.hud.updateStats()
    this.hud.updateObjectives()
    this.buildLevel()
    this.startGame()
  }

  resultAction(): void {
    if (this.level.id === 1) this.goToValley()
    else if (this.level.id === 2) this.goToFrost()
    else if (this.level.id === 3) this.goToRain()
    else this.restartLevel()
  }

  private finishLevel(): void {
    if (this.mode === 'result') return
    this.mode = 'result'
    if (this.level.id === 1 && !this.valleyUnlocked) this.valleyUnlocked = true
    if (this.level.id === 1) this.doubleJumpUnlocked = true
    if (this.level.id === 2) {
      this.frostUnlocked = true
      this.biteUnlocked = true
    }
    if (this.level.id === 3 && !this.rainUnlocked) this.rainUnlocked = true
    this.savePreferences()
    this.bellSwing = 0.85
    if (this.bell) hitEffect(this.scene, [this.bell.position.x, this.bell.position.y + 1.65, 0.4], '#f5d875')
    for (let index = 0; index < 20; index++) {
      const color = index % 3 === 0 ? '#f1c7c8' : index % 3 === 1 ? '#f3dfa0' : '#d5e2b5'
      const mesh = sphere(this.scene, 0.075, [this.level.goalX, this.level.goalY + 2.1, 0.25], color, [0.75, 1.3, 0.35])
      this.celebration.push({ mesh, vx: Math.sin(index * 2.3) * 1.8, vy: 1.5 + (index % 4) * 0.45, life: 2 + (index % 3) * 0.3 })
    }
    this.sound.playSfx('goal', -5)
    window.setTimeout(() => {
      if (this.level.id === 1) this.hud.showGemReward()
      else if (this.level.id === 2) this.hud.showBiteReward()
      else this.hud.showResult()
    }, 900)
  }

  interact(originX = this.player.x): void {
    let bud: (typeof this.budStates)[number] | null = null
    let budDistance = Infinity
    if (this.openedBuds < this.level.budTotal) {
      for (const candidate of this.budStates) {
        const distance = Math.abs(candidate.x - originX)
        if (!candidate.bloomed && distance < 2.2 && Math.abs(this.budHeight(candidate.x) - this.player.y) < 1.8 && distance < budDistance) {
          bud = candidate
          budDistance = distance
        }
      }
    }
    let grass: (typeof this.grassStates)[number] | null = null
    let grassDistance = Infinity
    for (const candidate of this.grassStates) {
      const distance = Math.abs(candidate.x - originX)
      if (!candidate.eaten && distance < 1.75 && Math.abs(candidate.y - this.player.y) < 1.4 && distance < grassDistance) {
        grass = candidate
        grassDistance = distance
      }
    }
    if (bud && (!grass || budDistance < grassDistance)) {
      bud.bloomed = true
      bud.label.visible = false
      bud.bud.visible = false
      bud.blossom.visible = true
      bud.blossom.scale.set(1, 0.65, 1)
      bud.petals.forEach((petal) => { petal.mesh.scale.copy(petal.base).multiplyScalar(0.05) })
      bud.bloomTime = 0.55
      hitEffect(this.scene, [bud.x, this.budHeight(bud.x) + 0.78, 0.15], '#efd1c5')
      this.openedBuds++
      this.player.health = Math.min(3, this.player.health + 1)
      this.player.fullness = Math.min(3, this.player.fullness + 1)
      this.hud.updateStats()
      this.sound.playSfx('grow', -8, 1.15)
      this.hud.showMessage(`花苞开啦！生命与饱饱值恢复 · ${this.openedBuds} / ${this.level.budTotal}`)
      return
    }
    if (grass) {
      grass.eaten = true
      grass.regrow = 20
      grass.eatTime = 0.22
      grass.halo.visible = false
      grass.motes.visible = false
      grass.marker.visible = false
      this.hasEatenGrass = true
      this.player.health = Math.min(3, this.player.health + 1)
      this.player.fullness = Math.min(3, this.player.fullness + 1)
      this.hud.updateStats()
      this.sound.playSfx('eat', -8)
      if (this.player.fullness === 3) this.hud.showMessage('吃饱啦，找苗圃按 S 施肥吧')
      return
    }
    const nursery = this.nurseryStates.find((state, index) => !state.fertilized && Math.abs(this.level.nurseries[index].x - originX) < 2.7)
    if (nursery) this.hud.showMessage(this.player.fullness > 0 ? '按 S 给苗圃施肥' : '苗圃需要肥料，先找嫩草吃')
  }

  finishInteraction(atX?: number): void { this.interact(atX) }

  noteEnemyDefeated(): void { this.hasDefeatedEnemy = true }

  spawnPoop(): void {
    const x = this.player.x - this.player.facing * 0.48
    const nurseryIndex = this.nurseryStates.findIndex((state, index) => !state.fertilized && Math.abs(this.level.nurseries[index].x - x) <= 2.8)
    const absorbed = nurseryIndex >= 0
    const targetX = absorbed ? this.level.nurseries[nurseryIndex].x : x
    const pearl = sphere(this.scene, 0.09, [x, 0.38, 0.1], '#282725', [1, 0.75, 1])
    this.loosePoops.push({
      mesh: pearl,
      start: pearl.position.clone(),
      target: new THREE.Vector3(targetX, absorbed ? 0.24 : 0.10, 0.1),
      age: 0,
      absorbed,
    })
    while (this.loosePoops.length > 5) {
      const oldest = this.loosePoops.shift()
      if (oldest) this.scene.remove(oldest.mesh)
    }
    this.sound.playSfx('poop', -10)
    if (absorbed) {
      const state = this.nurseryStates[nurseryIndex]
      state.fertilized = true
      state.growth = 0
      state.platform.active = true
      state.platform.mesh.visible = true
      state.platform.mesh.scale.set(0.06, 0.70, 1)
      state.platform.mesh.position.y = state.platform.baseY - 0.10
      state.sprout.visible = true
      state.sprout.scale.setScalar(0.05)
      state.shelter.visible = this.level.id === 3
      state.shelter.scale.setScalar(0.05)
      state.roots.visible = this.level.id === 1
      state.roots.scale.set(0.05, 1, 1)
      state.ripple.visible = true
      state.marker.element.textContent = '✓'
      this.grownNurseries++
      const firstMeadowBridge = this.level.id === 1 && !this.hasGrownNursery
      this.hasGrownNursery = true
      this.hud.updateObjectives()
      this.sound.playSfx('grow', -6)
      if (firstMeadowBridge) this.hud.showMessage('草路长出来啦！前方草团出现时，按 K 后踢反击', 3.4)
      else this.hud.showMessage(`黑珍珠变成养分，新的草路长出来了！ · ${this.grownNurseries} / ${this.level.nurseries.length}`)
      return
    }
    const near = this.nurseryStates.some((state, index) => !state.fertilized && Math.abs(this.level.nurseries[index].x - x) < 3.3)
    if (near) this.hud.showMessage('黑珍珠离苗圃还差一点，再靠近些')
  }

  playDoubleJumpEffect(): void {
    doubleJumpEffect(this.scene, [this.player.x, this.player.y + 0.18, 0.40], this.player.facing)
    this.sound.playSfx('jump', -8, 1.18)
    this.hud.updateStats()
  }

  performBiteAttack(): void {
    if (!this.biteUnlocked || this.level.id <= 2) return
    const direction = this.player.facing
    let connected = false
    for (const enemy of this.enemies) {
      if (enemy.defeated || this.player.biteAttemptedEnemies.has(enemy)) continue
      const difference = enemy.x - this.player.x
      if (Math.abs(enemy.y - this.player.y) > 1.5) continue
      const forward = difference * direction
      if (forward < -0.25 || forward > 1.20) continue
      const result = enemy.receiveAttack('bite')
      if (result === 'ignored') continue
      this.player.biteAttemptedEnemies.add(enemy)
      if (result === 'immune') {
        hitEffect(this.scene, [enemy.x, enemy.y + 0.72, 0.50], '#a9d8d0')
        continue
      }
      this.player.biteHitEnemies.add(enemy)
      hitEffect(this.scene, [enemy.x, enemy.y + 0.55, 0.50], '#f2c8a9')
      connected = true
    }
    if (connected) {
      this.hitStop = Math.max(this.hitStop, 0.05)
      this.cameraShake = Math.max(this.cameraShake, 0.16)
      this.sound.playSfx('hit', -5, 1.28)
    }
  }

  performAttack(kind: 'kick' | 'drop_kick'): void {
    const range = kind === 'kick' ? 2.70 : 2.0
    const direction = this.player.facing
    let connected = false
    for (const enemy of this.enemies) {
      if (enemy.defeated) continue
      const difference = enemy.x - this.player.x
      if (Math.abs(enemy.y - this.player.y) > 1.8) continue
      if (kind === 'drop_kick' ? Math.abs(difference) > range : (difference * direction < -0.35 && Math.abs(difference) > 0.65) || Math.abs(difference) > range) continue
      const result = enemy.receiveAttack()
      if (result === 'ignored') continue
      if (result === 'immune') {
        hitEffect(this.scene, [enemy.x, 0.85, 0.55], '#a9d8d0')
        continue
      }
      hitEffect(this.scene, [enemy.x, 0.65, 0.55])
      connected = true
    }
    if (this.bell && Math.abs(this.bell.position.x - this.player.x) <= range && Math.abs(this.player.y - this.level.goalY) < 1.8) {
      const boss = this.enemies.find((enemy) => enemy.boss && !enemy.defeated)
      if (boss) this.hud.showMessage(this.level.id === 4 ? '先用六次后踢击碎守望者冰甲' : '用三次后踢或冲咬安抚雨瞳苔灵')
      else {
        connected = true
        this.finishLevel()
      }
    }
    kickEffect(this.scene, [this.player.x + direction * 0.82, this.player.y + 0.62, 0.55], direction, connected)
    if (connected) {
      this.hitStop = kind === 'drop_kick' ? 0.07 : 0.055
      this.cameraShake = 0.16
      this.sound.playSfx('hit', -3, kind === 'drop_kick' ? 0.92 : 1.12)
    }
  }

  playerFell(): void {
    if (!this.isPlaying()) return
    this.player.health--
    this.hud.updateStats()
    if (this.player.health <= 0) {
      this.playerDefeated()
      return
    }
    this.player.respawn(this.respawnPoint)
    this.hud.showMessage('回到检查点，再试一次吧')
  }

  playerDefeated(): void {
    if (this.mode === 'defeat') return
    this.mode = 'defeat'
    this.player.health = 0
    this.player.vx = 0
    this.hud.showDefeat()
  }

  continueFromRest(): void {
    this.player.health = 3
    this.player.respawn(this.respawnPoint)
    this.player.invulnerability = 2.0
    this.mode = 'playing'
    this.hud.hideOverlays()
    this.hud.showMessage('休息好啦！嫩草光点会保护你一会儿')
  }

  openBossArena(): void {
    const targetX = this.level.id === 3 ? 228.5 : 210.5
    const middle = this.groundParts.find((ground) => ground.baseX === targetX)
    if (!middle || !middle.active) return
    middle.active = false
    middle.mesh.position.y = -2.1
    if (this.bossSafetyFloor) {
      this.bossSafetyFloor.active = true
      this.bossSafetyFloor.mesh.visible = true
    }
    this.hud.showMessage(this.level.id === 4 ? '祭坛裂解！浅冰台会接住你，跳去右侧！' : '祭坛下沉！浅水面会接住你，跳去右侧！', 2.4)
  }

  spawnWave(x: number, y: number, direction: number, elevated: boolean): void {
    this.waves.push(new Wave(this, x, y, direction, elevated))
  }

  spawnStrike(x: number): void {
    if (this.level.id !== 4) return
    this.strikes.push(new Strike(this, x))
  }

  clearRain(): void {
    if (this.level.id !== 3 || this.rainCleared) return
    this.rainCleared = true
    this.rainBossPhase = 0
    this.rainTime = 0
    this.waves.forEach((wave) => removeVisual(this.scene, wave.visual))
    this.waves = []
    this.rainMeshes.forEach((drop) => { drop.visible = false })
    this.rainEyeMaterial?.color.set('#ead9a6')
    if (this.sunBreak) this.sunBreak.visible = true
    this.hud.updateObjectives()
  }

  isStorm(): boolean {
    return this.level.id === 3 && !this.rainCleared && this.rainTime % 10 >= 6
  }

  isRainSheltered(x: number): boolean {
    return this.nurseryStates.some((state, index) => state.fertilized && Math.abs(this.level.nurseries[index].x - x) < 1.65)
  }

  getMovementProfile(player: Player): { acceleration: number, friction: number } {
    if (this.level.id === 4 && ((player.x > 34 && player.x < 56) || (player.x > 124 && player.x < 146))) return { acceleration: 11.4, friction: 30 }
    if (this.level.id !== 3) return { acceleration: 30, friction: 30 }
    const onGrownPath = this.nurseryStates.some((state) => state.fertilized && state.platform === player.floor)
    if (player.floor?.stable || onGrownPath || this.isRainSheltered(player.x) || (player.x > 198 && player.x < 204) || player.x > 238) return { acceleration: 30, friction: 24 }
    const mud = (player.x > 34 && player.x < 58) || (player.x > 124 && player.x < 154)
    if (mud) return this.isStorm() ? { acceleration: 14.4, friction: 4.5 } : { acceleration: 17.4, friction: 5.2 }
    return { acceleration: 21.6, friction: 8.0 }
  }

  getWindSpeed(x: number): number {
    if (this.level.id !== 4 || this.time % 7 < 5 || this.isRainSheltered(x)) return 0
    if (x > 34 && x < 56) return this.player.onFloor ? 1.8 : 3.0
    if (x > 124 && x < 146) return this.player.onFloor ? -1.8 : -3.0
    const boss = this.enemies.find((enemy) => enemy.boss && !enemy.defeated)
    if (boss && boss.hits >= 2 && x >= 190) {
      const direction = boss.hits % 4 < 2 ? 1 : -1
      return direction * (this.player.onFloor ? 1.8 : 3.0)
    }
    return 0
  }

  setTouchMove(value: number): void {
    this.touchMove = THREE.MathUtils.clamp(value, -1, 1)
  }

  setTouchAction(action: string, pressed: boolean): void {
    if (pressed) this.touchKeys.add(action)
    else this.touchKeys.delete(action)
    if (!pressed && action === 'jump') this.pending.jumpReleased = true
    if (!pressed && action === 'interact') this.pending.interactReleased = true
    if (!pressed) return
    if (action === 'jump') this.pending.jump = true
    if (action === 'kick') this.pending.kick = true
    if (action === 'interact') this.pending.interact = true
    if (action === 'poop') this.pending.poop = true
    if (action === 'pause') this.togglePause()
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat) return
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code)) event.preventDefault()
    if (event.code === 'Enter') {
      if (this.mode === 'title') this.startNewGame()
      else if (this.mode === 'menu') this.continueGame()
      else if (this.mode === 'result') this.resultAction()
      else if (this.mode === 'defeat') this.continueFromRest()
      return
    }
    if (event.code === 'Space') {
      if (this.mode === 'title') this.startNewGame()
      else if (this.mode === 'menu') this.continueGame()
      else this.pending.jump = true
    }
    if (event.code === 'Escape') this.togglePause()
    if (event.code === 'F11') {
      if (document.fullscreenElement) void document.exitFullscreen()
      else void document.documentElement.requestFullscreen()
    }
    if (event.code === 'KeyR') this.tryMoonReturn()
    if (event.code === 'KeyJ') this.pending.interact = true
    if (event.code === 'KeyK') this.pending.kick = true
    if (event.code === 'KeyS' || event.code === 'ArrowDown') this.pending.poop = true
    this.keys.add(event.code)
  }

  private onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code)
    if (event.code === 'Space') this.pending.jumpReleased = true
    if (event.code === 'KeyJ') this.pending.interactReleased = true
  }
  private onBlur = (): void => { this.keys.clear(); this.touchKeys.clear(); this.touchMove = 0 }
  private onResize = (): void => {
    const width = window.innerWidth
    const height = window.innerHeight
    const rainPortrait = this.level.id === 3 && height > width
    const viewportHeight = rainPortrait ? Math.round(height * 0.62) : height
    const offsetTop = rainPortrait ? Math.round(height * 0.16) : 0
    const aspect = width / viewportHeight
    const halfHeight = rainPortrait ? 4.4 : height > width ? 6.2 : 4.25
    this.camera.top = halfHeight
    this.camera.bottom = -halfHeight
    this.camera.left = -7.55 * aspect / (16 / 9) * (halfHeight / 4.25)
    this.camera.right = 7.55 * aspect / (16 / 9) * (halfHeight / 4.25)
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
    this.renderer.setViewport(0, 0, width, height)
    this.renderer.clear()
    this.renderer.setViewport(0, height - offsetTop - viewportHeight, width, viewportHeight)
    this.labelRenderer.setSize(width, viewportHeight)
    this.labelRenderer.domElement.style.top = `${offsetTop}px`
  }

  private loadPreferences(): void {
    try {
      const raw = localStorage.getItem('rabbit-fight-settings-v1')
      if (!raw) return
      const data = JSON.parse(raw) as Partial<SaveData>
      this.valleyUnlocked = true
      this.frostUnlocked = data.frostUnlocked ?? false
      this.rainUnlocked = data.rainUnlocked ?? false
      this.doubleJumpUnlocked = data.doubleJumpUnlocked ?? false
      this.biteUnlocked = data.biteUnlocked ?? (this.frostUnlocked || this.rainUnlocked || this.level.id > 2)
      this.soundEnabled = data.sound ?? true
      this.cameraFeedback = data.cameraFeedback ?? true
      if (this.frostUnlocked) this.rainUnlocked = true
      if (this.rainUnlocked) this.frostUnlocked = true
      this.sound.setEnabled(this.soundEnabled)
    } catch {
      // blocked or invalid local data falls back to a fresh game
    }
  }

  savePreferences(): void {
    try {
      const data: SaveData = { version: 3, valleyUnlocked: this.valleyUnlocked, frostUnlocked: this.frostUnlocked, rainUnlocked: this.rainUnlocked, doubleJumpUnlocked: this.doubleJumpUnlocked, biteUnlocked: this.biteUnlocked, sound: this.soundEnabled, cameraFeedback: this.cameraFeedback }
      localStorage.setItem('rabbit-fight-settings-v1', JSON.stringify(data))
      this.sound.setEnabled(this.soundEnabled)
    } catch {
      // storage is optional; the current session still works
    }
  }

  dispose(): void {
    this.disposed = true
    this.ready = false
    this.loop.stop()
    window.removeEventListener('resize', this.onResize)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('blur', this.onBlur)
    this.hud.dispose()
    this.sound.dispose()
    this.labelRenderer.domElement.remove()
    this.renderer.dispose()
    delete document.body.dataset.level
    delete window.__gameProbe
    window.__GAME_READY__ = false
  }
}
