// Todos los textos de la historia. Borrador inicial: lo reescribe el agente de copy.
// Mantener las claves y la forma de los objetos; los componentes las leen tal cual.

export const META = {
  titulo: 'Helios · Tecnología para pymes, hecha en Calama',
  descripcion:
    'Servicios Helios SpA lleva a las pymes chilenas al mundo digital: sitios web, pagos en línea, nube y automatización. Desde Calama para todo Chile.',
};

export const CAP01_AMANECER = {
  etiqueta: 'Capítulo 01 · Amanecer',
  titulo: 'Tecnología hecha en Calama para pymes de todo Chile',
  bajada: 'Somos Servicios Helios. Llevamos a negocios reales al mundo digital, sin humo y con plazos claros.',
  cta: 'Cuéntanos de tu negocio',
  pista: 'Baja para ver la historia',
};

export const CAP02_PROBLEMA = {
  etiqueta: 'Capítulo 02 · El día a día',
  titulo: 'Tu negocio funciona. Pero todo pasa por ti.',
  bajada:
    'Pedidos en un cuaderno, cobros por transferencia que hay que revisar uno por uno, clientes que te buscan en Google y no te encuentran.',
  escenas: [
    { objeto: 'Cuaderno', texto: 'Los pedidos viven en papel y en tu memoria.' },
    { objeto: 'WhatsApp', texto: 'Cada consulta es un mensaje que respondes a mano.' },
    { objeto: 'Planilla', texto: 'Las cuentas cuadran a fin de mes, si cuadran.' },
  ],
};

export const CAP03_TRANSFORMACION = {
  etiqueta: 'Capítulo 03 · El cambio',
  titulo: 'Lo mismo que ya haces, pero trabajando para ti.',
  bajada: 'No cambiamos tu negocio. Le ponemos herramientas para que crezca sin que tú tengas que estar en todo.',
  pares: [
    { antes: 'Cuaderno de pedidos', despues: 'Panel de pedidos en línea' },
    { antes: 'Transferencia y pantallazo', despues: 'Cobro con link de pago' },
    { antes: 'Nadie te encuentra', despues: 'Tu negocio aparece en Google' },
  ],
};

export const CAP04_SERVICIOS = {
  etiqueta: 'Capítulo 04 · Lo que hacemos',
  titulo: 'Cinco cosas, bien hechas.',
  servicios: [
    { id: 'web', nombre: 'Sitios web y tiendas', texto: 'Páginas rápidas que explican lo que vendes y reciben pedidos.' },
    { id: 'pagos', nombre: 'Pagos en línea', texto: 'Integramos Mercado Pago y transferencias para cobrar sin perseguir a nadie.' },
    { id: 'nube', nombre: 'Nube y dominio', texto: 'Tu dominio, tus correos y tu sitio en Cloudflare, seguros y sin caídas.' },
    { id: 'auto', nombre: 'Automatización', texto: 'Avisos, respaldos y reportes que se hacen solos.' },
    { id: 'soporte', nombre: 'Soporte cercano', texto: 'Una persona que conoce tu negocio y responde por WhatsApp.' },
  ],
};

export const CAP05_PROCESO = {
  etiqueta: 'Capítulo 05 · Cómo trabajamos',
  titulo: 'Cuatro pasos, sin sorpresas.',
  pasos: [
    { n: '01', nombre: 'Diagnóstico', texto: 'Conversamos de tu negocio y vemos qué te quita más tiempo.', plazo: '1 reunión' },
    { n: '02', nombre: 'Propuesta', texto: 'Te enviamos qué haremos, cuánto cuesta y cuándo estará listo.', plazo: '48 horas' },
    { n: '03', nombre: 'Implementación', texto: 'Construimos, probamos contigo y lo dejamos funcionando.', plazo: '1 a 4 semanas' },
    { n: '04', nombre: 'Acompañamiento', texto: 'Te enseñamos a usarlo y seguimos disponibles.', plazo: 'Continuo' },
  ],
};

export const CAP06_CONTACTO = {
  etiqueta: 'Capítulo 06 · Hablemos',
  titulo: '¿Qué le quita más tiempo a tu negocio hoy?',
  bajada: 'Escríbenos y lo conversamos. Respondemos el mismo día hábil.',
  ctaWhatsapp: 'Escribir por WhatsApp',
  mensajeWhatsapp: 'Hola Helios, tengo una pyme y quiero conversar sobre digitalizarla.',
  ctaCorreo: 'Enviar un correo',
};
