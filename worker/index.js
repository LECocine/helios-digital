// Servidor del checkout de Helios (Cloudflare Worker).
// Rutas:
//   POST /api/checkout     crea el pedido en D1 y la preferencia de pago en Mercado Pago
//   POST /api/webhook-mp   aviso de Mercado Pago: confirma el pago, actualiza el pedido y envía correos
//   GET  /api/pedido?id=   estado del pedido para la página de resultado (sin datos personales)
//   POST /api/admin/saldo  (solo tú, con ADMIN_TOKEN) genera el link para cobrar el 50% restante y se lo envía al cliente
// Todo lo demás lo sirve la web estática (dist/).
import { calcularPedido } from '../src/data.js'
import { correoCliente, correoAdmin, correoSaldoLink, correoSaldoPagado, correoAdminSaldo } from './correo.js'

const MP_API = 'https://api.mercadopago.com'

// Pedidos que nunca llegaron a Mercado Pago (estado 'creado') se borran después de estos días
const DIAS_PEDIDO_ABANDONADO = 30

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    try {
      if (url.pathname === '/api/checkout' && request.method === 'POST') {
        if (!(await dentroDelLimite(request, env, 'checkout'))) return demasiadas()
        return await crearCheckout(request, env)
      }
      if (url.pathname === '/api/webhook-mp' && request.method === 'POST') return await webhookMP(request, url, env)
      if (url.pathname === '/api/pedido' && request.method === 'GET') {
        if (!(await dentroDelLimite(request, env, 'pedido'))) return demasiadas()
        return await verPedido(url, env)
      }
      if (url.pathname === '/api/admin/saldo' && request.method === 'POST') return await generarSaldo(request, env)
      if (url.pathname.startsWith('/api/')) return json({ error: 'No encontrado' }, 404)
    } catch (err) {
      console.error('Error en', url.pathname, err)
      return json({ error: 'Error interno. Escríbenos por WhatsApp y lo resolvemos.' }, 500)
    }
    return env.ASSETS.fetch(request)
  },

  // Tarea diaria (triggers.crons en wrangler.jsonc): borra pedidos abandonados
  async scheduled(_evento, env) {
    const r = await env.DB.prepare(
      `DELETE FROM pedidos WHERE estado = 'creado' AND creado < datetime('now', ?1)`,
    )
      .bind(`-${DIAS_PEDIDO_ABANDONADO} days`)
      .run()
    console.log('Limpieza de pedidos abandonados', JSON.stringify({ borrados: r.meta.changes }))
  },
}

// Límite por IP (binding LIMITE de Rate Limiting en wrangler.jsonc). Si el binding no existe, no limita.
async function dentroDelLimite(request, env, ruta) {
  if (!env.LIMITE) return true
  const ip = request.headers.get('cf-connecting-ip') || 'sin-ip'
  const { success } = await env.LIMITE.limit({ key: `${ruta}:${ip}` })
  return success
}

function demasiadas() {
  return json({ error: 'Demasiados intentos seguidos. Espera un minuto e inténtalo de nuevo.' }, 429)
}

// ---------- 1. Crear checkout ----------
async function crearCheckout(request, env) {
  let body
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Solicitud inválida' }, 400)
  }

  const c = body.cliente ?? {}
  const cliente = {
    nombre: limpiar(c.nombre, 100),
    correo: limpiar(c.correo, 120).toLowerCase(),
    telefono: limpiar(c.telefono, 20),
    empresa: limpiar(c.empresa, 120),
    rut: limpiar(c.rut, 15),
  }
  if (cliente.nombre.length < 2) return json({ error: 'Ingresa tu nombre.' }, 400)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cliente.correo)) return json({ error: 'Ingresa un correo válido.' }, 400)
  if (cliente.telefono.replace(/\D/g, '').length < 8) return json({ error: 'Ingresa un teléfono válido.' }, 400)
  if (body.aceptaTerminos !== true) return json({ error: 'Debes aceptar los términos y condiciones.' }, 400)

  // El monto SIEMPRE se calcula aquí, nunca se toma del navegador
  const pedido = calcularPedido({
    planId: body.planId,
    cantidad: body.cantidad,
    mantencion: body.mantencion === true,
  })
  if (!pedido) return json({ error: 'Plan no válido.' }, 400)

  const id = nuevoId()
  await env.DB.prepare(
    `INSERT INTO pedidos (id, plan_id, plan_nombre, cantidad, mantencion, modalidad, total, monto_hoy, saldo,
       nombre, correo, telefono, empresa, rut, estado)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, 'creado')`,
  )
    .bind(
      id, pedido.plan.id, pedido.plan.nombre, pedido.cantidad, pedido.mantencion, pedido.modalidad,
      pedido.total, pedido.hoy, pedido.saldo,
      cliente.nombre, cliente.correo, cliente.telefono, cliente.empresa || null, cliente.rut || null,
    )
    .run()

  const items = [
    {
      id: pedido.plan.id,
      title: `${pedido.plan.nombre}${pedido.cantidad > 1 ? ` x${pedido.cantidad}` : ''} · Pago total`,
      quantity: 1,
      currency_id: 'CLP',
      unit_price: pedido.proyectoHoy,
    },
  ]
  if (pedido.mantencion > 0) {
    items.push({
      id: 'mantencion-anual',
      title: 'Mantención anual (primer año)',
      quantity: 1,
      currency_id: 'CLP',
      unit_price: pedido.mantencion,
    })
  }

  const site = env.SITE_URL.replace(/\/+$/, '')
  const res = await fetch(`${MP_API}/checkout/preferences`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.MP_ACCESS_TOKEN}`,
      'X-Idempotency-Key': id,
    },
    body: JSON.stringify({
      items,
      payer: { name: cliente.nombre, email: cliente.correo },
      external_reference: id,
      back_urls: {
        success: `${site}/checkout/resultado`,
        pending: `${site}/checkout/resultado`,
        failure: `${site}/checkout/resultado`,
      },
      auto_return: 'approved',
      notification_url: `${site}/api/webhook-mp?source_news=webhooks`,
      statement_descriptor: 'HELIOS',
      metadata: { pedido_id: id },
    }),
  })
  const pref = await res.json()
  if (!res.ok || !pref.init_point) {
    console.error('Mercado Pago rechazó la preferencia', res.status, JSON.stringify(pref))
    return json({ error: 'No pudimos iniciar el pago. Intenta de nuevo o escríbenos por WhatsApp.' }, 502)
  }

  await env.DB.prepare(`UPDATE pedidos SET mp_preference_id = ?1, actualizado = datetime('now') WHERE id = ?2`)
    .bind(pref.id, id)
    .run()

  return json({ pedido: id, url: pref.init_point })
}

// ---------- 2. Aviso (webhook) de Mercado Pago ----------
async function webhookMP(request, url, env) {
  const cuerpo = await request.json().catch(() => ({}))
  const tipo = url.searchParams.get('type') || cuerpo.type || url.searchParams.get('topic')
  const dataId = url.searchParams.get('data.id') || cuerpo?.data?.id || url.searchParams.get('id')

  // Con MP_WEBHOOK_SECRET configurado, la firma es obligatoria. Además el pago se vuelve a consultar
  // a la API de Mercado Pago con nuestro token, así que un aviso falso no puede marcar nada como pagado.
  const firma = request.headers.get('x-signature')
  console.log('Webhook MP recibido', JSON.stringify({ tipo, dataId, tieneFirma: !!firma, tieneSecreto: !!env.MP_WEBHOOK_SECRET }))
  if (env.MP_WEBHOOK_SECRET) {
    if (!firma) {
      console.warn('Webhook MP: llegó sin x-signature')
      return json({ error: 'Falta la firma' }, 401)
    }
    const r = await firmaValida(firma, request.headers.get('x-request-id'), dataId, env.MP_WEBHOOK_SECRET)
    if (!r.ok) {
      // Solo se registran los primeros 8 caracteres de cada firma, nunca la clave secreta
      console.warn('Webhook MP: firma inválida', JSON.stringify(r))
      return json({ error: 'Firma inválida' }, 401)
    }
  }

  if (tipo === 'payment' && dataId) {
    try {
      await procesarPago(String(dataId), env)
    } catch (err) {
      if (!(err instanceof ErrorLecturaPago)) throw err
      // No se pudo confirmar el pago: responder con error para que Mercado Pago reintente el aviso
      return json({ error: 'No se pudo consultar el pago' }, 502)
    }
  }
  // 200: aviso recibido, Mercado Pago no necesita reintentar
  return json({ ok: true })
}

class ErrorLecturaPago extends Error {}

async function procesarPago(paymentId, env, pedidoEsperadoId = null) {
  const res = await fetch(`${MP_API}/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `Bearer ${env.MP_ACCESS_TOKEN}` },
  })
  if (!res.ok) {
    // Incluye el 404: un pago recién creado o un token equivocado no deben dar el aviso por recibido
    console.error('No se pudo leer el pago', paymentId, res.status)
    throw new ErrorLecturaPago(`Mercado Pago respondió ${res.status}`)
  }
  const pago = await res.json()
  const ref = String(pago.external_reference ?? '')
  if (!ref) return null
  // El pago del saldo usa la referencia "<pedido>-saldo"; el pago inicial usa solo "<pedido>"
  const esSaldo = ref.endsWith('-saldo')
  const pedidoId = esSaldo ? ref.slice(0, -'-saldo'.length) : ref
  if (pedidoEsperadoId && pedidoId !== pedidoEsperadoId) return { pedidoId, noCoincide: true }

  const pedido = await env.DB.prepare('SELECT * FROM pedidos WHERE id = ?1').bind(pedidoId).first()
  if (!pedido) return null
  if (esSaldo) return await procesarPagoSaldo(pago, pedido, env)

  let estado = {
    approved: 'pagado',
    authorized: 'pendiente',
    pending: 'pendiente',
    in_process: 'pendiente',
    in_mediation: 'pendiente',
    rejected: 'rechazado',
    cancelled: 'rechazado',
    refunded: 'reembolsado',
    charged_back: 'reembolsado',
  }[pago.status] ?? 'pendiente'

  // Control: el monto pagado debe coincidir con lo que calculamos
  if (estado === 'pagado' && Math.round(Number(pago.transaction_amount)) !== pedido.monto_hoy) {
    console.error('Monto no coincide', pedidoId, pago.transaction_amount, pedido.monto_hoy)
    estado = 'revisar'
  }

  // Un pedido ya pagado no vuelve a "pendiente" por un aviso atrasado
  if (pedido.estado === 'pagado' && (estado === 'pendiente' || estado === 'rechazado')) estado = 'pagado'

  await env.DB.prepare(
    `UPDATE pedidos SET estado = ?1, mp_payment_id = ?2, mp_status = ?3, actualizado = datetime('now') WHERE id = ?4`,
  )
    .bind(estado, String(pago.id), pago.status, pedidoId)
    .run()

  if (estado === 'pagado') {
    const p = { ...pedido, estado, mp_payment_id: String(pago.id) }
    await enviarUnaVez(env, pedidoId, 'correo_enviado', (soloCliente) => enviarCorreos(p, env, soloCliente))
  }
  return { pedidoId, estado, pago }
}

// ---------- 3. Estado del pedido para la página de resultado ----------
async function verPedido(url, env) {
  const id = limpiar(url.searchParams.get('id'), 40).replace(/-saldo$/, '')
  if (!id) return json({ error: 'Falta el pedido' }, 400)

  // Si vuelve desde Mercado Pago con payment_id, sincronizamos por si el aviso aún no llega
  const paymentId = url.searchParams.get('payment_id')
  if (paymentId && /^\d+$/.test(paymentId)) {
    // Si la consulta falla, igual se muestra el estado guardado; el aviso de Mercado Pago lo actualizará
    const r = await procesarPago(paymentId, env, id).catch((err) => {
      if (!(err instanceof ErrorLecturaPago)) throw err
      return null
    })
    if (r?.noCoincide) return json({ error: 'Pedido no encontrado' }, 404)
  }

  const p = await env.DB.prepare(
    'SELECT id, estado, plan_nombre, cantidad, mantencion, modalidad, total, monto_hoy, saldo, saldo_estado FROM pedidos WHERE id = ?1',
  )
    .bind(id)
    .first()
  if (!p) return json({ error: 'Pedido no encontrado' }, 404)
  return json(p)
}

// ---------- 4. Cobro del saldo (50% restante) ----------
// Lo usas tú cuando el proyecto está listo:  npm run saldo -- H-XXXXXXXX
// Crea un link de Mercado Pago por el saldo, atado al pedido original, y se lo envía al cliente por correo.
async function generarSaldo(request, env) {
  if (!env.ADMIN_TOKEN) return json({ error: 'No encontrado' }, 404)
  if (!(await tokenValido(request.headers.get('authorization'), env.ADMIN_TOKEN))) {
    return json({ error: 'No autorizado' }, 401)
  }

  const body = await request.json().catch(() => ({}))
  const id = limpiar(body.pedido, 40)
  const p = await env.DB.prepare('SELECT * FROM pedidos WHERE id = ?1').bind(id).first()
  if (!p) return json({ error: 'Pedido no encontrado' }, 404)
  if (p.estado !== 'pagado') return json({ error: `El pedido está "${p.estado}": el primer pago aún no está confirmado.` }, 409)
  if (p.saldo <= 0) return json({ error: 'Este pedido no tiene saldo pendiente.' }, 409)
  if (p.saldo_estado === 'pagado') return json({ error: 'El saldo de este pedido ya está pagado.' }, 409)

  let link = p.saldo_link
  const reutilizado = !!link && body.regenerar !== true
  if (!reutilizado) {
    const site = env.SITE_URL.replace(/\/+$/, '')
    const res = await fetch(`${MP_API}/checkout/preferences`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.MP_ACCESS_TOKEN}`,
        'X-Idempotency-Key': crypto.randomUUID(),
      },
      body: JSON.stringify({
        items: [
          {
            id: 'saldo',
            title: `Saldo ${p.plan_nombre} · Pedido ${p.id}`,
            quantity: 1,
            currency_id: 'CLP',
            unit_price: p.saldo,
          },
        ],
        payer: { name: p.nombre, email: p.correo },
        external_reference: `${p.id}-saldo`,
        back_urls: {
          success: `${site}/checkout/resultado`,
          pending: `${site}/checkout/resultado`,
          failure: `${site}/checkout/resultado`,
        },
        auto_return: 'approved',
        notification_url: `${site}/api/webhook-mp?source_news=webhooks`,
        statement_descriptor: 'HELIOS',
        metadata: { pedido_id: p.id, tipo: 'saldo' },
      }),
    })
    const pref = await res.json()
    if (!res.ok || !pref.init_point) {
      console.error('Mercado Pago rechazó la preferencia del saldo', res.status, JSON.stringify(pref))
      return json({ error: 'Mercado Pago no pudo crear el link del saldo.' }, 502)
    }
    link = pref.init_point
    await env.DB.prepare(
      `UPDATE pedidos SET saldo_link = ?1, saldo_preference_id = ?2, saldo_estado = 'link_enviado', actualizado = datetime('now') WHERE id = ?3`,
    )
      .bind(link, pref.id, p.id)
      .run()
  }

  let correoEnviado = false
  if (body.enviarCorreo !== false) correoEnviado = await enviarCorreoSaldoLink({ ...p, saldo_link: link }, env)
  return json({ pedido: p.id, cliente: p.nombre, correo: p.correo, saldo: p.saldo, link, reutilizado, correoEnviado })
}

async function procesarPagoSaldo(pago, pedido, env) {
  const pedidoId = pedido.id
  let estado = null
  if (pago.status === 'approved') estado = 'pagado'
  else if (pago.status === 'refunded' || pago.status === 'charged_back') estado = 'reembolsado'
  // Pendiente o rechazado: no cambia nada, el link sigue sirviendo para reintentar
  if (estado === null) return { pedidoId, estado: pedido.saldo_estado, pago }

  if (estado === 'pagado' && Math.round(Number(pago.transaction_amount)) !== pedido.saldo) {
    console.error('Monto del saldo no coincide', pedidoId, pago.transaction_amount, pedido.saldo)
    estado = 'revisar'
  }

  // Si el cliente paga dos veces con el mismo link, el segundo pago no pisa el primero (queda para devolverlo a mano)
  if (pedido.saldo_estado === 'pagado' && estado !== 'reembolsado' && pedido.saldo_payment_id && pedido.saldo_payment_id !== String(pago.id)) {
    console.error('Pago duplicado del saldo: devolver a mano', pedidoId, String(pago.id))
    return { pedidoId, estado: 'pagado', pago }
  }
  // Un aviso atrasado no baja un saldo ya pagado
  if (pedido.saldo_estado === 'pagado' && estado === 'revisar') estado = 'pagado'

  await env.DB.prepare(
    `UPDATE pedidos SET saldo_estado = ?1, saldo_payment_id = ?2,
       saldo_pagado_en = COALESCE(saldo_pagado_en, CASE WHEN ?1 = 'pagado' THEN datetime('now') END),
       actualizado = datetime('now') WHERE id = ?3`,
  )
    .bind(estado, String(pago.id), pedidoId)
    .run()

  if (estado === 'pagado') {
    const p = { ...pedido, saldo_estado: estado, saldo_payment_id: String(pago.id) }
    await enviarUnaVez(env, pedidoId, 'saldo_correo_enviado', (soloCliente) => enviarCorreosSaldo(p, env, soloCliente))
  }
  return { pedidoId, estado, pago }
}

async function tokenValido(cabecera, secreto) {
  return iguales(String(cabecera ?? '').replace(/^Bearer\s+/i, ''), secreto)
}

// Compara hashes (no el texto) para que el tiempo de respuesta no filtre el valor esperado
async function iguales(dado, secreto) {
  const enc = new TextEncoder()
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(dado)),
    crypto.subtle.digest('SHA-256', enc.encode(secreto)),
  ])
  const x = new Uint8Array(a)
  const y = new Uint8Array(b)
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i]
  return diff === 0
}

// ---------- Correos (Resend) ----------
// Las plantillas están en worker/correo.js
function enviarMail(env, to, mail, replyTo) {
  return fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.RESEND_API_KEY}` },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject: mail.asunto, html: mail.html, text: mail.text, reply_to: replyTo }),
  })
}

// Envía los correos de un pago una sola vez, aunque Mercado Pago repita el aviso.
// Valores de la columna: 0 = nada enviado, 2 = admin enviado pero falta el cliente, 1 = todo enviado.
// El UPDATE condicionado "reserva" el envío de forma atómica; si falla el del cliente, se reintenta
// en el próximo aviso sin volver a mandar el del admin.
async function enviarUnaVez(env, pedidoId, columna, enviar) {
  for (const previo of [0, 2]) {
    const marca = await env.DB.prepare(`UPDATE pedidos SET ${columna} = 1 WHERE id = ?1 AND ${columna} = ?2`)
      .bind(pedidoId, previo)
      .run()
    if (marca.meta.changes !== 1) continue
    const { cliente, admin } = await enviar(previo === 2)
    if (!cliente) {
      const nuevo = admin || previo === 2 ? 2 : 0
      await env.DB.prepare(`UPDATE pedidos SET ${columna} = ?1 WHERE id = ?2`).bind(nuevo, pedidoId).run()
    }
    return
  }
}

async function enviarPar(env, p, mailCliente, mailAdmin, soloCliente, etiqueta) {
  if (!env.RESEND_API_KEY) {
    console.warn('RESEND_API_KEY no configurada: no se envían correos')
    return { cliente: true, admin: true }
  }
  const [r1, r2] = await Promise.all([
    enviarMail(env, p.correo, mailCliente, env.EMAIL_ADMIN),
    soloCliente ? null : enviarMail(env, env.EMAIL_ADMIN, mailAdmin, p.correo),
  ])
  if (!r1.ok) console.error(`Resend ${etiqueta} (cliente)`, r1.status, await r1.text())
  if (r2 && !r2.ok) console.error(`Resend ${etiqueta} (admin)`, r2.status, await r2.text())
  return { cliente: r1.ok, admin: soloCliente || r2.ok }
}

function enviarCorreos(p, env, soloCliente) {
  return enviarPar(env, p, correoCliente(p), correoAdmin(p), soloCliente, 'pago')
}

function enviarCorreosSaldo(p, env, soloCliente) {
  return enviarPar(env, p, correoSaldoPagado(p), correoAdminSaldo(p), soloCliente, 'saldo')
}

async function enviarCorreoSaldoLink(p, env) {
  if (!env.RESEND_API_KEY) {
    console.warn('RESEND_API_KEY no configurada: no se envía el link del saldo')
    return false
  }
  const r = await enviarMail(env, p.correo, correoSaldoLink(p), env.EMAIL_ADMIN)
  if (!r.ok) console.error('Resend link saldo', r.status, await r.text())
  return r.ok
}

// ---------- Utilidades ----------
async function firmaValida(xSignature, xRequestId, dataId, secret) {
  const partes = Object.fromEntries(
    xSignature.split(',').map((s) => {
      const [k, ...v] = s.trim().split('=')
      return [k, v.join('=')]
    }),
  )
  if (!partes.ts || !partes.v1) return { ok: false, motivo: 'x-signature sin ts o v1', xSignature }
  let manifest = ''
  if (dataId) manifest += `id:${/^[a-z0-9]+$/i.test(dataId) ? String(dataId).toLowerCase() : dataId};`
  if (xRequestId) manifest += `request-id:${xRequestId};`
  manifest += `ts:${partes.ts};`

  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ])
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(manifest))
  const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('')
  return { ok: await iguales(hex, String(partes.v1).toLowerCase()), manifest, calculado: hex.slice(0, 8), recibido: String(partes.v1).slice(0, 8) }
}

function nuevoId() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  return 'H-' + [...bytes].map((b) => abc[b % abc.length]).join('')
}

function limpiar(v, max) {
  return String(v ?? '').trim().slice(0, max)
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}
