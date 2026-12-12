import * as T from 'three';
import { beacon, glider, balloon } from './models.js';
import { ground } from './flight.ts';
function randomStream(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function terrain(scene, id, finish) {
  const rand = randomStream(450 + id);
  const colors = [
    '#238d91',
    '#dbbf82',
    '#82bb64',
    '#4d9d60',
    '#2c7156',
    '#536969',
    '#849093',
    '#eff9ff',
  ].map((c) => new T.Color(c));
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const data = [],
    rgb = [];
  function tri(a, b, c, k) {
    const light = colors[k].clone().multiplyScalar(0.82 + 0.24 * rand());
    data.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) rgb.push(light.r, light.g, light.b);
  }
  function patch(a, b, c) {
    const h = (a[1] + b[1] + c[1]) / 3;
    tri(
      a,
      b,
      c,
      h < -0.2 ? 0 : h < 2 ? 1 : h < 9 ? 2 : h < 29 ? 3 : h < 48 ? 4 : h < 68 ? 5 : h < 91 ? 6 : 7
    );
  }
  function vertex(x, d) {
    return [x, ground(x, d, id), -d];
  }
  for (let d = -140; d < finish + 530; d += 10)
    for (let x = -560; x < 560; x += 10) {
      const a = vertex(x, d),
        b = vertex(x + 10, d),
        c = vertex(x + 10, d + 10),
        e = vertex(x, d + 10);
      if (rand() < 0.5) {
        patch(a, b, c);
        patch(a, c, e);
      } else {
        patch(a, b, e);
        patch(e, b, c);
      }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(data, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  geo.computeVertexNormals();
  scene.add(new T.Mesh(geo, material));
  const pine = new T.ConeGeometry(1, 1, 6).toNonIndexed();
  pine.computeVertexNormals();
  const trees = new T.InstancedMesh(pine, new T.MeshLambertMaterial({ flatShading: true }), 5500);
  const m = new T.Object3D();
  let n = 0;
  for (let i = 0; i < 10500 && n < 5500; i++) {
    const x = (rand() - 0.5) * 675,
      d = rand() * (finish + 290) - 100,
      h = ground(x, d, id);
    if (h < 3 || h > 55 || Math.abs(x) < 61 || Math.sin(x * 0.04) + Math.cos(d * 0.038) < -0.7)
      continue;
    const tall = 3 + rand() * 8;
    m.position.set(x, h + tall * 0.32, -d);
    m.rotation.y = rand() * 6.28;
    m.scale.set(tall * 0.23, tall, tall * 0.24);
    m.updateMatrix();
    trees.setMatrixAt(n, m.matrix);
    trees.setColorAt(
      n++,
      new T.Color().setHSL(0.365 + rand() * 0.094, 0.48, 0.17 + 0.14 * rand(), T.SRGBColorSpace)
    );
  }
  trees.count = n;
  scene.add(trees);
  const rock = beacon(),
    air = balloon(),
    rose = balloon(0x9a73e9);
  for (let i = 0; i < 11; i++) {
    const d = 62 + i * 193,
      x = (i % 2 ? -1 : 1) * (76 + rand() * 38),
      landmark = rock.clone();
    landmark.scale.setScalar(1.38);
    landmark.position.set(x, Math.max(-2, ground(x, d, id) - 2), -d);
    scene.add(landmark);
    const orb = (i % 2 ? air : rose).clone();
    orb.position.set(-x * 0.77, 75 + rand() * 35, -d - 80);
    orb.scale.setScalar(1.35);
    scene.add(orb);
  }
  const cloud = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial({ color: '#fffdf7', flatShading: true }),
    175
  );
  for (let i = 0; i < 35; i++) {
    const x = (rand() - 0.5) * 760,
      d = rand() * (finish + 500),
      y = 144 + rand() * 85;
    for (let k = 0; k < 5; k++) {
      m.position.set(x + k * 18, y + rand() * 12, -d + rand() * 12);
      m.scale.set(29 + rand() * 23, 8 + rand() * 12, 24 + rand() * 25);
      m.updateMatrix();
      cloud.setMatrixAt(i * 5 + k, m.matrix);
    }
  }
  scene.add(cloud);
}
function water(scene) {
  const mat = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    vertexShader: `varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader: `varying vec3 world; uniform float clock;
  void main(){
   float d=distance(cameraPosition,world);
   float rip=sin(world.z*1.72+clock*2.+sin(world.x*.25+world.z*.02+clock))+sin(world.z*.39-world.x*.08+clock);
   float r=sin(world.z*.15-.35*world.x+clock*.79);
   vec3 col=mix(vec3(.005,.24,.355),vec3(.02,.59,.65),.43+.32*r+.12*rip);
   col+=vec3(.43,.64,.59)*smoothstep(1.7,1.99,rip)*(1.-smoothstep(100.,300.,d));
   gl_FragColor=vec4(mix(col,vec3(.58,.8,.86),smoothstep(115.,530.,d)),1.);
   #include <colorspace_fragment>
  }`,
  });
  const ocean = new T.Mesh(new T.PlaneGeometry(2000, 4500), mat);
  ocean.rotation.x = -Math.PI * 0.5;
  ocean.position.z = -1350;
  scene.add(ocean);
  return mat;
}
function dispose(scene) {
  const data = new Set();
  scene.traverse((o) => {
    if (o.geometry) data.add(o.geometry);
    if (o.material) data.add(o.material);
    if (o.isInstancedMesh) o.dispose();
  });
  for (const v of data) v.dispose();
}
export function engine(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(1.55, devicePixelRatio));
  const camera = new T.PerspectiveCamera(58, 1, 0.3, 1100);
  let scene, plane, hoops, sea, sky;
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (w && h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  };
  new ResizeObserver(resize).observe(canvas);
  resize();
  function build(i, rings) {
    if (scene) dispose(scene);
    scene = new T.Scene();
    scene.background = new T.Color('#b6e2ef');
    scene.fog = new T.FogExp2('#c4e7ef', 0.0036);
    sky = new T.Mesh(
      new T.SphereGeometry(930, 40, 22),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        vertexShader: `varying vec3 pos;void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec3 pos;void main(){vec3 v=normalize(pos);
   vec3 c=mix(vec3(.65,.86,.9),vec3(.055,.37,.77),smoothstep(-.01,.44,v.y));
   float r=length(v-normalize(vec3(-.44,.28,-1.)));
   c+=vec3(.7,.57,.32)*exp(-r*9.)+vec3(1.,.85,.45)*(1.-smoothstep(.033,.035,r));
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
   }`,
      })
    );
    scene.add(sky);
    const sun = new T.DirectionalLight('#fff0cb', 2.45);
    sun.position.set(-100, 160, 40);
    scene.add(new T.HemisphereLight('#fffdf5', '#80c1cd', 2.02), sun);
    terrain(scene, i, rings.at(-1).d);
    sea = water(scene);
    plane = glider();
    scene.add(plane);
    hoops = rings.map((g, id) => {
      const group = new T.Group();
      const rim = new T.Mesh(
        new T.TorusGeometry(g.r, 0.97, 8, 64),
        new T.MeshStandardMaterial({
          color: '#ff7525',
          emissive: '#ff4712',
          emissiveIntensity: 0.42,
        })
      );
      const accent = new T.MeshBasicMaterial({ color: '#fff5c9' });
      const insert = new T.TorusGeometry(g.r, 1.01, 8, 5, 0.23);
      for (let j = 0; j < 8; j++) {
        const band = new T.Mesh(insert, accent);
        band.rotation.z = (j * Math.PI) / 4;
        group.add(band);
      }
      group.add(rim);
      if (id % 3 === 2) {
        const lift = new T.Mesh(
          new T.ConeGeometry(1.6, 2.1, 4),
          new T.MeshBasicMaterial({ color: '#7bffff' })
        );
        for (let k = 0; k < 3; k++) {
          const a = lift.clone();
          a.position.set(0, -g.r - 3 - k * 3, 0);
          group.add(a);
        }
      }
      group.position.set(g.x, g.y, -g.d);
      scene.add(group);
      return { group, rim };
    });
  }
  function render(p, time, steady = false, brief = false) {
    sea.uniforms.clock.value = time;
    const { x, y, d } = p;
    plane.position.set(x, y + Math.sin(time * 1.8) * 0.055, -d);
    plane.rotation.order = 'YXZ';
    plane.rotation.y = -p.xSpeed * 0.015;
    plane.rotation.z = -p.roll * 0.89;
    plane.rotation.x = Math.atan2(p.climb, p.speed) * 0.67;
    const f = Math.max(0.96, 1.58 / camera.aspect);
    camera.position.set(steady ? x : x - p.xSpeed * 0.079, y + 5.9 * f, -d + 13.2 * f);
    const crop =
      canvas.clientWidth <= 750
        ? brief
          ? 4.2
          : canvas.clientWidth <= 576
            ? 1.45
            : 0
        : brief && canvas.clientWidth < 1040
          ? 1.8
          : 0;
    camera.lookAt(
      steady ? x : x + p.xSpeed * 0.27,
      y + (0.68 - crop) * f + (steady ? 0 : p.climb * 0.24),
      -d - 10.5 * f
    );
    if (!steady) camera.rotateZ(-p.roll * 0.12);
    sky.position.copy(camera.position);
    hoops.forEach(({ group, rim }, i) => {
      group.visible = i >= p.passed;
      if (group.visible) {
        group.rotation.z = time * (i === p.passed ? 0.25 : 0.05);
        rim.material.color.set(i === p.passed ? '#ff741b' : '#627fba');
        rim.material.emissiveIntensity = i === p.passed ? 0.47 : 0.12;
      }
    });
    renderer.render(scene, camera);
  }
  return { build, render, resize };
}
