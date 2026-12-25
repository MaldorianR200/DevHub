import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Dimensions are in metres. The front of the room faces +Z.
export function makeRoom(kind) {
  const room = new T.Group(),
    materials = new Map(),
    batches = new Map();
  let seed = 27;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const chalk = 0xf6f4ef,
    black = 0x222329,
    steel = 0x73777c,
    dark = 0x343840,
    milk = 0xfffefd;
  const wood = (base, grain = 1) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const g = canvas.getContext('2d');
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2500; i++) {
      const x = rand() * 512,
        y = rand() * 750 - 350;
      g.beginPath();
      g.moveTo(x, y);
      g.bezierCurveTo(x + 3, y + 100, x - 4, y + 200, x, y + 380);
      g.lineWidth = rand() * 2.6;
      g.strokeStyle =
        rand() > 0.44
          ? 'rgba(57,24,8,' + rand() * 0.12 * grain + ')'
          : 'rgba(255,218,172,' + rand() * 0.24 * grain + ')';
      g.stroke();
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return new T.MeshStandardMaterial({ map, roughness: 0.75 });
  };
  const oak = wood('#bb8758'),
    walnut = wood('#97613f'),
    ash = wood('#e5cdb0', 0.68),
    birch = wood('#d3a375');
  function add(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
    if (!mat.isMaterial) {
      if (!materials.has(mat)) materials.set(mat, new T.MeshStandardMaterial({ color: mat }));
      mat = materials.get(mat);
    }
    const shape = geo.index ? geo.toNonIndexed() : geo;
    shape.rotateX(rx);
    shape.rotateY(ry);
    shape.rotateZ(rz);
    shape.translate(x, y, z);
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(shape);
  }
  function box(mat, x, y, z, w, h, d, r = 0.005, ry = 0, rz = 0) {
    add(r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), mat, x, y, z, 0, ry, rz);
  }
  function cyl(mat, x, y, z, r, h, top = r, rx = 0, rz = 0) {
    add(new T.CylinderGeometry(top, r, h, 24), mat, x, y, z, rx, 0, rz);
  }
  function oval(mat, x, y, z, w, h, d, ry = 0, rz = 0) {
    add(new T.SphereGeometry(1, 14, 10).scale(w, h, d), mat, x, y, z, 0, ry, rz);
  }
  function tube(mat, points, r) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    add(new T.TubeGeometry(curve, points.length * 3, r, 8, false), mat, 0, 0, 0);
  }
  function plant(x, y, z, s, pot = chalk) {
    cyl(pot, x, y + s * 0.152, z, 0.121 * s, 0.304 * s, 0.159 * s);
    cyl(0x4b3724, x, y + 0.304 * s, z, s * 0.14, 0.006);
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        h = (0.35 + rand() * 0.46) * s,
        dx = Math.cos(a) * s * 0.22,
        dz = Math.sin(a) * s * 0.22;
      const b = y + s * 0.29;
      tube(
        0x42512e,
        [
          [x, b, z],
          [x + dx * 0.55, b + h * 0.7, z + dz * 0.55],
          [x + dx, b + h, z + dz],
        ],
        s * 0.005,
      );
      for (let j = 1; j <= 4; j++) {
        const f = 0.24 + j * 0.18,
          angle = a + j * 2.4,
          l = 0.12 * s;
        const leaf = new T.SphereGeometry(1, 9, 6).scale(l * 0.53, l, l * 0.16);
        leaf.rotateZ(-0.84);
        leaf.rotateY(angle);
        add(
          leaf,
          [0x364b24, 0x566b32, 0x829350, 0x405a2a][Math.floor(rand() * 4)],
          x + dx * f + Math.cos(angle) * l * 0.66,
          b + h * f + l * 0.4,
          z + dz * f - Math.sin(angle) * l * 0.66,
        );
      }
    }
  }
  const strip = new T.MeshBasicMaterial({ color: 0xffedbe });
  function floor(w, d) {
    box(0xe6e5e1, 0, -0.104, 0, w, 0.18, d, 0.016);
    for (let i = 0; i < 20; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / 20;
      const l = d * (0.22 + rand() * 0.57);
      for (const [z, len] of [
        [(l - d) / 2, l],
        [l / 2, d - l],
      ])
        box(ash, x, -0.008, z, w / 20 - 0.002, 0.016, len - 0.002, 0.001);
    }
  }
  if (kind === 'kitchen') {
    floor(4.95, 3.76);
    box(chalk, 0, 1.43, -1.817, 4.95, 2.86, 0.126);
    box(chalk, -2.41, 1.43, -0.15, 0.13, 2.86, 3.42);
    // Tall oak cabinets and two integrated appliances.
    box(walnut, -2.045, 1.415, -0.13, 0.61, 2.75, 3.23);
    box(black, -2.065, 0.048, -0.13, 0.52, 0.096, 3.16);
    for (let i = 0; i < 5; i++) {
      const z = -1.421 + i * 0.644;
      box(i % 2 ? oak : birch, -1.718, 2.432, z, 0.044, 0.682, 0.633);
      if (i === 3) {
        for (const y of [1.08, 1.657]) {
          box(black, -1.704, y, z, 0.07, 0.567, 0.629);
          box(0x141619, -1.663, y - 0.046, z, 0.016, 0.355, 0.527);
          box(steel, -1.622, y + 0.14, z, 0.049, 0.025, 0.544);
          for (const k of [-1, 1])
            cyl(steel, -1.66, y + 0.218, z + k * 0.208, 0.033, 0.024, 0.033, 0, Math.PI / 2);
          box(0xadcfef, -1.656, y + 0.218, z, 0.008, 0.016, 0.058);
        }
        box(oak, -1.718, 0.437, z, 0.044, 0.69, 0.633);
        box(oak, -1.718, 2.016, z, 0.044, 0.126, 0.633);
      } else {
        box(i === 1 ? birch : oak, -1.718, 1.088, z, 0.044, 1.982, 0.633);
        if (i > 0) box(black, -1.674, 1.056, z + (i === 2 ? 0.276 : -0.276), 0.043, 0.69, 0.018);
      }
    }
    box(oak, -2.015, 1.428, 1.494, 0.657, 2.736, 0.035);
    // Worktop, ceramic backsplash and handleless fronts.
    box(black, 0.366, 0.44, -1.446, 4.101, 0.88, 0.579);
    box(milk, 0.366, 0.92, -1.395, 4.132, 0.075, 0.718, 0.009);
    box(0xede7df, 0.37, 1.414, -1.724, 4.117, 1, 0.048);
    for (let i = 0; i < 6; i++) {
      const x = -1.338 + i * 0.682;
      for (const [y, h] of [
        [0.256, 0.323],
        [0.575, 0.286],
        [0.8, 0.133],
      ])
        box(dark, x, y, -1.135, 0.674, h, 0.052);
      box(chalk, x, 2.199, -1.513, 0.674, 1.155, 0.463);
    }
    box(oak, 0.37, 1.593, -1.518, 4.108, 0.05, 0.442);
    box(strip, 0.37, 1.565, -1.361, 4.05, 0.009, 0.022);
    box(0x191b1e, -0.36, 0.964, -1.385, 0.777, 0.021, 0.488);
    for (const x of [-0.55, -0.18])
      for (const z of [-1.49, -1.276])
        add(new T.TorusGeometry(0.088, 0.003, 5, 36), steel, x, 0.976, z, Math.PI / 2);
    box(walnut, -1.29, 1.166, -1.64, 0.31, 0.426, 0.038, 0.018, 0.15);
    cyl(birch, -1.065, 1.122, -1.57, 0.176, 0.043, 0.176, Math.PI / 2);
    for (const x of [-1.19, -1.04]) {
      cyl(x === -1.19 ? chalk : black, x, 1.082, -1.29, 0.054, 0.247, 0.044);
      cyl(oak, x, 1.222, -1.29, 0.024, 0.05);
    }
    box(steel, 1.108, 0.96, -1.39, 0.66, 0.017, 0.405);
    box(dark, 1.108, 0.969, -1.39, 0.605, 0.012, 0.359);
    tube(
      black,
      [
        [1.11, 0.95, -1.632],
        [1.11, 1.241, -1.632],
        [1.11, 1.324, -1.55],
        [1.11, 1.322, -1.432],
        [1.11, 1.222, -1.416],
      ],
      0.019,
    );
    plant(2.06, 0.958, -1.428, 0.54);
    cyl(chalk, 1.809, 1.041, -1.24, 0.066, 0.16);
    cyl(oak, 1.809, 1.138, -1.24, 0.068, 0.034);
    // Slatted island with a stone waterfall edge and two stools.
    box(walnut, 0.008, 0.47, 0.535, 2.46, 0.928, 0.799);
    for (let i = 0; i < 55; i++)
      box(i % 4 === 1 ? birch : oak, -1.196 + i * 0.04455, 0.475, 0.947, 0.032, 0.921, 0.04);
    box(milk, 0.037, 0.964, 0.661, 2.67, 0.09, 1.113, 0.012);
    box(milk, 1.326, 0.462, 0.661, 0.092, 0.925, 1.113);
    for (const x of [-0.55, 0.42]) {
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          tube(
            black,
            [
              [x + a * 0.181, 0.013, 1.36 + b * 0.163],
              [x + a * 0.12, 0.668, 1.36 + b * 0.095],
            ],
            0.016,
          );
      add(new T.TorusGeometry(0.2, 0.013, 8, 36), black, x, 0.229, 1.36, Math.PI / 2);
      cyl(walnut, x, 0.665, 1.36, 0.209, 0.05, 0.22);
      cyl(oak, x, 0.701, 1.36, 0.22, 0.025, 0.205);
    }
    cyl(black, 0.654, 1.064, 0.6, 0.112, 0.112, 0.215);
    for (let i = 0; i < 6; i++)
      oval(
        i % 2 ? 0xe98921 : 0xffb634,
        0.65 + Math.cos(i * 2.3) * 0.105,
        1.133 + i * 0.008,
        0.6 + Math.sin(i * 2.3) * 0.098,
        0.067,
        0.061,
        0.064,
      );
    plant(-0.84, 1.01, 0.559, 0.531, 0x373434);
    box(black, -0.02, 2.842, 0.479, 2.08, 0.04, 0.06);
    for (const x of [-0.831, -0.02, 0.791]) {
      cyl(black, x, 2.477, 0.479, 0.008, 0.715);
      cyl(black, x, 2.084, 0.479, 0.061, 0.143);
      cyl(black, x, 1.96, 0.479, 0.181, 0.154, 0.068);
      cyl(strip, x, 1.88, 0.479, 0.16, 0.009);
    }
    plant(1.979, 0, 0.287, 1.485, 0xe7dfd0);
  } else {
    floor(4.56, 2.32);
    box(chalk, 0, 1.43, -1.104, 4.56, 2.86, 0.112);
    box(walnut, -0.33, 1.339, -0.994, 3.63, 2.678, 0.07);
    for (const x of [-2.14, -1.28, -0.36, 0.59, 1.46]) box(oak, x, 1.347, -0.661, 0.058, 2.694, 0.737);
    for (const y of [0.068, 2.17, 2.667]) box(oak, -0.34, y, -0.661, 3.654, 0.053, 0.737);
    box(dark, -1.714, 1.37, -0.256, 0.846, 2.582, 0.053);
    box(dark, 1.029, 1.37, -0.256, 0.856, 2.582, 0.053);
    for (const x of [-1.381, 0.69]) box(birch, x, 1.28, -0.21, 0.024, 1.18, 0.047);
    for (const y of [0.5, 0.905, 1.31, 1.72]) box(birch, 0.113, y, -0.654, 0.913, 0.038, 0.7);
    for (const y of [0.202, 0.454, 0.706]) {
      box(chalk, -0.813, y, -0.606, 0.85, 0.239, 0.635);
      box(black, -0.813, y + 0.058, -0.275, 0.27, 0.017, 0.03);
    }
    for (const y of [0.095, 0.532, 1.343, 1.75, 2.21]) {
      for (let i = 0; i < 3; i++)
        box([0xc0b9a9, 0x637585, chalk][i], 0.086, y + 0.052 + i * 0.101, -0.565, 0.558, 0.105, 0.419, 0.045);
    }
    for (const x of [-0.99, -0.614, 0.113]) {
      box(0xd2c4b1, x, x === 0.113 ? 1.078 : 2.352, -0.594, x === 0.113 ? 0.702 : 0.351, 0.29, 0.5, 0.013);
      box(black, x, x === 0.113 ? 1.095 : 2.37, -0.337, 0.13, 0.035, 0.01);
    }
    cyl(steel, -0.815, 2.042, -0.53, 0.019, 0.92, 0.019, 0, Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const x = -1.167 + 0.1 * i;
      const c = [milk, 0x738ba0, 0xada294, 0x3a4554][i % 4];
      tube(
        black,
        [
          [x, 2.058, -0.556],
          [x, 2.042, -0.486],
          [x, 1.96, -0.52],
          [x, 1.882, -0.315],
        ],
        0.011,
      );
      box(c, x, 1.433, -0.533, 0.096, 0.905, 0.47, 0.043);
      box(c, x, 1.562, -0.304, 0.091, 0.591, 0.129, 0.044, 0, -0.06);
    }
    plant(1.88, 0, -0.389, 1.45);
    cyl(oak, 0.8, 0.078, 0.554, 0.34, 0.15);
    cyl(0xd3b9a0, 0.8, 0.259, 0.554, 0.35, 0.267);
    oval(0xe6d3bd, 0.8, 0.378, 0.554, 0.353, 0.068, 0.353);
  }
  // One draw call per finish.
  for (const [mat, geos] of batches) {
    const mesh = new T.Mesh(mergeGeometries(geos), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    room.add(mesh);
    geos.forEach((g) => g.dispose());
  }
  return room;
}
