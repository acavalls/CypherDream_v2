# Vendor: bs58, base-x y safe-buffer

Copias literales de dependencias ya presentes en el repositorio, incluidas
aquí para que la red de caracterización no dependa de `client/node_modules`
(Fase 11, spec 022). No se añade ninguna dependencia nueva: son los mismos
códigos y versiones que ya se instalaban con el cliente legado.

| Paquete | Versión | Origen | Licencia |
|---------|---------|--------|----------|
| `bs58` | 4.0.1 | `client/node_modules/bs58` | MIT |
| `base-x` (dependencia de `bs58`) | 3.0.5 | `client/node_modules/base-x` | MIT |
| `safe-buffer` (dependencia de `base-x`) | 5.1.2 | `client/node_modules/safe-buffer` | MIT |

Se conservan los ficheros `LICENSE`/`LICENSE.md` originales de cada paquete.
El código no se modifica: `utilidades.js` lo carga con `require` para
reproducir el comportamiento de `client/` tal cual.

Al actualizar estas versiones debe revisarse la compatibilidad de la API de
`bs58` (v4 devuelve `Buffer`/`Uint8Array`; la v3 devuelve un array de bytes y
rompe `03-identificador-roundtrip.test.js`).
