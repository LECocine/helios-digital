// Tests del cálculo de montos (el mismo que usa el servidor para cobrar).
// Correr con: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calcularPedido, MANTENCION_ANUAL, MAX_TARJETAS } from '../src/data.js'

test('plan inexistente devuelve null', () => {
  assert.equal(calcularPedido({ planId: 'no-existe' }), null)
})

test('landing con anticipo: se cobra el 50% hoy y el resto queda de saldo', () => {
  const p = calcularPedido({ planId: 'landing', modalidad: 'anticipo' })
  assert.equal(p.modalidad, 'anticipo')
  assert.equal(p.total, 350000)
  assert.equal(p.hoy, 175000)
  assert.equal(p.saldo, 175000)
})

test('landing con pago total: sin saldo', () => {
  const p = calcularPedido({ planId: 'landing', modalidad: 'total' })
  assert.equal(p.hoy, 350000)
  assert.equal(p.saldo, 0)
})

test('modalidad desconocida se trata como anticipo', () => {
  assert.equal(calcularPedido({ planId: 'corporativa', modalidad: 'cualquiera' }).modalidad, 'anticipo')
})

test('la mantención se paga completa hoy y no entra en el 50%', () => {
  const p = calcularPedido({ planId: 'corporativa', mantencion: true })
  assert.equal(p.mantencion, MANTENCION_ANUAL)
  assert.equal(p.total, 490000 + MANTENCION_ANUAL)
  assert.equal(p.hoy, 245000 + MANTENCION_ANUAL)
  assert.equal(p.saldo, 245000)
})

test('tarjetas: siempre pago total, sin mantención, cantidad multiplicada', () => {
  const p = calcularPedido({ planId: 'tarjeta', cantidad: 3, mantencion: true, modalidad: 'anticipo' })
  assert.equal(p.modalidad, 'total')
  assert.equal(p.mantencion, 0)
  assert.equal(p.cantidad, 3)
  assert.equal(p.hoy, 195000)
  assert.equal(p.saldo, 0)
})

test('cantidad de tarjetas se limita entre 1 y el máximo', () => {
  assert.equal(calcularPedido({ planId: 'tarjeta', cantidad: 0 }).cantidad, 1)
  assert.equal(calcularPedido({ planId: 'tarjeta', cantidad: -5 }).cantidad, 1)
  assert.equal(calcularPedido({ planId: 'tarjeta', cantidad: 'abc' }).cantidad, 1)
  assert.equal(calcularPedido({ planId: 'tarjeta', cantidad: 9999 }).cantidad, MAX_TARJETAS)
})

test('la cantidad se ignora en planes que no son tarjeta', () => {
  assert.equal(calcularPedido({ planId: 'landing', cantidad: 10 }).total, 350000)
})

test('hoy + saldo siempre suma el total', () => {
  for (const planId of ['tarjeta', 'landing', 'corporativa'])
    for (const modalidad of ['anticipo', 'total'])
      for (const mantencion of [true, false]) {
        const p = calcularPedido({ planId, modalidad, mantencion, cantidad: 7 })
        assert.equal(p.hoy + p.saldo, p.total)
      }
})
