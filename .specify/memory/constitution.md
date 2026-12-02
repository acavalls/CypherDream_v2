<!--
  SYNC IMPACT REPORT
  ==================
  Versión: 1.0.0 → 2.0.0 (MAJOR: redefinición de principios y cambio de
  fase; la fase de documentación y protección queda cerrada y comienza la
  fase de MODERNIZACIÓN).
  Principios modificados:
    - I. "El comportamiento actual es sagrado" → "El comportamiento actual
      es sagrado por defecto" (redefinición: ahora puede cambiar con
      decisión de negocio registrada).
    - II. "Evidencia obligatoria" → conservado como parte del marco,
      reubicado en restricciones (ya no es principio numerado).
    - III. "Los hallazgos no se corrigen, se registran" → sustituido por
      "Los tests de caracterización son el árbitro".
    - IV. "Cero dependencias nuevas y cero refactors" → sustituido por
      "Estrangulamiento antes que reescritura".
    - Añadido principio "Dependencias nuevas con justificación y
      aprobación".
  Secciones añadidas:
    - Flujo de Trabajo de Modernización (ciclo de módulo: spec,
      extracción, verificación de equivalencia).
  Secciones eliminadas:
    - "Flujo de Trabajo de Documentación y Protección" (fase cerrada).
    - Reglas absolutas contra dependencias y refactors (sustituidas por
      los principios 3 y 4 de la nueva fase).
  TODOs/elementos diferidos: ninguno.
  Próxima revisión de cumplimiento: al cierre del primer módulo de
  modernización.
-->

# Constitución de CypherDream_v2 (mercado de datos biológicos en Blockchain)

## Principios Fundamentales

### I. El comportamiento actual es sagrado POR DEFECTO

Ningún cambio de comportamiento observable está permitido por defecto,
aunque el comportamiento parezca un error. Un cambio de comportamiento SOLO
puede producirse mediante una decisión de negocio registrada en
`specs/000-reconocimiento/registro-de-anomalias.md` (o el documento que lo
sustituya), citando quién la tomó y cuándo. Sin esa decisión registrada, el
comportamiento es inmutable.

### II. Los tests de caracterización son el árbitro

Los tests de caracterización son la única autoridad sobre el comportamiento
congelado. Cualquier test marcado con el prefijo
`CONGELA comportamiento actual:` solo puede modificarse —y el golden master
solo puede regenerarse— citando en el propio commit la decisión de negocio
que lo autoriza (Principio I). Un test de esos en rojo sin decisión que lo
ampare significa que la modernización ha roto algo: se revierte el cambio,
no se "ajusta el test".

### III. Estrangulamiento antes que reescritura

El sistema se moderniza por módulos mediante el patrón strangler: cada
módulo tiene su propia especificación, su extracción del sistema monolítico
y su verificación de equivalencia contra los tests de caracterización.
Está PROHIBIDO reescribir más de un módulo a la vez.

### IV. Dependencias nuevas con justificación y aprobación

Las dependencias nuevas dejan de estar prohibidas, pero cada una DEBE
justificarse en la especificación del módulo correspondiente y requiere
aprobación explícita antes de añadirse a `package.json`,
`client/package.json` o sus ficheros de lock.

### V. Español

Todo el contenido producido en el proyecto (documentación, especificaciones,
constitución, registros, tests, mensajes de commit y comentarios) DEBE estar
en español. Los comentarios ya existentes en el código fuente se conservan
tal cual salvo decisión de negocio registrada (Principio I).

## Contexto y Restricciones Adicionales

CypherDream es "a biological data marketplace and a scientific services
platform" (README.md:1-2). El nombre interno del paquete es "newmarketplace"
(package.json:2). Componentes observados con su evidencia:

- **Contrato principal**: `contracts/Marketplace.sol`, Solidity
  `^0.4.24` (Marketplace.sol:1), hereda de Ownable, Destructible y Pausable
  de zeppelin local (Marketplace.sol:3-7,
  `installed_contracts/zeppelin/contracts/...`).
- **Funciones observables**: registro de datasets
  (Marketplace.sol:174-188), compra con devolución de sobrante
  (Marketplace.sol:232-273), envío de IV y clave cifradas del comprador
  almacenadas on-chain (Marketplace.sol:190-200, mappings en
  Marketplace.sol:23-24), retirada del vendedor con 5 % de comisión para el
  propietario del marketplace (Marketplace.sol:294-297) y periodo de espera
  `withdrawalWaitPeriod = 5 minutes` (Marketplace.sol:35), recuperación del
  importe por el comprador (Marketplace.sol:306-354), baja de dataset
  (Marketplace.sol:356-389) y registro de clave pública
  (Marketplace.sol:391-400).
- **Servidor HTTP**: Express con endpoint único `POST /api` que fija un CID
  IPFS en el clúster local (server.js:18-29; clúster en server.js:5-6).
- **Cliente**: aplicación en `client/` con React (client/src: App.js,
  containers, components) e integración IPFS (client/src/ipfs.js).
- **Tests existentes**: `test/TestMarketplace.js` y `test/TestMarketplace.sol`;
  el fichero JavaScript está íntegramente comentado (test/TestMarketplace.js:8-707).

Restricciones adicionales vigentes:

- Toda afirmación sobre lo que el sistema hace DEBE ir acompañada de su
  evidencia: fichero y líneas de código, dato real, o testimonio del negocio
  (con nombre y fecha). Las suposiciones se marcan como SUPOSICIÓN y se
  convierten en preguntas.
- Los hallazgos (bugs, riesgos, rarezas) se registran en
  `specs/000-reconocimiento/registro-de-anomalias.md`; corregirlos solo es
  posible dentro del módulo correspondiente y con decisión de negocio
  registrada (Principio I).
- No se modifica `secret.js`, `truffle.js`, `truffle-config.js`, las
  migraciones (`migrations/`) ni los artefactos compilados (`build/`) salvo
  que lo autorice la spec del módulo con aprobación explícita.
- No se despliega a redes nuevas: solo red `development` según truffle.js:6-13;
  la configuración de rinkeby está comentada (truffle.js:21-35) y se deja tal
  cual salvo decisión de negocio registrada.

## Flujo de Trabajo de Modernización

Cada módulo de modernización sigue este ciclo obligatorio:

1. **Especificación**: se crea una spec para el módulo (en `specs/`) que
   declara su alcance, las dependencias nuevas propuestas con su
   justificación (Principio IV) y las decisiones de negocio que autorizan
   cualquier cambio de comportamiento (Principio I).
2. **Extracción**: el módulo se separa del sistema monolítico sin alterar
   el comportamiento observable.
3. **Verificación de equivalencia**: los tests de caracterización del
   módulo (y el golden master si aplica) deben pasar en verde antes de dar
   el módulo por cerrado. Cualquier test en rojo sin decisión que lo ampare
   obliga a revertir (Principio II).
4. Un solo módulo activo en cada momento (Principio III).
5. La revisión de cumplimiento constitucional es obligatoria antes de dar
   por cerrado cada módulo.

Las specs 001-010 ya existentes bajo `specs/` (acceso-roles-personal,
catalogo-publicacion-precio, compra-custodia-pago, cobro-comisiones-deals,
entrega-claves-recuperacion, busqueda-indice-catalogo,
dataset-cifrado-receta, tiempos-plazos, emergencia-ciclo-vida,
gobernanza-infraestructura-deuda) delimitan los módulos candidatos de
modernización.

## Gobernanza

- Esta constitución prevalece sobre cualquier otra práctica, convención o
  instrucción del proyecto durante la fase de modernización.
- Las enmiendas requieren: documentación del cambio, versión actualizada
  según versionado semántico y registro en el informe de sincronización.
- Versionado semántico: MAJOR para cambios incompatibles de gobernanza o
  redefinición/eliminación de principios; MINOR para nuevos principios o
  secciones o ampliación sustancial de la guía; PATCH para aclaraciones y
  correcciones de redacción sin impacto semántico.
- Toda revisión o PR DEBE verificar el cumplimiento de estos principios; la
  complejidad añadida debe justificarse frente a ellos.

**Versión**: 2.0.0 | **Ratificado**: 2026-11-17 | **Última modificación**: 2026-12-02
