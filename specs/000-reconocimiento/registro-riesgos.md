# Registro de riesgos y deuda técnica visible — Reconocimiento (000)

> Fase: documentación y protección (constitución v1.0.0,
> `.specify/memory/constitution.md`). Registro conforme al Principio III:
> nada de lo aquí listado se corrige en esta fase. Fecha: 2026-11-17.
> Método: lectura estática de código; no se ejecutó el sistema ni se
> ejecutó `npm audit`; los avisos de seguridad de dependencias se citan
> como avisos públicos conocidos asociados a las versiones detectadas y
> quedan **pendientes de verificación** (marcados). Complementa a
> `mapa-sistema.md` y `flujo-aplicacion.md`.

Criterio de orden: impacto de negocio × probabilidad, de mayor a menor.

| ID | Descripción | Evidencia | Impacto de negocio | Probabilidad |
|----|-------------|-----------|--------------------|--------------|
| R1 | **Comprador con contraseña errónea pierde el dinero**: el rechazo de contraseña es inalcanzable desde la UI (modal ligado a un flag que nunca se activa), la recuperación de fondos exige que NO se haya enviado contraseña, y el vendedor puede retirar a los 5 minutos sin autorización del comprador. Con una clave mal copiada, el comprador no recibe el dataset ni puede recuperar el importe. | Buyer.js:362-365 (modal `show={this.state.invalid}`, `invalid` solo a false en Buyer.js:32, 175); Marketplace.sol:310 (`require(passwordSentbyDataOwner == false)` en recovery); Marketplace.sol:288-292 (retiro del vendedor por mero paso del plazo); flujo-aplicacion.md 5.2-5.3 | Pérdida directa de fondos de clientes y quiebra de la promesa central del marketplace. | Alta |
| R2 | **Datasets retirados siguen comprables "gratis" y sin entrega**: `removeDataset` borra `datasetById[id]` pero no limpia el índice Firebase; `purchaseDataset` no comprueba que el dataset siga registrado y su único chequeo de precio es `msg.value >= 0` sobre el struct borrado. El comprador paga según el índice, recibe el sobrante de vuelta (saldo 0) y nunca recibe contraseña. | Marketplace.sol:356-389 (borrado, 385 `delete datasetById`); Marketplace.sol:236 (`require(msg.value >= datasetById[id].price)` sin verificar registro vigente); Marketplace.sol:239-243 (reembolso del sobrante); Forms.js:185 (índice nunca se depura); MyDatasets.js:80-87 | Compras fantasma que dañan la confianza del comprador y ensucian el historial on-chain. | Media |
| R3 | **Credenciales de despliegue en el repositorio**: `secret.js` (mnemónico de cartera) está versionado en git y `truffle.js` lo requiere; además el ID de proyecto de Infura está publicado en el propio `truffle.js`. Quien clone el repositorio posee las credenciales. | secret.js en raíz (contenido no leído por política); truffle.js:1 (`require('./secret.js')`); truffle.js:23 (ID de Infura en claro; redactado el 2026-12-07); mapa-sistema 5.2.20 | Compromiso total de las carteras de despliegue del negocio. | Media |
| R4 | **Sin red de seguridad de tests**: los tests de contratos están íntegramente comentados y desactualizados (firma antigua, periodo de 10 s), y el test de humo del cliente renderiza `App` fuera del router. Cualquier evolución del contrato o del cliente se hace a ciegas. | test/TestMarketplace.js:8-707 (comentado); test/TestMarketplace.js:337 (10 s vs Marketplace.sol:35); App.test.js:5-8; anomalías A-03/A-04 del mapa-sistema | Errores no detectados llegan a producción en el componente que custodia el dinero. | Alta |
| R5 | **Publicación a medias sin transacción distribuida**: el registro del dataset toca dos sistemas sin atomicidad — contrato (on-chain) y Firebase (índice). Si `registerDataset` tiene éxito y el POST a Firebase falla, el dataset existe pero nadie puede encontrarlo; si el POST llega y la TX falla, el índice ofrece un dataset inexistente. No hay tratamiento de error ni reintento. | Forms.js:182-191 (`registerDataset` y luego `axios.post(".json")` sin catch ni verificación); Marketplace.sol:174-188; axios-orders.js:3-5 | Inventario inconsistente: datasets invisibles u ofrecidos en falso. | Media |
| R6 | **El pago se decide con metadatos no verificados**: el comprador envía `purchaseDataset(id, owner, value)` usando id, dirección y precio tal cual los devuelve el índice Firebase, que no está autenticado ni firmado; un índice manipulado o desincronizado redirige el pago a otro propietario o a otro dataset. El contrato solo valida `msg.value >= price` del dataset referenciado. | GenomicsForm.js:232-235 y DicomForm.js:232 (`res.id`, `res.Address`, `res.Price` sin verificar); Marketplace.sol:236; axios-orders.js:3-5 (baseURL público); flujo-aplicacion.md 7.3 | Pago por el dataset equivocado o a un propietario suplantado; base de la reputación del mercado. | Media |
| R7 | **Dependencias obsoletas con avisos públicos conocidos** (pendiente de verificación con `npm audit`): axios `^0.18.0` (avisos SSRF/ReDoS conocidos en <0.21.1), web3 `1.0.0-beta.35` (beta), node-sass `^4.12.0` (obsoleto, falla en Node moderno), React 16.8 / CRA 3.0.1 / react-router 5 sin soporte, ethereumjs-tx `^1.3.7`. Todo ello corre en el navegador donde el usuario introduce claves. | client/package.json:7, 14-19, 24; package.json:18-19 (raíz); mapa-sistema sección 4 | Superficie de ataque y rotura de builds en el cliente que maneja claves y pagos. | Media |
| R8 | **Precio del dataset sin validación alguna**: `updateDatasetPrice` acepta 0, negativos o basura (sin comparación previa), y `BigNumber(10^18 * Price)` con precio vacío produce NaN. Un precio a 0 permite compras con reembolso total; NaN revierte publicaciones sin mensaje para el vendedor. | Marketplace.sol:275-282 (sin require de precio); MyDatasets.js:67-78; Forms.js:180; Marketplace.sol:236 (única comparación es en la compra) | Venta involuntaria por precio nulo y publicaciones que fallan en silencio. | Media |
| R9 | **Carrera de índices en la lista de solicitudes (admin)**: la aprobación envía un `index` calculado en el cliente sobre una copia local que se muta incondicionalmente (incluso sin selección, con `index: null`); el contrato borra por índice con el patrón mover-último. Con dos admins conectados o lista desincronizada, el índice apunta a otra solicitud: se aprueba o rechaza a la persona equivocada. | Admin.js:87-99 (envío con índice local + mutación incondicional 94-99); Admin.js:13 (`index: null`); Marketplace.sol:129-141 (borrado por índice); flujo-aplicacion.md 4.3 | Alta/baja de vendedores equivocados: quién puede vender en el mercado. | Media |
| R10 | **Cuenta atrás casera con tiempos obsoletos**: los plazos se calculan en el cliente restando valores leídos del contrato en momentos distintos (el `time` se lee una sola vez al montar); al vencer el plazo la resta es negativa y la UI muestra minutos negativos o NaN; además hay una variante comentada en horas. | Buyer.js:54-55 (lectura única), Buyer.js:390 (`parseInt(((checkpoint - time) + period)/60)`); MyDeals.js:44, 63-65, 219-220; Marketplace.sol:541-546 | Información de plazos engañosa para decisiones de dinero (recuperar o autorizar). | Alta |
| R11 | **Subida de fichero sin temporizadores ni manejo de fallos**: si `ipfs.addReadableStream` falla (solo console.log) el flag `upload` nunca se activa y el `setInterval` de reanudación gira indefinidamente; igual con `finished` en el cierre. La UI queda colgada sin error para el vendedor. | Forms.js:442-447 (error solo consola), Forms.js:470-479 (interval de 2500 ms), Forms.js:484-500 (interval de 5000 ms); flujo-aplicacion.md 6.1.3 | Publicación colgada sin diagnóstico: soporte manual y datasets que nunca salen a la venta. | Media |
| R12 | **server.js no arranca por dependencia ausente**: requiere `ipfs-cluster-api`, que no está en package.json (anomalía A-02); cualquier intento de `npm start` raíz falla al cargar el módulo. | server.js:5; package.json:13-26 (ausente); mapa-sistema 5.2.12 | Un componente del backend es inoperativo tal cual está instalado. | Alta |
| R13 | **Claves simétricas gestionadas a mano y expuestas en pantalla**: tras publicar, la clave AES y la IV se muestran en texto plano para copiarlas, y se reintroducen a mano en MyDeals; un error de copia activa el escenario R1 y una pérdida deja el dataset irrecuperable. | Forms.js:578-589 (clave e IV en claro); MyDeals.js:198-214 (reintroducción manual); MyDeals.js:127-152; mapa-sistema 5.2.16 | Fugas o pérdidas de la llave de datos biométricos sensibles. | Media |
| R14 | **Dependencia transitiva importada directamente**: `Forms.js` importa `@cubbit/web-file-stream`, que solo existe como dependencia de `@cubbit/enigma` (no está declarada); cualquier cambio de árbol de dependencias rompe el flujo completo de publicación. | Forms.js:15; client/package-lock.json:919-923; client/package.json:5-25 (no declarada); mapa-sistema 5.2.17 | El flujo que crea el inventario del mercado depende de un efecto colateral de npm. | Media |
| R15 | **El mismo dataset puede registrarse por dos propietarios**: la unicidad del id solo se comprueba por propietario (`dataOwner[msg.sender][id]`), no globalmente; un segundo vendedor puede registrar el mismo CID, sobrescribiendo `datasetById[id].price` del primero y duplicando la entrada en `registeredDatasetsId`. | Marketplace.sol:174-188 (único require en 178 es por-proprietario); Marketplace.sol:184-185 (sobrescritura de precio); Marketplace.sol:15-16 (arrays de registro) | Colisiones de catálogo y confusión de precios sobre el mismo bien. | Media |
| R16 | **La promesa pública no coincide con la arquitectura**: la home proclama una "red completamente descentralizada peer-to-peer" mientras el buscador depende de un índice central (Firebase), el propietario cobra 5 % y puede pausar o destruir el contrato. | Home.js:42-44; axios-orders.js:3-5; Marketplace.sol:295-297 (comisión), Marketplace.sol:3-5 (Ownable/Destructible/Pausable) | Riesgo reputacional y de expectativas frente a clientes y reguladores. | Baja |
| R17 | **El propietario puede drenar todo el escrow**: Marketplace hereda Destructible, cuyas funciones `destroy`/`destroyAndSend` envían el balance completo del contrato a una dirección arbitraria del propietario, con todo el dinero de compradores pendiente de entrega. | Marketplace.sol:4 (import) y 7 (herencia); Destructible.sol:18-24 (`selfdestruct(owner)` / `selfdestruct(_recipient)`); Marketplace.sol:232-273 (ETH en custodia) | Pérdida catastrófica de fondos de terceros bajo una sola clave. | Baja |
| R18 | **La clave pública ECIES no es rotable**: `registerPublicKey` solo procede si `publicKeyStatus[msg.sender] == false`; si el comprador pierde o compromete su clave privada ECIES, nadie puede volver a registrar una nueva y los datasets quedan irrecuperables para él. | Marketplace.sol:391-400 (require en 395); Marketplace.sol:33-34 (mappings) | Datos pagados e irrecuperables ante la pérdida de una clave de navegador. | Baja |
| R19 | **Dependencias muertas que amplían superficie y peso**: jquery declarado sin uso detectado en cliente; en raíz, aes-wasm, stream-buffers, interface-ipfs-core y web-streams-polyfill sin import vivo; zeppelin vendido con ~40 contratos de los que se usan 3. | client/package.json:14 (jquery); package.json:13-26 (raíz); mapa-sistema 5.1.8 y 5.1.10 | Mantenimiento y auditoría más caros; superficie de ataque innecesaria. | Baja |
| R20 | **node_modules y builds rastreados en git**: el snapshot incluye client/node_modules (~54 000 ficheros), node_modules raíz y client/build. | mapa-sistema 5.2.18; git (snapshot bbc383e4) | Auditorías y revisiones degradadas; riesgo de ingestión de código no revisado. | Baja |
| R21 | **Compilador y librería base sin soporte**: Solidity 0.4.24 (EOL) y zeppelin vendido a mano sin versión declarada (pragma 0.4.11 en Destructible); los parches de seguridad posteriores de solc y de OpenZeppelin no son aplicables sin trabajo. | Marketplace.sol:1; Migrations.sol:1; Destructible.sol:1 (`pragma ^0.4.11`); installed_contracts/zeppelin (sin versión) | Vulnerabilidades conocidas del ecosistema sin vía de parche. | Baja |
| R22 | **Ventana teórica de reentrada en la compra**: `purchaseDataset` devuelve el sobrante con `transfer` ANTES de registrar el estado de la transacción (patrón checks-effects-interactions invertido); la baja gas del `transfer` hace improbable su explotación, pero el orden es contrario a la práctica asentada. | Marketplace.sol:239-243 (transfer del sobrante) vs 246-250 (registro posterior del estado) | Riesgo de fondos en un contrato que custodia el dinero del mercado. | Baja |
| R23 | **Los comentarios y mensajes prometen otro comportamiento**: tests comentados asumen 10 s de espera; la UI promete "up to 5 days"; el contrato fija 5 minutos; el endpoint de demo responde un json de prueba con logs sin relación con su propósito declarado de anclar CIDs. | test/TestMarketplace.js:337; GenomicsForm.js:244-245; Marketplace.sol:35; server.js:18-29; anomalías A-04/A-05 | Cualquiera que documente, audite u opere con los mensajes obtendrá plazos y conductas falsas. | Alta |

## Notas de alcance

- **Actualización 2026-11-18** (acta `entrevista-negocio.md`): efecto de
  la entrevista sobre este registro, sin nuevas entradas (las revelaciones
  del negocio no generan riesgos no registrados; sí cambian el contexto de
  los existentes):
  - **R1/R23**: la política de plazos de negocio es 5 días en ambos
    relojes (acta P1/P1b) y la de disputas, validación con dinero
    congelado hasta veredicto (acta P2); los «plazos falsos» que documentan
    R1 y R23 ahora tienen la cifra correcta identificada (la del Tutorial
    «4 days» y el contrato «5 minutes» son las desviaciones).
  - **R2/R5**: los tratamientos retroactivos quedan sin objeto: «todos los
    datos se han perdido y no tenían valor» (acta P25, RI).
  - **R3**: aplazado por decisión del negocio al camino a producción
    (acta P3, RS) pero VIVO: el material sigue versionado y expuesto.
  - **R13**: reforzado con requisito de negocio nuevo: las claves solo
    deben ser accesibles por el vendedor, para nadie más (acta P14, RG).
  - **R17**: decisión de mitigación confirmada: la capacidad
    destroy/destroyAndSend SE RETIRA (acta P12, RS); el interruptor de
    emergencia (pausa sin vaciado) se conserva (acta P11, RG).
  - **R15**: mitigación de facto declarada: la seed, cumpliendo su
    función de variar el identificador (acta P16, RT), reduce el choque
    de identificadores a caso casi teórico; la regla de unicidad global
    se confirma (acta P8, RC).

- **Actualización 2026-12-07** (cierre de la Fase 11/12): los ficheros
  `secret.js` y `truffle.js` se retiraron del árbol en la Fase 11
  (`specs/022-gobernanza-corte-cierre/`). El negocio (titular, 2026-12-07)
  declara que **ya no dispone del proyecto de Infura**, por lo que el ID
  publicado deja de ser una credencial activa; el ID literal se **redacta** en
  este registro y en A-05. El material sensible (ID y mnemónico de `secret.js`)
  solo permanece en el historial git, no en `HEAD`; la rotación/valor de la
  cartera del `secret.js` es una cuestión de negocio independiente.

- No se ejecutó `npm audit` ni se accedió a la red: los avisos de R7 y R21
  se basan en las versiones declaradas (evidencia de ficheros) y en
  conocimiento público de avisos asociados a esas versiones; su
  verificación concreta queda como tarea pendiente del módulo de riesgos.
- El contenido de `secret.js` no fue leído ni será transcrito (política de
  secretos de AGENTS.md y constitución).
- No se propone ninguna solución (Principio III): este registro alimenta
  decisiones de un módulo posterior.
