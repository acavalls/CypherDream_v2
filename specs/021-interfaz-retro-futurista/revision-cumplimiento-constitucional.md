# Revisión de cumplimiento constitucional — Fase 10 UI retro-futurista

**Feature**: `021-interfaz-retro-futurista` · **Fecha**: 2026-12-07 ·
**Resultado**: **PASS** (código, tests, build, legado y validación visual).

Revisión obligatoria de cierre de módulo (`.specify/memory/constitution.md`, fase
de modernización). El módulo está implementado y verificado con el árbitro, el
runner de Vitest y el build de producción. El negocio aprobó el resultado visual
del cambio de look el 2026-12-07 («ya veo bien el cambio de look»). Los commits
los crea el agente a petición explícita del usuario el 2026-12-07; la PR, el
merge y el pull los realiza el negocio.

## 1. Alcance y decisiones que amparan los cambios

Los cambios se limitan a la UI del cliente nuevo (`client-v2/`), la
documentación de la spec y la renumeración de fases del plan. Cada decisión es
de diseño modernización, no de comportamiento de negocio:

| Cambio | Decisión autorizante |
|---|---|
| Reconstruir la UI con look NUEVO (no réplica de Bootstrap) | `decisiones-de-diseno-stack.md` §8 |
| Usar Vite + React 19 + TS + Tailwind + shadcn/ui | `decisiones-de-diseno-stack.md` §7 y §9 |
| Insertar esta fase antes de la gobernanza/corte | enmienda del plan 2026-12-07 (Fase 10 UI; Fase 11 gobernanza) |
| Fuentes web (Orbitron/Inter) y acordeón con `<details>` | diseño; sin dependencias nuevas (§9) |
| Reescritura del Tutorial al comportamiento actual | comportamiento congelado vigente (5 días, sin disputas, claves solo del vendedor) |

El estilo visual **no** está congelado por ningún test (decisión §8, punto de
Impacto). Rutas, textos de negocio y `aria` asertados se preservan.

## 2. Cumplimiento por principio

### Principio I — El comportamiento actual es sagrado por defecto

- No cambia lógica de negocio, rutas ni textos asertados; solo presentación.
  Rutas intactas en `client-v2/src/App.tsx:61-69`.
- El Tutorial se redacta al contrato ACTUAL, no al legado obsoleto: 5 días
  (`client-v2/src/pages/Tutorial.tsx:8,111,150`), sin disputas/rechazo y claves
  solo del vendedor (`client-v2/src/pages/Tutorial.tsx:173`). El texto legado
  (4 días, rechazos, bloqueos) no se reutiliza.
- Los textos que asertan los tests se mantienen (`CypherDream`, `Tutorial`,
  `Marketplace`, `Profile`); las etiquetas del navbar se renderizan en
  mayúsculas literales para no colisionar con los `getByText` de las páginas
  (`client-v2/src/components/layout/Navbar.tsx:6-13`).

### Principio II — Los tests de caracterización son el árbitro

- `npm test` en la raíz = **235/235, 0 fallos**.
- `git diff -- test/caracterizacion/` **vacío** (no se toca ningún test congelado).
- Tests del cliente `npm test` (`client-v2`) = **364 passed, 1 skipped**
  (61 archivos), sin regresiones en textos ni `aria`.

### Principio III — Estrangulamiento antes que reescritura

- Solo se trabaja en `client-v2/` y documentación. El legado no se toca:
  `git diff -- client/ contracts/ installed_contracts/ migrations/ build/
  server.js secret.js` **vacío**.
- Se añaden módulos NUEVOS y aislados: `components/layout/*`,
  `components/brand/Logo.tsx`, `components/ui/badge.tsx`; el resto es restyle
  por tokens.

### Principio IV — Dependencias con justificación y aprobación

- **Sin dependencias nuevas.** No se tocan `package.json` ni los locks.
  Fuentes servidas por Google Fonts; acordeón con `<details>` nativo; logo
  recortado con recursos existentes.

### Principio V — Idiomas

- Identificadores, comentarios de código y textos de interfaz en inglés (por
  ejemplo `Buy biological data`, `Marketplace`, `Join the revolution`).
- Documentación, spec y este informe en español de España.

### Evidencia y secretos

- Toda afirmación cita fichero:línea o una ejecución real.
- No se ha leído, impreso ni copiado `secret.js`.

## 3. Verificación ejecutada

| Comprobación | Comando | Resultado |
|---|---|---|
| Árbitro de caracterización | `npm test` (raíz) | **235/235 OK, 0 fallos** |
| Tests del cliente | `npm test` (`client-v2`) | **364 passed, 1 skipped** |
| Build de producción | `npm run build` (`client-v2`) | **OK** (`tsc -b` + Vite; solo aviso previo de chunk > 500 kB) |
| Whitespace | `git diff --check` | **sin errores** |
| Legado | `git diff -- client/ contracts/ installed_contracts/ migrations/ build/ server.js secret.js` | **vacío** |
| Tests congelados | `git diff -- test/caracterizacion/` | **vacío** |
| Validación visual | revisión del negocio en la demo local | **aprobada (2026-12-07)** |

## 4. Desviaciones y observaciones

1. **Fuente de display**: no hay fichero de «Alien League» en el repositorio; se
   usa **Orbitron** (aproximación libre más cercana) + **Inter**, con pilas de
   respaldo del sistema si no hay red (`client-v2/src/index.css:44` mapeado en
   `tailwind.config.js:44,54`).
2. **Etiquetas del navbar en mayúsculas literales**: evita que `getByText`
   encuentre dos coincidencias (navbar + título de página) sin modificar los
   tests. Es un detalle de implementación, no de comportamiento
   (`Navbar.tsx:6-13`).
3. **Logo circular**: el logo raster tenía fondo blanco rectangular; se recorta
   el margen (`public/brand/logo-badge.png`), se monta en un disco con
   `rounded-full` y `mix-blend-multiply` (`components/brand/Logo.tsx:19,27`) y se
   regenera el favicon circular (`public/brand/logo-circle.png`).
4. **Layout de «What is CypherDream?»**: texto justificado en dos columnas
   equilibradas en escritorio (`Home.tsx:75`), una columna en móvil.
5. **Renumeración de fases**: la UI pasa a Fase 10 y la gobernanza/corte a Fase 11
   (enmienda 2026-12-07 en `plan-de-modernizacion.md`). Las referencias
   históricas a «Fase 10» que aluden al corte en documentos cerrados (specs
   011-020) se interpretan como Fase 11; no se reescribe el histórico.

## 5. Readiness y commits

- Código, tests, tipos, build, integridad del legado y tests congelados en verde;
  sin dependencias nuevas y sin secretos.
- Commits creados por el agente a petición explícita del usuario (2026-12-07);
  la PR, el merge y el pull los realiza el negocio.
- Módulo listo para integrar; validación visual aprobada por el negocio.
