import Header from './components/Header'
import Hero from './components/Hero'
import Sectores from './components/Sectores'
import Servicios from './components/Servicios'
import Tarjeta from './components/Tarjeta'
import Catalogo from './components/Catalogo'
import Complementos from './components/Complementos'
import Proceso from './components/Proceso'
import Planes from './components/Planes'
import Contacto from './components/Contacto'
import Footer from './components/Footer'
import WhatsAppFlotante from './components/WhatsAppFlotante'
import Terminos from './pages/Terminos'
import Privacidad from './pages/Privacidad'
import Checkout from './pages/Checkout'
import CheckoutResultado from './pages/CheckoutResultado'

function SaltarContenido() {
  return (
    <a
      href="#contenido"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-noche focus:px-4 focus:py-2 focus:text-arena"
    >
      Saltar al contenido
    </a>
  )
}

function Inicio() {
  return (
    <>
      <Header />
      <main id="contenido">
        <Hero />
        <Sectores />
        <Servicios />
        <Tarjeta />
        <Catalogo />
        <Complementos />
        <Proceso />
        <Planes />
        <Contacto />
      </main>
    </>
  )
}

const RUTAS = {
  '/': Inicio,
  '/terminos': Terminos,
  '/privacidad': Privacidad,
  '/checkout': Checkout,
  '/checkout/resultado': CheckoutResultado,
}

function NoEncontrado() {
  return (
    <>
      <Header />
      <main id="contenido" className="mx-auto flex max-w-[640px] flex-col items-center gap-5 px-4 py-24 text-center sm:px-6">
        <p className="text-sm font-semibold tracking-[0.14em] text-terracota-osc uppercase">Error 404</p>
        <h1 className="font-display text-[36px] leading-tight font-bold tracking-tight sm:text-5xl">
          Página no encontrada
        </h1>
        <p className="text-lg text-cafe">
          El enlace que abriste no existe o cambió de dirección. Puedes volver al inicio o ir directo al checkout.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <a href="/" className="rounded-full bg-noche px-6 py-3.5 font-semibold text-arena hover:bg-terracota">
            Volver al inicio
          </a>
          <a href="/checkout" className="rounded-full border-[1.5px] border-tierra px-6 py-3.5 font-semibold text-tierra hover:bg-duna">
            Ir a planes y pago
          </a>
        </div>
      </main>
    </>
  )
}

export default function App() {
  const ruta = window.location.pathname.replace(/\/+$/, '') || '/'
  const Pagina = RUTAS[ruta] ?? NoEncontrado

  return (
    <>
      <SaltarContenido />
      <Pagina />
      <Footer />
      <WhatsAppFlotante />
    </>
  )
}
