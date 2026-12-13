import * as THREE from 'three'
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js'
import type { BoxSpec, PlatformRuntime } from './types'

const materials = new Map<string, THREE.Material>()

export function material(color: string): THREE.MeshStandardMaterial {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.86 }))
  return materials.get(color)! as THREE.MeshStandardMaterial
}

export function unshaded(color: string): THREE.MeshBasicMaterial {
  const key = `basic-${color}`
  if (!materials.has(key)) materials.set(key, new THREE.MeshBasicMaterial({ color }))
  return materials.get(key)! as THREE.MeshBasicMaterial
}

export function box(parent: THREE.Object3D, size: THREE.Vector3Tuple, at: THREE.Vector3Tuple, color: string): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material(color))
  mesh.position.set(...at)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

export function sphere(parent: THREE.Object3D, radius: number, at: THREE.Vector3Tuple, color: string, stretch: THREE.Vector3Tuple = [1, 1, 1]): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 10), material(color))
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
  for (let i = 0; i < Math.min(20, Math.ceil(spec.w)); i++) {
    const x = -spec.w / 2 + 0.3 + ((i * 1.73) % Math.max(0.4, spec.w - 0.6))
    sphere(root, 0.045 + (i % 3) * 0.01, [x, -h * (0.20 + (i % 3) * 0.18), z / 2 + 0.025], '#a08b79', [1.2, 0.7, 0.45])
  }
  return {
    ...spec, h, z, top: spec.y + h / 2, bottom: spec.y - h / 2,
    left: spec.x - spec.w / 2, right: spec.x + spec.w / 2,
    mesh: root, active: true, baseX: spec.x, baseY: spec.y,
    previousX: spec.x, previousY: spec.y,
  }
}

export function grass(parent: THREE.Object3D, x: number, y: number, color = '#7d9c78'): THREE.Group {
  const root = new THREE.Group()
  root.position.set(x, y, 0)
  parent.add(root)
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2
    const blade = cylinder(root, 0, 0.055, 0.45 + (i % 3) * 0.10, [Math.cos(angle) * 0.20, 0.22, Math.sin(angle) * 0.16], color)
    blade.rotation.z = Math.cos(angle) * 0.42
  }
  return root
}

export function flower(parent: THREE.Object3D, x: number, y: number, color = '#edc7c6'): THREE.Group {
  const root = new THREE.Group()
  root.position.set(x, y, 0)
  parent.add(root)
  cylinder(root, 0.02, 0.03, 0.42, [0, 0.21, 0], '#56844d')
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5
    sphere(root, 0.09, [Math.cos(a) * 0.10, 0.45 + Math.sin(a) * 0.10, 0], color, [1, 1, 0.45])
  }
  sphere(root, 0.065, [0, 0.45, 0.035], '#ffd76b', [1, 1, 0.5])
  return root
}

export function clover(parent: THREE.Object3D, at: THREE.Vector3Tuple): THREE.Group {
  const root = new THREE.Group()
  root.position.set(...at)
  parent.add(root)
  for (let i = 0; i < 3; i++) {
    const angle = i * Math.PI * 2 / 3 + Math.PI / 2
    sphere(root, 0.24, [Math.cos(angle) * 0.22, Math.sin(angle) * 0.22, 0], '#d8bd72', [1, 1, 0.38])
  }
  cylinder(root, 0.025, 0.035, 0.50, [0, -0.33, 0], '#78a950')
  return root
}

export function hitEffect(parent: THREE.Object3D, at: THREE.Vector3Tuple, color = '#fff0ad'): void {
  const root = new THREE.Group()
  root.position.set(...at)
  parent.add(root)
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 2 / 5
    const star = box(root, [0.12, 0.12, 0.05], [Math.cos(angle) * 0.38, Math.sin(angle) * 0.32, 0], color)
    star.rotation.z = angle
  }
  const tween = { time: 0 }
  const animate = () => {
    tween.time += 0.05
    root.scale.multiplyScalar(0.88)
    if (tween.time < 0.5) requestAnimationFrame(animate)
    else parent.remove(root)
  }
  animate()
}

export function kickEffect(parent: THREE.Object3D, at: THREE.Vector3Tuple, direction: number): void {
  const root = new THREE.Group()
  root.position.set(...at)
  parent.add(root)
  for (let i = 0; i < 3; i++) {
    const streak = box(root, [0.62 - i * 0.1, 0.09, 0.06], [direction * (i * 0.16 - 0.15), (i - 1) * 0.20, 0], '#f5d98a')
    streak.rotation.z = direction * (i - 1) * 0.18
  }
  sphere(root, 0.17, [direction * 0.70, 0.08, 0.06], '#fff8d5', [1.6, 0.7, 0.25])
  const start = performance.now()
  const animate = () => {
    const t = (performance.now() - start) / 1000
    root.scale.setScalar(Math.max(0.02, 1.1 - t * 2.4))
    if (t < 0.42) requestAnimationFrame(animate)
    else parent.remove(root)
  }
  animate()
}
