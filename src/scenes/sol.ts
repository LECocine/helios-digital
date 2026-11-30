// Escena "Amanecer": dunas low-poly, cielo que pasa de noche de carbón a ámbar y un sol que sube.
import {
  Scene,
  PerspectiveCamera,
  BufferGeometry,
  BufferAttribute,
  Mesh,
  Points,
  PointsMaterial,
  SphereGeometry,
  ShaderMaterial,
  MeshBasicMaterial,
  MeshLambertMaterial,
  DirectionalLight,
  HemisphereLight,
  Fog,
  Color,
  Vector3,
  BackSide,
} from 'three';
import type { MontarEscena } from './tipos';
import { crearRuntime, suavizar, acotar } from './base';

const C = {
  carbon: new Color('#1f1b18'),
  carbon2: new Color('#2b2521'),
  terracota: new Color('#c4532a'),
  terracotaOsc: new Color('#8f3518'),
  ambar: new Color('#e8a33d'),
  arena: new Color('#f3e9dc'),
  cobre: new Color('#b06a3b'),
};

// Ruido de valor determinista (sin dependencias).
function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function ruido(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function altura(x: number, z: number) {
  const d = Math.max(0, -z);
  const amp = 1.1 + d * 0.045;
  const dunas = 1 - Math.abs(ruido(x * 0.035 + 3.1, z * 0.05) * 2 - 1); // crestas suaves
  const detalle = ruido(x * 0.12, z * 0.12) * 0.35;
  return (dunas + detalle) * amp - 1.6;
}

function crearTerreno() {
  const NX = 56, NZ = 64;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= NZ; j++) {
    const v = j / NZ;
    const z = 8 - 215 * Math.pow(v, 1.7);
    const ancho = 45 + 330 * v;
    for (let i = 0; i <= NX; i++) {
      const x = (i / NX - 0.5) * 2 * ancho;
      pos.push(x, altura(x, z), z);
    }
  }
  for (let j = 0; j < NZ; j++) {
    for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  let g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g = g.toNonIndexed(); // caras independientes para el flat shading
  g.computeVertexNormals();
  // Color por cara según altura y un poco de variación.
  const p = g.getAttribute('position');
  const col = new Float32Array(p.count * 3);
  const tmp = new Color();
  for (let f = 0; f < p.count; f += 3) {
    const cy = (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3;
    const cx = (p.getX(f) + p.getX(f + 1) + p.getX(f + 2)) / 3;
    const cz = (p.getZ(f) + p.getZ(f + 1) + p.getZ(f + 2)) / 3;
    const t = acotar((cy + 1.6) / (1.1 - cz * 0.045 + 1), 0, 1);
    tmp.copy(C.terracotaOsc).lerp(C.terracota, t * 0.6 + 0.1);
    tmp.lerp(C.cobre, hash(cx, cz) * 0.35).multiplyScalar(0.8 + hash(cz, cx) * 0.3);
    for (let k = 0; k < 3; k++) tmp.toArray(col, (f + k) * 3);
  }
  g.setAttribute('color', new BufferAttribute(col, 3));
  return g;
}

const VERT_CIELO = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const FRAG_CIELO = /* glsl */ `
  uniform vec3 top; uniform vec3 hor; uniform vec3 brillo; uniform vec3 sunDir; uniform float k;
  varying vec3 vDir;
  void main() {
    float h = clamp(vDir.y, 0.0, 1.0);
    vec3 c = mix(hor, top, pow(h, 0.5));
    float s = max(dot(normalize(vDir), sunDir), 0.0);
    c += brillo * (pow(s, 28.0) * 0.9 + pow(s, 5.0) * 0.3) * k;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

export const montar: MontarEscena = (canvas, { reducido }) => {
  const scene = new Scene();
  const camera = new PerspectiveCamera(52, 1, 0.5, 700);
  const tactil = !window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // Cielo.
  const cielo = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new Color() },
      hor: { value: new Color() },
      brillo: { value: new Color() },
      sunDir: { value: new Vector3(0, 0.1, -1) },
      k: { value: 1 },
    },
    vertexShader: VERT_CIELO,
    fragmentShader: FRAG_CIELO,
  });
  const domo = new Mesh(new SphereGeometry(450, 24, 12), cielo);
  domo.renderOrder = -2;
  scene.add(domo);

  // Estrellas (un solo draw call) que se apagan con el amanecer.
  const ep = new Float32Array(260 * 3);
  for (let i = 0; i < 260; i++) {
    const a = Math.random() * Math.PI * 2;
    const e = 0.12 + Math.random() * 1.2;
    ep[i * 3] = Math.cos(a) * Math.cos(e) * 420;
    ep[i * 3 + 1] = Math.sin(e) * 420;
    ep[i * 3 + 2] = -Math.abs(Math.sin(a)) * Math.cos(e) * 420 - 20;
  }
  const geoEst = new BufferGeometry();
  geoEst.setAttribute('position', new BufferAttribute(ep, 3));
  const matEst = new PointsMaterial({
    color: C.arena, size: 1.8, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false,
  });
  scene.add(new Points(geoEst, matEst));

  // Sol.
  const SOL_ALTO = new Color('#fff4dc');
  const matSol = new MeshBasicMaterial({ color: C.terracota, fog: false, toneMapped: false });
  const sol = new Mesh(new SphereGeometry(11, 28, 18), matSol);
  scene.add(sol);

  // Terreno.
  const terreno = new Mesh(
    crearTerreno(),
    new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  scene.add(terreno);

  // Luces: una direccional rasante desde la derecha y un hemisférico tenue.
  const luz = new DirectionalLight(C.terracota, 2);
  scene.add(luz);
  const hemi = new HemisphereLight(C.terracotaOsc, C.terracotaOsc, 0.6);
  scene.add(hemi);
  const niebla = new Fog(C.terracotaOsc, 18, 210);
  scene.fog = niebla;

  let objetivo = 0, actual = 0;
  let px = 0, py = 0, tpx = 0, tpy = 0;
  let sunX = 80;
  const tmpTop = new Color(), tmpHor = new Color(), tmpSol = new Color();
  const topFin = new Color('#5b2a1c');

  const aplicar = () => {
    const t = suavizar(acotar(actual));
    // Cielo y niebla.
    tmpTop.copy(C.carbon).lerp(topFin, t);
    tmpHor.copy(C.terracotaOsc).lerp(C.ambar, t * t * 0.9);
    cielo.uniforms.top.value.copy(tmpTop);
    cielo.uniforms.hor.value.copy(tmpHor);
    cielo.uniforms.brillo.value.copy(C.terracota).lerp(C.ambar, t);
    cielo.uniforms.k.value = 0.9 + t * 0.6;
    niebla.color.copy(tmpHor).lerp(tmpTop, 0.15);
    matEst.opacity = acotar(1 - t * 1.6);
    // Sol: asoma ya en progreso 0 y sube.
    const sy = 13 + t * 48;
    sol.position.set(sunX, sy, -215);
    // El disco siempre más claro que el halo: de ámbar intenso a blanco cálido.
    tmpSol.copy(C.ambar).lerp(SOL_ALTO, acotar(t * 1.2));
    matSol.color.copy(tmpSol);
    cielo.uniforms.sunDir.value.set(sunX, sy, -215).normalize();
    // Luz.
    luz.position.set(80, 8 + sy * 0.35, -25);
    luz.color.copy(C.terracota).lerp(C.ambar, acotar(t * 1.3));
    luz.intensity = 2.2 + t * 2.4;
    hemi.color.copy(C.terracotaOsc).lerp(C.ambar, t * 0.8);
    hemi.groundColor.copy(C.terracotaOsc).lerp(C.carbon2, 0.5);
    hemi.intensity = 1.5 + t * 0.8;
  };

  const orientar = () => {
    camera.position.set(px * 1.8, 1.9 + py * 0.4, 6);
    camera.lookAt(-px * 2, 15 + py * 1.5, -100);
  };

  const rt = crearRuntime({
    canvas, scene, camera, reducido, fondo: 0x1f1b18,
    alRedimensionar: () => {
      const vertical = camera.aspect < 1;
      camera.fov = vertical ? 66 : 52;
      sunX = vertical ? 38 : 80;
      camera.updateProjectionMatrix();
      aplicar();
    },
    paso: (dt) => {
      const k = reducido ? 1 : 1 - Math.exp(-dt * 5);
      actual += (objetivo - actual) * k;
      px += (tpx - px) * k;
      py += (tpy - py) * k;
      const sigue =
        Math.abs(objetivo - actual) > 0.0004 || Math.abs(tpx - px) > 0.002 || Math.abs(tpy - py) > 0.002;
      if (!sigue) { actual = objetivo; px = tpx; py = tpy; }
      aplicar();
      orientar();
      return sigue;
    },
  });

  const alPuntero = (e: PointerEvent) => {
    tpx = (e.clientX / window.innerWidth - 0.5) * 2;
    tpy = -(e.clientY / window.innerHeight - 0.5) * 2;
    rt.pedir();
  };
  if (!tactil && !reducido) window.addEventListener('pointermove', alPuntero, { passive: true });

  // Cuadro inicial coherente (sol asomando) antes del primer setProgreso.
  aplicar();
  orientar();
  rt.pedir();

  return {
    setProgreso(p) {
      objetivo = acotar(p);
      rt.pedir();
    },
    destruir() {
      window.removeEventListener('pointermove', alPuntero);
      rt.destruir();
    },
  };
};
