import * as THREE from 'three'
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js'
import { GameLoop } from './engine'
import { HUD } from './hud'
import { Player } from './player'
import { Enemy, Icicle, Strike, Wave } from './entities'
import { LEVELS } from './levels/data'
import { blobShadow, box, clover as makeClover, cylinder, dandelion as makeDandelion, flower, flowerBud as makeFlowerBud, glow, grass as makeGrass, hitEffect, kickEffect, label, platform, removeVisual, skyGradient, sphere } from './visuals'
import type { LevelId, LevelSpec, LeafSpec, PlatformRuntime, SaveData } from './types'
import { SoundBank } from './sound'

export interface PlayerInput {
  move: number
  jump: boolean
  jumpReleased: boolean
  kick: boolean
  interact: boolean
  poop: boolean
}

type Mode = 'title' | 'playing' | 'paused' | 'menu' | 'result' | 'defeat'

const MEADOW_STAGES = [
  { x: 0, name: '嫩芽坡', goal: '吃嫩草，给第一座苗圃施肥' },
  { x: 24.5, name: '干草捆小径', goal: '两次后踢散干草捆，小心怪物' },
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
  enemies: Enemy[] = []
  waves: Wave[] = []
  strikes: Strike[] = []
  icicles: Icicle[] = []
  clovers = 0
  grownNurseries = 0
  openedBuds = 0
  time = 0
  rainTime = 0
  waterLevel = 0
  strikeCooldown = 2.2
  waveSerial = 0
  messageTimer = 0
  regionTimer = 0
  soundEnabled = true
  cameraFeedback = true
  valleyUnlocked = false
  frostUnlocked = false
  rainUnlocked = false
  mode: Mode = 'title'
  sessionStarted = false
  respawnPoint = new THREE.Vector3(0, 0.15, 0)
  private loop: GameLoop
  private keys = new Set<string>()
  private touchKeys = new Set<string>()
  private touchMove = 0
  private pending: PlayerInput = { move: 0, jump: false, jumpReleased: false, kick: false, interact: false, poop: false }
  private nurseryStates: NurseryState[] = []
  private dandelionStates: DandelionState[] = []
  private budStates: Array<{ x: number, mesh: THREE.Group, bud: THREE.Group, blossom: THREE.Group, bloomed: boolean, bloomTime: number, label: ReturnType<typeof label> }> = []
  private cloverStates: Array<{ mesh: THREE.Group, collected: boolean }> = []
  private hayStates: Array<{ x: number, targetX: number, mesh: THREE.Group, hits: number, body: PlatformRuntime, marker: ReturnType<typeof label> }> = []
  private grassStates: Array<{ x: number, y: number, mesh: THREE.Group, marker: ReturnType<typeof label>, halo: THREE.Sprite, motes: THREE.Group, fullScale: number, eaten: boolean, regrow: number }> = []
  private bossSafetyFloor: PlatformRuntime | null = null
  private bell: THREE.Group | null = null
  private bellClapper: THREE.Group | null = null
  private bellSwing = 0
  private celebration: Array<{ mesh: THREE.Mesh, vx: number, vy: number, life: number }> = []
  private rainMeshes: THREE.Mesh[] = []
  private loosePoops: THREE.Mesh[] = []
  private groundParts: PlatformRuntime[] = []
  private sun: THREE.DirectionalLight | null = null
  private waterSurface: THREE.Mesh | null = null
  private playerShadow: THREE.Mesh | null = null
  private shadowY = 0
  private journeyStage = -1
  private hitStop = 0
  private cameraShake = 0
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
    void this.initialize()
  }

  private async initialize(): Promise<void> {
    await this.player.load()
    this.buildLevel()
    this.loop.start()
    if (this.level.id === 1) this.hud.showStart(false)
    else this.startGame()
  }

  private buildLevel(): void {
    this.labelRenderer.domElement.replaceChildren()
    this.journeyStage = -1
    this.hitStop = 0
    this.regionTimer = 0
    this.hud.region.style.display = 'none'
    if (this.scene.background instanceof THREE.CanvasTexture) this.scene.background.dispose()
    this.scene = new THREE.Scene()
    const skyColors = this.level.id === 1 ? ['#d8e9ec', '#f3e7cb'] : this.level.id === 2 ? ['#111728', '#34364f'] : this.level.id === 3 ? ['#617f93', '#aec6c8'] : ['#435d6d', '#91aaa8']
    this.scene.background = skyGradient(skyColors[0], skyColors[1])
    this.scene.fog = new THREE.Fog(this.level.background, 27, 58)
    this.scene.add(new THREE.HemisphereLight(skyColors[0], this.level.earth, this.level.id === 2 ? 1.05 : 1.55))
    this.scene.add(new THREE.AmbientLight(0xfff8ed, this.level.id === 2 ? 0.20 : 0.28))
    const sun = new THREE.DirectionalLight(0xfff5e7, this.level.id === 2 ? 1.25 : 2.0)
    this.sun = sun
    sun.position.set(-5, 9, 7)
    sun.castShadow = true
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
    this.platforms = []
    this.leaves = []
    this.phasePlatforms = []
    this.enemies = []
    this.waves = []
    this.strikes = []
    this.icicles = []
    this.nurseryStates = []
    this.dandelionStates = []
    this.budStates = []
    this.cloverStates = []
    this.hayStates = []
    this.grassStates = []
    this.groundParts = []
    this.loosePoops = []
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
    this.player.action = ''
    this.player.actionTimer = 0
    this.player.attackPending = false
    this.player.dropKicking = false
    this.player.jumpBuffer = 0
    this.player.coyoteTimer = 0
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
    const boundaryColor = this.level.id === 1 ? '#6a6b52' : '#f2e5bd'
    label(this.scene, '起点 · 安全区', [leftEdge + 1.55, 1.15, -0.75], boundaryColor, 15)
    label(this.scene, '终点 · 安全区', [rightEdge - 0.85, 1.15, -0.75], boundaryColor, 15)
    for (const spec of this.level.platforms) {
      const body = platform(this.scene, spec, this.level.earth, this.level.turf)
      this.platforms.push(body)
      if ((this.level.id === 3 && spec.x === 209) || (this.level.id === 4 && spec.x === 227)) {
        body.active = false
        body.mesh.visible = false
        this.bossSafetyFloor = body
      }
    }
    for (const spec of this.level.phasePlatforms ?? []) {
      const body = platform(this.scene, spec, '#514357', '#82a591')
      body.phase = { period: 6.5, duration: 4.6, offset: spec.offset }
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
    if (this.phasePlatforms.length) label(this.scene, '月影台 · 变淡后会熄灭', [64.5, 1.35, -0.3], '#d6cee8', 15)
    if (this.level.id === 2) {
      label(this.scene, '幽光浮叶 · 等待靠近再起跳', [43.5, 1.55, -0.4], '#c4d9ce', 14)
      label(this.scene, '月华花阶 · 沿路照料花苞', [146, 2.35, -0.4], '#e0d1e5', 15)
    }
    for (const spec of this.level.leaves) {
      const body = platform(this.scene, { ...spec, stable: true }, this.level.earth, this.level.turf)
      this.leaves.push({ ...body, spec })
      this.platforms.push(body)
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
      this.grassStates.push({ x, y, mesh, marker, halo, motes, fullScale, eaten: false, regrow: 0 })
    })
    this.level.nurseries.forEach((spec) => {
      const soil = cylinder(this.scene, 0.74, 0.82, 0.12, [spec.x, 0.16, 0], this.level.id === 3 ? '#8bb6c0' : '#776553')
      soil.name = `nursery-${spec.x}`
      for (let pebble = 0; pebble < 7; pebble++) {
        const angle = pebble * Math.PI * 2 / 7
        sphere(this.scene, 0.075, [spec.x + Math.cos(angle) * 0.64, 0.24, Math.sin(angle) * 0.58], this.level.id === 3 ? '#c0d5d5' : '#b9a58a', [1.1, 0.65, 0.85])
      }
      const marker = label(this.scene, '＋', [spec.x, 0.94, 0], this.level.id === 1 ? '#6d6245' : '#d7cba6', 18)
      const sprout = makeGrass(this.scene, spec.x, 0.22, this.level.id === 1 ? '#7fa268' : '#8eb5a8', true)
      sprout.scale.setScalar(0.48)
      sprout.visible = false
      const body = platform(this.scene, { x: spec.platformX, y: spec.platformY, w: spec.width, h: spec.height }, '#829ca6', '#a9d0c4')
      body.active = false
      body.mesh.visible = false
      this.platforms.push(body)
      this.nurseryStates.push({ fertilized: false, platform: body, marker, sprout })
    })
    this.level.clovers.forEach((at) => {
      const mesh = makeClover(this.scene, at)
      this.cloverStates.push({ mesh, collected: false })
    })
    this.level.buds.forEach((x) => {
      const y = this.budHeight(x)
      const { root, bud, blossom } = makeFlowerBud(this.scene, x, y, this.level.id === 1 ? '#edc7c6' : '#d2add4')
      const budLabel = label(this.scene, '花苞 · J 照料', [x, y + 1.45, 0], this.level.id === 1 ? '#6c5b50' : '#f2e5cf', 14)
      this.budStates.push({ x, mesh: root, bud, blossom, bloomed: false, bloomTime: 0, label: budLabel })
    })
    this.level.dandelions.forEach((x) => {
      const { puff } = makeDandelion(this.scene, x, this.level.id === 1 ? 'meadow' : this.level.id === 2 ? 'moon' : 'frost')
      const text = this.level.id === 1 ? '蒲公英 · 弹起后向右移动' : this.level.id === 2 ? '月光蒲公英 · 弹起后向右移动' : '霜花弹跳菇 · 弹起后向右移动'
      const marker = label(this.scene, text, [x, 1.55, 0], this.level.id === 1 ? '#4f644d' : '#f2ecd8', 14)
      this.dandelionStates.push({ x, puff, marker, cooldown: 0, discovered: false, squash: 0 })
    })
    this.level.enemies.forEach((spec) => this.enemies.push(new Enemy(this, spec.kind, spec.x, spec.left, spec.right, spec.boss ?? false)))
    if (this.level.id === 3) [44, 88, 132, 160].forEach((x) => this.icicles.push(new Icicle(this, x)))
    this.level.checkpoints.forEach((x) => {
      cylinder(this.scene, 0.035, 0.05, 0.85, [x, 0.43, -0.6], '#e6d5a0')
      sphere(this.scene, 0.12, [x, 0.92, -0.6], '#f2dfa0')
      glow(this.scene, [x, 0.92, -0.75], '#f5dfa0', 1.15, 0.32)
    })
    this.level.hay.forEach((x) => {
      const mesh = new THREE.Group()
      mesh.position.set(x, 0, 0)
      this.scene.add(mesh)
      box(mesh, [0.9, 0.8, 0.8], [0, 0.4, 0], '#d7c693')
      for (const band of [-0.25, 0.25]) box(mesh, [0.09, 0.82, 0.82], [band, 0.4, 0], '#b59d68')
      for (let straw = 0; straw < 4; straw++) box(mesh, [0.55, 0.025, 0.025], [0, 0.22 + straw * 0.12, 0.415], '#ead9a5')
      const marker = label(mesh, '干草捆', [0, 1.05, 0], this.level.id === 1 ? '#655b46' : '#f2e5cf', 14)
      const body = platform(this.scene, { x, y: 0.425, w: 1, h: 0.85, z: 1.2 }, '#d7c693', '#d7c693')
      body.mesh.visible = false
      this.platforms.push(body)
      this.hayStates.push({ x, targetX: x, mesh, hits: 0, body, marker })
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
    this.buildScenery()
    if (this.player.model) this.scene.add(this.player.model)
    this.shadowY = 0
    this.playerShadow = blobShadow(this.scene)
    this.playerShadow.position.set(0, 0.025, 0)
    this.sound.setMusic(this.level.id === 1 ? 'meadow' : this.level.id === 2 ? 'thorn_forest' : this.level.id === 3 ? 'frost_exploration' : 'rain_exploration')
  }

  private budHeight(x: number): number {
    if (this.level.id === 2) {
      if (x === 151) return 0.79
      if (x === 169) return 1.14
      if (x === 184) return 2.14
    }
    return 0.10
  }

  private buildScenery(): void {
    const hillColors = this.level.id === 1 ? ['#bdd1c7', '#a5bda9'] : this.level.id === 2 ? ['#303a50', '#283143'] : this.level.id === 3 ? ['#89a4ad', '#718e99'] : ['#829d9e', '#668587']
    for (let i = 0; i < Math.ceil(this.level.goalX / 9) + 4; i++) {
      const farHill = sphere(this.scene, 4.4, [i * 9 - 12, -0.55, -16], hillColors[0], [1.9, 0.38 + (i % 3) * 0.025, 0.85])
      farHill.castShadow = false
      farHill.receiveShadow = false
      if (i % 2 === 0) {
        const nearHill = sphere(this.scene, 3.8, [i * 9 - 7, -0.65, -10], hillColors[1], [1.65, 0.30 + (i % 3) * 0.025, 0.80])
        nearHill.castShadow = false
        nearHill.receiveShadow = false
      }
    }
    for (let i = 0; i < 70; i++) {
      const x = (i * 3.47) % (this.level.goalX + 8) - 3
      const decorativeGrass = makeGrass(this.scene, x, 0.12, this.level.id === 1 ? '#92a882' : '#8eb5a8')
      decorativeGrass.scale.setScalar(0.58)
    }
    for (let i = 0; i < 20; i++) {
      const cloud = new THREE.Group()
      cloud.position.set(i * 13 - 4, 4.7 + (i % 2) * 0.4, -13)
      this.scene.add(cloud)
      sphere(cloud, 0.75, [-0.65, 0, 0], this.level.id === 1 ? '#e4e7df' : '#637982', [1.1, 0.65, 0.7])
      sphere(cloud, 0.90, [0, 0.2, 0], this.level.id === 1 ? '#e4e7df' : '#637982', [1, 0.72, 0.75])
      sphere(cloud, 0.70, [0.75, -0.02, 0], this.level.id === 1 ? '#e4e7df' : '#637982', [1.15, 0.62, 0.7])
    }
    for (let i = 0; i < Math.ceil(this.level.goalX / 15); i++) {
      const x = i * 15 + 5
      if (this.level.id === 3) {
        const stalactite = cylinder(this.scene, 0, 0.46 + (i % 3) * 0.10, 2.1 + (i % 2) * 0.7, [x, 5.6, -4], '#668595')
        stalactite.rotation.z = Math.PI
        cylinder(this.scene, 0, 0.20, 0.85 + (i % 3) * 0.2, [x + 3, 0.42, -3], '#a2c5ca')
        continue
      }
      if (this.level.id === 2) {
        cylinder(this.scene, 0.12, 0.18, 1.8, [x, 0.9, -4], '#4c5266')
        sphere(this.scene, 0.85, [x, 1.9, -4], '#43445f', [1.35, 0.48, 1])
        for (let dot = 0; dot < 3; dot++) sphere(this.scene, 0.07, [x - 0.35 + dot * 0.35, 2.12, -3.25], '#b5b5d0')
        continue
      }
      const leafColor = this.level.id === 1 ? '#8fa98a' : '#587d78'
      cylinder(this.scene, 0.10, 0.16, 2.1, [x, 1.0, -4], this.level.id === 1 ? '#887461' : '#4a5e61')
      sphere(this.scene, 0.82, [x, 2.30, -4], leafColor, [1.1, 1.0, 0.85])
      sphere(this.scene, 0.68, [x - 0.52, 2.02, -4], leafColor, [1.1, 0.9, 0.85])
      sphere(this.scene, 0.64, [x + 0.50, 2.05, -4], leafColor, [1.05, 0.92, 0.85])
      const decorativeFlower = flower(this.scene, x + 2.4, 0.08, this.level.id === 1 ? '#ead0cb' : '#b8c6d4')
      decorativeFlower.scale.setScalar(0.58)
    }
    for (let i = 0; i < 28; i++) {
      const x = (i * 7.13) % this.level.goalX
      const color = this.level.id === 2 ? '#b7add7' : this.level.id === 3 ? '#d2eced' : '#f0dca0'
      glow(this.scene, [x, 0.9 + (i % 5) * 0.48, -2.5], color, 0.13 + (i % 3) * 0.035, 0.42)
    }
    if (this.level.id === 2) {
      for (const [x, width] of [[46, 6], [73, 24], [100, 6], [120, 6], [140, 6]]) {
        const water = box(this.scene, [width, 0.10, 5], [x, -0.72, 0], '#26233c')
        water.castShadow = false
      }
      const moon = new THREE.Mesh(new THREE.CircleGeometry(1.25, 48), new THREE.MeshBasicMaterial({ color: '#d8d2b9', fog: false }))
      moon.position.set(45, 4.5, -14)
      this.scene.add(moon)
      const eclipse = new THREE.Mesh(new THREE.CircleGeometry(1.17, 48), new THREE.MeshBasicMaterial({ color: '#1a2031', fog: false }))
      eclipse.position.set(45.42, 4.66, -13.9)
      this.scene.add(eclipse)
    }
    if (this.level.id === 4) {
      this.waterSurface = box(this.scene, [this.level.goalX + 24, 0.12, 7], [this.level.goalX / 2, -0.72, 0], '#526f7c')
      this.waterSurface.castShadow = false
      for (let i = 0; i < 46; i++) {
        const drop = box(this.scene, [0.018, 0.18 + (i % 3) * 0.035, 0.018], [(i * 1.7) % 13 - 6, (i * 0.71) % 6 + 0.3, -0.8 + (i % 3) * 0.6], '#b8cdd0')
        this.rainMeshes.push(drop)
      }
    }
  }

  private update(dt: number): void {
    if (this.disposed) return
    this.time += dt
    this.updateFinishEffects(dt)
    if (this.messageTimer > 0) {
      this.messageTimer -= dt
      if (this.messageTimer <= 0) this.hud.message.style.display = 'none'
    }
    if (this.regionTimer > 0) {
      this.regionTimer -= dt
      if (this.regionTimer <= 0) this.hud.region.style.display = 'none'
    }
    if (!this.isPlaying()) return
    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt)
      this.updateCamera(dt)
      return
    }
    this.updateWeather(dt)
    this.updatePhasePlatforms()
    this.updateLeaves()
    this.updateDandelions(dt)
    this.updateHay(dt)
    const digitalMove = (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchKeys.has('right') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchKeys.has('left') ? 1 : 0)
    this.pending.move = digitalMove || this.touchMove
    this.player.update(dt, this.pending)
    this.updateJourney()
    this.updatePlayerShadow()
    this.pending = { move: this.pending.move, jump: false, jumpReleased: false, kick: false, interact: false, poop: false }
    this.enemies.forEach((enemy) => enemy.update(dt))
    this.icicles.forEach((icicle) => icicle.update(dt))
    this.updateMusic()
    this.waves = this.waves.filter((wave) => !wave.update(dt))
    this.strikes = this.strikes.filter((strike) => {
      const done = strike.update(dt)
      if (done) removeVisual(this.scene, strike.visual)
      return !done
    })
    this.updateGrass(dt)
    this.updateBuds(dt)
    this.updateCheckpoints()
    this.updateCollectibles()
    this.updateHints()
    this.updateCamera(dt)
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
    if (next > 1) {
      this.journeyStage = next
      this.regionTimer = 0
      this.hud.region.style.display = 'none'
      return
    }
    if (next === this.journeyStage) return
    this.journeyStage = next
    const stage = MEADOW_STAGES[next]
    this.hud.showRegion(stage.name, stage.goal)
  }

  private updateCheckpoints(): void {
    for (const x of this.level.checkpoints) {
      if (x <= this.respawnPoint.x || this.player.x < x) continue
      this.respawnPoint.set(x, 0.15, 0)
      this.sound.playSfx('checkpoint', -9)
      this.hud.showMessage('嫩草光点：已记录检查点', 1.8)
    }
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
    if (this.level.id === 3 && this.player.x > 40 && this.time % 7 >= 5 && this.strikeCooldown <= 0 && !this.isRainSheltered(this.player.x)) {
      this.spawnStrike(this.player.x)
      this.strikeCooldown = 3.3
    }
    if (this.level.id !== 4) return
    this.rainTime += dt
    const target = this.isStorm() ? 0.65 : 0
    this.waterLevel = THREE.MathUtils.lerp(this.waterLevel, target, Math.min(1, dt * 1.5))
    if (this.waterSurface) this.waterSurface.position.y = -0.72 + this.waterLevel * 0.35
    if (this.isStorm() && this.strikeCooldown <= 0) {
      if (!this.isRainSheltered(this.player.x)) this.spawnStrike(this.player.x)
      this.strikeCooldown = 3.3
    }
    if (!this.isStorm()) this.strikeCooldown = 2.2
    this.rainMeshes.forEach((drop, index) => {
      drop.visible = this.isStorm() || index % 2 === 0
      drop.position.y -= dt * 3.0
      if (drop.position.y < 0.1) drop.position.y = 6.4 + (index % 5) * 0.16
      drop.position.x = this.camera.position.x + ((index * 1.7) % 13) - 6
    })
  }

  private updateMusic(): void {
    if (this.level.id < 3) return
    const boss = this.enemies.find((enemy) => enemy.boss)
    const inBattle = boss && !boss.defeated && this.player.x > (this.level.id === 3 ? 190 : 202)
    const track = this.level.id === 3 ? 'frost' : 'rain'
    this.sound.setMusic(`${track}_${inBattle ? 'battle' : 'exploration'}`)
  }

  private updateHay(dt: number): void {
    for (const hay of this.hayStates) {
      hay.marker.visible = Math.abs(hay.x - this.player.x) < 4
      hay.mesh.rotation.z = THREE.MathUtils.lerp(hay.mesh.rotation.z, hay.hits > 0 ? 0.10 : 0, Math.min(1, dt * 9))
      if (Math.abs(hay.targetX - hay.x) < 0.005) continue
      hay.x = THREE.MathUtils.lerp(hay.x, hay.targetX, Math.min(1, dt * 10))
      hay.mesh.position.x = hay.x
      hay.body.mesh.position.x = hay.x
      hay.body.left = hay.x - hay.body.w / 2
      hay.body.right = hay.x + hay.body.w / 2
    }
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
      if (state.cooldown > 0 || !this.player.onFloor || this.player.actionTimer > 0 || Math.abs(difference) > 0.68 || Math.abs(this.player.y - 0.10) > 0.30) continue
      state.cooldown = 0.85
      state.squash = 0.4
      this.player.bounce(14)
      this.sound.playSfx('jump', -9, 0.74)
      hitEffect(this.scene, [state.x, 1.0, 0.15], '#fff5dc')
      if (!state.discovered) {
        state.discovered = true
        this.hud.showMessage('按住 D，落上右侧高台找金色三叶草！', 2.2)
      }
    }
  }

  private updatePhasePlatforms(): void {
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
    }
  }

  private updateLeaves(): void {
    for (const leaf of this.leaves) {
      const oldX = leaf.mesh.position.x
      const oldY = leaf.mesh.position.y
      let x = leaf.baseX
      let y = leaf.baseY
      if (leaf.spec.waterDriven) y += this.waterLevel
      else if (leaf.spec.vertical) y += Math.sin(this.time * leaf.spec.speed + leaf.spec.phase) * leaf.spec.amplitude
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
  }

  private updateGrass(dt: number): void {
    const touch = window.matchMedia('(pointer: coarse)').matches
    for (const grass of this.grassStates) {
      const distance = Math.abs(grass.x - this.player.x)
      grass.marker.visible = !grass.eaten && distance < 4.2
      grass.marker.element.textContent = distance < 2.1 ? (touch ? '吃嫩草' : 'J 吃嫩草') : '可吃嫩草'
      if (!grass.eaten) {
        ;(grass.halo.material as THREE.SpriteMaterial).opacity = 0.28 + Math.sin(this.time * 2.6 + grass.x) * 0.07
        grass.motes.rotation.y += dt * 0.8
        grass.motes.position.y = Math.sin(this.time * 2 + grass.x) * 0.06
      }
      if (grass.eaten) {
        grass.regrow -= dt
        if (grass.regrow <= 0) {
          grass.eaten = false
          grass.mesh.visible = true
          grass.mesh.scale.setScalar(0.05)
        }
      } else if (grass.mesh.scale.x < grass.fullScale * 0.999) {
        const scale = THREE.MathUtils.lerp(grass.mesh.scale.x, grass.fullScale, Math.min(1, dt * 9))
        grass.mesh.scale.setScalar(scale)
      }
    }
    for (const nursery of this.nurseryStates) {
      if (!nursery.fertilized || nursery.sprout.scale.x >= 0.479) continue
      nursery.sprout.scale.setScalar(THREE.MathUtils.lerp(nursery.sprout.scale.x, 0.48, Math.min(1, dt * 8)))
    }
  }

  private updateBuds(dt: number): void {
    const touch = window.matchMedia('(pointer: coarse)').matches
    for (const state of this.budStates) {
      const distance = Math.abs(state.x - this.player.x)
      state.label.visible = !state.bloomed && distance < 3
      state.label.element.textContent = distance < 2.2 ? (touch ? '花苞 · 点吃草照料' : '花苞 · J 照料') : '花苞'
      state.bud.rotation.z = Math.sin(this.time * 1.9 + state.x) * 0.045
      state.blossom.rotation.z = Math.sin(this.time * 1.7 + state.x) * 0.035
      if (!state.bloomed || state.bloomTime <= 0) continue
      state.bloomTime = Math.max(0, state.bloomTime - dt)
      const progress = 1 - state.bloomTime / 0.4
      const scale = Math.min(1, progress * 1.35) + Math.sin(progress * Math.PI) * 0.12
      state.blossom.scale.setScalar(scale)
    }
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
        this.hud.showMessage(this.clovers === 5 ? '金色三叶草全部找到啦！' : `找到金色三叶草 ${this.clovers} / 5`, this.clovers === 5 ? 3 : 2.2)
      }
    }
  }

  private getCameraLookAhead(): number {
    return Math.min(2.2, (this.camera.right - this.camera.left) * 0.18)
  }

  private missingCloverHint(): string {
    const remaining = this.cloverStates.filter((state) => !state.collected)
    if (!remaining.length) return '三叶草全部找到了'
    const nearest = remaining.reduce((best, state) => Math.abs(state.mesh.position.x - this.player.x) < Math.abs(best.mesh.position.x - this.player.x) ? state : best)
    const x = nearest.mesh.position.x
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
    if (this.grassStates.some((grass) => !grass.eaten && Math.abs(grass.x - this.player.x) < 1.75 && Math.abs(grass.y - this.player.y) < 1.4)) hint = `${eat}（恢复生命与饱饱值）`
    const nursery = this.nurseryStates.find((state, index) => !state.fertilized && Math.abs(this.level.nurseries[index].x - this.player.x) < 2.7)
    if (nursery) hint = this.player.fullness > 0 ? (touch ? '点「施肥」唤醒苗圃' : 'S 拉黑珍珠给苗圃施肥') : '苗圃需要肥料，先找嫩草吃'
    if (this.dandelionStates.some((state) => Math.abs(state.x - this.player.x) < 3.2)) hint = touch ? '走上去自动弹起 · 空中向右移动' : '走上去自动弹起 · 空中按 D 移向高台'
    const enemy = this.enemies.find((candidate) => !candidate.defeated && Math.abs(candidate.x - this.player.x) < 2.8)
    if (enemy) {
      if (enemy.kind === 'shell') hint = `硬壳目标 · ${kick}翻壳`
      else if (enemy.kind === 'dust') hint = touch ? '尘团吐球时跳跃躲开，追近后踢' : '尘团吐球时 Space 跳过，追近 K 后踢'
      else if (enemy.kind === 'mushroom') hint = '雨菇打开时先躲开，收伞后后踢'
      else hint = '留意冲撞预警，躲开后再后踢'
    }
    if (this.hayStates.some((hay) => Math.abs(hay.x - this.player.x) < 2.2)) hint = `${kick}干草捆 · 两次后踢散开`
    if (this.bell && Math.abs(this.bell.position.x - this.player.x) < 3.2) {
      const boss = this.enemies.find((candidate) => candidate.boss && !candidate.defeated)
      hint = boss ? (this.level.id === 3 ? '先用六次后踢击碎守望者冰甲' : '先用三次后踢安抚雨瞳苔灵') : `${kick}雨铃`
      if (!boss && this.clovers < 5) hint += ` · ${this.missingCloverHint()}`
    }
    if (!hint && this.player.x < 6) hint = touch ? '左侧转盘移动 · 右侧按钮跳跃与后踢' : 'A / D 移动　Space 跳跃　J 吃草　K 后踢'
    this.hud.showHint(hint)
  }

  private updateCamera(dt: number): void {
    const targetX = this.player.x + this.getCameraLookAhead()
    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, targetX, Math.min(1, dt * 3.5))
    this.cameraShake = Math.max(0, this.cameraShake - dt * 0.8)
    const shake = this.cameraFeedback ? Math.sin(this.time * 75) * this.cameraShake : 0
    this.camera.position.y = 4.8 + THREE.MathUtils.clamp(this.player.y * 0.16, 0, 1) + shake
    this.camera.lookAt(this.camera.position.x, 1.5 + THREE.MathUtils.clamp(this.player.y * 0.12, 0, 0.8), 0)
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

  startGame(): void {
    this.sessionStarted = true
    this.mode = 'playing'
    this.hud.hideOverlays()
    this.hud.showMessage(this.level.startMessage, 3.5)
  }

  startNewGame(): void {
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
    if (this.level.id === 2 && !this.frostUnlocked) this.frostUnlocked = true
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
    window.setTimeout(() => this.hud.showResult(), 900)
  }

  interact(): void {
    if (this.openedBuds < this.level.budTotal) {
      const bud = this.budStates.find((candidate) => !candidate.bloomed && Math.abs(candidate.x - this.player.x) < 2.2 && Math.abs(this.budHeight(candidate.x) - this.player.y) < 1.8)
      if (bud) {
        bud.bloomed = true
        bud.label.visible = false
        bud.bud.visible = false
        bud.blossom.visible = true
        bud.blossom.scale.setScalar(0.05)
        bud.bloomTime = 0.4
        hitEffect(this.scene, [bud.x, this.budHeight(bud.x) + 0.78, 0.15], '#efd1c5')
        this.openedBuds++
        this.player.health = Math.min(3, this.player.health + 1)
        this.player.fullness = Math.min(3, this.player.fullness + 1)
        this.hud.updateStats()
        this.sound.playSfx('grow', -8, 1.15)
        this.hud.showMessage(`花苞开啦！生命与饱饱值恢复 · ${this.openedBuds} / ${this.level.budTotal}`)
        return
      }
    }
    const grass = this.grassStates.find((state) => !state.eaten && Math.abs(state.x - this.player.x) < 1.75 && Math.abs(state.y - this.player.y) < 1.4)
    if (grass) {
      grass.eaten = true
      grass.regrow = 20
      grass.mesh.visible = false
      this.player.health = Math.min(3, this.player.health + 1)
      this.player.fullness = Math.min(3, this.player.fullness + 1)
      this.hud.updateStats()
      this.sound.playSfx('eat', -8)
      this.hud.showMessage(this.player.fullness === 3 ? '吃饱啦，找苗圃按 S 施肥吧' : '嫩草真好吃！生命与饱饱值恢复')
      return
    }
    const nursery = this.nurseryStates.find((state, index) => !state.fertilized && Math.abs(this.level.nurseries[index].x - this.player.x) < 2.7)
    if (nursery) this.hud.showMessage(this.player.fullness > 0 ? '按 S 给苗圃施肥' : '苗圃需要肥料，先找嫩草吃')
  }

  finishInteraction(): void { this.interact() }

  spawnPoop(): void {
    const x = this.player.x - this.player.facing * 0.48
    const pearl = sphere(this.scene, 0.09, [x, 0.10, 0.1], '#282725', [1, 0.75, 1])
    this.loosePoops.push(pearl)
    while (this.loosePoops.length > 5) {
      const oldest = this.loosePoops.shift()
      if (oldest) this.scene.remove(oldest)
    }
    this.sound.playSfx('poop', -10)
    let fertilized = false
    for (let index = 0; index < this.nurseryStates.length; index++) {
      const state = this.nurseryStates[index]
      if (state.fertilized || Math.abs(this.level.nurseries[index].x - x) > 2.8) continue
      state.fertilized = true
      fertilized = true
      state.platform.active = true
      state.platform.mesh.visible = true
      state.sprout.visible = true
      state.sprout.scale.setScalar(0.05)
      state.marker.element.textContent = '✓'
      this.grownNurseries++
      this.hud.updateObjectives()
      this.sound.playSfx('grow', -6)
      this.hud.showMessage(`黑珍珠变成养分，新的草路长出来了！ · ${this.grownNurseries} / 6`)
      break
    }
    if (!fertilized) {
      const near = this.nurseryStates.some((state, index) => !state.fertilized && Math.abs(this.level.nurseries[index].x - x) < 3.3)
      if (near) this.hud.showMessage('黑珍珠离苗圃还差一点，再靠近些')
    }
  }

  performAttack(kind: 'kick' | 'drop_kick'): void {
    const range = kind === 'kick' ? 2.70 : 2.0
    const direction = this.player.facing
    kickEffect(this.scene, [this.player.x + direction * 0.82, this.player.y + 0.62, 0.55], direction)
    let connected = false
    for (const enemy of this.enemies) {
      if (enemy.defeated) continue
      const difference = enemy.x - this.player.x
      if (Math.abs(enemy.y - this.player.y) > 1.8) continue
      if (kind === 'drop_kick' ? Math.abs(difference) > range : (difference * direction < -0.35 && Math.abs(difference) > 0.65) || Math.abs(difference) > range) continue
      enemy.receiveAttack()
      hitEffect(this.scene, [enemy.x, 0.65, 0.55])
      connected = true
    }
    for (const hay of this.hayStates) {
      if (Math.abs(hay.x - this.player.x) > range || Math.abs(hay.targetX - hay.x) > 0.01) continue
      connected = true
      hay.hits++
      hitEffect(this.scene, [hay.x, 0.65, 0.45], '#d8c493')
      if (hay.hits === 1) {
        hay.targetX = hay.x + this.player.facing * 2
        this.hud.showMessage('干草捆松动了，再后踢一次就能散开')
      } else {
        hay.body.active = false
        hay.body.mesh.visible = false
        removeVisual(this.scene, hay.mesh)
        this.sound.playSfx('grow', -12, 1.45)
      }
    }
    this.hayStates = this.hayStates.filter((hay) => hay.mesh.parent)
    if (this.bell && Math.abs(this.bell.position.x - this.player.x) <= range && Math.abs(this.player.y - this.level.goalY) < 1.8) {
      const boss = this.enemies.find((enemy) => enemy.boss && !enemy.defeated)
      if (boss) this.hud.showMessage(this.level.id === 3 ? '先用六次后踢击碎守望者冰甲' : '先用三次后踢安抚雨瞳苔灵')
      else {
        connected = true
        this.finishLevel()
      }
    }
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
    const middle = this.groundParts[this.level.id === 4 ? 8 : 7]
    if (!middle.active) return
    middle.active = false
    middle.mesh.position.y = -2.1
    if (this.bossSafetyFloor) {
      this.bossSafetyFloor.active = true
      this.bossSafetyFloor.mesh.visible = true
    }
    this.hud.showMessage('祭坛下沉！浅水面会接住你，跳去右侧！', 2.4)
  }

  spawnWave(x: number, y: number, direction: number, elevated: boolean): void {
    this.waves.push(new Wave(this, x, y, direction, elevated))
  }

  spawnStrike(x: number): void {
    this.strikes.push(new Strike(this, x))
  }

  isStorm(): boolean {
    return this.level.id === 4 && this.rainTime % 10 >= 6
  }

  isRainSheltered(x: number): boolean {
    return this.nurseryStates.some((state, index) => state.fertilized && Math.abs(this.level.nurseries[index].x - x) < 1.65)
  }

  getMovementProfile(player: Player): { acceleration: number, friction: number } {
    if (this.level.id === 3 && ((player.x > 34 && player.x < 56) || (player.x > 124 && player.x < 146))) return { acceleration: 11.4, friction: 30 }
    if (this.level.id !== 4) return { acceleration: 30, friction: 30 }
    const onGrownPath = this.nurseryStates.some((state) => state.fertilized && state.platform === player.floor)
    if (player.floor?.stable || onGrownPath || this.isRainSheltered(player.x) || (player.x > 198 && player.x < 204) || player.x > 238) return { acceleration: 30, friction: 24 }
    const mud = (player.x > 34 && player.x < 58) || (player.x > 124 && player.x < 154)
    if (mud) return this.isStorm() ? { acceleration: 14.4, friction: 4.5 } : { acceleration: 17.4, friction: 5.2 }
    return { acceleration: 21.6, friction: 8.0 }
  }

  getWindSpeed(x: number): number {
    if (this.level.id !== 3 || this.time % 7 < 5 || this.isRainSheltered(x)) return 0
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
    if (event.code === 'KeyJ') this.pending.interact = true
    if (event.code === 'KeyK') this.pending.kick = true
    if (event.code === 'KeyS' || event.code === 'ArrowDown') this.pending.poop = true
    this.keys.add(event.code)
  }

  private onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code)
    if (event.code === 'Space') this.pending.jumpReleased = true
  }
  private onBlur = (): void => { this.keys.clear(); this.touchKeys.clear(); this.touchMove = 0 }
  private onResize = (): void => {
    const aspect = window.innerWidth / window.innerHeight
    this.camera.left = -7.55 * aspect / (16 / 9)
    this.camera.right = 7.55 * aspect / (16 / 9)
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(window.innerWidth, window.innerHeight, false)
    this.labelRenderer.setSize(window.innerWidth, window.innerHeight)
  }

  private loadPreferences(): void {
    try {
      const raw = localStorage.getItem('rabbit-fight-settings-v1')
      if (!raw) return
      const data = JSON.parse(raw) as Partial<SaveData>
      this.valleyUnlocked = data.valleyUnlocked ?? false
      this.frostUnlocked = data.frostUnlocked ?? false
      this.rainUnlocked = data.rainUnlocked ?? false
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
      const data: SaveData = { version: 1, valleyUnlocked: this.valleyUnlocked, frostUnlocked: this.frostUnlocked, rainUnlocked: this.rainUnlocked, sound: this.soundEnabled, cameraFeedback: this.cameraFeedback }
      localStorage.setItem('rabbit-fight-settings-v1', JSON.stringify(data))
      this.sound.setEnabled(this.soundEnabled)
    } catch {
      // storage is optional; the current session still works
    }
  }

  dispose(): void {
    this.disposed = true
    this.loop.stop()
    window.removeEventListener('resize', this.onResize)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('blur', this.onBlur)
    this.hud.dispose()
    this.sound.dispose()
    this.labelRenderer.domElement.remove()
    this.renderer.dispose()
    delete window.__gameProbe
    window.__GAME_READY__ = false
  }
}
