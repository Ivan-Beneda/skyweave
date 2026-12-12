import * as THREE from 'three';

const TAU = Math.PI * 2;
const sides = [-1, 1];
const shade = (color, brightness) => new THREE.Color(color).multiplyScalar(brightness);

// Hard edges and paint boundaries share a single draw call. All points use metres.
function model(name, build) {
  const vertices = [],
    colors = [],
    swatches = new Map();
  function tri(a, b, c, color) {
    if (!swatches.has(color)) swatches.set(color, new THREE.Color(color).toArray());
    const rgb = swatches.get(color);
    vertices.push(...a, ...b, ...c);
    colors.push(...rgb, ...rgb, ...rgb);
  }
  function quad(a, b, c, d, color) {
    tri(a, b, c, color);
    tri(a, c, d, color);
  }
  function join(a, b, color) {
    for (let i = 0; i < a.length; i++) {
      const n = (i + 1) % a.length;
      quad(a[i], a[n], b[n], b[i], typeof color === 'function' ? color(i) : color);
    }
  }
  function block(x, y, z, width, height, depth, color) {
    const face = (dx) => [
      [x + dx, y - height / 2, z - depth / 2],
      [x + dx, y - height / 2, z + depth / 2],
      [x + dx, y + height / 2, z + depth / 2],
      [x + dx, y + height / 2, z - depth / 2],
    ];
    const a = face(-width / 2),
      b = face(width / 2);
    join(a, b, color);
    quad(...a, color);
    quad(...b, color);
  }
  // Square-section strut aligned between two sockets.
  function beam(a, b, width, color) {
    const axis = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize();
    const u = new THREE.Vector3(Math.abs(axis.y) > 0.9 ? 1 : 0, Math.abs(axis.y) > 0.9 ? 0 : 1, 0)
      .cross(axis)
      .normalize()
      .multiplyScalar(width / 2);
    const v = new THREE.Vector3().crossVectors(axis, u);
    function face(p) {
      return [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([i, j]) =>
        new THREE.Vector3().fromArray(p).addScaledVector(u, i).addScaledVector(v, j).toArray()
      );
    }
    const p = face(a),
      q = face(b);
    join(p, q, color);
    quad(...p, color);
    quad(...q, color);
  }

  build({ tri, quad, join, block, beam });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name + ' · facets';
  mesh.castShadow = true;
  const group = new THREE.Group();
  group.name = name;
  group.add(mesh);
  return group;
}

const ivory = 0xfff8dd,
  snow = 0xfffdf3,
  gold = 0xffbe38,
  orange = 0xf56720,
  rust = 0xc33a21;
const ink = 0x1d3142,
  steel = 0x435e6c,
  brass = 0xf4a43b,
  glass = 0x23617a;

// Flight axis is local -Z. The centre of rotation is inside the wing root.
export function glider() {
  return model('Kestrel', ({ quad, tri, join, beam, block }) => {
    // Fuselage loft. The upper radii also form the glazing, with a seal at each end.
    const stations = [
      // z, centre, half beam, belly, crown, finish to next station
      [-3.52, -0.055, 0.024, 0.026, 0.026, orange],
      [-3.41, -0.047, 0.18, 0.148, 0.157, orange],
      [-3.19, -0.038, 0.298, 0.225, 0.245, orange],
      [-2.96, -0.037, 0.353, 0.273, 0.283, gold],
      [-2.88, -0.03, 0.366, 0.284, 0.295, ivory],
      [-2.54, -0.007, 0.404, 0.32, 0.322, 'seal'],
      [-2.485, 0, 0.409, 0.331, 0.34, 'glass'],
      [-2.055, 0.022, 0.433, 0.369, 0.539, 'glass'],
      [-1.6, 0.022, 0.44, 0.385, 0.621, 'glass'],
      [-1.1, 0.022, 0.436, 0.389, 0.576, 'glass'],
      [-0.875, 0.018, 0.422, 0.385, 0.493, 'seal'],
      [-0.811, 0.01, 0.416, 0.38, 0.48, ivory],
      [-0.48, 0.002, 0.398, 0.371, 0.42, ivory],
      [0.03, 0.002, 0.34, 0.321, 0.33, ivory],
      [0.58, 0.026, 0.255, 0.245, 0.242, ivory],
      [1.5, 0.086, 0.165, 0.161, 0.156, ivory],
      [2.43, 0.145, 0.116, 0.113, 0.113, orange],
      [3.18, 0.169, 0.085, 0.089, 0.092, orange],
      [3.42, 0.183, 0.026, 0.03, 0.032],
    ];
    const cabin = [0x235274, 0x327da2, 0x65b3ce, 0x367194, 0x235477, 0x326f8b, 0x1a465f, 0x164056];
    let last;
    stations.forEach(([z, y, w, lower, upper], j) => {
      const ring = Array.from({ length: 16 }, (_, i) => {
        const angle = ((i - 4) * TAU) / 16,
          h = Math.cos(angle);
        return [w * Math.sin(angle), y + (h > 0 ? h * upper : h * lower), z];
      });
      if (last) {
        const c = stations[j - 1][5];
        join(last, ring, (i) => {
          if (i < 8 && c === 'glass') return i === 0 || i === 7 ? ink : cabin[i];
          if (i < 8 && c === 'seal') return ink;
          if (c === orange || c === gold) return i >= 9 && i <= 14 ? shade(c, 0.82) : c;
          if (i === 15 || i === 8) return orange;
          if (i === 14 || i === 9) return ink;
          if (i > 9) return 0xc3d1c9;
          if ((i === 3 || i === 4) && j > 11) return gold;
          return snow;
        });
      }
      if (!last || j === stations.length - 1)
        ring.forEach((v, i) => tri(v, ring[(i + 1) % 16], [0, y, z], orange));
      last = ring;
    });
    // The asymmetric canopy reflection catches the sun, even in the chase view.
    beam([-0.24, 0.458, -2.05], [-0.231, 0.555, -1.62], 0.026, 0xc0eafb);
    beam([-0.231, 0.555, -1.62], [-0.235, 0.527, -1.26], 0.026, 0xc0eafb);
    const halfWing = [
      // span, dihedral, leading edge, chord, thickness, band
      [0.22, 0.025, -1.22, 1.36, 0.108, orange],
      [0.59, 0.04, -1.194, 1.311, 0.106, gold],
      [0.75, 0.045, -1.175, 1.273, 0.103, ivory],
      [1.58, 0.075, -1.082, 1.168, 0.097, ivory],
      [2.03, 0.09, -1.012, 1.116, 0.09, ivory],
      [3.91, 0.197, -0.72, 0.912, 0.073, ivory],
      [4.23, 0.215, -0.649, 0.872, 0.068, ink],
      [4.37, 0.223, -0.617, 0.85, 0.063, ivory],
      [4.52, 0.23, -0.58, 0.825, 0.06, gold],
      [4.77, 0.25, -0.518, 0.774, 0.057, ivory],
      [4.93, 0.268, -0.469, 0.733, 0.054, orange],
      [5.66, 0.362, -0.189, 0.509, 0.043, orange],
      [5.93, 0.421, -0.024, 0.363, 0.035, orange],
      [6, 0.479, 0.054, 0.262, 0.024],
    ];
    const tail = [
      [0.02, 1.171, 2.38, 0.88, 0.066, ivory],
      [0.42, 1.168, 2.49, 0.808, 0.059, ivory],
      [0.91, 1.181, 2.68, 0.74, 0.048, ink],
      [0.978, 1.186, 2.701, 0.73, 0.046, gold],
      [1.07, 1.193, 2.755, 0.695, 0.044, orange],
      [1.34, 1.23, 3.015, 0.493, 0.033, orange],
      [1.39, 1.262, 3.14, 0.344, 0.019],
    ];
    function surface(side, rows) {
      // A rounded leading edge, raised spar and recessed flap hinge.
      const section = [
        [0, 0],
        [0.063, 0.68],
        [0.26, 1],
        [0.74, 0.47],
        [0.76, 0.42],
        [0.985, 0.14],
        [1, -0.12],
        [0.36, -0.63],
        [0.08, -0.54],
      ];
      let previous;
      rows.forEach(([span, y, z, chord, thick], j) => {
        const points = section.map(([x, h]) => [side * span, y + thick * h, z + chord * x]);
        if (previous) {
          const c = rows[j - 1][5];
          join(previous, points, (i) => {
            if (i === 3) return c === ivory ? 0xb7bfba : shade(c, 0.62);
            if (i === 0) return c === ivory ? gold : c;
            if (i === 4) return c === ivory ? 0xf3ecd1 : shade(c, 0.9);
            if (i === 5 || i === 6 || i === 7) return c === ivory ? 0xc0caca : shade(c, 0.78);
            return c;
          });
        }
        if (j === rows.length - 1)
          points.forEach((p, i) =>
            tri([side * span, y, z + chord * 0.4], p, points[(i + 1) % points.length], orange)
          );
        previous = points;
      });
    }
    for (const sign of sides) {
      surface(sign, halfWing);
      surface(sign, tail);
      const tip = ([x, y, z]) => [x * sign, y, z];
      const shoulder = [5.976, 0.7, 0.281],
        heel = [5.976, 0.7, 0.461];
      quad(...[[5.93, 0.421, -0.024], shoulder, heel, [5.93, 0.421, 0.339]].map(tip), orange);
      quad(...[shoulder, [6, 0.82, 0.418], [6, 0.82, 0.523], heel].map(tip), gold);
      const fin = (height, z0, z1, width) => [
        [sign * width, height, z0],
        [sign * width, height, z1],
      ];
      const finRows = [
        [0.163, 1.998, 3.364, 0.086, orange],
        [0.554, 2.405, 3.404, 0.075, orange],
        [0.673, 2.504, 3.422, 0.071, ivory],
        [0.816, 2.616, 3.44, 0.062, gold],
        [0.927, 2.705, 3.45, 0.056, orange],
        [1.195, 2.822, 3.465, 0.041],
      ];
      for (let j = 1; j < finRows.length; j++) {
        const a = finRows[j - 1],
          b = finRows[j],
          p = fin(...a),
          q = fin(...b);
        quad(p[0], p[1], q[1], q[0], a[4]);
        // Close leading and trailing surfaces only once.
        if (sign > 0)
          for (let k = 0; k < 2; k++) {
            const mirror = ([x, y, z]) => [-x, y, z];
            quad(p[k], q[k], mirror(q[k]), mirror(p[k]), k === 0 ? a[4] : rust);
          }
      }
      beam([0.087 * sign, 0.247, 3.164], [0.049 * sign, 1.157, 3.294], 0.012, rust);
    }
    block(0, 1.17, 2.9, 0.13, 0.11, 0.73, ivory);
    block(0, -0.379, -0.84, 0.12, 0.099, 0.46, steel);
    block(0, -0.417, -0.82, 0.094, 0.1, 0.19, ink);
  });
}

// Stack polygonal rings along Y. A row’s paint is used on its upward-facing band.
function lathe({ tri, join }, rows, count = 12, x = 0, z = 0, phase = 0) {
  let prev;
  rows.forEach(([y, r], j) => {
    const rim = Array.from({ length: count }, (_, i) => {
      const a = (i * TAU) / count + phase;
      return [x + Math.sin(a) * r, y, z + Math.cos(a) * r];
    });
    if (prev) join(prev, rim, rows[j - 1][2]);
    if (j === 0 || j === rows.length - 1)
      rim.forEach((v, i) =>
        tri(v, rim[(i + 1) % count], [x, y, z], j === 0 ? rows[0][2] : rows[j][2])
      );
    prev = rim;
  });
}

export function beacon() {
  return model('Highwater light', (parts) => {
    const { tri, join, beam, block } = parts;
    // A fractured granite ledge. The top has a flat grassy shelf.
    const n = 15;
    const ring = (y, r, roughness, vertical) =>
      Array.from({ length: n }, (_, i) => {
        const angle = (i * TAU) / n;
        const radius = r + roughness * (Math.sin(i * 15.3) + Math.sin(i * 6.7));
        return [
          Math.sin(angle) * radius,
          y + vertical * Math.cos(23 * i),
          Math.cos(angle) * radius * 0.86,
        ];
      });
    const ledge = ring(1.46, 4.14, 0.36, 0);
    const lower = ring(0.82, 4.96, 0.6, 0.35);
    const soil = ring(1.29, 4.27, 0.41, 0.13);
    const base = ring(0, 5.49, 0.62, 0);
    join(base, lower, (i) => [0x675f63, 0x766c69, 0x665f65, 0x82756b][i % 4]);
    join(lower, soil, (i) => [0x918078, 0x8c8173, 0x796c6b][i % 3]);
    join(soil, ledge, 0x688d66);
    ledge.forEach((p, i) => tri(p, ledge[(i + 1) % n], [0, 1.46, 0], i % 3 ? 0x9ab865 : 0x90b060));
    const lantern = 0xffdb77;
    lathe(
      parts,
      [
        [1.46, 2.09, steel],
        [1.87, 2.02, 0xcac1a3],
        [2.01, 1.87, ivory],
        [3.95, 1.69, orange],
        [5.3, 1.568, ivory],
        [6.76, 1.434, orange],
        [8.14, 1.308, ivory],
        [9.46, 1.188, steel],
        [9.61, 1.31, ink],
        [9.78, 1.722, 0x294351],
        [9.96, 1.748, 0xdac6a0],
        [10.025, 1.744, steel],
      ],
      16,
      0,
      0,
      TAU / 32
    );
    lathe(parts, [
      [10.015, 1.043, ink],
      [10.31, 1.043, brass],
      [10.441, 1.027, lantern],
      [10.652, 1.029, 0xfff0a2],
      [11.781, 1.029, brass],
      [11.9, 1.061, ink],
      [11.98, 1.255, rust],
      [12.109, 1.26, orange],
      [12.96, 0.23, ink],
      [13.05, 0.2, brass],
      [13.305, 0.094, ink],
      [14, 0.032, brass],
    ]);
    const polar = (i, r, y) => [Math.sin((i * TAU) / 12) * r, y, Math.cos((i * TAU) / 12) * r];
    for (let i = 0; i < 12; i++) {
      const post = polar(i, 1.652, 10.82);
      beam(polar(i, 1.652, 10.01), post, 0.065, ink);
      beam(post, polar(i + 1, 1.652, 10.82), 0.076, ink);
      beam(polar(i, 1.652, 10.386), polar(i + 1, 1.652, 10.386), 0.038, steel);
      beam(polar(i, 1.019, 10.39), polar(i, 1.019, 11.967), 0.084, ink);
    }
    // Lantern door, stone stair and two staggered rows of slit windows.
    block(0, 2.82, 1.752, 1.008, 1.705, 0.255, ink);
    block(0, 2.77, 1.895, 0.746, 1.563, 0.051, 0x237779);
    block(0, 3.126, 1.935, 0.4, 0.45, 0.042, glass);
    block(0.213, 2.571, 1.963, 0.069, 0.069, 0.052, brass);
    block(0, 3.74, 1.855, 1.151, 0.15, 0.45, rust);
    for (let i = 0; i < 4; i++)
      block(
        0,
        1.461 + (4 - i) * 0.067,
        2.055 + i * 0.349,
        1.41,
        (4 - i) * 0.135,
        0.427,
        i % 2 ? 0xa2a093 : 0xbdb6a9
      );
    for (const [y, r] of [
      [5.99, 1.47],
      [8.82, 1.213],
    ]) {
      for (const s of sides)
        for (const axis of [0, 1]) {
          const place = (height, d, w, h, depth, c) =>
            block(
              axis ? 0 : d * s,
              height,
              axis ? d * s : 0,
              axis ? w : depth,
              h,
              axis ? depth : w,
              c
            );
          place(y, r, 0.479, 0.913, 0.15, ink);
          place(y + 0.015, r + 0.086, 0.276, 0.683, 0.032, glass);
          place(y - 0.478, r + 0.021, 0.629, 0.103, 0.285, 0xd4c59b);
        }
    }
    function pine(x, z, height) {
      const y = 1.458,
        h = height;
      block(x, y + h * 0.159, z, h * 0.097, h * 0.32, h * 0.097, 0x614d43);
      for (let i = 0; i < 3; i++) {
        const color = [0x235556, 0x267469, 0x399368][i];
        lathe(
          parts,
          [
            [y + h * (0.218 + i * 0.183), h * (0.232 - i * 0.031), color],
            [y + h * (0.642 + i * 0.179), 0.013, color],
          ],
          7,
          x,
          z
        );
      }
    }
    pine(-2.39, -1.06, 3.242);
    pine(-3.06, 0.174, 2.497);
    pine(2.513, 1.213, 1.961);
    pine(2.679, -1.207, 2.738);
  });
}

export function balloon(tint = 0xf66c4e) {
  return model('Festival balloon', (parts) => {
    const { tri, quad, block, beam } = parts;
    // Alternating gores bulge at their midlines. The bands are geometry, not decals.
    const segments = 12,
      steps = segments * 2;
    const vein = new THREE.Color(tint);
    const light = vein.clone().lerp(new THREE.Color(0xffffff), 0.15);
    const dark = shade(vein, 0.66);
    const bandOne = shade(vein, 0.5);
    const rows = [
      [2.306, 0.633],
      [2.92, 0.963],
      [3.768, 1.664],
      [4.935, 2.57],
      [5.264, 2.782],
      [5.592, 2.997],
      [6.4, 3.416],
      [7.377, 3.752],
      [7.699, 3.805],
      [8.342, 3.837],
      [9.38, 3.646],
      [10.287, 3.173],
      [11.069, 2.464],
      [11.616, 1.652],
      [11.907, 0.914],
      [11.982, 0.44],
    ];
    const rings = rows.map(([y, r]) =>
      Array.from({ length: steps }, (_, i) => {
        const angle = (i * TAU) / steps;
        const radius = r * (i % 2 === 0 ? 0.954 : 1);
        return [Math.sin(angle) * radius, y, Math.cos(angle) * radius];
      })
    );
    for (let j = 1; j < rows.length; j++)
      for (let i = 0; i < steps; i++) {
        const g = Math.floor(i / 2),
          n = (i + 1) % steps;
        const panel = g % 2 === 0 ? vein : ivory;
        let c = panel;
        if (j === 1 || j === 15) c = bandOne;
        if (j === 4 || j === 8) c = gold;
        if (j === 5) c = dark;
        if (j === 6 || j === 7) {
          const even = i % 2 === 0,
            up = j === 7;
          const a = rings[j - 1][i],
            b = rings[j - 1][n],
            d = rings[j][i],
            e = rings[j][n];
          if (even === up) {
            tri(a, b, e, even ? ivory : dark);
            tri(a, d, e, even ? dark : ivory);
          } else {
            tri(a, b, d, even ? dark : ivory);
            tri(b, e, d, even ? ivory : dark);
          }
        } else {
          if (j > 8 && j < 15 && g % 2 === 0 && i % 2 === 1) c = light;
          quad(rings[j - 1][i], rings[j - 1][n], rings[j][n], rings[j][i], c);
        }
      }
    for (let i = 0; i < steps; i++) {
      tri(rings[0][i], rings[0][(i + 1) % steps], [0, 2.315, 0], ink);
      tri(rings.at(-1)[i], rings.at(-1)[(i + 1) % steps], [0, 12, 0], dark);
    }
    // Woven wicker basket, burner, load cables and visible suspension cords.
    block(0, 0.419, 0, 1.14, 0.838, 0.963, 0xb86a38);
    for (const [height, width, c] of [
      [0.072, 1.17, 0x734732],
      [0.211, 1.175, 0xe29b52],
      [0.387, 1.175, 0xd6974f],
      [0.581, 1.18, 0xe29b52],
      [0.797, 1.254, 0x603e30],
    ])
      block(0, height, 0, width, height === 0.797 ? 0.145 : 0.065, width - 0.173, c);
    block(0, 0.884, 0, 1.019, 0.044, 0.85, 0x4a3834);
    block(0, 1.791, 0, 0.59, 0.22, 0.52, steel);
    block(0, 2.028, 0, 0.242, 0.356, 0.242, 0xffcf5a);
    for (const x of sides)
      for (const z of sides) {
        beam([x * 0.506, 0.016, z * 0.461], [x * 0.586, 0.872, z * 0.493], 0.087, 0x734732);
        beam([x * 0.561, 0.854, z * 0.451], [x * 0.31, 1.902, z * 0.246], 0.042, ink);
        beam([x * 0.49, 0.843, z * 0.491], [x * 1.582, 4.61, z * 1.633], 0.027, ink);
      }
  });
}
