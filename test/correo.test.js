import { test } from 'node:test'
import assert from 'node:assert/strict'
import { esc, telefonoWa, correoCliente, correoAdmin } from '../worker/correo.js'

test('telefonoWa normaliza formatos chilenos comunes para wa.me', () => {
  assert.equal(telefonoWa('+56 9 1234 5678'), '56912345678')
  assert.equal(telefonoWa('9 1234 5678'), '56912345678')
  assert.equal(telefonoWa('0912345678'), '56912345678')
  assert.equal(telefonoWa('12345678'), '56912345678')
})

test('esc neutraliza caracteres HTML peligrosos y correos escapan campos de usuario', () => {
  assert.equal(esc('<script>"alert"&\'</script>'), '&lt;script&gt;&quot;alert&quot;&amp;&#39;&lt;/script&gt;')
  const pedido = {
    id: 'H-TEST1',
    plan_id: 'landing',
    plan_nombre: 'Landing Express',
    cantidad: 1,
    mantencion: 0,
    modalidad: 'total',
    total: 350000,
    monto_hoy: 350000,
    saldo: 0,
    nombre: '<img src=x onerror=alert(1)>',
    correo: 'test@ejemplo.cl',
    telefono: '+56912345678',
    mp_payment_id: '123456',
  }
  const mailCliente = correoCliente(pedido)
  assert.equal(mailCliente.html.includes('<img src=x'), false)
  assert.equal(mailCliente.html.includes('&lt;img'), true)

  const mailAdmin = correoAdmin(pedido)
  assert.equal(mailAdmin.html.includes('<img src=x'), false)
  assert.equal(mailAdmin.html.includes('&lt;img src=x onerror=alert(1)&gt;'), true)
})
