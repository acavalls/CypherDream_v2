# Backlog de evolución del producto

> Fecha de apertura: 2026-12-07. Estado: vivo (se amplía con decisiones de
> negocio). Documento canónico de todo lo que se difiere de la fase de
> **modernización** a la **evolución del producto**. La modernización (specs de
> dominio `01x` y `plan-de-modernizacion.md`) no implementa estos puntos.

## 1. Política

- Un punto entra aquí solo con **decisión de negocio registrada** (titular del
  repositorio; fecha). Implementarlo exige su propia spec, su verificación de
  equivalencia y, si cambia comportamiento observable, su decisión citada.
- La modernización no cambia el comportamiento actual por estos puntos; el
  árbitro (`npm test`, 235 tests) sigue siendo el referente.
- Cada entrada recoge: qué es, por qué se difiere, evidencia (`fichero:línea`) y
  enlace al registro de anomalías cuando aplique.

## 2. Esquemas y modelos estándar ricos (decisión 2026-12-07)

**Decisión** (titular del repositorio, 2026-12-07): la adopción de **esquemas o
modelos estándar ricos** —nuevos vocabularios, recursos o formatos de metadatos
que vayan más allá del subconjunto ya mapeado— se planifica para la **fase de
evolución**, no durante la modernización. Cada inclusión exigirá su decisión de
negocio registrada y su propia spec, con migración del índice y —si aplica—
campos de búsqueda.

La modernización (Fases 1-9) solo aterriza el subconjunto **ya aprobado** en la
decisión de stack §5 y cerrado en S-02/S-06: GA4GH BAM/CRAM/VCF, FHIR
AdministrativeGender/Device, DICOM XR/PET y SNOMED CT (Leg/Pancreas); ver
`client-v2/src/lib/catalog-metadata.ts:9-74`.

| Esquema/modelo | Ámbito | Motivación | Evidencia del hueco |
|---|---|---|---|
| **Phenopackets** (GA4GH) | Genómica rica (fenotipos, variantes, procedencia) | Metadatos clínicos/de investigación estructurados | Objetivo en `decisiones-de-diseno-stack.md:111`; no modelado en `client-v2/src/lib/catalog-metadata.ts:9-16` |
| **MIxS** (Genomic Standards Consortium) | Metadatos mínimos de biosamples/secuenciación | Interoperabilidad ambiental/ómicas | Objetivo en `decisiones-de-diseno-stack.md:111`; no modelado |
| **LOINC** | Observaciones y pruebas de laboratorio | Codificación de resultados analíticos | Citado en la Fase 8 (`plan-de-modernizacion.md:69`); ausente del mapeo real (`specs/014-catalogo-publicacion-precio/research.md:100-107`) |
| **FHIR ImagingStudy / Device completo** | Imagen médica | Enriquecer modalidad/anatomía/dispositivo | `client-v2/src/lib/catalog-metadata.ts:64-74` guarda códigos mínimos; sin recurso completo |

**Alcance** (ya fijado en la decisión de stack §5,
`decisiones-de-diseno-stack.md:121-124`): el índice es un **catálogo de venta**,
no una historia clínica; los metadatos ricos viven **dentro de los datasets** y
el índice guarda campos de búsqueda + JSONB. Por tanto, la incorporación futura
podrá afectar más al contenido del dataset (S-07) que a la búsqueda del índice.

Registro del hueco/anomalía: **A-59** en `registro-de-anomalias.md`.

## 3. Disputas, dinero congelado y apelación humana (decisión 2026-12-06)

**Decisión** (titular del repositorio, 2026-12-06, enmienda de
`plan-de-modernizacion.md`): quedan fuera de la modernización y pasan a
evolución P2 (validación de disputas), P2b (dinero congelado hasta el veredicto)
y la apelación humana, junto con A-01 (el rechazo inalcanzable que RN-20 absorbía
en P2). La Fase 7 (S-05) se limita al comportamiento actual del dominio.

Evidencia: `entrevista-negocio.md:98` («diseño futuro») y
`acta-cierre-pendientes.md:87-91` («no bloquea specs… el comportamiento actual
(sin disputas) es lo que se documenta»). Registro: **A-01** en
`registro-de-anomalias.md`.

## 4. Trazabilidad

- Política y candidatos de metadatos: A-59 y `plan-de-modernizacion.md` §7.
- Disputas y apelación: enmienda 2026-12-06 en `plan-de-modernizacion.md` §2.
- Este documento no altera el comportamiento actual ni los 235 tests del árbitro.
