# Quickstart: Emergencia y ciclo de vida (S-09)

**Fecha**: 2026-12-07 · **Spec**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md)

Guía de validación de extremo a extremo. La interfaz e invariantes del dominio
están en [contracts/emergency-interface.md](./contracts/emergency-interface.md) y
el estado modelado en [data-model.md](./data-model.md); aquí solo se describe cómo
ejecutar y qué esperar.

## 1. Prerrequisitos

- Node.js 20+ y npm.
- Dependencias instaladas: `npm install` en la raíz, en `blockchain/` y en
  `client-v2/` (si no lo están ya).
- No se necesitan dependencias nuevas (Principio IV).

## 2. Compilar y probar el contrato portado

El cambio de P12 (quitar `Destructible`) modifica el bytecode, así que hay que
recompilar **antes** de correr el árbitro (que despliega el artefacto portado).

```bash
cd blockchain
npm run compile     # regenera artifacts/.../Marketplace.json
npm test            # Hardhat: incluye test/emergencia.test.ts
```

Resultado esperado: `pause`/`unpause`/`paused` presentes y funcionando; `destroy`
y `destroyAndSend` ausentes del artefacto; pausa congela mutaciones y conserva
lecturas y balance.

## 3. Regenerar el golden master on-chain (autorizado por P12)

Quitar la herencia cambia el **gas de despliegue** que congela el master, por lo
que se regenera **una vez** citando P12 (solo decisión documentada, ver
`test/caracterizacion/contrato/LEEME.md`). Esto ya forma parte de la
implementación del módulo; si se recompiló el contrato, conviene repetirlo:

```bash
node test/caracterizacion/contrato/master-contrato/generar.js
```

La fecha de congelación pasa a `2026-12-07` (`escenario.js` y aserción de
`master-contrato.test.js`). El flujo del escenario no invoca `destroy`, así que
solo cambia el gas, no el comportamiento.

## 4. Correr el árbitro

```bash
npm test            # raíz: node test/caracterizacion/run.js
```

Resultado esperado: **235/235**. `c07-emergencia` sigue con **8** casos: 5 de
pausa intactos y 3 antiguos de destrucción sustituidos por pruebas de retirada.
Ningún otro test congelado cambia.

## 5. Desplegar en la cadena local y arrancar el cliente

```bash
# Terminal A: nodo Hardhat local (chainId 31337, RPC 127.0.0.1:8545)
cd blockchain && npx hardhat node

# Terminal B: desplegar el contrato nuevo
cd blockchain && npm run deploy
```

En `client-v2/.env.local` fija la dirección desplegada y, opcionalmente, el RPC
del proveedor de solo lectura (por defecto `http://127.0.0.1:8545`):

```bash
VITE_CONTRACT_ADDRESS=0x...        # salida de npm run deploy
VITE_CHAIN_ID=31337
VITE_RPC_URL=http://127.0.0.1:8545 # opcional; valor por defecto
```

```bash
cd client-v2 && npm run dev         # http://localhost:5173
```

> El aviso de pausa se lee con proveedor público, así que se ve también **sin
> wallet** conectada.

## 6. Escenarios de validación manual

| # | Acción | Resultado esperado |
|---|---|---|
| T1 | Con la cuenta propietaria (deployer), abrir `/profile` | Tarjeta "Emergency" visible con estado y botón **Pause** (aunque no sea admin) |
| T2 | Conectar una cuenta que no es propietario y abrir `/profile` | Tarjeta "Emergency" **no** visible |
| T3 | Pulsar **Pause** como propietario | La pausa prospera; aparece el aviso global "Market paused" |
| T4 | Navegar por varias páginas en pausa | El aviso persiste en todas; las lecturas (catálogo, detalle, precios) siguen vivas |
| T5 | Intentar publicar/comprar/entregar/retirar en pausa | Acciones deshabilitadas o advertidas; ninguna mutación se percibe como éxito |
| T6 | Refrescar sin wallet (solo lectura) en pausa | El aviso global sigue viéndose |
| T7 | Pulsar **Unpause** como propietario | El aviso desaparece y las acciones vuelven a estar disponibles |
| T8 | Inspeccionar el ABI del cliente (`marketplace-abi.json`) | `pause`/`paused`/`unpause` presentes; `destroy`/`destroyAndSend` ausentes |
| T9 | Intentar `destroy`/`destroyAndSend` contra el contrato (p. ej. consola) | Revierte: los selectores no existen; el balance permanece |
| T10 | Si falla la lectura de `paused()` (RPC caído) | Estado "unknown": no se afirma que el mercado esté activo y las mutaciones quedan advertidas |

Anotar resultados en `validacion_manual/020-emergencia-ciclo-vida/`.

## 7. Tests automatizados

```bash
# Árbitro (raíz): debe seguir 235/235
npm test

# Contrato portado (Hardhat, TS)
cd blockchain && npm test

# Cliente nuevo (Vitest)
cd client-v2 && npm test

# Typecheck/build del cliente
cd client-v2 && npm run build
```

Resultado esperado:

- Árbitro **235/235**; `c07` = 8; master on-chain regenerado con P12.
- Hardhat: pausa (mutaciones revierten, lecturas vivas, custodia intacta,
  `unpause` repara), solo `owner` pausa/reanuda y retirada de destrucción.
- Cliente: `usePaused` (TanStack Query), aviso global, deshabilitado/advertencia
  de mutaciones y tarjeta "Emergency" visible solo para `roles.owner`.

## 8. Verificación de no regresión del legado

```bash
git diff --stat -- client/ contracts/ installed_contracts/ migrations/ build/ server.js secret.js
git diff --check
```

Esperado: sin cambios en el legado y sin errores de whitespace. Los únicos
cambios en tests congelados son los 3 casos de destrucción de `c07` y el master
on-chain, ambos amparados por P12 (citada en el commit).

## 9. Criterios de cierre

- `npm test` (raíz) **235/235**.
- `blockchain` `npm test` en verde y artefacto recompilado.
- `client-v2` Vitest en verde y `npm run build` (tsc + vite) limpio.
- Escenarios T1–T10 verificados y anotados en
  `validacion_manual/020-emergencia-ciclo-vida/`.
- Revisión de cumplimiento constitucional documentada (P11/P12; Principios I–V).
