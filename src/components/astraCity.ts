import * as THREE from 'three'

// A single atlas keeps the apartments, glazed offices and rooftop machinery in one draw.
export function addCity(scene: THREE.Scene, random: () => number) {
  const atlas = document.createElement('canvas')
  atlas.width = atlas.height = 1024
  const ctx = atlas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, 1024, 1024)
  for (let style = 0; style < 4; style++) {
    for (let floor = 0; floor < 30; floor++) {
      const y = floor * 32
      const x = style * 256
      ctx.fillStyle = ['#ffeedd', '#aecbd4', '#dde1e1', '#efdfcf'][style]
      ctx.fillRect(x, y, 256, 32)
      ctx.fillStyle = '#7c8696'
      ctx.fillRect(x, y, 256, style === 2 ? 6 : 2)
      for (let bay = 0; bay < 8; bay++) {
        const left = x + bay * 32
        const glass = random()
        ctx.fillStyle = glass < 0.085 ? '#ffda8a' : glass < 0.38 ? '#658596' : '#41556b'
        if (style === 1) ctx.fillRect(left + 1, y + 2, 30, 28)
        else if (style === 2) ctx.fillRect(left + 2, y + 6, 29, 16)
        else ctx.fillRect(left + 5, y + 6, 20, 20)
        ctx.fillStyle = 'rgba(242,250,255,.32)'
        ctx.fillRect(left + 5, y + 7, 18, 3)
        if (style === 3) {
          ctx.fillStyle = '#7f8792'
          ctx.fillRect(left + 14, y + 6, 2, 20)
        }
      }
      if (style === 2) {
        ctx.fillStyle = '#faf2eb'
        ctx.fillRect(x, y + 24, 256, 8)
      }
    }
  }
  const texture = new THREE.CanvasTexture(atlas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 2
  const positions: number[] = [], normals: number[] = [], colors: number[] = [], uv: number[] = [], indices: number[] = []
  const cube = new THREE.BoxGeometry()
  const p = new THREE.Vector3(), n = new THREE.Vector3(), tint = new THREE.Color()
  const up = new THREE.Vector3(0, 1, 0)
  function block(x: number, y: number, z: number, w: number, h: number, d: number, color: number, style = -1, rotation?: THREE.Quaternion) {
    const start = positions.length / 3
    tint.setHex(color)
    for (let i = 0; i < 24; i++) {
      p.fromBufferAttribute(cube.attributes.position, i)
      n.fromBufferAttribute(cube.attributes.normal, i)
      if (style >= 0 && n.y === 0) {
        const bays = Math.min(8, Math.max(1, Math.round((n.x ? d : w) * 1.1)))
        const floors = Math.min(30, Math.max(1, Math.round(h * .85)))
        uv.push((style * 256 + 2 + cube.attributes.uv.getX(i) * (bays * 32 - 4)) / 1024,
          1 - (2 + (1 - cube.attributes.uv.getY(i)) * (floors * 32 - 4)) / 1024)
      } else uv.push(.5, .03)
      p.set(p.x * w, p.y * h, p.z * d)
      if (rotation) { p.applyQuaternion(rotation); n.applyQuaternion(rotation) }
      positions.push(x + p.x, y + p.y, z + p.z)
      normals.push(n.x, n.y, n.z)
      colors.push(tint.r, tint.g, tint.b)
    }
    for (const index of cube.index!.array) indices.push(start + index)
  }
  const palette = [0xf6ecd7, 0xd2dfeb, 0xfff7e5, 0xbfc6ce, 0xeec3a3, 0xa5b7c9]
  function building(x: number, z: number, depth: number) {
    const w = 3.8 + random() * 4.8, d = 4 + random() * 4
    const h = 3 + depth * 1.6 + Math.pow(random(), 2.5) * (6 + depth * 5)
    const color = palette[Math.floor(random() * palette.length)]
    const style = Math.floor(random() * 4)
    block(x, h / 2, z, w, h, d, color, style)
    block(x, h, z, w + .28, .26, d + .28, 0xc4ced2)
    block(x - w * .22, h + .55, z, w * .36, 1.1, d * .46, color)
    if (random() < .33) block(x + 1, h + 1, z + 1, .09, 2.2, .09, 0x5b6470)
    if (h > 14) {
      block(x, h + 1.3, z, w * .76, 2.6, d * .76, color, style)
      block(x, h + 2.7, z, w * .78, .23, d * .78, 0xf3d9bc)
      block(x, h + 3.2, z, w * .45, 1, d * .5, 0x888e98)
    }
  }
  for (let row = 0; row < 5; row++) {
    for (let z = -105; z < 27; z += 9) {
      if (Math.abs(z + 78) < 8 && row < 2) continue
      building(69 + row * 10, z + random(), row)
    }
    for (let x = -75; x < 62; x += 9) building(x + random(), -109 - row * 8, row)
  }
  // River district broadcast tower. Tapered trusses, two observation decks and striped aerial.
  const steel = 0xc95b39, pearl = 0xffe8cf
  function beam(a: THREE.Vector3, b: THREE.Vector3, width: number, color: number) {
    const delta = b.clone().sub(a)
    const center = a.clone().lerp(b, .5)
    block(center.x, center.y, center.z, width, delta.length(), width, color, -1,
      new THREE.Quaternion().setFromUnitVectors(up, delta.normalize()))
  }
  function corner(i: number, y: number, radius: number) {
    return new THREE.Vector3(75 + (i % 4 < 2 ? radius : -radius), y, -78 + (i % 4 === 1 || i % 4 === 2 ? radius : -radius))
  }
  const radii = [5.5, 3.9, 2.8, 2.1, 1.6, 1.25, 1, .75, .5]
  for (let j = 0; j < 8; j++) {
    const paint = j === 4 || j === 6 ? pearl : steel
    for (let i = 0; i < 4; i++) {
      const a = corner(i, j * 4, radii[j]), b = corner(i + 1, j * 4, radii[j])
      const c = corner(i, j * 4 + 4, radii[j + 1]), d = corner(i + 1, j * 4 + 4, radii[j + 1])
      beam(a, c, .42 - j * .035, paint)
      beam(a, d, .13, paint)
      beam(b, c, .13, paint)
      beam(c, d, .22, paint)
    }
  }
  for (const [y, size] of [[16, 7], [30, 4]]) {
    block(75, y, -78, size, 2, size, pearl)
    block(75, y + .1, -78, size + .15, 1, size + .15, 0x34485b)
    block(75, y + 1, -78, size + .45, .3, size + .45, steel)
  }
  for (let i = 0; i < 8; i++) {
    const w = .84 - .095 * i
    block(75, 32.75 + i * 1.5, -78, w, 1.5, w, i % 2 ? steel : pearl)
  }
  cube.dispose()
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  const city = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map: texture, vertexColors: true }))
  city.name = 'River district'
  scene.add(city)
}
