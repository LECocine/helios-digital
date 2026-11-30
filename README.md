# Helios · Landing corporativa

Sitio de **Servicios Helios SpA** (`helioswebs.site`): una historia por capítulos con scroll y escenas 3D.

- **Stack:** Astro (estático) · Three.js · GSAP ScrollTrigger · Cloudflare Workers (solo archivos estáticos)
- **Estética:** "Sol de Atacama" — terracota, arena, carbón · Fraunces + Inter

## Comandos

| Comando | Qué hace |
|---|---|
| `npm install` | Instala dependencias |
| `npm run dev` | Servidor local en http://localhost:4321 |
| `npm run build` | Genera `dist/` |
| `npm run preview` | Build + vista previa con Wrangler (igual que en Cloudflare) |
| `npm run deploy` | Build + publica en Cloudflare (`wrangler deploy`) |

## Estructura

```
src/data/sitio.ts       datos fijos del negocio (RUT, dirección, WhatsApp)
src/data/textos.ts      todos los textos de la historia
src/pages/index.astro   los 6 capítulos
src/scripts/historia.ts coreografía de scroll (GSAP)
src/scenes/*.ts         escenas Three.js (contrato en tipos.ts)
src/pages/{terminos,privacidad,envios}.astro  páginas legales
```

## Ramas

Se trabaja en `claude-cli`; al terminar se fusiona a `main`, que es lo que se publica.
El proyecto anterior queda en el tag `pre-fresh-start-main`.

## Skills de Claude

Se reinstalan con `asm bundle install ./helios-landing.bundle.json`.
