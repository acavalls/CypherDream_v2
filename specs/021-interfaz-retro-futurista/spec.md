# Feature Specification: Interfaz retro-futurista del cliente nuevo

**Feature Branch**: `021-interfaz-retro-futurista`
**Fecha**: 2026-12-07
**Fase**: 10 (enmienda del plan, 2026-12-07; la gobernanza/corte pasa a Fase 11)
**Estado**: Aprobada por el negocio (titular del repositorio)

**Input**: «Modernizar el front del cliente nuevo con un look retro-futurista
impactante (rosa neón, morado profundo, azul eléctrico), reutilizando los
assets y textos originales, y usando el stack moderno ya aprobado.»

## Contexto y decisiones que la amparan

- `specs/000-reconocimiento/decisiones-de-diseno-stack.md` §8: la UI se
  reconstruye con **Tailwind CSS + shadcn/ui** y **look NUEVO** (no se replica
  el Bootstrap actual). El estilo visual **no** está congelado por ningún test
  de caracterización; las pantallas y flujos sí se preservan.
- `decisiones-de-diseno-stack.md` §7 y §9: stack aprobado — Vite, React 19,
  TypeScript, Vitest, TanStack Query, Tailwind, shadcn/ui. **No se añaden
  dependencias nuevas.**
- `specs/000-reconocimiento/plan-de-modernizacion.md`: Fase 10 (enmienda
  2026-12-07). El corte de credenciales y la gobernanza pasan a Fase 11.
- Activos de origen: `client/src/logo.{png,jpg,svg}`, `dna.jpg`, `man.jpg`,
  `join_rev.jpg`, `client/src/containers/Home/retro.jpg`; textos de
  `client/src/containers/Home/Home.js` y `client/src/containers/Tutorial/Tutorial.js`.

## Objetivo

Un shell visual coherente y llamativo para `client-v2/` que:
1. Impone una identidad retro-futurista (fondo morado profundo, neón magenta y
   azul eléctrico, grano/scanlines, glow) sobre Tailwind v3 + shadcn/ui.
2. Da a las cuatro pantallas equivalentes (Home, Tutorial, Marketplace,
   Profile) una cabecera (`Navbar`), un pie (`Footer`) y un `Layout` comunes.
3. Reutiliza los assets y los textos de producto originales.
4. **No cambia comportamiento observable**: conserva rutas, textos y `aria`
   que asertan los tests de cliente; el árbitro global sigue 235/235.

## Requisitos funcionales

- **FR-001** El tema por defecto es oscuro, con tokens HSL de shadcn/ui
  redefinidos (background, foreground, primary, accent, secondary, muted,
  card, border, ring) y `darkMode: "class"`.
- **FR-002** Se añaden `fontFamily` (display/body), animaciones (glow, float,
  gradiente) y sombras neón en `tailwind.config.js`.
- **FR-003** Existe un `Layout` con `Navbar` (Home, Tutorial, Marketplace,
  Profile) y `Footer`; se monta en `App.tsx` envolviendo las rutas, por dentro
  de `SessionProvider`/`PauseProvider` y conservando `SessionBanner` y
  `PausedBanner`.
- **FR-004** Home reproduce las secciones originales: hero «THE BACKBONE OF
  DIGITAL BIOLOGY IS HERE», «What is CypherDream?», «Buy biological data» y
  «JOIN THE REVOLUTION», con los assets reutilizados y un texto visible
  «CypherDream».
- **FR-005** Tutorial se redacta al comportamiento **actual**: plazo de
  custodia de **5 días**, **sin disputas/rechazo**, claves de descifrado
  **solo del vendedor**, recuperación al vencer el plazo. Usa `<details>`
  nativo para el FAQ (sin dependencias). Contiene un encabezado «Tutorial».
- **FR-006** Marketplace, DatasetDetail, Profile, MyDatasets, PublishDataset y
  los paneles de catálogo/emergencia adoptan el tema por tokens sin cambiar
  sus textos, etiquetas ni `aria` asertados.
- **FR-007** Los assets se sirven desde `client-v2/public/brand/` y las
  imágenes grandes se cargan de forma diferida (`loading="lazy"`), salvo el
  hero.
- **FR-008** Se conservan las etiquetas de accesibilidad: navegación con
  `<nav>`, enlaces con texto, `alt` en imágenes decorativas vacío o
  descriptivo, foco visible con anillo neón.

## Requisitos no funcionales

- **NFR-001** Sin dependencias nuevas (`package.json`/locks intactos).
- **NFR-002** `npm run build` (tsc + Vite) del cliente nuevo en verde.
- **NFR-003** `npm test` en `client-v2/` (Vitest) sin regresiones en textos y
  `aria` asertados.
- **NFR-004** `npm test` en la raíz (árbitro de caracterización) 235/235.
- **NFR-005** Diseño responsivo (móvil, tablet, escritorio) y contraste
  legible sobre fondo oscuro.

## Fuera de alcance

- Cambios de comportamiento, rutas o lógica de negocio.
- Nuevos flujos funcionales o dependencias.
- Sustitución de assets por material nuevo (se reutilizan los originales).
- Rotación de credenciales, corte y gobernanza (Fase 11).

## Criterios de aceptación

1. El tema oscuro retro-futurista se aplica globalmente y las cuatro rutas
   equivalentes se ven coherentes con Navbar y Footer.
2. Home y Tutorial muestran el contenido descrito, con assets originales y
   Copy actualizado al contrato vigente (5 días, sin disputas).
3. `client-v2`: `npm test` y `npm run build` en verde.
4. Raíz: `npm test` = 235/235 sin tests modificados.
