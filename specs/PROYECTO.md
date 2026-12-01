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
(`estado-y-limitaciones.md`) son FUNDACIONALES (~2019): eran el vigente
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
