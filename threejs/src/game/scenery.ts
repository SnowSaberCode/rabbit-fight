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
  water: THREE.Mesh | null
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
  3: { far: '#6e8c9d', middle: '#89a4ad', leaves: ['#a9ced3', '#c1dfe1', '#8fb7c4'], trunk: '#526b7b', soil: '#526b7b' },
  4: { far: '#6f8d91', middle: '#829d9e', leaves: ['#668a80', '#78998a', '#89a697'], trunk: '#52645f', soil: '#4e6268' },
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

export function createScenery(scene: THREE.Scene, level: LevelSpec): SceneryRuntime {
  const palette = PALETTES[level.id]
  const runtime: SceneryRuntime = { layers: [], clouds: [], crowns: [], rain: [], water: null }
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
      sphere(near.group, 0.25, [x, 0.06, -4], '#9da28d', [1.25, 0.55, 0.8])
      if (i % 3 === 0) {
        sphere(near.group, 0.90, [x + 4, -0.08, -4.5], '#a9c7c4', [1.55, 0.08, 0.75])
        ripple(near.group, x + 4, -0.02, -4.5, 0.30, '#d4e1d7')
      }
      if (i % 2 === 0) {
        const smallFlower = flower(near.group, x + 2.6, 0.06, '#ead0cb')
        smallFlower.scale.setScalar(0.48)
      }
    }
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
      shrub(middle.group, x + 4, -7, palette, i)
      for (let reed = 0; reed < 5; reed++) {
        const blade = grass(near.group, x + 1.8 + reed * 0.32, 0.08, '#78998a')
        blade.scale.set(0.40, 0.80 + reed * 0.09, 0.40)
      }
      if (i % 2 === 0) {
        sphere(near.group, 0.35, [x + 2.0, -0.12, -4], '#668a80', [1.25, 0.12, 0.80])
        const lily = flower(near.group, x + 2.0, -0.06, '#c7d5d0')
        lily.scale.setScalar(0.40)
      }
      if (i % 3 === 0) sphere(near.group, 0.40, [x + 5, 0.10, -4], '#758683', [1.3, 0.55, 0.85])
    }
    runtime.water = box(scene, [level.goalX + 24, 0.12, 7], [level.goalX / 2, -0.72, 0], '#526f7c')
    runtime.water.castShadow = false
    const farWater = box(middle.group, [level.goalX + 40, 0.06, 8], [level.goalX / 2, -0.20, -7], '#68898f')
    farWater.castShadow = false
    for (let i = 0; i < 46; i++) {
      runtime.rain.push(box(scene, [0.018, 0.18 + (i % 3) * 0.035, 0.018], [(i * 1.7) % 13 - 6, (i * 0.71) % 6 + 0.3, -0.8 + (i % 3) * 0.6], '#b8cdd0'))
    }
  }

  if (level.id !== 4) {
    for (let i = 0; i < Math.ceil(level.goalX / 18); i++) {
      const color = level.id === 1 ? '#e5ece7' : level.id === 2 ? '#637982' : '#8ca3a8'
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
