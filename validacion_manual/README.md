# validacion_manual — historial de validaciones de la modernización

> Registro operativo de las validaciones manuales y semiautomáticas que
> acompañan a la modernización, una subcarpeta por spec de dominio. Las
> demos de cierre de fase conservan su acta en `specs/0XX-…/`; esta
> carpeta guarda los instrumentos reutilizables (guiones, pruebas de UI
> con direcciones) y deja constancia de cada ejecución.

## Convención

- `NNN-nombre-spec/` — una carpeta por spec de dominio (specs 001-010),
  con el nombre de la spec inversa.
  - `onchain-validation.cjs` (si aplica): guion de humo on-chain.
    Despliegue fresco o contrato indicado por argumento; nunca toca el
    contrato de la demo.
  - `pruebas-ui.md`: documento de pruebas manuales en la UI, con
    entorno, cuentas (direcciones y claves de prueba públicas), casos y
    **registro de ejecuciones** (su §7).
- Cada ejecución se anota en el §7 de su `pruebas-ui.md` y en el índice
  de abajo, con fecha, quién, alcance y resultado.
- La batería de caracterización (árbitro, `npm test`, 235 tests) es
  automática y no se registra aquí; se exige en verde antes de dar
  cualquier fase o módulo por cerrado.

## Índice de validaciones

| Fecha | Spec | Validación | Resultado |
|---|---|---|---|
| 2026-12-03 | 001-acceso-roles-personal | Humo on-chain (9 chequeos, despliegue fresco) | 9/9 ok |
| 2026-12-03 | 001-acceso-roles-personal | UI manual MetaMask: conexión con #1 y flujo comprador→vendedor (T5 parcial) | ok |
| 2026-12-05 | 008-tiempos-plazos (013) | On-chain 8/8 + UI manual T1-T4/T6 (T4 con centinela) | ok |
| 2026-12-05 | 014-catalogo-publicacion-precio | On-chain 14/14 (Hardhat 8547) + API 10/10 (PostgreSQL 16) | on-chain/API ok |
| 2026-12-05 | 014-catalogo-publicacion-precio | UI manual T1-T9 (MetaMask, nodo 8546 y API 3002) | ok; A-51 (badge `Failed` del outbox) |
| 2026-12-05 | 015-compra-custodia-pago | On-chain 13/13 (Hardhat 8547) + API 5/5 (PostgreSQL 16) | on-chain/API ok |
| 2026-12-06 | 015-compra-custodia-pago | UI manual T1-T7 (MetaMask, nodo 8546 y API 3002) | ok (T6/T7 verificados on-chain) |
| 2026-12-06 | 016-cobro-comisiones-cierre | On-chain 48/48 (Hardhat 8547): A-10, A-44, A-45, dos puertas, cierre, fees y recuperación | ok |
| 2026-12-06 | 016-cobro-comisiones-cierre | UI manual T1-T6 (MetaMask, nodo 8545) | ok (estados, cobros, fees e importes verificados on-chain) |
| 2026-12-06 | 017-dataset-cifrado-receta | UI manual T1-T9 (Kubo+Cluster+PostgreSQL; escala con 2 GB dentro de «hasta 5 GB») | ok; A-53 y A-54 |
| 2026-12-06 | 018-entrega-claves-recuperacion | UI manual T4-T5 (Kubo+Cluster+PostgreSQL; compra de #5, descarga de 5 MiB, cobro y descarga con venta cerrada) | ok; A-56 (pubkey sin `chainId`) corregido |
| 2026-12-06 | 018-entrega-claves-recuperacion | UI manual T2 (autorización del cobro y puerta temprana) | ok; A-57 («Collecting…» compartido) corregido |
| 2026-12-06 | 018-entrega-claves-recuperacion | UI manual T3 (recuperación al vencer el plazo) | ok; 100 % devuelto y compra deshecha |
| 2026-12-06 | 018-entrega-claves-recuperacion | UI manual T7 (Service Worker registrado con scope `/`) | ok |
| 2026-12-06 | 018-entrega-claves-recuperacion | UI manual T8 (descarga de 2 GB con memoria acotada) | ok; 72 partes, SHA-256 idéntico al original, heap acotado |
| 2026-12-06 | 018-entrega-claves-recuperacion | Kit de validación (T1-T8; descarga de 2 GB con memoria acotada) | T1(paso 4)/T2/T3/T4/T5/T7/T8 ejecutados; T6 omitido (decisión del operador; fallback cubierto por tests); T1 paso 4 y T6 cubiertos por tests |
| 2026-12-06 | 019-busqueda-indice-catalogo | Validación automática (API 23/23, cliente 338/338, `build` y árbitro 235/235) | ok |
| 2026-12-07 | 019-busqueda-indice-catalogo | UI manual T1-T11 (navegación, total/parcial, convergencia, igualdad, paginación, solo activos, una lectura, UI única) | 11/11 ok |
| 2026-12-07 | 020-emergencia-ciclo-vida | Validación automática (árbitro 235/235, Hardhat 39/39, cliente 364/364, `build`) | ok |
| 2026-12-07 | 020-emergencia-ciclo-vida | UI manual T1-T10 (MetaMask, cadena local; T9 por RPC y T10 con RPC caído revertido) | 10/10 ok |
| 2026-12-07 | 023-deuda-cliente-nuevo | UI manual MetaMask (A-50..A-53) confirmada por el operador | ok |
