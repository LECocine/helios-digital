// Todos los textos de la historia.
// Mantener las claves y la forma de los objetos; los componentes las leen tal cual.

export const META = {
  titulo: 'Helios: tecnología para pymes de Chile y Latinoamérica',
  descripcion:
    'Sitios web, pagos en línea, nube y soporte por WhatsApp para pymes de Chile y Latinoamérica, desde el norte de Chile. Cuéntanos qué te quita tiempo.',
};

export const CAP01_AMANECER = {
  etiqueta: 'Capítulo 01 · Amanecer',
  titulo: 'Tu negocio, también abierto en internet',
  bajada:
    'Somos Servicios Helios, desde el norte de Chile. Armamos sitios web, cobros en línea y la tecnología de fondo para almacenes, ferreterías y consultas en Chile y Latinoamérica.',
  cta: 'Cuéntanos de tu negocio',
  pista: 'Baja para ver la historia',
};

export const CAP02_PROBLEMA = {
  etiqueta: 'Capítulo 02 · El día a día',
  titulo: 'Tu negocio funciona, pero todo pasa por ti.',
  bajada:
    'Los pedidos van en un cuaderno, los pagos hay que revisarlos uno por uno en la cartola y, cuando alguien te busca en Google, no te encuentra.',
  escenas: [
    { objeto: 'Cuaderno', texto: 'Los pedidos están anotados a mano y, si lo pierdes, se pierden contigo.' },
    { objeto: 'Boletas y transferencias', texto: 'Al cierre del día revisas cada pago contra la cartola.' },
    { objeto: 'Caja registradora', texto: 'Vendes bien en el local, pero afuera nadie sabe que existes.' },
  ],
};

export const CAP03_TRANSFORMACION = {
  etiqueta: 'Capítulo 03 · El cambio',
  titulo: 'Lo que ya haces, ordenado y a la vista.',
  bajada:
    'No cambiamos cómo trabajas. Pasamos a un sistema lo que hoy llevas en papel y en la cabeza, para que no dependa de que estés tú.',
  pares: [
    { antes: 'Cuaderno de pedidos', despues: 'Panel de pedidos' },
    { antes: 'Boletas y transferencias', despues: 'Link de pago' },
    { antes: 'Caja registradora', despues: 'Aparecer en Google y Maps' },
  ],
};

export const CAP04_SERVICIOS = {
  etiqueta: 'Capítulo 04 · Lo que hacemos',
  titulo: 'Cinco servicios, bien hechos.',
  servicios: [
    { id: 'web', nombre: 'Sitios web y tiendas', texto: 'Una página que muestra lo que vendes, dónde estás y cómo contactarte, y una tienda si quieres vender en línea.' },
    { id: 'pagos', nombre: 'Pagos en línea', texto: 'Conectamos Mercado Pago para que tus clientes paguen con tarjeta o transferencia desde un link.' },
    { id: 'nube', nombre: 'Nube y dominio', texto: 'Dejamos tu dominio, tu correo con tu propio nombre y tu sitio en Cloudflare, con todo a tu nombre.' },
    { id: 'auto', nombre: 'Automatización', texto: 'Respuestas a consultas frecuentes, avisos de pedidos y respaldos que se hacen sin que los pidas.' },
    { id: 'soporte', nombre: 'Soporte cercano', texto: 'Si algo falla o tienes una duda, nos escribes por WhatsApp y te responde una persona.' },
  ],
};

export const CAP05_PROCESO = {
  etiqueta: 'Capítulo 05 · Cómo trabajamos',
  titulo: 'Cuatro pasos, con plazos claros.',
  pasos: [
    { n: '01', nombre: 'Diagnóstico', texto: 'Conversamos de tu negocio y vemos qué te quita más tiempo.', plazo: '1 reunión' },
    { n: '02', nombre: 'Propuesta', texto: 'Te enviamos por escrito qué haremos, cuánto cuesta y cuándo estaría listo.', plazo: 'Hasta 3 días hábiles' },
    { n: '03', nombre: 'Implementación', texto: 'Construimos, lo revisas con nosotros y lo dejamos funcionando.', plazo: 'De 2 a 6 semanas según el proyecto' },
    { n: '04', nombre: 'Acompañamiento', texto: 'Te enseñamos a usarlo y quedamos disponibles por WhatsApp.', plazo: 'Después de la entrega' },
  ],
};

export const CAP06_CONTACTO = {
  etiqueta: 'Capítulo 06 · Hablemos',
  titulo: '¿Qué te quita más tiempo en tu negocio hoy?',
  bajada: 'Cuéntanoslo por WhatsApp o por correo. Te respondemos en horario hábil.',
  ctaWhatsapp: 'Escribir por WhatsApp',
  mensajeWhatsapp: 'Hola Helios, tengo una pyme y quiero conversar sobre digitalizarla.',
  ctaCorreo: 'Enviar un correo',
};
