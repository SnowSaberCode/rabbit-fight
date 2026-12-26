import * as THREE from 'three'
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { BoxSpec, PlatformRuntime } from './types'

const materials = new Map<string, THREE.Material>()

export function material(color: string): THREE.MeshStandardMaterial {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, side: THREE.DoubleSide }))
  return materials.get(color)! as THREE.MeshStandardMaterial
}

export function unshaded(color: string): THREE.MeshBasicMaterial {
  const key = `basic-${color}`
  if (!materials.has(key)) materials.set(key, new THREE.MeshBasicMaterial({ color }))
  return materials.get(key)! as THREE.MeshBasicMaterial
}

export function skyGradient(top: string, bottom: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 16
  canvas.height = 256
  const context = canvas.getContext('2d')!
  const gradient = context.createLinearGradient(0, 0, 0, 256)
  gradient.addColorStop(0, top)
  gradient.addColorStop(1, bottom)
  context.fillStyle = gradient
  context.fillRect(0, 0, 16, 256)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

const glowTextures = new Map<string, THREE.CanvasTexture>()
function glowTexture(color: string): THREE.CanvasTexture {
  if (glowTextures.has(color)) return glowTextures.get(color)!
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const context = canvas.getContext('2d')!
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, color)
  gradient.addColorStop(0.25, color)
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, 64, 64)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  glowTextures.set(color, texture)
  return texture
}

export function glow(parent: THREE.Object3D, at: THREE.Vector3Tuple, color: string, size = 1.5, opacity = 0.5): THREE.Sprite {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(color), transparent: true, opacity, depthWrite: false, blending: THREE.NormalBlending }))
  sprite.position.set(...at)
  sprite.scale.set(size, size, 1)
  parent.add(sprite)
  return sprite
}

export function blobShadow(parent: THREE.Object3D): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.1), new THREE.MeshBasicMaterial({ map: glowTexture('#303a32'), transparent: true, opacity: 0.28, depthWrite: false }))
  mesh.rotation.x = -Math.PI / 2
  parent.add(mesh)
  return mesh
}

export function box(parent: THREE.Object3D, size: THREE.Vector3Tuple, at: THREE.Vector3Tuple, color: string): THREE.Mesh {
  const radius = Math.min(0.08, size[0] * 0.18, size[1] * 0.18, size[2] * 0.18)
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 2, radius), material(color))
  mesh.position.set(...at)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

export function sphere(parent: THREE.Object3D, radius: number, at: THREE.Vector3Tuple, color: string, stretch: THREE.Vector3Tuple = [1, 1, 1]): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), material(color))
  mesh.position.set(...at)
  mesh.scale.set(...stretch)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

export function cylinder(parent: THREE.Object3D, top: number, bottom: number, height: number, at: THREE.Vector3Tuple, color: string): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, 16), material(color))
  mesh.position.set(...at)
  mesh.castShadow = true
  parent.add(mesh)
  return mesh
}

export function label(parent: THREE.Object3D, text: string, at: THREE.Vector3Tuple, color = '#fff4d6', size = 18): CSS2DObject {
  const element = document.createElement('div')
  element.className = 'world-label'
  element.textContent = text
  element.style.color = color
  element.style.fontSize = `${size}px`
  const object = new CSS2DObject(element)
  object.position.set(...at)
  parent.add(object)
  return object
}

export function removeVisual(parent: THREE.Object3D, object: THREE.Object3D): void {
  object.traverse((child) => {
    if (child instanceof CSS2DObject) child.element.remove()
  })
  parent.remove(object)
}

export function platform(parent: THREE.Object3D, spec: BoxSpec, color: string, turfColor: string): PlatformRuntime {
  const h = spec.h ?? 1
  const z = spec.z ?? 4
  const root = new THREE.Group()
  root.position.set(spec.x, spec.y, 0)
  parent.add(root)
  box(root, [spec.w, h, z], [0, 0, 0], spec.color ?? color)
  box(root, [spec.w + 0.015, 0.10, z + 0.015], [0, h / 2 + 0.045, 0], turfColor)
  const edgeColor = `#${new THREE.Color(turfColor).offsetHSL(0, 0, -0.07).getHexString()}`
  const patchColor = `#${new THREE.Color(turfColor).offsetHSL(0.01, -0.02, 0.045).getHexString()}`
  box(root, [spec.w - 0.04, 0.055, 0.055], [0, h / 2 - 0.055, z / 2 + 0.025], edgeColor)
  for (let i = 0; i < Math.min(20, Math.ceil(spec.w)); i++) {
    const x = -spec.w / 2 + 0.3 + ((i * 1.73) % Math.max(0.4, spec.w - 0.6))
    sphere(root, 0.045 + (i % 3) * 0.01, [x, -h * (0.20 + (i % 3) * 0.18), z / 2 + 0.025], '#a08b79', [1.2, 0.7, 0.45])
    if (i % 2 === 0) sphere(root, 0.16 + (i % 3) * 0.035, [x, h / 2 + 0.102, ((i % 4) - 1.5) * 0.42], patchColor, [1.5, 0.10, 1])
  }
  return {
    ...spec, h, z, top: spec.y + h / 2, bottom: spec.y - h / 2,
    left: spec.x - spec.w / 2, right: spec.x + spec.w / 2,
    mesh: root, active: true, baseX: spec.x, baseY: spec.y,
    previousX: spec.x, previousY: spec.y,
  }
}

export function waterLilyPlatform(parent: THREE.Object3D, spec: BoxSpec, color: string): PlatformRuntime {
  const h = spec.h ?? 0.24
  const z = spec.z ?? 4
  const radius = spec.w / 2
  const root = new THREE.Group()
  root.position.set(spec.x, spec.y, 0)
  parent.add(root)
  const shape = new THREE.Shape()
  const segments = 28
  const notch = 0.42
  shape.moveTo(0, 0)
  for (let index = 0; index <= segments; index++) {
    const angle = notch / 2 + index / segments * (Math.PI * 2 - notch)
    const edge = radius * (1 + Math.sin(index * 2.1) * 0.018)
    shape.lineTo(Math.cos(angle) * edge, Math.sin(angle) * edge)
  }
  shape.closePath()
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.025, bevelThickness: 0.025 })
  geometry.rotateX(Math.PI / 2)
  const leaf = new THREE.Mesh(geometry, material(color))
  leaf.position.y = h / 2
  leaf.scale.z = 0.76
  leaf.castShadow = true
  leaf.receiveShadow = true
  root.add(leaf)
  for (let index = 0; index < 7; index++) {
    const angle = 0.45 + index * 0.86
    const vein = box(root, [radius * 0.68, 0.012, 0.018], [Math.cos(angle) * radius * 0.34, h / 2 + 0.035, Math.sin(angle) * radius * 0.25], '#a9c7ad')
    vein.rotation.y = -angle
    vein.castShadow = false
  }
  for (const [x, zDrop, size] of [[-0.28, 0.20, 0.040], [0.18, -0.16, 0.030]] as const) {
    const drop = sphere(root, size, [x * spec.w, h / 2 + 0.065, zDrop * spec.w], '#d5e8df', [1, 0.70, 1])
    drop.castShadow = false
  }
  return {
    ...spec, h, z, top: spec.y + h / 2, bottom: spec.y - h / 2,
    left: spec.x - spec.w / 2, right: spec.x + spec.w / 2,
    mesh: root, active: true, baseX: spec.x, baseY: spec.y,
    previousX: spec.x, previousY: spec.y,
  }
}

function blade(parent: THREE.Object3D, height: number, width: number, bend: number, at: THREE.Vector3Tuple, color: string, angle: number): THREE.Mesh {
  const shape = new THREE.Shape()
  shape.moveTo(-width, 0)
  shape.quadraticCurveTo(-width * 0.7, height * 0.48, bend, height)
  shape.quadraticCurveTo(width * 0.75, height * 0.42, width, 0)
  shape.closePath()
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape, 5), material(color))
  mesh.position.set(...at)
  mesh.rotation.y = angle
  mesh.castShadow = true
  parent.add(mesh)
  return mesh
}

export function grass(parent: THREE.Object3D, x: number, y: number, color = '#7d9c78', lush = false): THREE.Group {
  const root = new THREE.Group()
  root.position.set(x, y, 0)
  parent.add(root)
  const count = lush ? 10 : 7
  const lightColor = `#${new THREE.Color(color).offsetHSL(0.01, 0.02, 0.08).getHexString()}`
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2
    const height = (lush ? 0.52 : 0.36) + (i % 4) * 0.09
    blade(root, height, 0.045 + (i % 2) * 0.012, Math.cos(angle) * 0.16, [Math.cos(angle) * 0.12, 0, Math.sin(angle) * 0.10], i % 3 === 0 ? lightColor : color, angle)
  }
  if (lush) {
    for (let i = 0; i < 3; i++) {
      const angle = i * Math.PI * 2 / 3
      const leaf = sphere(root, 0.12, [Math.cos(angle) * 0.16, 0.23, Math.sin(angle) * 0.12 + 0.03], lightColor, [1.35, 0.65, 0.40])
      leaf.rotation.z = Math.cos(angle) * 0.55
    }
    const blossom = flower(root, -0.36, 0, '#f5efdb')
    blossom.scale.setScalar(0.55)
  }
  return root
}

export function flower(parent: THREE.Object3D, x: number, y: number, color = '#edc7c6'): THREE.Group {
  const root = new THREE.Group()
  root.position.set(x, y, 0)
  parent.add(root)
  cylinder(root, 0.018, 0.028, 0.46, [0, 0.23, 0], '#5f8c59')
  for (const side of [-1, 1]) {
    const leaf = sphere(root, 0.10, [side * 0.08, 0.20, 0], '#79a56c', [1.35, 0.45, 0.35])
    leaf.rotation.z = side * 0.55
  }
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI * 2 / 6
    const petal = sphere(root, 0.105, [Math.cos(a) * 0.115, 0.50 + Math.sin(a) * 0.115, 0], color, [1, 1, 0.42])
    petal.rotation.z = a
  }
  sphere(root, 0.072, [0, 0.50, 0.045], '#f5cf67', [1, 1, 0.55])
  sphere(root, 0.024, [-0.018, 0.525, 0.095], '#fff2b8', [1, 1, 0.35])
  return root
}

export function flowerBud(parent: THREE.Object3D, x: number, y: number, color: string): { root: THREE.Group, bud: THREE.Group, blossom: THREE.Group } {
  const root = new THREE.Group()
  root.position.set(x, y, 0)
  parent.add(root)
  const bud = new THREE.Group()
  root.add(bud)
  cylinder(bud, 0.025, 0.045, 0.62, [0, 0.31, 0], '#789266')
  for (const side of [-1, 1]) {
    const leaf = sphere(bud, 0.18, [side * 0.16, 0.25, 0], '#9eb382', [1.35, 0.48, 0.62])
    leaf.rotation.z = side * 0.46
  }
  sphere(bud, 0.20, [0, 0.65, 0], '#b9c68f', [0.82, 1.12, 0.82])
  sphere(bud, 0.12, [0, 0.76, 0.03], color, [0.80, 0.80, 0.75])
  const blossom = new THREE.Group()
  root.add(blossom)
  flower(blossom, 0, 0.15, color)
  blossom.visible = false
  return { root, bud, blossom }
}

export function clover(parent: THREE.Object3D, at: THREE.Vector3Tuple): THREE.Group {
  const root = new THREE.Group()
  root.position.set(...at)
  parent.add(root)
  glow(root, [0, 0, -0.30], '#f6d980', 1.45, 0.30)
  for (let i = 0; i < 3; i++) {
    const angle = i * Math.PI * 2 / 3 + Math.PI / 2
    const leaf = sphere(root, 0.25, [Math.cos(angle) * 0.23, Math.sin(angle) * 0.23, 0], '#e5c86f', [1, 1, 0.38])
    leaf.rotation.z = angle
    sphere(root, 0.11, [Math.cos(angle) * 0.19, Math.sin(angle) * 0.19 + 0.035, 0.07], '#f4dfa0', [1, 0.65, 0.22])
  }
  cylinder(root, 0.022, 0.035, 0.50, [0, -0.35, 0], '#7da45c')
  sphere(root, 0.075, [0, 0, 0.08], '#fff0b0', [1, 1, 0.4])
  return root
}

export function dandelion(parent: THREE.Object3D, x: number, style: 'meadow' | 'moon' | 'rain' | 'frost'): { root: THREE.Group, puff: THREE.Group } {
  const root = new THREE.Group()
  root.position.set(x, 0.10, 0)
  parent.add(root)
  cylinder(root, 0.025, 0.045, 0.68, [0, 0.34, 0], style === 'frost' ? '#78a9a9' : '#789666')
  for (const side of [-1, 1]) {
    const leaf = sphere(root, 0.17, [side * 0.18, 0.18, 0], '#9db683', [1.6, 0.45, 0.65])
    leaf.rotation.z = side * 0.42
  }
  const puff = new THREE.Group()
  puff.position.y = 0.76
  root.add(puff)
  const seedColor = style === 'frost' ? '#e0f7f2' : style === 'rain' ? '#e3efdf' : style === 'moon' ? '#e2d7f2' : '#f7f3e6'
  sphere(puff, 0.13, [0, 0, 0], style === 'meadow' ? '#eee9d6' : seedColor, [0.9, 0.9, 0.9])
  for (let i = 0; i < 14; i++) {
    const angle = i * Math.PI * 2 / 14
    const seed = sphere(puff, 0.065, [Math.cos(angle) * 0.25, Math.sin(angle) * 0.25, 0], seedColor, [0.72, 1.15, 0.55])
    seed.rotation.z = angle - Math.PI * 0.5
  }
  if (style !== 'meadow') glow(puff, [0, 0, -0.20], style === 'frost' ? '#a8e1dc' : style === 'rain' ? '#b4d8c8' : '#c1b5e7', 1.1, 0.30)
  return { root, puff }
}

export function hitEffect(parent: THREE.Object3D, at: THREE.Vector3Tuple, color = '#fff0ad'): void {
  const root = new THREE.Group()
  root.position.set(...at)
  parent.add(root)
  const flash = glow(root, [0, 0, -0.1], color, 1.1, 0.65)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.035, 6, 32), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }))
  root.add(ring)
  const particles: THREE.Mesh[] = []
  for (let i = 0; i < 7; i++) {
    const angle = i * Math.PI * 2 / 7
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color, transparent: true }))
    star.position.set(Math.cos(angle) * 0.40, Math.sin(angle) * 0.34, 0)
    star.rotation.z = angle
    root.add(star)
    particles.push(star)
  }
  const start = performance.now()
  const animate = () => {
    const t = (performance.now() - start) / 1000
    root.scale.setScalar(0.7 + t * 2.2)
    root.rotation.z = t * 1.8
    ring.scale.setScalar(1 + t * 5)
    ;(ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 - t * 2.5)
    particles.forEach((particle) => { (particle.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t * 2.4) })
    ;(flash.material as THREE.SpriteMaterial).opacity = Math.max(0, 0.65 - t * 1.6)
    if (t < 0.44) requestAnimationFrame(animate)
    else parent.remove(root)
  }
  animate()
}

export function shellBurst(parent: THREE.Object3D, at: THREE.Vector3Tuple): void {
  const root = new THREE.Group()
  root.position.set(...at)
  parent.add(root)
  const shards: Array<{ mesh: THREE.Mesh, vx: number, vy: number, spin: number }> = []
  for (let index = 0; index < 4; index++) {
    const shard = new THREE.Mesh(new THREE.TetrahedronGeometry(0.11 + index * 0.015, 0), new THREE.MeshStandardMaterial({ color: '#c8b58d', roughness: 0.82, transparent: true }))
    shard.position.set((index - 1.5) * 0.09, 0, 0)
    root.add(shard)
    shards.push({ mesh: shard, vx: (index - 1.5) * 0.75, vy: 2.0 + (index % 2) * 0.55, spin: 2.5 + index })
  }
  let previous = performance.now()
  const start = previous
  const animate = () => {
    const now = performance.now()
    const dt = Math.min(0.04, (now - previous) / 1000)
    const age = (now - start) / 1000
    previous = now
    for (const shard of shards) {
      shard.vy -= 7 * dt
      shard.mesh.position.x += shard.vx * dt
      shard.mesh.position.y += shard.vy * dt
      shard.mesh.rotation.z += shard.spin * dt
      ;(shard.mesh.material as THREE.MeshStandardMaterial).opacity = Math.max(0, 1 - age / 0.65)
    }
    if (age < 0.65) requestAnimationFrame(animate)
    else parent.remove(root)
  }
  animate()
}

export function doubleJumpEffect(parent: THREE.Object3D, at: THREE.Vector3Tuple, direction: number): void {
  const root = new THREE.Group()
  root.position.set(...at)
  parent.add(root)
  const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.055, 8, 32, Math.PI * 1.45), new THREE.MeshBasicMaterial({ color: '#d5bff0', transparent: true, depthWrite: false }))
  crescent.rotation.z = direction > 0 ? -0.65 : 0.65
  root.add(crescent)
  const particles: THREE.Mesh[] = []
  for (let index = 0; index < 6; index++) {
    const angle = index * Math.PI * 2 / 6
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), new THREE.MeshBasicMaterial({ color: '#efe0ff', transparent: true }))
    star.position.set(Math.cos(angle) * 0.48, Math.sin(angle) * 0.20, 0.05)
    root.add(star)
    particles.push(star)
  }
  const start = performance.now()
  const animate = () => {
    const t = (performance.now() - start) / 1000
    root.scale.setScalar(0.65 + t * 1.5)
    root.position.y += 0.008
    ;(crescent.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.95 - t * 2.2)
    particles.forEach((particle) => { (particle.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t * 2.4) })
    if (t < 0.45) requestAnimationFrame(animate)
    else parent.remove(root)
  }
  animate()
}

export function kickEffect(parent: THREE.Object3D, at: THREE.Vector3Tuple, direction: number, connected = false): void {
  const root = new THREE.Group()
  root.position.set(...at)
  parent.add(root)
  const arcs: THREE.Mesh[] = []
  for (let i = 0; i < 2; i++) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.68 + i * 0.23, 0.055 - i * 0.012, 8, 36, Math.PI * 1.05), new THREE.MeshBasicMaterial({ color: i === 0 ? '#fff1b0' : '#e9bd59', transparent: true, depthWrite: false }))
    arc.rotation.z = -Math.PI * 0.53
    arc.position.y = (i - 0.5) * 0.08
    root.add(arc)
    arcs.push(arc)
  }
  const flash = glow(root, [direction * 0.58, 0.02, -0.12], '#ffe499', connected ? 1.10 : 0.70, connected ? 0.55 : 0.16)
  const impactRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 6, 28), new THREE.MeshBasicMaterial({ color: '#fff4c7', transparent: true, depthWrite: false }))
  impactRing.position.set(direction * 0.68, 0.02, 0.10)
  impactRing.visible = connected
  root.add(impactRing)
  arcs.push(impactRing)
  for (let i = 0; i < 4; i++) {
    const particle = new THREE.Mesh(new THREE.OctahedronGeometry(0.07 + i * 0.008, 0), new THREE.MeshBasicMaterial({ color: '#fff0b3', transparent: true }))
    particle.position.set(direction * (0.65 + i * 0.13), (i - 1.5) * 0.19, 0.08)
    root.add(particle)
    arcs.push(particle)
  }
  const start = performance.now()
  const animate = () => {
    const t = (performance.now() - start) / 1000
    const scale = 0.82 + t * 1.25
    root.scale.set(direction * scale, scale, scale)
    impactRing.scale.setScalar(1 + t * 5)
    arcs.forEach((arc) => { (arc.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t * 2.5) })
    ;(flash.material as THREE.SpriteMaterial).opacity = Math.max(0, (connected ? 0.55 : 0.16) - t * 1.5)
    if (t < 0.40) requestAnimationFrame(animate)
    else parent.remove(root)
  }
  animate()
}

export function dandelionEffect(parent: THREE.Object3D, at: THREE.Vector3Tuple, target: THREE.Vector3Tuple): void {
  const root = new THREE.Group()
  root.position.set(...at)
  parent.add(root)
  const seeds: Array<{ mesh: THREE.Mesh, offset: THREE.Vector3, drift: THREE.Vector3, delay: number }> = []
  for (let index = 0; index < 9; index++) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff9e9', transparent: true, depthWrite: false }))
    const angle = index * Math.PI * 2 / 9
    const offset = new THREE.Vector3(Math.cos(angle) * 0.22, Math.sin(angle) * 0.18, Math.sin(angle * 2) * 0.12)
    const guided = index < 6
    const drift = guided
      ? new THREE.Vector3(target[0] - at[0], target[1] - at[1], target[2] - at[2]).multiplyScalar(0.72 + index * 0.035)
      : new THREE.Vector3(Math.cos(angle) * 0.85, 0.9 + index * 0.10, Math.sin(angle) * 0.35)
    mesh.position.copy(offset)
    root.add(mesh)
    seeds.push({ mesh, offset, drift, delay: index * 0.025 })
  }
  const start = performance.now()
  const animate = () => {
    const age = (performance.now() - start) / 1000
    for (const seed of seeds) {
      const progress = THREE.MathUtils.clamp((age - seed.delay) / 0.85, 0, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      seed.mesh.position.copy(seed.offset).addScaledVector(seed.drift, eased)
      seed.mesh.position.y += Math.sin(progress * Math.PI) * 0.25
      seed.mesh.scale.setScalar(0.8 + Math.sin(progress * Math.PI) * 0.35)
      ;(seed.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - Math.max(0, progress - 0.62) / 0.38)
    }
    if (age < 1.15) requestAnimationFrame(animate)
    else parent.remove(root)
  }
  animate()
}

export function defeatEffect(parent: THREE.Object3D, at: THREE.Vector3Tuple, kind: 'grass' | 'dust' | 'shell' | 'mushroom' | 'firefly'): void {
  const root = new THREE.Group()
  root.position.set(...at)
  parent.add(root)
  const color = kind === 'grass' ? '#b9c77c' : kind === 'dust' ? '#aab1ae' : kind === 'firefly' ? '#ead88d' : '#d8c69d'
  const count = kind === 'dust' ? 6 : 8
  const particles: Array<{ mesh: THREE.Mesh, direction: THREE.Vector3, spin: number }> = []
  for (let index = 0; index < count; index++) {
    const angle = index * Math.PI * 2 / count
    const geometry = kind === 'grass'
      ? new THREE.TetrahedronGeometry(0.10, 0)
      : new THREE.SphereGeometry(kind === 'dust' ? 0.13 : 0.07, 10, 7)
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }))
    root.add(mesh)
    particles.push({ mesh, direction: new THREE.Vector3(Math.cos(angle) * (0.65 + index * 0.05), 0.45 + (index % 3) * 0.25, Math.sin(angle) * 0.35), spin: 1.5 + index * 0.3 })
  }
  const start = performance.now()
  const animate = () => {
    const progress = Math.min(1, (performance.now() - start) / 650)
    for (const particle of particles) {
      particle.mesh.position.copy(particle.direction).multiplyScalar(progress)
      particle.mesh.position.y += Math.sin(progress * Math.PI) * 0.35
      particle.mesh.rotation.z = progress * particle.spin
      particle.mesh.scale.setScalar(kind === 'dust' ? 0.7 + progress * 1.5 : 1 - progress * 0.45)
      ;(particle.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - progress
    }
    if (progress < 1) requestAnimationFrame(animate)
    else parent.remove(root)
  }
  animate()
}
