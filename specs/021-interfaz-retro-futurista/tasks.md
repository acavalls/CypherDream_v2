# Tareas — Interfaz retro-futurista (Fase 10)

## Fase A — Fundación

- [x] T001 Copiar assets a `client-v2/public/brand/` (logo.png/svg, dna.jpg, man.jpg, join_rev.jpg, retro.jpg).
- [x] T002 `index.css`: tokens HSL oscuros + utilidades (gradient, grid, glow, scanlines, glass).
- [x] T003 `tailwind.config.js`: `fontFamily`, `keyframes`/`animation`, `boxShadow` neón.
- [x] T004 `index.html`: fuentes Orbitron+Inter, `lang="en"` (producto en inglés), `class="dark"`.
- [x] T005 `components/layout/{Layout,Navbar,Footer}.tsx`.
- [x] T006 `App.tsx`: montar `Layout` conservando `SessionBanner`/`PausedBanner`.

## Fase B — Primitivas (solo si se usan)

- [x] T007 Añadir `Badge` (y las primitivas que Home/Tutorial requieran) con cva.

## Fase C — Pantallas

- [x] T008 `pages/Home.tsx`: hero, what-is, buy-data, join-revolution con assets.
- [x] T009 `pages/Tutorial.tsx`: contenido actual (5 días, sin disputas, claves solo vendedor) con `<details>`.
- [x] T010 Restyle de `Marketplace`, `DatasetDetail`, `Profile`, `MyDatasets`, `PublishDataset` (clases/contenedores; conservar textos/aria).
- [x] T011 Restyle de `components/catalog/*` y `components/emergency/*` (sin tocar textos/aria) — heredado del tema por tokens.

## Fase D — Verificación

- [x] T012 `npm test` en `client-v2/` (Vitest): 364 pass, 1 skip.
- [x] T013 `npm run build` en `client-v2/`: OK.
- [x] T014 `npm test` en la raíz: 235/235.
- [x] T015 Pasada visual en la demo local (aprobada por el negocio el 2026-12-07: «ya veo bien el cambio de look»).
