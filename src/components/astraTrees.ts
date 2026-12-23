import * as THREE from 'three'

export function addTrees(scene: THREE.Scene, random: () => number) {
  const group = new THREE.Group()
  group.name = 'Riverside grove'
  scene.add(group)
  const tau = Math.PI * 2
  const up = new THREE.Vector3(0, 1, 0)
  const pose = new THREE.Object3D()

  function batch(geometry: THREE.BufferGeometry, casts = true, double = false) {
    const transforms: THREE.Matrix4[] = []
    const colors: THREE.Color[] = []
    return {
      place(color: number, value = 1) {
        pose.updateMatrix()
        transforms.push(pose.matrix.clone())
        colors.push(new THREE.Color(color).multiplyScalar(value))
      },
      build() {
        const material = new THREE.MeshLambertMaterial({
          side: double ? THREE.DoubleSide : THREE.FrontSide,
          vertexColors: !!geometry.getAttribute('color'),
        })
        const mesh = new THREE.InstancedMesh(geometry, material, transforms.length)
        transforms.forEach((matrix, i) => {
          mesh.setMatrixAt(i, matrix)
          mesh.setColorAt(i, colors[i])
        })
        mesh.castShadow = casts
        mesh.receiveShadow = true
        group.add(mesh)
      },
    }
  }

  // Give each facet its own wash of colour. Displace shared corners identically
  // so that even the sunlit edges stay watertight in a moving camera.
  const tuft = new THREE.IcosahedronGeometry(1, 1)
  const vertices = tuft.getAttribute('position')
  const tint = []
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i)
    const radius = 1 + 0.14 * Math.sin(20 * x + 42 * y + 37 * z)
    vertices.setXYZ(i, x * radius, y * radius, z * radius)
    if (i % 3 === 0) {
      const value = 0.78 + random() * 0.32
      for (let j = 0; j < 3; j++) tint.push(value, value, value)
    }
  }
  tuft.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3))
  tuft.computeVertexNormals()
  const crowns = batch(tuft)
  const tips = batch(new THREE.IcosahedronGeometry(1, 0))
  const wood = batch(new THREE.CylinderGeometry(0.68, 1, 1, 7))

  function branch(from: THREE.Vector3, to: THREE.Vector3, width: number) {
    const direction = to.clone().sub(from)
    pose.position.lerpVectors(from, to, 0.5)
    pose.scale.set(width, direction.length() + width * 0.3, width)
    pose.quaternion.setFromUnitVectors(up, direction.normalize())
    wood.place(0x503934, 0.74 + random() * 0.46)
  }

  function foliage(center: THREE.Vector3, radius: number, high: boolean) {
    pose.position.copy(center)
    pose.rotation.set(random() * 0.28, random() * tau, random() * 0.36 - 0.18)
    pose.scale.set(radius, radius * 0.69, radius * 0.94)
    crowns.place(high ? 0x498d4b : 0x226448, 0.8 + random() * 0.44)
    for (let j = 0; j < 13; j++) {
      const angle = j * 2.4
      const y = random() * 1.65 - 0.75
      const reach = radius * Math.sqrt(1 - y * y)
      const dx = Math.cos(angle) * reach
      pose.position.set(center.x + dx, center.y + y * radius * 0.7, center.z + Math.sin(angle) * reach)
      const size = radius * (0.14 + 0.31 * random())
      pose.scale.set(size, size * 0.7, size)
      pose.rotation.set(random(), angle, random() * 0.6)
      const sunny = y + dx / radius * 0.6 > 0.5
      tips.place(sunny ? (high ? 0x94bc56 : 0x609849) : y < 0 ? 0x19513d : 0x387f48, 0.74 + random() * 0.6)
    }
  }

  function tree(x: number, z: number, height: number) {
    const root = new THREE.Vector3(x, -0.15, z)
    const fork = root.clone().add(new THREE.Vector3(random() - 0.5, height * 0.41, random() - 0.5))
    const top = fork.clone().add(new THREE.Vector3(random() - 0.5, height * 0.49, random() - 0.5))
    branch(root, fork, height * 0.039)
    branch(fork, top, height * 0.027)
    foliage(top, height * 0.24, true)
    const offset = random() * tau
    for (let i = 0; i < 6; i++) {
      const angle = offset + i * 2.4
      const base = fork.clone().lerp(top, i * 0.088)
      const reach = height * (0.17 + 0.11 * random())
      const end = base.clone().add(new THREE.Vector3(Math.cos(angle) * reach, height * (0.16 + random() * 0.13), Math.sin(angle) * reach))
      const elbow = base.clone().lerp(end, 0.56)
      elbow.y -= height * 0.063
      branch(base, elbow, height * 0.017)
      branch(elbow, end, height * 0.011)
      foliage(end, height * (0.14 + random() * 0.078), i > 2)
    }
  }

  const blades = new THREE.BufferGeometry()
  const points = []
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4
    const x = Math.cos(a), z = Math.sin(a)
    const lean = 0.4 + random() * 0.75
    points.push(x * 0.34, 0, z * 0.34, x * 0.34 - 0.19 * z, 0, z * 0.34 + 0.19 * x,
      x * lean, 0.49 + random() * 0.68, z * lean)
  }
  blades.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  blades.computeVertexNormals()
  const grasses = batch(blades, false, true)
  const flowers = batch(new THREE.OctahedronGeometry(1), false)

  for (const side of [-1, 1]) {
    const limit = side === 1 ? -28 : -70
    for (let row = 0; row < 2; row++) {
      for (let z = 4 - row * 3; z > limit; z -= 6 + random() * 4) {
        const x = side * (4.6 + row * 4.5 + random() * 2.1)
        tree(x, z, 5.5 + random() * 3.6 + row * 1.2)
      }
    }
    for (let i = 0; i < (5 - limit) * 24; i++) {
      const x = 2.52 + random() ** 2 * 8.5
      const z = limit + random() * (5 - limit)
      const size = 0.09 + random() * Math.min(0.36, x - 2.4)
      pose.position.set(side * x, -0.01, z)
      pose.rotation.set(0, random() * tau, 0)
      pose.scale.set(size, size, size)
      grasses.place(random() > 0.6 ? 0x92b748 : 0x448149, 0.7 + random() * 0.6)
      if (random() < 0.055) {
        pose.position.y = size * 0.87
        pose.scale.set(0.045, 0.027, 0.045)
        flowers.place(random() < 0.6 ? 0xffda75 : 0xfff8e0)
      }
    }
  }
  for (const layer of [wood, crowns, tips, grasses, flowers]) layer.build()
}
