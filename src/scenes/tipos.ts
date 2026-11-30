// Contrato entre las escenas 3D y la coreografía de scroll.
// La página crea el <canvas>, llama a montar() cuando el capítulo está cerca
// y en cada frame de scroll llama a setProgreso(0..1).
export interface Escena {
  /** Avance del capítulo, de 0 (entra) a 1 (sale). */
  setProgreso(p: number): void;
  /** Libera GPU, listeners y el loop de render. */
  destruir(): void;
}

export interface OpcionesEscena {
  /** true si el usuario pidió reducir movimiento: renderiza un cuadro fijo. */
  reducido: boolean;
}

export type MontarEscena = (canvas: HTMLCanvasElement, opciones: OpcionesEscena) => Escena;
