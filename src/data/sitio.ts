// Datos fijos del negocio. Los textos de la historia están en textos.ts.
export const SITIO = {
  marca: 'Helios',
  razonSocial: 'Servicios Helios SpA',
  rut: '77.988.388-4',
  giro: 'Actividades de programación informática',
  // Única mención de Calama en el sitio: la dirección legal, siempre con este formato.
  direccion: 'Eleuterio Ramírez 2116, piso 2, oficina 2, Calama, Región de Antofagasta',
  // Partes de la dirección para los datos estructurados de Google (no se muestran).
  calle: 'Eleuterio Ramírez 2116, piso 2, oficina 2',
  comuna: 'Calama',
  region: 'Región de Antofagasta',
  dominio: 'helioswebs.site',
  url: 'https://helioswebs.site',
  correo: 'contacto@helioswebs.site',
  whatsapp: '56942084242',
  whatsappVisible: '+56 9 4208 4242',
  legalActualizado: '30 de noviembre de 2026',
} as const;

export const waLink = (mensaje: string) =>
  `https://wa.me/${SITIO.whatsapp}?text=${encodeURIComponent(mensaje)}`;
