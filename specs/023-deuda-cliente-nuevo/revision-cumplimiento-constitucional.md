# Revisión de cumplimiento constitucional — Fase 12 (deuda del cliente nuevo)

**Feature**: `023-deuda-cliente-nuevo` · **Fecha**: 2026-12-07 ·
**Resultado**: **PASS** (A-50, A-51, A-52 y A-53 corregidas con tests; A-54
documentada).

Revisión obligatoria de cierre de módulo (`.specify/memory/constitution.md`,
fase de modernización). La fase solo toca el cliente nuevo (`client-v2/`), que
no está cubierto por la red de caracterización (que congela el cliente legado,
ya retirado); el contrato y el árbitro no cambian.

## 1. Alcance y decisiones que amparan los cambios

| Cambio | Decisión autorizante |
|---|---|
| Abrir Fase 12 para A-50..A-54 | decisión del negocio (titular, 2026-12-07) al cerrar la Fase 11 |
| Corregir A-50/A-51/A-52/A-53 | tratamiento ya registrado «corregir en modernización»; corrección técnica sin cambio de negocio |
| Documentar A-54 (sin código) | clasificación ACCIDENTAL (proxy de desarrollo); no aplica a producción |

## 2. Cumplimiento por principio

### Principio I — El comportamiento actual es sagrado por defecto

- No se toca el contrato ni el comportamiento de negocio. Las correcciones son
  de UX/estado del cliente nuevo y no estaban definidas como comportamiento
  congelado (el árbitro cubre el cliente legado).
- A-52 conserva «Pending index» cuando el índice no responde; el nuevo
  «Not indexed» solo aplica cuando el índice responde y el dataset no está
  (no habrá sincronización).

### Principio II — Los tests de caracterización son el árbitro

- `npm test` (raíz) = **235/235, 0 fallos**.
- No se toca `test/caracterizacion/` ni ningún golden master.

### Principio III — Estrangulamiento antes que reescritura

- Un solo módulo activo (Fase 12) y un solo ámbito: `client-v2/` (más docs y
  registro de anomalías).

### Principio IV — Dependencias con justificación y aprobación

- **Sin dependencias nuevas.** Se usan las ya aprobadas de `client-v2/`.

### Principio V — Idiomas

- Identificadores, comentarios de código y textos de interfaz en inglés
  («Not indexed»); documentación y este informe en español de España.

### Evidencia y secretos

- Cada corrección cita fichero:línea en la spec y en el registro de anomalías.
- No se manejan secretos ni credenciales.

## 3. Verificación ejecutada

| Comprobación | Comando | Resultado |
|---|---|---|
| Tests del cliente nuevo | `npm test` (`client-v2`) | **371 passed, 1 skipped** (64 archivos) |
| Build del cliente nuevo | `npm run build` (`client-v2`) | **OK** (`tsc -b` + Vite; aviso de chunk ya existente) |
| Árbitro de caracterización | `npm test` (raíz) | **235/235 OK, 0 fallos** |
| Tests nuevos | `web3`, `session`, `outbox`, `useCatalogMutations`, `useSellerDatasets`, `dataset-pipeline`, `IndexSyncBadge` | **en verde** |

## 4. Desviaciones y observaciones

1. **A-54** no se corrige: el cuelgue depende del proxy de Vite cuando Kubo cae
   a mitad de una parte; en producción no hay proxy. Queda documentado.
2. **A-52**: un backfill cadena→catálogo para datasets externos sería una
   decisión de negocio y no forma parte de esta fase.
3. La sesión se refresca con `eth_accounts` (sin prompt); si la cartera retira
   el permiso, la app pasa a solo lectura.

## 5. Readiness y commits

- Código y tests del cliente en verde, build OK y árbitro 235/235.
- Commits creados por el agente a petición explícita del usuario (2026-12-07);
  la PR, el merge y el despliegue los realiza el negocio.
