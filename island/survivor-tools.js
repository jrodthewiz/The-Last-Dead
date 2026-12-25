import * as T from '../vendor/three.module.js';
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createWoodGrainTexture() {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const rand = mulberry32(0xb1ac4a);
  const noise = (nx, ny) => {
    const grid = new Float32Array(nx * ny);
    for (let i = 0; i < grid.length; i++) grid[i] = rand();
    const at = (i, j) => grid[((j % ny + ny) % ny) * nx + ((i % nx + nx) % nx)];
    return (u, v) => {
      const x = u * nx, y = v * ny;
      const x0 = Math.floor(x), y0 = Math.floor(y);
      let fx = x - x0, fy = y - y0;
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    };
  };
  const warp = noise(5, 3), broad = noise(9, 7), streak = noise(88, 13), pore = noise(176, 24), fiber = noise(150, 30);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const w = (warp(u, v) - .5) * .85 + (broad(u, v) - .5) * .26;
      const band = .5 + .5 * Math.sin((u * 6 + w * 2.1 + Math.sin(v * Math.PI * 2) * .1) * Math.PI * 2);
      const fine = Math.max(0, streak(u, v) - .64) / .36;
      const poreFine = Math.max(0, pore(u, v) - .76) / .24;
      let shade = .96 - .2 * Math.pow(band, 1.7) - .16 * Math.pow(band, 5) - .27 * fine * fine - .17 * poreFine * poreFine;
      shade += (fiber(u, v) - .5) * .07 + (streak(u, v) - .5) * .06;
      shade = T.MathUtils.clamp(shade, .42, 1);
      const dark = Math.pow(band, 3);
      const i = (y * size + x) * 4;
      data[i] = Math.round(shade * 255);
      data[i + 1] = Math.round(shade * (1 - .045 * dark) * 255);
      data[i + 2] = Math.round(shade * (1 - .11 * dark) * 255);
      data[i + 3] = 255;
    }
  }
  const texture = new T.DataTexture(data, size, size, T.RGBAFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

let woodGrain;

function bindWoodGrain(geometry, material) {
  material.map = woodGrain ??= createWoodGrainTexture();
  const positions = geometry.attributes.position;
  const uv = new T.BufferAttribute(new Float32Array(positions.count * 2), 2);
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    uv.setXY(i, (x + y * .77) * 9, (z + y * .34) * 2.85);
  }
  geometry.setAttribute('uv', uv);
}

const MATERIALS = {
  planeWood: new T.MeshStandardMaterial({color: 0x9c673c, roughness: .7, metalness: .02}),
  planeDark: new T.MeshStandardMaterial({color: 0x5d3a22, roughness: .68, metalness: .02}),
  planeLight: new T.MeshStandardMaterial({color: 0xb57e4b, roughness: .66, metalness: .02}),
  planeSteel: new T.MeshStandardMaterial({color: 0x999b92, roughness: .42, metalness: .72}),
  planeIron: new T.MeshStandardMaterial({color: 0x555750, roughness: .52, metalness: .62}),
  planeBrass: new T.MeshStandardMaterial({color: 0xb9934b, roughness: .36, metalness: .74}),
  planeShadow: new T.MeshStandardMaterial({color: 0x211b16, roughness: .94, metalness: 0}),
  mapPaper: new T.MeshStandardMaterial({color: 0xd7c197, roughness: .92, metalness: 0}),
  mapCrease: new T.MeshStandardMaterial({color: 0xb68b58, roughness: .88, metalness: 0}),
  mapBacking: new T.MeshStandardMaterial({color: 0x6e5943, roughness: .86, metalness: 0}),
  mapRiver: new T.MeshStandardMaterial({color: 0x577b78, roughness: .8, metalness: 0}),
  mapRiverLight: new T.MeshStandardMaterial({color: 0x8aa7a0, roughness: .76, metalness: 0}),
  mapRoute: new T.MeshStandardMaterial({color: 0x9a4e33, roughness: .82, metalness: 0}),
  mapRouteAlt: new T.MeshStandardMaterial({color: 0x8d6d3c, roughness: .84, metalness: 0}),
  mapInk: new T.MeshStandardMaterial({color: 0x4f3e30, roughness: .88, metalness: 0}),
  clothTop: new T.MeshStandardMaterial({color: 0xc9c1a4, roughness: .94, metalness: 0}),
  clothMid: new T.MeshStandardMaterial({color: 0xb7b49c, roughness: .94, metalness: 0}),
  clothLow: new T.MeshStandardMaterial({color: 0xa7ab96, roughness: .94, metalness: 0}),
  clothShade: new T.MeshStandardMaterial({color: 0x8d917f, roughness: .95, metalness: 0}),
  clothBinding: new T.MeshStandardMaterial({color: 0x53675f, roughness: .84, metalness: 0}),
  clothThread: new T.MeshStandardMaterial({color: 0xded3b7, roughness: .82, metalness: 0})
};

const _position = new T.Vector3();
const _quaternion = new T.Quaternion();
const _scale = new T.Vector3();
const _euler = new T.Euler();
const _matrix = new T.Matrix4();

function place(geometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _euler.set(rx, ry, rz);
  _quaternion.setFromEuler(_euler);
  _position.set(x, y, z);
  _scale.set(sx, sy, sz);
  _matrix.compose(_position, _quaternion, _scale);
  geometry.applyMatrix4(_matrix);
  return geometry;
}

function addPart(buckets, key, geometry, {position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1]} = {}) {
  const part = geometry.index ? geometry.toNonIndexed() : geometry;
  if (part !== geometry) geometry.dispose();
  for (const name of Object.keys(part.attributes)) if (name !== 'position' && name !== 'normal') part.deleteAttribute(name);
  part.morphAttributes = {};
  part.clearGroups();
  place(part, position[0], position[1], position[2], rotation[0], rotation[1], rotation[2], scale[0], scale[1], scale[2]);
  if (!part.attributes.normal) part.computeVertexNormals();
  (buckets[key] || (buckets[key] = [])).push(part);
  return part;
}

function buildGroup(name, buckets, grip) {
  const group = new T.Group();
  group.name = name;
  for (const [key, parts] of Object.entries(buckets)) {
    if (!parts.length) continue;
    const geometry = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();
    if (!geometry) throw new Error('Unable to merge ' + key);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    if (key === 'planeWood' || key === 'planeDark' || key === 'planeLight') bindWoodGrain(geometry, MATERIALS[key]);
    const mesh = new T.Mesh(geometry, MATERIALS[key]);
    mesh.name = name + ' - ' + key;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.userData.grip = new T.Vector3(grip[0], grip[1], grip[2]);
  return group;
}

function roundedRectShape(width, depth, radius) {
  const x = -width / 2;
  const y = -depth / 2;
  const r = Math.min(radius, width / 2, depth / 2);
  const shape = new T.Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + depth - r);
  shape.quadraticCurveTo(x + width, y + depth, x + width - r, y + depth);
  shape.lineTo(x + r, y + depth);
  shape.quadraticCurveTo(x, y + depth, x, y + depth - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

function roundedSlab(width, depth, height, radius, bevel, curveSegments = 4) {
  const b = Math.max(.00005, Math.min(bevel, width / 4, depth / 4, height / 2 - .00002));
  const shape = roundedRectShape(width - 2 * b, depth - 2 * b, Math.max(.0002, radius - b));
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: height - 2 * b,
    steps: 1,
    curveSegments,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2
  });
  geometry.translate(0, 0, b);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

function bevelExtrude(shape, thickness, bevel, curveSegments = 1) {
  const b = Math.max(.00005, Math.min(bevel, thickness / 2 - .00002));
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: thickness - 2 * b,
    steps: 1,
    curveSegments,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2
  });
  geometry.translate(0, 0, b - thickness / 2);
  return geometry;
}

const PLANE_HALF_LENGTH = .145;

function planeHalfWidth(z) {
  const t = Math.abs(z) / PLANE_HALF_LENGTH;
  const taper = 1 - .16 * Math.pow(t, 2.3);
  const end = Math.max(0, (Math.abs(z) - (PLANE_HALF_LENGTH - .014)) / .014);
  return .07 * taper * (1 - .13 * end * end);
}

function planeTop(z) {
  const t = Math.abs(z) / PLANE_HALF_LENGTH;
  return .024 - .0032 * Math.pow(t, 2.2);
}

function planeBodyGeometry() {
  const stations = 44;
  const ring = 28;
  const bottom = -.023;
  const positions = [];
  const indices = [];
  for (let j = 0; j <= stations; j++) {
    const z = -PLANE_HALF_LENGTH + 2 * PLANE_HALF_LENGTH * j / stations;
    const w = planeHalfWidth(z);
    const top = planeTop(z);
    const yc = (top + bottom) / 2;
    const hy = (top - bottom) / 2;
    for (let i = 0; i < ring; i++) {
      const a = i / ring * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const u = Math.sign(c) * Math.pow(Math.abs(c), 2 / 4.4);
      const v = Math.sign(s) * Math.pow(Math.abs(s), 2 / 4.4);
      positions.push(u * w, yc + v * hy, z);
    }
  }
  for (let j = 0; j < stations; j++) {
    for (let i = 0; i < ring; i++) {
      const ni = (i + 1) % ring;
      const a = j * ring + i;
      const b = j * ring + ni;
      const c = (j + 1) * ring + i;
      const d = (j + 1) * ring + ni;
      indices.push(a, b, c, b, d, c);
    }
  }
  const firstCenter = positions.length / 3;
  positions.push(0, (planeTop(-PLANE_HALF_LENGTH) + bottom) / 2, -PLANE_HALF_LENGTH);
  const lastCenter = positions.length / 3;
  positions.push(0, (planeTop(PLANE_HALF_LENGTH) + bottom) / 2, PLANE_HALF_LENGTH);
  const lastBase = stations * ring;
  for (let i = 0; i < ring; i++) {
    const ni = (i + 1) % ring;
    indices.push(firstCenter, ni, i);
    indices.push(lastCenter, lastBase + i, lastBase + ni);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function planeKnobGeometry() {
  const profile = [
    [0, 0], [.024, 0], [.026, .0025], [.024, .006], [.018, .012], [.0145, .019],
    [.0145, .024], [.017, .030], [.022, .037], [.024, .043], [.023, .049], [.019, .054],
    [.013, .058], [.006, .0605], [0, .061]
  ].map(([x, y]) => new T.Vector2(x, y));
  return new T.LatheGeometry(profile, 20);
}

function planeInlayGeometry(side) {
  const stations = 20;
  const z0 = -.094, z1 = .094, half = .0012;
  const positions = [], indices = [];
  for (let j = 0; j <= stations; j++) {
    const z = z0 + (z1 - z0) * j / stations;
    const cx = side * (planeHalfWidth(z) - .0085);
    const top = planeTop(z) + .00025, bottom = top - .0011;
    positions.push(cx - half, top, z, cx + half, top, z, cx - half, bottom, z, cx + half, bottom, z);
    if (j === stations) break;
    const a = j * 4, b = a + 4;
    indices.push(
      a, b, a + 1, a + 1, b, b + 1,
      a + 1, b + 1, a + 3, a + 3, b + 1, b + 3,
      a, a + 2, b, a + 2, b + 2, b
    );
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createMaraProp() {
  const buckets = {};
  addPart(buckets, 'planeWood', planeBodyGeometry());
  addPart(buckets, 'planeDark', roundedSlab(.136, .284, .0055, .02, .0016, 5), {position: [0, -.0242, 0]});

  const knobZ = -.112;
  const knobBaseY = planeTop(knobZ) - .001;
  addPart(buckets, 'planeLight', planeKnobGeometry(), {position: [0, knobBaseY, knobZ]});
  addPart(buckets, 'planeBrass', new T.CylinderGeometry(.0268, .0272, .0042, 20, 1, false), {position: [0, knobBaseY + .002, knobZ]});

  const toteShape = new T.Shape();
  toteShape.moveTo(.079, 0);
  toteShape.lineTo(.129, 0);
  toteShape.quadraticCurveTo(.134, 0, .134, .006);
  toteShape.lineTo(.132, .014);
  toteShape.quadraticCurveTo(.128, .029, .116, .043);
  toteShape.quadraticCurveTo(.108, .052, .108, .060);
  toteShape.quadraticCurveTo(.108, .069, .098, .072);
  toteShape.quadraticCurveTo(.086, .075, .078, .070);
  toteShape.quadraticCurveTo(.072, .065, .074, .056);
  toteShape.quadraticCurveTo(.078, .046, .080, .036);
  toteShape.quadraticCurveTo(.080, .024, .078, .012);
  toteShape.lineTo(.076, .004);
  toteShape.closePath();
  const toteBaseY = planeTop(.105) - .0012;
  const tote = bevelExtrude(toteShape, .034, .0045, 6);
  tote.rotateY(-Math.PI / 2);
  addPart(buckets, 'planeDark', tote, {position: [0, toteBaseY, 0]});
  for (const side of [-1, 1]) {
    addPart(buckets, 'planeBrass', new T.CylinderGeometry(.0045, .0045, .0018, 12), {position: [side * .0176, toteBaseY + .023, .105], rotation: [0, 0, Math.PI / 2]});
  }

  const mouthZ = -.070;
  const mouthY = planeTop(mouthZ);
  addPart(buckets, 'planeIron', roundedSlab(.058, .022, .0007, .005, .00025, 4), {position: [0, mouthY - .00005, mouthZ]});
  addPart(buckets, 'planeShadow', roundedSlab(.050, .014, .0009, .003, .00035, 4), {position: [0, mouthY + .00055, mouthZ]});

  const bladePhi = 52 * Math.PI / 180;
  const bladeTilt = Math.PI / 2 - bladePhi;
  const bladeBaseZ = mouthZ;
  const bladeBaseY = mouthY + .0009;

  const bladeShape = new T.Shape();
  bladeShape.moveTo(-.0225, .0015);
  bladeShape.lineTo(-.024, .005);
  bladeShape.lineTo(-.024, .0595);
  bladeShape.lineTo(-.020, .0655);
  bladeShape.lineTo(.020, .0655);
  bladeShape.lineTo(.024, .0595);
  bladeShape.lineTo(.024, .005);
  bladeShape.lineTo(.0225, .0015);
  bladeShape.lineTo(.008, 0);
  bladeShape.lineTo(-.008, 0);
  bladeShape.closePath();
  const blade = bevelExtrude(bladeShape, .0026, .0005, 1);
  addPart(buckets, 'planeSteel', blade, {position: [0, bladeBaseY, bladeBaseZ], rotation: [bladeTilt, 0, 0]});

  const edge = new T.BoxGeometry(.046, .005, .0010);
  edge.translate(0, .004, -.0020);
  place(edge, 0, bladeBaseY, bladeBaseZ, bladeTilt, 0, 0);
  addPart(buckets, 'planeSteel', edge);

  const chipShape = new T.Shape();
  chipShape.moveTo(-.017, .015);
  chipShape.lineTo(.017, .015);
  chipShape.lineTo(.017, .049);
  chipShape.lineTo(.012, .053);
  chipShape.lineTo(-.012, .053);
  chipShape.lineTo(-.017, .049);
  chipShape.closePath();
  const chip = bevelExtrude(chipShape, .0018, .0003, 1);
  chip.translate(0, 0, -.0024);
  addPart(buckets, 'planeIron', chip, {position: [0, bladeBaseY, bladeBaseZ], rotation: [bladeTilt, 0, 0]});

  const wedgeShape = new T.Shape();
  wedgeShape.moveTo(.027, -.0036);
  wedgeShape.lineTo(.066, -.0036);
  wedgeShape.lineTo(.069, -.0080);
  wedgeShape.lineTo(.067, -.0160);
  wedgeShape.lineTo(.060, -.0174);
  wedgeShape.lineTo(.030, -.0068);
  wedgeShape.lineTo(.027, -.0058);
  wedgeShape.closePath();
  const wedge = bevelExtrude(wedgeShape, .044, .0008, 1);
  wedge.applyMatrix4(new T.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  addPart(buckets, 'planeDark', wedge, {position: [0, bladeBaseY, bladeBaseZ], rotation: [bladeTilt, 0, 0]});

  const screwAt = (radius, height, y, z) => {
    const geometry = new T.CylinderGeometry(radius * .88, radius, height, 12, 1, false);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, y, z);
    place(geometry, 0, bladeBaseY, bladeBaseZ, bladeTilt, 0, 0);
    return geometry;
  };
  addPart(buckets, 'planeBrass', screwAt(.0028, .0022, .020, -.0043));
  addPart(buckets, 'planeBrass', screwAt(.0035, .0028, .058, -.0184));

  for (const z of [-.038, .040]) {
    const w = planeHalfWidth(z);
    const y = (planeTop(z) - .023) / 2;
    for (const side of [-1, 1]) {
      addPart(buckets, 'planeBrass', new T.CylinderGeometry(.0026, .0026, .0015, 12), {position: [side * (w + .0001), y, z], rotation: [0, 0, Math.PI / 2]});
    }
  }
  addPart(buckets, 'planeBrass', new T.CylinderGeometry(.0044, .0046, .0022, 14), {position: [0, planeTop(-.132) + .0003, -.132]});
  for (const side of [-1, 1]) addPart(buckets, 'planeBrass', planeInlayGeometry(side));

  return buildGroup('Boatwright hand plane', buckets, [0, planeTop(0), 0]);
}

const MAP_HALF_X = .145;
const MAP_HALF_Z = .1122;
const MAP_PANEL = .0725;
const MAP_BASE_TOP = .0029;

function mapTop(x, z) {
  const u = T.MathUtils.clamp((x + MAP_HALF_X) / MAP_PANEL, 0, 3.999999);
  const panel = Math.floor(u);
  const f = u - panel;
  const pleat = (panel % 2 === 0 ? f : 1 - f) * .00105;
  const cross = .00085 * Math.exp(-Math.pow(z / .0065, 2));
  const long = .00035 * (
    Math.exp(-Math.pow((x + MAP_PANEL) / .0055, 2)) +
    Math.exp(-Math.pow(x / .0055, 2)) +
    Math.exp(-Math.pow((x - MAP_PANEL) / .0055, 2))
  );
  const warp = .0003 * Math.sin(x * 29 + .6) * Math.cos(z * 22 - .4);
  const corner = .00095 * Math.pow(Math.max(0, Math.abs(x) / MAP_HALF_X * Math.abs(z) / MAP_HALF_Z), 3) * (1 + .22 * Math.sin(x * 65 + z * 48));
  return MAP_BASE_TOP + pleat + cross + long + warp + corner;
}

function mapPaperGeometry() {
  const nx = 32;
  const nz = 24;
  const thickness = .0042;
  const positions = [];
  const indices = [];
  const gridCount = (nx + 1) * (nz + 1);
  for (let layer = 0; layer < 2; layer++) {
    for (let j = 0; j <= nz; j++) {
      const z = -MAP_HALF_Z + 2 * MAP_HALF_Z * j / nz;
      for (let i = 0; i <= nx; i++) {
        const x = -MAP_HALF_X + 2 * MAP_HALF_X * i / nx;
        positions.push(x, mapTop(x, z) - (layer ? thickness : 0), z);
      }
    }
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      const b = a + 1;
      const c = a + nx + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
      indices.push(gridCount + a, gridCount + b, gridCount + c, gridCount + b, gridCount + d, gridCount + c);
    }
  }
  const addWall = (samples, flip) => {
    const base = positions.length / 3;
    for (const [x, z] of samples) {
      const y = mapTop(x, z);
      positions.push(x, y, z, x, y - thickness, z);
    }
    for (let i = 0; i < samples.length - 1; i++) {
      const t0 = base + i * 2;
      const b0 = t0 + 1;
      const t1 = t0 + 2;
      const b1 = t0 + 3;
      if (flip) indices.push(t0, b0, t1, t1, b0, b1);
      else indices.push(t0, t1, b0, t1, b1, b0);
    }
  };
  const xEdge = Array.from({length: nx + 1}, (_, i) => [-MAP_HALF_X + 2 * MAP_HALF_X * i / nx, -MAP_HALF_Z]);
  const zEdge = Array.from({length: nz + 1}, (_, i) => [-MAP_HALF_X, -MAP_HALF_Z + 2 * MAP_HALF_Z * i / nz]);
  addWall(xEdge, false);
  addWall(xEdge.map(([x, z]) => [x, -z]), true);
  addWall(zEdge, true);
  addWall(zEdge.map(([x, z]) => [-x, z]), false);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function mapRibbonGeometry(points, widthAt, lift, thickness) {
  const n = points.length;
  const positions = [];
  const push = (a, b, c) => positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  const leftTop = [];
  const leftBottom = [];
  const rightTop = [];
  const rightBottom = [];
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const length = Math.hypot(tx, tz) || 1;
    tx /= length;
    tz /= length;
    const nx = -tz;
    const nz = tx;
    const width = typeof widthAt === 'function' ? widthAt(i, n) : widthAt;
    const half = width / 2;
    const lx = p.x + nx * half;
    const lz = p.z + nz * half;
    const rx = p.x - nx * half;
    const rz = p.z - nz * half;
    const lb = mapTop(lx, lz) + lift;
    const rb = mapTop(rx, rz) + lift;
    leftBottom.push([lx, lb, lz]);
    rightBottom.push([rx, rb, rz]);
    leftTop.push([lx, lb + thickness, lz]);
    rightTop.push([rx, rb + thickness, rz]);
  }
  for (let i = 0; i < n - 1; i++) {
    const lt0 = leftTop[i];
    const lt1 = leftTop[i + 1];
    const rt0 = rightTop[i];
    const rt1 = rightTop[i + 1];
    const lb0 = leftBottom[i];
    const lb1 = leftBottom[i + 1];
    const rb0 = rightBottom[i];
    const rb1 = rightBottom[i + 1];
    push(lt0, rt0, lt1);
    push(rt0, rt1, lt1);
    push(lb0, lb1, rb0);
    push(rb0, lb1, rb1);
    push(lt0, lb0, lt1);
    push(lb0, lb1, lt1);
    push(rt0, rt1, rb0);
    push(rb0, rt1, rb1);
  }
  const lt0 = leftTop[0];
  const lb0 = leftBottom[0];
  const rt0 = rightTop[0];
  const rb0 = rightBottom[0];
  push(lt0, lb0, rt0);
  push(rt0, lb0, rb0);
  const ltN = leftTop[n - 1];
  const lbN = leftBottom[n - 1];
  const rtN = rightTop[n - 1];
  const rbN = rightBottom[n - 1];
  push(ltN, rtN, lbN);
  push(rtN, rbN, lbN);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function mapLine(x0, z0, x1, z1, steps) {
  return Array.from({length: steps + 1}, (_, i) => new T.Vector3(x0 + (x1 - x0) * i / steps, 0, z0 + (z1 - z0) * i / steps));
}

function mapCurve(control, closed = false, divisions = 64) {
  const curve = new T.CatmullRomCurve3(control.map(([x, z]) => new T.Vector3(x, 0, z)), closed, 'centripetal');
  return {curve, points: curve.getPoints(divisions)};
}

function addMapDashes(buckets, key, curve, spacing, dashLength, width, lift, thickness) {
  const length = curve.getLength();
  const gap = spacing - dashLength;
  const count = Math.max(0, Math.floor((length - gap) / spacing));
  for (let k = 0; k < count; k++) {
    const start = k * spacing + gap / 2;
    const end = Math.min(length, start + dashLength);
    const points = [];
    for (let j = 0; j < 5; j++) {
      const s = T.MathUtils.clamp((start + (end - start) * j / 4) / length, 0, 1);
      points.push(curve.getPointAt(s));
    }
    addPart(buckets, key, mapRibbonGeometry(points, (i, n) => width * (.52 + .48 * Math.sin(Math.PI * i / (n - 1))), lift, thickness));
  }
}

function createNellProp() {
  const buckets = {};
  addPart(buckets, 'mapBacking', roundedSlab(.29, .2244, .0020, .010, .0009, 6), {position: [0, -.0032, 0]});
  addPart(buckets, 'mapPaper', mapPaperGeometry());

  const creaseLift = -.00004;
  const creaseThickness = .00024;
  for (const x of [-MAP_PANEL, 0, MAP_PANEL]) {
    addPart(buckets, 'mapCrease', mapRibbonGeometry(mapLine(x, -.1105, x, .1105, 24), .0019, creaseLift, creaseThickness));
  }
  addPart(buckets, 'mapCrease', mapRibbonGeometry(mapLine(-.143, 0, .143, 0, 36), .0019, creaseLift, creaseThickness));

  const border = .00115;
  addPart(buckets, 'mapInk', mapRibbonGeometry(mapLine(-.136, -.104, .136, -.104, 28), border, -.00005, .00055));
  addPart(buckets, 'mapInk', mapRibbonGeometry(mapLine(-.136, .104, .136, .104, 28), border, -.00005, .00055));
  addPart(buckets, 'mapInk', mapRibbonGeometry(mapLine(-.136, -.104, -.136, .104, 24), border, -.00005, .00055));
  addPart(buckets, 'mapInk', mapRibbonGeometry(mapLine(.136, -.104, .136, .104, 24), border, -.00005, .00055));

  const river = mapCurve([
    [-.116, -.084], [-.102, -.068], [-.106, -.048], [-.088, -.032], [-.064, -.028],
    [-.050, -.010], [-.054, .014], [-.038, .034], [-.014, .040], [.004, .028],
    [.010, .006], [.026, -.012], [.050, -.016], [.068, -.002], [.074, .022],
    [.094, .040], [.108, .062], [.102, .088]
  ], false, 46);
  addPart(buckets, 'mapRiver', mapRibbonGeometry(river.points, (i, n) => {
    const t = i / (n - 1);
    return .0048 + .0060 * Math.pow(t, .85) + .0008 * Math.sin(t * Math.PI * 5);
  }, -.00010, .00090));
  addPart(buckets, 'mapRiverLight', mapRibbonGeometry(river.points, (i, n) => {
    const t = i / (n - 1);
    return .0015 + .0008 * Math.sin(t * Math.PI);
  }, .00078, .00020));

  const primary = mapCurve([
    [-.112, .084], [-.090, .070], [-.066, .056], [-.044, .052], [-.024, .060],
    [-.006, .044], [.012, .026], [.034, .008], [.058, -.004], [.062, -.004],
    [.078, -.014], [.094, -.032], [.104, -.058]
  ], false, 96);
  addMapDashes(buckets, 'mapRoute', primary.curve, .0148, .0078, .0026, -.00008, .00135);

  const secondary = mapCurve([
    [-.024, .060], [-.018, .076], [.004, .084], [.028, .082], [.052, .070],
    [.072, .056], [.088, .044]
  ], false, 64);
  addMapDashes(buckets, 'mapRouteAlt', secondary.curve, .0115, .0044, .0021, -.00008, .00135);

  const ringPoints = [[-.066, .056], [.062, -.004], [.094, -.032]];
  for (const [x, z] of ringPoints) {
    const y = mapTop(x, z);
    addPart(buckets, 'mapRoute', new T.TorusGeometry(.0060, .0011, 6, 20), {position: [x, y + .0010, z], rotation: [Math.PI / 2, 0, 0]});
    addPart(buckets, 'mapInk', new T.CylinderGeometry(.0019, .0019, .0010, 12), {position: [x, y + .00035, z]});
  }
  const dotPoints = [[-.018, .076], [.028, .082], [.072, .056]];
  for (const [x, z] of dotPoints) {
    addPart(buckets, 'mapRouteAlt', new T.CylinderGeometry(.0031, .0033, .0009, 14), {position: [x, mapTop(x, z) + .00035, z]});
  }
  const destX = .104;
  const destZ = -.058;
  const destY = mapTop(destX, destZ) + .00035;
  addPart(buckets, 'mapRoute', new T.BoxGeometry(.014, .0009, .0022), {position: [destX, destY, destZ], rotation: [0, Math.PI / 4, 0]});
  addPart(buckets, 'mapRoute', new T.BoxGeometry(.014, .0009, .0022), {position: [destX, destY, destZ], rotation: [0, -Math.PI / 4, 0]});

  const contourLoops = [
    [[.010, -.064], [.018, -.080], [.038, -.088], [.058, -.082], [.070, -.066], [.066, -.048], [.050, -.038], [.030, -.040], [.014, -.050]],
    [[.0235, -.064], [.028, -.073], [.039, -.077], [.050, -.074], [.0565, -.064], [.054, -.055], [.0455, -.050], [.0345, -.051], [.0255, -.057]],
    [[-.102, .046], [-.084, .052], [-.076, .070], [-.084, .088], [-.102, .094], [-.120, .088], [-.128, .070], [-.120, .052]],
    [[-.102, .060], [-.092, .064], [-.089, .070], [-.092, .077], [-.102, .080], [-.112, .077], [-.115, .070], [-.112, .064]]
  ];
  for (const loop of contourLoops) {
    const contour = mapCurve(loop, true, 24);
    addPart(buckets, 'mapInk', mapRibbonGeometry(contour.points, .00115, -.00005, .00055));
  }

  const compassX = .118;
  const compassZ = -.089;
  const compassY = mapTop(compassX, compassZ);
  addPart(buckets, 'mapInk', new T.TorusGeometry(.0105, .0009, 6, 24), {position: [compassX, compassY + .00085, compassZ], rotation: [Math.PI / 2, 0, 0]});
  addPart(buckets, 'mapInk', new T.BoxGeometry(.016, .0008, .0012), {position: [compassX, compassY + .00035, compassZ]});
  addPart(buckets, 'mapInk', new T.BoxGeometry(.0012, .0008, .013), {position: [compassX, compassY + .00035, compassZ]});
  const arrow = new T.ConeGeometry(.0032, .009, 3);
  arrow.rotateX(-Math.PI / 2);
  arrow.scale(1, .22, 1);
  addPart(buckets, 'mapRoute', arrow, {position: [compassX, compassY + .00040, compassZ - .0036]});

  const gripY = mapTop(.13, 0) + creaseLift + creaseThickness - .000018;
  return buildGroup('Courier map', buckets, [.13, gripY, 0]);
}

function clothWrinkle(topY, points, radius = .0021) {
  const curve = new T.CatmullRomCurve3(points.map(([x, z], i) => {
    const end = i === 0 || i === points.length - 1;
    const y = topY - (end ? .0016 : .0003) + (i % 2 ? .00012 : 0);
    return new T.Vector3(x, y, z);
  }), false, 'centripetal');
  return new T.TubeGeometry(curve, 22, radius, 6, false);
}

function addFoldedClothLayer(buckets, {width, depth, height, y, foldSide, key, planRadius = .015}) {
  const foldRadius = height / 2;
  const slab = roundedSlab(width - foldRadius, depth - .004, height, planRadius, Math.min(.0048, height * .30), 6);
  addPart(buckets, key, slab, {position: [-foldSide * foldRadius / 2, y, 0]});
  const capsule = new T.CapsuleGeometry(foldRadius, depth - .006 - 2 * foldRadius, 6, 14);
  capsule.rotateX(Math.PI / 2);
  addPart(buckets, key, capsule, {position: [foldSide * (width / 2 - foldRadius), y + height / 2, 0]});
}

function createIvenProp() {
  const buckets = {};
  addFoldedClothLayer(buckets, {width: .18, depth: .22, height: .015, y: 0, foldSide: -1, key: 'clothLow', planRadius: .017});
  addFoldedClothLayer(buckets, {width: .173, depth: .211, height: .014, y: .014, foldSide: 1, key: 'clothMid', planRadius: .016});
  addFoldedClothLayer(buckets, {width: .164, depth: .196, height: .017, y: .027, foldSide: -1, key: 'clothTop', planRadius: .015});

  const topY = .044;
  const bindingY = topY - .0008;
  for (const z of [-.093, .093]) {
    addPart(buckets, 'clothBinding', roundedSlab(.150, .010, .0026, .004, .0011, 4), {position: [0, bindingY, z]});
    for (let i = 0; i < 17; i++) {
      const x = -.064 + i * .008;
      addPart(buckets, 'clothThread', new T.BoxGeometry(.0046, .0008, .00125), {position: [x, bindingY + .00295, z], rotation: [0, i % 2 ? .08 : -.08, 0]});
    }
  }
  for (const x of [-.077, .077]) {
    addPart(buckets, 'clothBinding', roundedSlab(.010, .180, .0030, .004, .0011, 4), {position: [x, bindingY - .0002, 0]});
    for (let i = 0; i < 21; i++) {
      const z = -.078 + i * .0078;
      addPart(buckets, 'clothThread', new T.BoxGeometry(.00125, .0008, .0046), {position: [x, bindingY + .00315, z], rotation: [0, i % 2 ? .05 : -.05, 0]});
    }
  }

  const wrinkles = [
    [[-.066, -.058], [-.052, -.034], [-.054, -.008], [-.044, .012], [-.034, .026]],
    [[-.028, -.082], [-.010, -.072], [.002, -.058], [-.002, -.042]],
    [[.024, .054], [.036, .036], [.044, .014], [.052, -.006]],
    [[-.040, .074], [-.022, .064], [-.004, .068], [.012, .058], [.030, .060]],
    [[.030, -.084], [.046, -.076], [.058, -.062], [.066, -.046]],
    [[-.068, .060], [-.058, .070], [-.046, .064], [-.034, .072]]
  ];
  for (let i = 0; i < wrinkles.length; i++) {
    addPart(buckets, i === 1 || i === 4 ? 'clothMid' : 'clothTop', clothWrinkle(topY, wrinkles[i]));
  }
  const seamCurve = new T.CatmullRomCurve3([
    new T.Vector3(.066, topY - .0010, -.080),
    new T.Vector3(.067, topY - .0009, -.026),
    new T.Vector3(.065, topY - .0009, .028),
    new T.Vector3(.066, topY - .0010, .080)
  ], false, 'centripetal');
  addPart(buckets, 'clothShade', new T.TubeGeometry(seamCurve, 18, .0017, 6, false));

  return buildGroup('Folded clinic cloth', buckets, [0, topY, 0]);
}

export function createWorkProp(id) {
  if (id === 'mara') return createMaraProp();
  if (id === 'nell') return createNellProp();
  if (id === 'iven') return createIvenProp();
  throw new RangeError('Unknown survivor work prop: ' + id);
}
