// Utilidades compartidas por las escenas: renderer con tope de DPR, render bajo demanda,
// visibilidad por IntersectionObserver, ResizeObserver y limpieza completa.
import {
  WebGLRenderer,
  Color,
  type Scene,
  type PerspectiveCamera,
  type BufferGeometry,
  type Material,
  type Texture,
} from 'three';

export interface OpcionesRuntime {
  canvas: HTMLCanvasElement;
  scene: Scene;
  camera: PerspectiveCamera;
  fondo: number;
  reducido: boolean;
  /** Avanza interpolaciones (dt en segundos). Devuelve true si necesita otro cuadro. */
  paso: (dt: number) => boolean;
  /** Se llama al cambiar el tamaño del canvas (ya con el aspecto de la cámara actualizado). */
  alRedimensionar?: (ancho: number, alto: number) => void;
}

export interface Runtime {
  renderer: WebGLRenderer;
  /** Pide un cuadro: solo se renderiza si el canvas está visible. */
  pedir(): void;
  destruir(): void;
}

export function crearRuntime(o: OpcionesRuntime): Runtime {
  const { canvas, scene, camera, paso, reducido } = o;
  const movil = window.innerWidth < 768;
  const dpr = Math.min(window.devicePixelRatio || 1, movil ? 1.25 : 1.75);
  const renderer = new WebGLRenderer({
    canvas,
    antialias: (window.devicePixelRatio || 1) < 2,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(new Color(o.fondo), 1);

  let visible = false;
  let pendiente = true;
  let raf = 0;
  let ultimo = 0;
  let destruido = false;

  const medir = () => {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    o.alRedimensionar?.(w, h);
  };

  const cuadro = (t: number) => {
    raf = 0;
    if (destruido || !visible) return;
    const dt = ultimo ? Math.min((t - ultimo) / 1000, 0.1) : 1 / 60;
    ultimo = t;
    pendiente = false;
    const sigue = paso(dt);
    renderer.render(scene, camera);
    if (sigue && !reducido) raf = requestAnimationFrame(cuadro);
    else ultimo = 0;
  };

  const pedir = () => {
    pendiente = true;
    if (!raf && visible && !destruido) raf = requestAnimationFrame(cuadro);
  };

  const ro = new ResizeObserver(() => {
    medir();
    pedir();
  });
  ro.observe(canvas);

  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) {
      if (pendiente) pedir();
    } else if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
      ultimo = 0;
    }
  });
  io.observe(canvas);

  medir();

  return {
    renderer,
    pedir,
    destruir() {
      destruido = true;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      liberar(scene);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

/** Libera geometrías, materiales y texturas de todo lo que cuelga de la escena. */
export function liberar(scene: Scene) {
  const vistos = new Set<unknown>();
  scene.traverse((obj) => {
    const m = obj as unknown as { geometry?: BufferGeometry; material?: Material | Material[] };
    if (m.geometry && !vistos.has(m.geometry)) {
      vistos.add(m.geometry);
      m.geometry.dispose();
    }
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      if (vistos.has(mat)) continue;
      vistos.add(mat);
      for (const v of Object.values(mat) as unknown[]) {
        if (v && (v as Texture).isTexture) (v as Texture).dispose();
      }
      mat.dispose();
    }
  });
}

export const suavizar = (x: number) => x * x * (3 - 2 * x);
export const acotar = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
