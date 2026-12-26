import * as THREE from 'three'
import { box, cylinder, flower, glow, grass, sphere } from './visuals'
import type { LevelSpec } from './types'

export interface SceneryLayer {
  group: THREE.Group
  factor: number
}

export interface SceneryRuntime {
  layers: SceneryLayer[]
  clouds: Array<{ mesh: THREE.Group, baseX: number, phase: number }>
  crowns: Array<{ mesh: THREE.Object3D, phase: number }>
  rain: THREE.Mesh[]
  water: THREE.Group | null
  waterRipples: Array<{ mesh: THREE.Mesh, phase: number }>
  rainEyeMaterial: THREE.MeshBasicMaterial | null
  sunBreak: THREE.Sprite | null
}

interface Palette {
  far: string
  middle: string
  leaves: string[]
  trunk: string
  soil: string
}

const PALETTES: Record<number, Palette> = {
  1: { far: '#bfd2c5', middle: '#a5bda9', leaves: ['#91ac90', '#87a382', '#9bb69a'], trunk: '#8a7663', soil: '#8b7565' },
  2: { far: '#27324b', middle: '#303a50', leaves: ['#354056', '#3b475d', '#45546a'], trunk: '#34364a', soil: '#4b3d4c' },
  3: { far: '#536f7b', middle: '#688a88', leaves: ['#6f9384', '#82a694', '#5e8378'], trunk: '#526b67', soil: '#4e6268' },
  4: { far: '#6e8c9d', middle: '#89a4ad', leaves: ['#a9ced3', '#c1dfe1', '#8fb7c4'], trunk: '#526b7b', soil: '#526b7b' },
}

function layer(scene: THREE.Scene, factor: number): SceneryLayer {
  const group = new THREE.Group()
  scene.add(group)
  return { group, factor }
}

function shrub(parent: THREE.Object3D, x: number, z: number, palette: Palette, variant: number): void {
  sphere(parent, 0.28, [x, 0.16, z], palette.leaves[variant % palette.leaves.length], [1.25, 0.65, 0.72])
  sphere(parent, 0.22, [x + 0.26, 0.13, z], palette.leaves[(variant + 1) % palette.leaves.length], [1.1, 0.60, 0.70])
}

function cloud(parent: THREE.Object3D, x: number, y: number, color: string, scale: number): THREE.Group {
  const group = new THREE.Group()
  group.position.set(x, y, -13)
  group.scale.setScalar(scale)
  parent.add(group)
  sphere(group, 0.62, [-0.58, 0, 0], color, [1.05, 0.52, 0.70])
  sphere(group, 0.82, [0.02, 0.16, 0], color, [1.0, 0.62, 0.75])
  sphere(group, 0.58, [0.65, -0.03, 0], color, [1.15, 0.48, 0.65])
  group.traverse((child) => { if (child instanceof THREE.Mesh) child.castShadow = false })
  return group
}

function meadowTree(parent: THREE.Object3D, x: number, palette: Palette, variant: number): void {
  const root = new THREE.Group()
  root.position.set(x, 0, -5)
  parent.add(root)
  cylinder(root, 0.09, 0.15, 1.45, [0, 0.72, 0], palette.trunk)
  sphere(root, 0.78, [0, 1.68, 0], palette.leaves[variant % palette.leaves.length], [1.10, 0.82, 0.85])
  sphere(root, 0.58, [-0.55, 1.52, 0.04], palette.leaves[(variant + 1) % palette.leaves.length], [1.05, 0.72, 0.82])
  sphere(root, 0.54, [0.55, 1.50, 0.02], palette.leaves[(variant + 2) % palette.leaves.length], [1.05, 0.70, 0.82])
}

function mushroom(parent: THREE.Object3D, x: number, z: number, scale: number): void {
  const root = new THREE.Group()
  root.position.set(x, 0, z)
  root.scale.setScalar(scale)
  parent.add(root)
  cylinder(root, 0.055, 0.075, 0.45, [0, 0.22, 0], '#596070')
  sphere(root, 0.30, [0, 0.48, 0], '#4a4b67', [1.2, 0.45, 1])
  sphere(root, 0.035, [-0.08, 0.57, 0.26], '#b5b5d0')
  sphere(root, 0.035, [0.10, 0.58, 0.25], '#b5b5d0')
}

function ripple(parent: THREE.Object3D, x: number, y: number, z: number, radius: number, color: string): void {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.015, 5, 28), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.38, depthWrite: false }))
  ring.rotation.x = Math.PI / 2
  ring.position.set(x, y, z)
  parent.add(ring)
}

function rainWater(level: LevelSpec): { root: THREE.Group, ripples: Array<{ mesh: THREE.Mesh, phase: number }> } {
  const root = new THREE.Group()
  root.position.set(level.goalX / 2, -0.72, 0)
  const surface = box(root, [level.goalX + 24, 0.12, 7], [0, 0, 0], '#4f7480')
  surface.castShadow = false
  const waterline = box(root, [level.goalX + 24, 0.025, 0.035], [0, 0.074, 3.52], '#9fc4bd')
  waterline.castShadow = false
  const underlight = box(root, [level.goalX + 24, 0.018, 0.025], [0, -0.02, 3.54], '#6f9b9b')
  underlight.castShadow = false
  const ripples: Array<{ mesh: THREE.Mesh, phase: number }> = []
  for (let index = 0; index < 18; index++) {
    const radius = 0.18 + (index % 3) * 0.07
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.012, 5, 24), new THREE.MeshBasicMaterial({ color: '#b5d3ca', transparent: true, opacity: 0.28, depthWrite: false }))
    ring.rotation.x = Math.PI / 2
    ring.position.set(-level.goalX / 2 + 3 + (index * 13.7) % level.goalX, 0.086, 2.5 - (index % 3) * 0.72)
    root.add(ring)
    ripples.push({ mesh: ring, phase: index * 0.61 })
  }
  return { root, ripples }
}

export function createScenery(scene: THREE.Scene, level: LevelSpec): SceneryRuntime {
  const palette = PALETTES[level.id]
  const runtime: SceneryRuntime = { layers: [], clouds: [], crowns: [], rain: [], water: null, waterRipples: [], rainEyeMaterial: null, sunBreak: null }
  const far = layer(scene, 0.12)
  const middle = layer(scene, 0.34)
  const near = layer(scene, 0.66)
  const air = layer(scene, 0.10)
  runtime.layers.push(far, middle, near, air)

  for (let i = 0; i < Math.ceil(level.goalX / 12) + 3; i++) {
    const x = i * 12 - 12
    sphere(far.group, 4.0, [x, -0.65 - (i % 2) * 0.20, -16], palette.far, [1.9 + (i % 3) * 0.18, 0.34 + (i % 3) * 0.035, 0.82])
    if (i % 2 === 0) sphere(middle.group, 3.5, [x + 4, -0.70, -10], palette.middle, [1.6, 0.28 + (i % 3) * 0.03, 0.78])
  }

  if (level.id === 1) {
    for (let i = 0; i < Math.ceil(level.goalX / 14); i++) {
      const x = i * 14 + 3 + (i % 3) * 1.1
      shrub(middle.group, x + 3, -7, palette, i)
      sphere(scene, 0.25, [x, 0.06, -4], '#9da28d', [1.25, 0.55, 0.8])
      if (i % 3 === 0) {
        sphere(scene, 0.90, [x + 4, -0.08, -4.5], '#a9c7c4', [1.55, 0.08, 0.75])
        ripple(scene, x + 4, -0.02, -4.5, 0.30, '#d4e1d7')
      }
      if (i % 2 === 0) {
        const smallFlower = flower(scene, x + 2.6, 0.06, '#ead0cb')
        smallFlower.scale.setScalar(0.48)
      }
    }
    for (const [index, x] of [40, 85, 118].entries()) meadowTree(scene, x, palette, index)
    const bellFlower = flower(scene, 147.5, 0.06, '#ead0cb')
    bellFlower.scale.setScalar(0.42)
    for (const x of [142.5, 145, 148.5]) glow(scene, [x, 0.48, -0.6], '#ead9a0', 0.24, 0.24)
  } else if (level.id === 2) {
    for (let i = 0; i < Math.ceil(level.goalX / 14); i++) {
      const x = i * 14 + 3 + (i % 2) * 1.3
      sphere(near.group, 0.48, [x, -0.03, -4.5], palette.soil, [1.4, 0.15, 0.85])
      const rock = sphere(near.group, 0.42, [x, 0.30, -4.5], palette.leaves[i % palette.leaves.length], [0.90, 0.70 + (i % 3) * 0.12, 0.80])
      rock.rotation.z = (i % 2 ? 0.14 : -0.12)
      if (i % 2 === 0) mushroom(near.group, x + 2.8, -3.5, 0.70)
      if (i % 3 === 0) glow(near.group, [x + 4, 0.55, -5], '#6b7196', 2.2, 0.12)
    }
    for (const [x, width] of [[22.5, 5], [48.5, 11], [87.5, 7], [112.5, 7], [146.5, 9], [172, 26]]) {
      const water = box(scene, [width, 0.10, 5], [x, -0.72, 0], '#26233c')
      water.castShadow = false
      ripple(scene, x - width * 0.18, -0.65, 0.65, 0.30, '#8395b4')
      ripple(scene, x + width * 0.18, -0.65, 0.65, 0.42, '#8395b4')
    }
    const moon = new THREE.Mesh(new THREE.CircleGeometry(1.25, 48), new THREE.MeshBasicMaterial({ color: '#d8d2b9', fog: false }))
    moon.position.set(45, 4.5, -14)
    far.group.add(moon)
    const eclipse = new THREE.Mesh(new THREE.CircleGeometry(1.17, 48), new THREE.MeshBasicMaterial({ color: '#1a2031', fog: false }))
    eclipse.position.set(45.42, 4.66, -13.9)
    far.group.add(eclipse)
  } else if (level.id === 4) {
    for (let i = 0; i < Math.ceil(level.goalX / 17); i++) {
      const x = i * 17 + 2
      for (const side of [-1, 1]) {
        const column = sphere(near.group, 0.72, [x + side * 2.4, 2.15, -4.5], '#526b7b', [0.65, 2.8 + (i % 3) * 0.25, 0.85])
        column.rotation.z = side * 0.10
      }
      sphere(near.group, 1.4, [x, 4.25, -4.5], '#607f90', [1.9, 0.48, 0.85])
      for (let shard = 0; shard < 3; shard++) {
        const ice = cylinder(near.group, 0, 0.18 + shard * 0.04, 0.75 + shard * 0.25, [x - 1.1 + shard * 0.65, 0.38 + shard * 0.10, -3.5], palette.leaves[shard])
        ice.rotation.z = (shard - 1) * 0.16
      }
      glow(near.group, [x + 0.5, 0.65, -3.8], '#c4e4e7', 1.2, 0.16)
      const stalactite = cylinder(middle.group, 0, 0.34 + (i % 3) * 0.08, 1.6 + (i % 2) * 0.5, [x + 5, 4.5, -7], '#718e99')
      stalactite.rotation.z = Math.PI
    }
  } else {
    for (let i = 0; i < Math.ceil(level.goalX / 16); i++) {
      const x = i * 16 + 4 + (i % 3) * 1.2
      sphere(middle.group, 0.72, [x + 4.1, -0.65, -7], '#597a75', [1.6, 0.85, 0.85])
      shrub(middle.group, x + 4, -7, palette, i)
      for (let reed = 0; reed < 5; reed++) {
        const blade = grass(scene, x + 1.8 + reed * 0.32, 0.08, '#78998a')
        blade.scale.set(0.40, 0.80 + reed * 0.09, 0.40)
      }
      if (i % 2 === 0) {
        sphere(scene, 0.35, [x + 2.0, -0.12, -4], '#668a80', [1.25, 0.12, 0.80])
        const lily = flower(scene, x + 2.0, -0.06, '#c7d5d0')
        lily.scale.setScalar(0.40)
      }
      if (i % 3 === 0) {
        sphere(scene, 0.50, [x + 5, -0.12, -4], '#5c7a73', [1.4, 0.16, 0.9])
        sphere(scene, 0.40, [x + 5, 0.02, -4], '#758683', [1.3, 0.42, 0.85])
      }
    }
    const water = rainWater(level)
    runtime.water = water.root
    runtime.waterRipples = water.ripples
    scene.add(water.root)
    const farWater = box(middle.group, [level.goalX + 40, 0.06, 8], [level.goalX / 2, -0.20, -7], '#68898f')
    farWater.castShadow = false
    for (let i = 0; i < 46; i++) {
      runtime.rain.push(box(scene, [0.018, 0.18 + (i % 3) * 0.035, 0.018], [(i * 1.7) % 13 - 6, (i * 0.71) % 6 + 0.3, -0.8 + (i % 3) * 0.6], '#b8cdd0'))
    }
    for (const [x, width] of [[38, 1.3], [46, 1.7], [53, 1.1], [128, 1.4], [138, 1.8], [148, 1.2]] as const) {
      sphere(scene, 0.40, [x, 0.018, 0.75], '#5f8383', [width, 0.045, 0.75])
      sphere(scene, 0.20, [x - 0.12, 0.030, 0.90], '#8da9a2', [width * 0.55, 0.025, 0.32])
    }
    cylinder(scene, 0.14, 0.23, 2.15, [169.5, 1.05, -2.1], '#5f7467')
    for (let index = 0; index < 4; index++) {
      const angle = index * Math.PI / 2
      sphere(scene, 0.65, [169.5 + Math.cos(angle) * 0.65, 2.25 + (index % 2) * 0.18, -2.2], index % 2 ? '#729681' : '#7fa28b', [1.2, 0.48, 0.85])
    }
    const arenaX = level.goalX - 11
    const arenaRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.075, 8, 48), new THREE.MeshBasicMaterial({ color: '#91b5a5', transparent: true, opacity: 0.34, depthWrite: false }))
    arenaRing.position.set(arenaX, 2.15, -5)
    scene.add(arenaRing)
    for (const side of [-1, 1]) {
      cylinder(scene, 0.16, 0.23, 2.25, [arenaX + side * 5.6, 1.0, -3.5], '#607c75')
      sphere(scene, 0.22, [arenaX + side * 5.6, 2.20, -3.5], '#a5c2ad', [0.75, 1.25, 0.75])
      glow(scene, [arenaX + side * 5.6, 2.20, -3.65], '#bdd8bd', 0.85, 0.24)
    }
    for (const radius of [1.55, 2.20]) ripple(scene, arenaX, 0.035, -1.4, radius, '#9abcb0')
    runtime.rainEyeMaterial = new THREE.MeshBasicMaterial({ color: '#aac6bb', transparent: true, opacity: 0.30, depthWrite: false, fog: false })
    const rainEye = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.065, 8, 48), runtime.rainEyeMaterial)
    rainEye.scale.y = 0.55
    rainEye.position.set(arenaX, 4.25, -13)
    far.group.add(rainEye)
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.24, 32), runtime.rainEyeMaterial)
    pupil.position.set(arenaX, 4.25, -12.9)
    far.group.add(pupil)
    runtime.sunBreak = glow(scene, [arenaX + 4.5, 4.1, -8], '#f3dfa2', 5.5, 0)
    runtime.sunBreak.visible = false
  }

  if (level.id !== 4) {
    for (let i = 0; i < Math.ceil(level.goalX / 18); i++) {
      const color = level.id === 1 ? '#e5ece7' : level.id === 2 ? '#637982' : '#71898b'
      const mesh = cloud(air.group, i * 18 + 2, 4.7 + (i % 3) * 0.35, color, 0.85 + (i % 3) * 0.10)
      runtime.clouds.push({ mesh, baseX: i * 18 + 2, phase: i * 0.8 })
    }
  }
  for (let i = 0; i < 24; i++) {
    const x = (i * 7.13) % level.goalX
    const color = level.id === 2 ? '#b7add7' : level.id === 4 ? '#d2eced' : '#f0dca0'
    glow(near.group, [x, 0.9 + (i % 5) * 0.48, -2.5], color, 0.12 + (i % 3) * 0.025, 0.36)
  }
  for (const ground of level.grounds) {
    const count = Math.max(1, Math.floor(ground.w / 4))
    for (let index = 0; index < count; index++) {
      const x = ground.x - ground.w / 2 + 1.2 + index * 4
      const tuft = grass(scene, x, 0.08, level.id === 1 ? '#92a882' : '#8eb5a8')
      tuft.scale.setScalar(0.40)
    }
  }
  return runtime
}
