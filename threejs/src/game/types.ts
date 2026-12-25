import * as THREE from 'three'

export type LevelId = 1 | 2 | 3 | 4
export type EnemyKind = 'grass' | 'dust' | 'shell' | 'mushroom' | 'firefly'
export type SurfaceKind = 'earth' | 'turf' | 'ice' | 'leaf' | 'stable'

export interface BoxSpec {
  x: number
  y: number
  w: number
  h?: number
  z?: number
  stable?: boolean
  color?: string
}

export interface LeafSpec extends BoxSpec {
  amplitude: number
  speed: number
  phase: number
  vertical?: boolean
  waterDriven?: boolean
}

export interface PhaseSpec extends BoxSpec {
  offset: number
}

export interface NurserySpec {
  x: number
  platformX: number
  platformY: number
  width: number
  height: number
}

export interface EnemySpec {
  kind: EnemyKind
  x: number
  left: number
  right: number
  boss?: boolean
}

export interface LevelSpec {
  id: LevelId
  title: string
  tagline: string
  description: string
  startMessage: string
  resultSubtitle: string
  goalX: number
  goalY: number
  budTotal: number
  background: string
  earth: string
  turf: string
  grounds: BoxSpec[]
  platforms: BoxSpec[]
  phasePlatforms?: PhaseSpec[]
  leaves: LeafSpec[]
  nurseries: NurserySpec[]
  grass: number[]
  clovers: THREE.Vector3Tuple[]
  buds: number[]
  enemies: EnemySpec[]
  checkpoints: number[]
  dandelions: number[]
  highGrass?: Array<{ x: number, y: number }>
}

export interface PlatformRuntime extends BoxSpec {
  h: number
  z: number
  top: number
  bottom: number
  left: number
  right: number
  mesh: THREE.Object3D
  active: boolean
  baseX: number
  baseY: number
  previousX: number
  previousY: number
  phase?: { period: number, duration: number, offset: number }
}

export interface SaveData {
  version: number
  valleyUnlocked: boolean
  frostUnlocked: boolean
  rainUnlocked: boolean
  doubleJumpUnlocked: boolean
  biteUnlocked: boolean
  sound: boolean
  cameraFeedback: boolean
}
