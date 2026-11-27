import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import worker from '../worker/index.js'

const fetchOriginal = globalThis.fetch
const consolaOriginal = { log: console.log, warn: console.warn, error: console.error }

afterEach(() => {
  globalThis.fetch = fetchOriginal
  Object.assign(console, consolaOriginal)
})

function silenciarConsola() {
  console.log = console.warn = console.error = () => {}
}

// Simula la respuesta de la API de Mercado Pago (sin salir a internet) y silencia los registros
function simularMP(status, cuerpo = {}) {
  silenciarConsola()
  globalThis.fetch = async () => new Response(JSON.stringify(cuerpo), { status })
}

// Simula D1 en memoria para probar flujos reales de checkout, webhook, saldo y correos
function crearDB(inicial = []) {
  const filas = new Map(inicial.map((p) => [p.id, { ...p }]))
  return {
    filas,
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async first() {
              const row = filas.get(args[0])
              return row ? { ...row } : null
            },
            async run() {
              if (sql.startsWith('INSERT INTO pedidos')) {
                const [
                  id, plan_id, plan_nombre, cantidad, mantencion, modalidad, total, monto_hoy, saldo,
                  nombre, correo, telefono, empresa, rut,
                ] = args
                filas.set(id, {
                  id, plan_id, plan_nombre, cantidad, mantencion, modalidad, total, monto_hoy, saldo,
                  nombre, correo, telefono, empresa, rut,
                  estado: 'creado', mp_preference_id: null, mp_payment_id: null, mp_status: null,
                  correo_enviado: 0, saldo_estado: 'ninguno', saldo_preference_id: null,
                  saldo_link: null, saldo_payment_id: null, saldo_pagado_en: null, saldo_correo_enviado: 0,
                })
                return { meta: { changes: 1 } }
              }
              if (sql.startsWith('UPDATE pedidos SET mp_preference_id')) {
                const [prefId, id] = args
                const f = filas.get(id)
                if (!f) return { meta: { changes: 0 } }
                f.mp_preference_id = prefId
                return { meta: { changes: 1 } }
              }
              if (sql.startsWith('UPDATE pedidos SET estado =')) {
                const [estado, mp_payment_id, mp_status, id] = args
                const f = filas.get(id)
                if (!f) return { meta: { changes: 0 } }
                f.estado = estado
                f.mp_payment_id = mp_payment_id
                f.mp_status = mp_status
                return { meta: { changes: 1 } }
              }
              if (sql.startsWith('UPDATE pedidos SET saldo_estado =')) {
                const [saldo_estado, saldo_payment_id, id] = args
                const f = filas.get(id)
                if (!f) return { meta: { changes: 0 } }
                f.saldo_estado = saldo_estado
                f.saldo_payment_id = saldo_payment_id
                return { meta: { changes: 1 } }
              }
              if (/UPDATE pedidos SET (correo_enviado|saldo_correo_enviado) = 1 WHERE id = \?1 AND \1 = \?2/.test(sql)) {
                const col = sql.includes('saldo_correo_enviado') ? 'saldo_correo_enviado' : 'correo_enviado'
                const [id, previo] = args
                const f = filas.get(id)
                if (!f || f[col] !== previo) return { meta: { changes: 0 } }
                f[col] = 1
                return { meta: { changes: 1 } }
              }
              if (/UPDATE pedidos SET (correo_enviado|saldo_correo_enviado) = \?1 WHERE id = \?2/.test(sql)) {
                const col = sql.includes('saldo_correo_enviado') ? 'saldo_correo_enviado' : 'correo_enviado'
                const [nuevo, id] = args
                const f = filas.get(id)
                if (!f) return { meta: { changes: 0 } }
                f[col] = nuevo
                return { meta: { changes: 1 } }
              }
              return { meta: { changes: 0 } }
            },
          }
        },
      }
    },
  }
}

async function firmarWebhook(dataId, requestId, ts, secret) {
  const manifest = `id:${String(dataId).toLowerCase()};request-id:${requestId};ts:${ts};`
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(manifest))
  const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('')
  return `ts=${ts},v1=${hex}`
}

function entorno(pedido = null, extra = {}) {
  return {
    DB: crearDB(pedido ? [pedido] : []),
    SITE_URL: 'https://helioswebs.site',
    EMAIL_FROM: 'Helios <pagos@helioswebs.site>',
    EMAIL_ADMIN: 'contacto@helioswebs.site',
    MP_ACCESS_TOKEN: 'TEST-TOKEN',
    ...extra,
  }
}

const pedidoBase = {
  id: 'H-PRUEBA',
  plan_id: 'landing',
  plan_nombre: 'Landing Express',
  cantidad: 1,
  mantencion: 0,
  modalidad: 'total',
  total: 350000,
  monto_hoy: 350000,
  saldo: 0,
  nombre: 'Ana López',
  correo: 'ana@ejemplo.cl',
  telefono: '+56 9 1234 5678',
  empresa: 'Taller Sol',
  rut: null,
  estado: 'creado',
  correo_enviado: 0,
  saldo_estado: 'ninguno',
  saldo_correo_enviado: 0,
}

const aviso = (tipo = 'payment', headers = {}) =>
  new Request(`https://sitio.test/api/webhook-mp?type=${tipo}&data.id=123`, { method: 'POST', headers, body: '{}' })

for (const status of [401, 404, 429, 500]) {
  test(`aviso: si Mercado Pago responde ${status}, se contesta 502 para que reintente`, async () => {
    simularMP(status)
    const res = await worker.fetch(aviso(), entorno())
    assert.equal(res.status, 502)
  })
}

test('aviso: pago leído sin pedido asociado se contesta 200', async () => {
  simularMP(200, { id: 123, status: 'approved', external_reference: 'H-NOEXISTE' })
  const res = await worker.fetch(aviso(), entorno())
  assert.equal(res.status, 200)
})

test('aviso: otros tipos se contestan 200 sin consultar el pago', async () => {
  simularMP(500)
  const res = await worker.fetch(aviso('merchant_order'), entorno())
  assert.equal(res.status, 200)
})

test('resultado: si falla la consulta del pago, igual muestra el estado guardado', async () => {
  simularMP(500)
  const req = new Request('https://sitio.test/api/pedido?id=H-PRUEBA&payment_id=123')
  const res = await worker.fetch(req, entorno({ ...pedidoBase, estado: 'creado' }))
  assert.equal(res.status, 200)
  assert.equal((await res.json()).estado, 'creado')
})

test('webhook: rechaza con 401 si falta x-signature o la firma es inválida', async () => {
  silenciarConsola()
  const env = entorno(pedidoBase, { MP_WEBHOOK_SECRET: 'secreto-webhook' })

  const sinFirma = await worker.fetch(aviso('payment'), env)
  assert.equal(sinFirma.status, 401)

  const firmaMala = await worker.fetch(
    aviso('payment', { 'x-signature': 'ts=1700000000,v1=00000000', 'x-request-id': 'req-1' }),
    env,
  )
  assert.equal(firmaMala.status, 401)
})

test('webhook: firma válida confirma el pago, actualiza D1 y envía correos una sola vez', async () => {
  silenciarConsola()
  const correosEnviados = []
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes('/v1/payments/123')) {
      return new Response(
        JSON.stringify({ id: 123, status: 'approved', transaction_amount: 350000, external_reference: 'H-PRUEBA' }),
        { status: 200 },
      )
    }
    if (String(url) === 'https://api.resend.com/emails') {
      correosEnviados.push(JSON.parse(opts.body))
      return new Response(JSON.stringify({ id: 'mail-1' }), { status: 200 })
    }
    throw new Error(`Fetch inesperado: ${url}`)
  }

  const secret = 'secreto-webhook'
  const env = entorno(pedidoBase, { MP_WEBHOOK_SECRET: secret, RESEND_API_KEY: 're_test' })
  const sig = await firmarWebhook('123', 'req-1', '1700000000', secret)
  const headers = { 'x-signature': sig, 'x-request-id': 'req-1' }

  const res1 = await worker.fetch(aviso('payment', headers), env)
  assert.equal(res1.status, 200)
  const fila = env.DB.filas.get('H-PRUEBA')
  assert.equal(fila.estado, 'pagado')
  assert.equal(fila.correo_enviado, 1)
  assert.equal(correosEnviados.length, 2)

  // Segundo aviso idéntico no debe reenviar correos
  const res2 = await worker.fetch(aviso('payment', headers), env)
  assert.equal(res2.status, 200)
  assert.equal(correosEnviados.length, 2)
})

test('webhook: si el monto pagado no coincide, marca el pedido como revisar y no envía correos', async () => {
  silenciarConsola()
  let resendLlamado = false
  globalThis.fetch = async (url) => {
    if (String(url).includes('/v1/payments/123')) {
      return new Response(
        JSON.stringify({ id: 123, status: 'approved', transaction_amount: 1000, external_reference: 'H-PRUEBA' }),
        { status: 200 },
      )
    }
    resendLlamado = true
    return new Response('{}', { status: 200 })
  }

  const env = entorno(pedidoBase, { RESEND_API_KEY: 're_test' })
  const res = await worker.fetch(aviso(), env)
  assert.equal(res.status, 200)
  assert.equal(env.DB.filas.get('H-PRUEBA').estado, 'revisar')
  assert.equal(resendLlamado, false)
})

test('resultado: payment_id de otro pedido devuelve 404 sin mutar el otro pedido', async () => {
  silenciarConsola()
  const db = crearDB([
    { ...pedidoBase, id: 'H-PEDIDO1', estado: 'creado' },
    { ...pedidoBase, id: 'H-PEDIDO2', estado: 'creado' },
  ])
  let resendLlamado = false
  globalThis.fetch = async (url) => {
    if (String(url).includes('/v1/payments/999')) {
      return new Response(
        JSON.stringify({ id: 999, status: 'approved', transaction_amount: 350000, external_reference: 'H-PEDIDO2' }),
        { status: 200 },
      )
    }
    resendLlamado = true
    return new Response('{}', { status: 200 })
  }

  const env = { ...entorno(), DB: db, RESEND_API_KEY: 're_test' }
  const req = new Request('https://sitio.test/api/pedido?id=H-PEDIDO1&payment_id=999')
  const res = await worker.fetch(req, env)
  assert.equal(res.status, 404)
  assert.equal(db.filas.get('H-PEDIDO2').estado, 'creado')
  assert.equal(db.filas.get('H-PEDIDO2').correo_enviado, 0)
  assert.equal(resendLlamado, false)
})

test('webhook saldo: confirma pago del saldo y actualiza saldo_estado a pagado', async () => {
  silenciarConsola()
  const correosEnviados = []
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes('/v1/payments/555')) {
      return new Response(
        JSON.stringify({ id: 555, status: 'approved', transaction_amount: 175000, external_reference: 'H-SALDO1-saldo' }),
        { status: 200 },
      )
    }
    if (String(url) === 'https://api.resend.com/emails') {
      correosEnviados.push(JSON.parse(opts.body))
      return new Response(JSON.stringify({ id: 'mail-saldo' }), { status: 200 })
    }
    throw new Error(`Fetch inesperado: ${url}`)
  }

  const env = entorno(
    { ...pedidoBase, id: 'H-SALDO1', estado: 'pagado', modalidad: 'anticipo', monto_hoy: 175000, saldo: 175000, saldo_estado: 'link_enviado' },
    { RESEND_API_KEY: 're_test' },
  )
  const req = new Request('https://sitio.test/api/webhook-mp?type=payment&data.id=555', { method: 'POST', body: '{}' })
  const res = await worker.fetch(req, env)
  assert.equal(res.status, 200)
  assert.equal(env.DB.filas.get('H-SALDO1').saldo_estado, 'pagado')
  assert.equal(env.DB.filas.get('H-SALDO1').saldo_correo_enviado, 1)
  assert.equal(correosEnviados.length, 2)
})

test('checkout: valida entradas, aplica rate limit y crea preferencia con monto del servidor', async () => {
  silenciarConsola()
  let cuerpoMP = null
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes('/checkout/preferences')) {
      cuerpoMP = JSON.parse(opts.body)
      return new Response(JSON.stringify({ id: 'pref-1', init_point: 'https://mp.test/pay/pref-1' }), { status: 200 })
    }
    throw new Error(`Fetch inesperado: ${url}`)
  }

  const envLimitado = entorno(null, { LIMITE: { limit: async () => ({ success: false }) } })
  const res429 = await worker.fetch(new Request('https://sitio.test/api/checkout', { method: 'POST', body: '{}' }), envLimitado)
  assert.equal(res429.status, 429)

  const env = entorno()
  const res400 = await worker.fetch(
    new Request('https://sitio.test/api/checkout', {
      method: 'POST',
      body: JSON.stringify({ planId: 'landing', aceptaTerminos: false, cliente: { nombre: 'Ana', correo: 'a@b.cl', telefono: '912345678' } }),
    }),
    env,
  )
  assert.equal(res400.status, 400)

  const res200 = await worker.fetch(
    new Request('https://sitio.test/api/checkout', {
      method: 'POST',
      body: JSON.stringify({
        planId: 'landing',
        mantencion: true,
        aceptaTerminos: true,
        cliente: { nombre: 'Ana López', correo: 'ANA@EJEMPLO.CL', telefono: '+56 9 1234 5678' },
      }),
    }),
    env,
  )
  assert.equal(res200.status, 200)
  const data = await res200.json()
  assert.equal(data.url, 'https://mp.test/pay/pref-1')
  assert.equal(cuerpoMP.items[0].unit_price, 350000)
  assert.equal(cuerpoMP.items[1].unit_price, 20000)
  assert.equal(env.DB.filas.get(data.pedido).total, 370000)
})
