# PROYECTO — CypherDream: qué es, qué existe y hacia dónde va

**Fecha**: 2026-12-01 · **Fase**: documentación y protección (constitución v1.0.0)
Este es el documento genérico de entrada al proyecto. Todo lo que afirma
lleva evidencia (documento, fichero:línea o acta con fecha). No contiene
nombres de personas en documentación nueva (decisión de negocio, acta
2026-11-18, P/A-38).

## 1. Qué es CypherDream (visión fundacional)

CypherDream es una plataforma de compraventa de datos biológicos y de
servicios científicos sobre tecnología de cadenas de bloques
(`.opencode/resources/CypherDream_v3.pdf`, whitepaper fundacional,
transcrito en `specs/000-reconocimiento/whitepaper.md`). Su idea central:

- **Mercado de datos**: cualquier persona puede compartir conjuntos de
  datos biológicos de forma anónima a cambio de Ether (o, según la visión
  fundacional, de un token futuro), con los datos cifrados en el propio
  navegador del vendedor y almacenados de forma distribuida (IPFS).
- **Servicios científicos** (módulo descrito, nunca implementado): comprar
  análisis (secuenciación, proteómica, kits…) que generan datasets que se
  integran en el mercado; el fundador lo concibió como «uberización» de
  servicios científicos hacia la medicina personalizada.
- **Desidentificación**: la identidad personal y los datos permanecen
  separados; el sistema nunca almacena datasets ni claves en servidor.

**Estado de la visión**: el whitepaper y su documento complementario
(`estado-y-limitaciones.md`) son FUNDACIONALES (2018): eran el vigente
cuando se desarrolló el sistema y no se ha vuelto a desarrollar nada desde
entonces (testimonio del titular, 2026-12-01). NO constituyen la visión
vigente: la única dirección ratificada desde entonces está en las actas
(entrevista 2026-11-18 y cierre 2026-12-01).

## 2. Qué existe hoy

El reconocimiento completo (10 specs, 235 pruebas, 48 anomalías) confirma
el estado declarado por el propio fundador hace ~8 años
(`estado-y-limitaciones.md` §5.1/5.2):

- **Implementado y congelado**: el módulo de mercado de datos, completo —
  contrato Ethereum (roles, catálogo, compra con custodia, entrega de
  claves, cobro con 5 % de comisión, recuperación, pausa y destrucción) y
  cliente web (publicación con cifrado AES en navegador, búsqueda,
  compra, entrega, descarga con descifrado). Evidencia: las 10 specs de
  `specs/001..010/` y la suite `test/caracterizacion/` (235/235 en verde).
- **Nunca implementado** (hoja de ruta fundacional sin ejecutar en ~8
  años, `estado-y-limitaciones.md` «Further developments»): módulo de
  servicios científicos, token ERC-20 e ICO, testnet con recompensas,
  integración con almacenamiento incentivado (Filecoin/Storj),
  constitución de la empresa.
- **Extinto desde el reconocimiento**: el índice de catálogo (Firebase) y
  el clúster IPFS local ya no existen como sistemas vivos (acta de cierre
  2026-12-01 §2.5-2.6); el servidor del repositorio fue siempre un banco
  de pruebas (decisión P17).

## 3. Decisiones del negocio que definen el camino

Ratificadas en las actas (fuente: `entrevista-negocio.md` y
`acta-cierre-pendientes.md`):

| Decisión | Contenido |
|---|---|
| Plazos | 5 días en ambos relojes (P1); frontera inclusiva deseada (P11) |
| Disputas | Sistema de validación con dinero congelado hasta veredicto (P2) |
| Claves | Accesibles solo por el vendedor, para nadie más (P14); flujo manual sustituible |
| Vendedores | Aprobación por identidad (P13); prohibición admin-vendedor en la concesión (P24) |
| Catálogo | Unicidad global por dataset (P8); un dataset retirado no queda comprable (P6) |
| Precio | 0 es un producto gratuito legítimo (P9) |
| Emergencia | El interruptor de pausa se conserva (P11); la destrucción se retira (P12) |
| Tokenización | Fuera de la hoja de ruta (A-24, cerrada) |
| Despliegue | Dos fases: cadena sin dinero real primero, red principal tras validar (acta de cierre §1.2) |
| Credenciales | Rotación TOTAL en el corte de modernización (acta de cierre §2.7) |
| Servicios científicos | Descritos en el whitepaper, nunca implementados: FUERA de la modernización; solo en una ampliación futura del proyecto (testimonio del titular, 2026-12-01) |
| Gobernanza | Advertencias «no tocar»: único responsable el titular del repositorio (§1.3); autoría no atribuible (§1.4); contenido nuevo en español de España |

## 4. La modernización: objetivo y orden

**Objetivo**: reconstruir el mercado de datos conservando el comportamiento
que funciona y corrigiendo lo documentado, con el contrato de la
modernización escrito en las 10 specs (`specs/001..010/`) y protegido por
la red de caracterización (235 pruebas).

**Orden de arranque** (SPEC-PACK §4):
1. Congelar lo que falta: rutas HTTP y la remesa end-to-end
   (comprar → cifrar → entregar → descargar → descifrar completa).
2. Ejecutar la rotación de credenciales antes de cualquier exposición.
3. Decidir en diseño: red de la fase de pruebas, base de datos del índice
   nuevo (el fundador ya dejó la pregunta abierta: SQL/NoSQL,
   `estado-y-limitaciones.md` limitación 1), sistema de validación con su
   apelación, infraestructura de almacenamiento.
4. Corregir por prioridad los hallazgos con impacto (SPEC-PACK §2: R1 y
   R6 primero — dinero de clientes).

**Fuera de alcance**: servicios científicos y tokenización (ampliación
futura, si algún día se retoma).

## 5. Dónde está todo

Documento de entrada única: `specs/SPEC-PACK.md` (resumen ejecutivo,
riesgos priorizados, índice comentado, estado de la red de seguridad,
glosario). Fuentes fundacionales: `specs/000-reconocimiento/whitepaper.md`
y `estado-y-limitaciones.md` (transcripciones verbatim de los PDF de
`.opencode/resources/`).

## 6. Ampliaciones futuras (fuera de la modernización)

Ideas de evolución de producto detectadas durante la modernización que
**no** forman parte de su alcance: se anotan aquí para no perderlas y se
reconsiderarán al evolucionar el producto. No implican ningún cambio de
comportamiento actual.

### 6.1. Subida de datasets en segundo plano (Service/Shared Worker)

- **Motivación**: hoy la subida se cancela al cambiar de página dentro de
  la app. El job vive en la página: `client-v2/src/pages/PublishDataset.tsx:24`
  instancia `useDatasetPublishJob`, y su cleanup aborta y termina el Web
  Worker al desmontar (`client-v2/src/hooks/useDatasetPublishJob.ts:231-238`;
  worker creado en `:28`). La reanudación existe, pero exige volver y
  reseleccionar el mismo fichero y seed (`client-v2/src/lib/dataset-pipeline.ts:132-169`).
  El fundador ya anotó la necesidad de no reiniciar subidas interrumpidas
  (`specs/000-reconocimiento/estado-y-limitaciones.md`, limitación 8,
  «Tracking the state of uploads/downloads»). Testimonio del titular,
  2026-12-06: ya lo pensó hace años con Service/Shared Worker.
- **Objetivos a distinguir**:
  1. Seguir subiendo mientras se navega por la app (pestaña abierta).
  2. Seguir aun cerrando la pestaña (segundo plano real).
- **Opciones**:
  - **A. Provider raíz (recomendada para el objetivo 1)**: elevar el job
    y su worker a un provider montado en `App` por encima de `<Routes>`,
    que no se desmonta al cambiar de ruta. Complejidad baja-media; sin
    dependencias nuevas; no sobrevive a cerrar/recargar (se mantiene la
    reanudación por huella+seed). Requiere decidir UX: indicador global
    de progreso y política de un solo job.
  - **B. Shared Worker**: sobrevive a cambios de ruta y se comparte entre
    pestañas; dispone de Web Crypto, IndexedDB y fetch. Complejidad
    media; **sin soporte en Safari** y muere al cerrar la última pestaña.
  - **C. Service Worker (+ Background Sync/Fetch)**: único que puede
    seguir tras cerrar la pestaña. Complejidad alta; ciclo de vida
    event-driven (el navegador puede terminarlo) y Background Fetch solo
    en Chromium, pensado para una única Request con body, que encaja mal
    con el cifrado AES-GCM por parte y la escritura MFS multiparte; no
    recomendable a corto plazo.
- **Recomendación**: A cuando se aborde; B solo si aparece un requisito
  real de multi-pestaña; C como ampliación futura condicionada al
  navegador.
- **Estado**: fuera de alcance de la modernización. Cambiar «cancela al
  navegar» por «continúa al navegar» es un cambio de comportamiento
  observable y exige decisión de negocio registrada antes de
  implementarse (constitución, principio 1).
