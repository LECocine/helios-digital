// Coreografía de scroll: revela textos, avanza las escenas 3D y dibuja detalles.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Escena, MontarEscena } from '../scenes/tipos';

gsap.registerPlugin(ScrollTrigger);

const ESCENAS: Record<string, () => Promise<{ montar: MontarEscena }>> = {
  sol: () => import('../scenes/sol'),
  transformacion: () => import('../scenes/transformacion'),
};

export function iniciarHistoria() {
  const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  montarEscenas(reducido);
  temaDeBarra();
  if (reducido) return;

  // Títulos: cada palabra sube desde una máscara.
  document.querySelectorAll<HTMLElement>('[data-titulo]').forEach((el) => {
    const palabras = el.textContent!.trim().split(/\s+/);
    el.setAttribute('aria-label', el.textContent!.trim());
    el.innerHTML = palabras
      .map((p) => `<span class="mascara" aria-hidden="true"><span class="palabra">${p}</span></span>`)
      .join(' ');
    gsap.from(el.querySelectorAll('.palabra'), {
      yPercent: 110,
      duration: 1.1,
      ease: 'expo.out',
      stagger: 0.06,
      scrollTrigger: { trigger: el, start: 'top 85%' },
    });
  });

  gsap.utils.toArray<HTMLElement>('[data-revelar]').forEach((el) => {
    gsap.from(el, {
      y: 28,
      autoAlpha: 0,
      duration: 0.9,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%' },
    });
  });

  // 02: las notas caen como papeles sobre la mesa.
  gsap.utils.toArray<HTMLElement>('[data-nota]').forEach((el, i) => {
    gsap.from(el, {
      y: 120,
      rotate: i % 2 ? 9 : -9,
      autoAlpha: 0,
      ease: 'power2.out',
      scrollTrigger: { trigger: el, start: 'top 95%', end: 'top 55%', scrub: 0.6 },
    });
  });

  // 03: cada par "antes → después" se enciende según el avance del capítulo.
  const pares = gsap.utils.toArray<HTMLElement>('[data-par]');
  gsap.set(pares, { autoAlpha: 0.25 });
  pares.forEach((par, i) => {
    ScrollTrigger.create({
      trigger: '#cambio',
      start: () => `top+=${(i + 1) * window.innerHeight * 0.45} top`,
      onEnter: () => gsap.to(par, { autoAlpha: 1, duration: 0.5 }),
      onLeaveBack: () => gsap.to(par, { autoAlpha: 0.25, duration: 0.4 }),
    });
  });

  // 05: la línea del proceso se dibuja con el scroll.
  const linea = document.querySelector('[data-linea]');
  if (linea) {
    gsap.from(linea, {
      scaleX: 0,
      ease: 'none',
      scrollTrigger: { trigger: '.pasos', start: 'top 75%', end: 'bottom 60%', scrub: true },
    });
  }

  // 01: el texto se despide mientras el sol termina de subir (el cielo se aclara detrás).
  gsap.to('.amanecer__texto', {
    y: -80,
    autoAlpha: 0,
    ease: 'power1.in',
    scrollTrigger: { trigger: '#amanecer', start: '25% top', end: '55% top', scrub: true },
  });

  // La pista del amanecer desaparece al empezar a bajar.
  gsap.to('.amanecer__pista', {
    autoAlpha: 0,
    scrollTrigger: { trigger: '#amanecer', start: 'top top', end: '+=200', scrub: true },
  });
}

// La barra superior cambia de tono según el capítulo que pasa por debajo.
function temaDeBarra() {
  const raiz = document.documentElement;
  document.querySelectorAll<HTMLElement>('[data-barra]').forEach((seccion) => {
    ScrollTrigger.create({
      trigger: seccion,
      start: 'top 40px',
      end: 'bottom 40px',
      onToggle: (st) => {
        if (st.isActive) raiz.dataset.barra = seccion.dataset.barra;
        else if (raiz.dataset.barra === seccion.dataset.barra) delete raiz.dataset.barra;
      },
    });
  });
}

function montarEscenas(reducido: boolean) {
  document.querySelectorAll<HTMLElement>('[data-escena]').forEach((seccion) => {
    const nombre = seccion.dataset.escena!;
    const canvas = seccion.querySelector<HTMLCanvasElement>('canvas.escena');
    const cargar = ESCENAS[nombre];
    if (!canvas || !cargar) return;

    let escena: Escena | null = null;
    let cargando = false;
    let disparador: ScrollTrigger | null = null;

    // Se carga solo cuando el capítulo está cerca: el JS de Three.js no bloquea la portada.
    const obs = new IntersectionObserver(
      async ([entrada]) => {
        if (!entrada.isIntersecting || escena || cargando) return;
        cargando = true;
        try {
          const { montar } = await cargar();
          escena = montar(canvas, { reducido });
          // Si la página se recargó a mitad de capítulo, parte desde el avance real.
          escena.setProgreso(reducido ? 0.6 : (disparador?.progress ?? 0));
        } catch (err) {
          console.warn(`Escena ${nombre} no disponible`, err);
          canvas.remove();
        }
      },
      { rootMargin: '50% 0px' },
    );
    obs.observe(seccion);

    if (!reducido) {
      disparador = ScrollTrigger.create({
        trigger: seccion,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (st) => escena?.setProgreso(st.progress),
      });
    }
  });
}
