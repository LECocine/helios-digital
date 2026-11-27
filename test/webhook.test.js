import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import worker from '../worker/index.js'

const fetchOriginal = globalThis.fetch
const consolaOriginal = { log: console.log, error: console.error }
afterEach(() => {
  globalThis.fetch = fetchOriginal
  Object.assign(console, consolaOriginal)
})

// Simula la respuesta de la API de Mercado Pago (sin salir a internet) y silencia los registros
function simularMP(status, cuerpo = {}) {
  console.log = console.error = () => {}
  globalThis.fetch = async () => new Response(JSON.stringify(cuerpo), { status })
}

// Base de datos falsa: siempre devuelve el mismo pedido (o ninguno)
function entorno(pedido = null) {
  return { DB: { prepare: () => ({ bind: () => ({ first: async () => pedido }) }) } }
}

// Sin MP_WEBHOOK_SECRET en el entorno de prueba, para probar solo lo que pasa después de la firma
const aviso = (tipo = 'payment') =>
  new Request(`https://sitio.test/api/webhook-mp?type=${tipo}&data.id=123`, { method: 'POST', body: '{}' })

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
  const res = await worker.fetch(req, entorno({ id: 'H-PRUEBA', estado: 'creado' }))
  assert.equal(res.status, 200)
  assert.equal((await res.json()).estado, 'creado')
})
