// Escena "El cambio": tres objetos de papel se vuelven sus equivalentes digitales.
import {
  Scene,
  PerspectiveCamera,
  Group,
  Mesh,
  BoxGeometry,
  SphereGeometry,
  ConeGeometry,
  CylinderGeometry,
  TorusGeometry,
  MeshStandardMaterial,
  DirectionalLight,
  HemisphereLight,
  Color,
  type Object3D,
} from 'three';
import type { MontarEscena } from './tipos';
import { crearRuntime, suavizar, acotar } from './base';

const C = {
  carbon: new Color('#1f1b18'),
  carbon2: new Color('#2b2521'),
  terracota: new Color('#c4532a'),
  ambar: new Color('#e8a33d'),
  arena: new Color('#f3e9dc'),
  cobre: new Color('#b06a3b'),
};
const PANTALLA = new Color('#14110f');

// Geometrías compartidas (se liberan una vez al destruir).
const caja = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);

interface Hueco {
  raiz: Group;
  analogo: Group;
  digital: Group;
  /** Materiales de papel: se oscurecen al pasar. */
  papel: MeshStandardMaterial[];
  /** Barras u otras piezas que crecen con el progreso local. */
  barras: Mesh[];
  desde: number;
  hasta: number;
  giro: number;
}

function matPapel(color: Color) {
  return new MeshStandardMaterial({ color: color.clone(), roughness: 1, metalness: 0, flatShading: true });
}
function matPantalla(intensidad = 0.22) {
  return new MeshStandardMaterial({
    color: PANTALLA.clone(), roughness: 0.35, metalness: 0.2,
    emissive: C.ambar.clone(), emissiveIntensity: intensidad, flatShading: true,
  });
}
function pieza(g: import('three').BufferGeometry, m: MeshStandardMaterial, x = 0, y = 0, z = 0, parent?: Object3D) {
  const mesh = new Mesh(g, m);
  mesh.position.set(x, y, z);
  parent?.add(mesh);
  return mesh;
}

function crearCuaderno(): Hueco {
  const analogo = new Group(), digital = new Group();
  const arena = matPapel(C.arena), cobre = matPapel(C.cobre);
  const lineas = matPapel(C.terracota);
  pieza(caja(2.1, 0.08, 1.5), cobre, 0, -0.06, 0, analogo);
  const izq = pieza(caja(0.95, 0.06, 1.4), arena, -0.5, 0.0, 0, analogo);
  const der = pieza(caja(0.95, 0.06, 1.4), arena, 0.5, 0.0, 0, analogo);
  izq.rotation.z = 0.12; der.rotation.z = -0.12;
  for (let i = 0; i < 3; i++) {
    const l = pieza(caja(0.7, 0.012, 0.04), lineas, 0.5, 0.05, -0.4 + i * 0.35, analogo);
    l.rotation.z = -0.12;
  }
  // Tableta con gráfico de barras.
  const marco = matPapel(C.carbon2);
  const pant = matPantalla();
  pieza(caja(1.9, 0.1, 1.35), marco, 0, 0, 0, digital);
  pieza(caja(1.74, 0.02, 1.2), pant, 0, 0.06, 0, digital);
  const barras: Mesh[] = [];
  const ambar = new MeshStandardMaterial({
    color: C.ambar.clone(), emissive: C.ambar.clone(), emissiveIntensity: 1.1, roughness: 0.5, flatShading: true,
  });
  [0.35, 0.65, 0.5, 0.95].forEach((h, i) => {
    const b = pieza(caja(0.22, 1, 0.22), ambar, -0.55 + i * 0.37, 0.07, 0.25, digital);
    b.userData.h = h * 0.9;
    barras.push(b);
  });
  digital.rotation.x = 0;
  return { raiz: new Group().add(analogo, digital) as Group, analogo, digital, papel: [arena, cobre, lineas], barras, desde: 0.15, hasta: 0.4, giro: Math.PI };
}

function crearBoletas(): Hueco {
  const analogo = new Group(), digital = new Group();
  const arena = matPapel(C.arena), terra = matPapel(C.terracota);
  for (let i = 0; i < 6; i++) {
    const h = pieza(caja(1.0, 0.05, 1.4), arena, 0, i * 0.055, 0, analogo);
    h.rotation.y = (i - 2.5) * 0.12;
  }
  pieza(caja(1.02, 0.02, 0.18), terra, 0.02, 0.36, -0.3, analogo).rotation.y = 0.1;
  // Teléfono con botón de pago.
  const marco = matPapel(C.carbon2), pant = matPantalla();
  const ambar = new MeshStandardMaterial({
    color: C.ambar.clone(), emissive: C.ambar.clone(), emissiveIntensity: 1.2, roughness: 0.5, flatShading: true,
  });
  const tel = new Group();
  pieza(caja(0.8, 0.1, 1.5), marco, 0, 0, 0, tel);
  pieza(caja(0.7, 0.02, 1.36), pant, 0, 0.06, 0, tel);
  pieza(caja(0.5, 0.03, 0.2), ambar, 0, 0.08, 0.45, tel);
  pieza(caja(0.5, 0.02, 0.08), ambar, 0, 0.075, -0.3, tel);
  pieza(caja(0.35, 0.02, 0.08), ambar, -0.075, 0.075, -0.15, tel);
  tel.rotation.x = -0.55; // casi de pie, inclinado hacia la cámara
  tel.position.y = 0.35;
  digital.add(tel);
  return { raiz: new Group().add(analogo, digital) as Group, analogo, digital, papel: [arena, terra], barras: [], desde: 0.4, hasta: 0.65, giro: -Math.PI };
}

function crearCaja(): Hueco {
  const analogo = new Group(), digital = new Group();
  const cobre = matPapel(C.cobre), arena = matPapel(C.arena), terra = matPapel(C.terracota);
  pieza(caja(1.6, 0.6, 1.1), cobre, 0, 0.3, 0, analogo);
  const tapa = pieza(caja(1.2, 0.5, 0.8), arena, 0, 0.85, -0.1, analogo);
  tapa.rotation.x = -0.25;
  pieza(caja(1.2, 0.04, 0.3), terra, 0, 0.62, 0.4, analogo);
  pieza(caja(0.9, 0.18, 0.04), terra, 0, 0.12, 0.56, analogo);
  // Pin de mapa sobre una base oscura.
  const marco = matPapel(C.carbon2), pant = matPantalla();
  const ambar = new MeshStandardMaterial({
    color: C.ambar.clone(), emissive: C.ambar.clone(), emissiveIntensity: 1.3, roughness: 0.4, flatShading: true,
  });
  pieza(new CylinderGeometry(0.95, 1.0, 0.08, 6), marco, 0, 0, 0, digital);
  pieza(new CylinderGeometry(0.85, 0.85, 0.02, 6), pant, 0, 0.05, 0, digital);
  pieza(new TorusGeometry(0.4, 0.015, 6, 24), ambar, 0, 0.07, 0, digital).rotation.x = Math.PI / 2;
  pieza(new SphereGeometry(0.34, 14, 10), ambar, 0, 1.0, 0, digital);
  const cono = pieza(new ConeGeometry(0.3, 0.7, 12), ambar, 0, 0.48, 0, digital);
  cono.rotation.x = Math.PI;
  pieza(new SphereGeometry(0.13, 10, 8), marco, 0, 1.0, 0.24, digital);
  return { raiz: new Group().add(analogo, digital) as Group, analogo, digital, papel: [cobre, arena, terra], barras: [], desde: 0.65, hasta: 0.9, giro: Math.PI };
}

export const montar: MontarEscena = (canvas, { reducido }) => {
  const scene = new Scene();
  const camera = new PerspectiveCamera(35, 1, 0.1, 60);
  scene.add(new HemisphereLight(0xf3e9dc, 0x2b2521, 1.1));
  const key = new DirectionalLight(0xfff0dc, 2.6);
  key.position.set(-4, 6, 6);
  scene.add(key);
  const rim = new DirectionalLight(C.ambar, 1.4);
  rim.position.set(5, 2, -4);
  scene.add(rim);

  const huecos = [crearCuaderno(), crearBoletas(), crearCaja()];
  const sistema = new Group();
  huecos.forEach((h) => {
    h.raiz.rotation.x = 0.35;
    sistema.add(h.raiz);
  });
  scene.add(sistema);

  let objetivo = 0, actual = 0;
  const tmp = new Color();

  const basePapel = new Map<MeshStandardMaterial, Color>();
  huecos.forEach((h) => h.papel.forEach((m) => basePapel.set(m, m.color.clone())));

  const aplicar = () => {
    for (const h of huecos) {
      const t = suavizar(acotar((actual - h.desde) / (h.hasta - h.desde)));
      // Primera mitad: el objeto de papel se encoge, gira y se oscurece. Segunda: el digital crece.
      const a = acotar(1 - t * 2), d = acotar(t * 2 - 1);
      h.analogo.visible = a > 0.001;
      h.digital.visible = d > 0.001;
      h.analogo.scale.setScalar(Math.max(a, 0.001));
      h.digital.scale.setScalar(Math.max(d, 0.001));
      h.raiz.rotation.y = 0.5 + h.giro * t;
      h.raiz.scale.setScalar(1 + Math.sin(t * Math.PI) * 0.12);
      for (const m of h.papel) m.color.copy(basePapel.get(m)!).lerp(tmp.copy(C.carbon2), acotar(t * 2.2));
      for (const b of h.barras) {
        const k = d * (b.userData.h as number);
        b.scale.y = Math.max(k, 0.001) * 0.9;
        b.position.y = 0.07 + b.scale.y * 0.5;
      }
    }
  };

  const colocar = (w: number) => {
    const movil = w < 768;
    const dist = movil ? 14 : 10;
    camera.position.set(0, 0, dist);
    camera.lookAt(0, 0, 0);
    const mediaAlto = Math.tan((camera.fov * Math.PI) / 360) * dist;
    const mediaAncho = mediaAlto * camera.aspect;
    const posiciones = movil
      ? [[-1.25, 1.55], [1.25, 0.0], [-1.1, -1.65]]
      : [[-0.5, 1.7], [1.2, -0.1], [-0.6, -2.0]];
    huecos.forEach((h, i) => h.raiz.position.set(posiciones[i][0], posiciones[i][1], 0));
    if (movil) {
      const k = Math.min(mediaAncho / 3.0, mediaAlto / 3.7) * 0.75;
      sistema.scale.setScalar(k);
      sistema.position.set(0, mediaAlto * 0.05, 0);
    } else {
      const k = Math.min(mediaAlto / 2.9, mediaAncho / 5.0, 1.7);
      sistema.scale.setScalar(k);
      sistema.position.set(mediaAncho * 0.52, 0, 0); // mitad derecha, el texto ocupa la izquierda
    }
  };

  const rt = crearRuntime({
    canvas, scene, camera, reducido, fondo: 0x2b2521,
    alRedimensionar: (w) => colocar(w),
    paso: (dt) => {
      const k = reducido ? 1 : 1 - Math.exp(-dt * 7);
      actual += (objetivo - actual) * k;
      const sigue = Math.abs(objetivo - actual) > 0.0005;
      if (!sigue) actual = objetivo;
      aplicar();
      return sigue;
    },
  });

  // Primer cuadro: papel intacto.
  aplicar();
  rt.pedir();

  return {
    setProgreso(p) {
      objetivo = acotar(p);
      rt.pedir();
    },
    destruir: () => rt.destruir(),
  };
};
