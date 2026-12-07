# Validación manual — S-09 Emergencia y ciclo de vida

Kit de validación de la fase 9 (S-09). Referencias: `spec.md`, `plan.md`,
`quickstart.md`, `contracts/emergency-interface.md` y `data-model.md` en
`specs/020-emergencia-ciclo-vida/`.

## 0. Estado de la validación

- **Automatizada**: ejecutada y en verde el 2026-12-07 —árbitro 235/235,
  Hardhat 39/39 (S-09 14/14), cliente 364/364 y `build` limpio—. Detalle en
  `pruebas-ui.md` §7.
- **UI manual en navegador (T1–T10)**: ejecutada el 2026-12-07 con MetaMask
  contra la cadena local — **10/10 ok** (T9 por RPC y T10 con RPC caído
  revertido); detalle en `pruebas-ui.md` §7.

## 1. Prerrequisitos

- Node.js 20+; dependencias instaladas en la raíz, `blockchain/` y `client-v2/`.
- Cadena local Hardhat (31337 / RPC `http://127.0.0.1:8545`).

## 2. Comandos

```bash
# Contrato: compilar y probar
cd blockchain && npm run compile && npm test

# Árbitro (raíz): 235/235
npm test

# Cadena local + despliegue
cd blockchain && npx hardhat node       # terminal A
cd blockchain && npm run deploy         # terminal B

# Cliente nuevo
cd client-v2 && npm run dev              # http://localhost:5173
```

Variables en `client-v2/.env.local`:

```bash
VITE_CONTRACT_ADDRESS=0x...             # salida de npm run deploy
VITE_CHAIN_ID=31337
VITE_RPC_URL=http://127.0.0.1:8545      # opcional; valor por defecto
```

> El aviso de pausa se lee con proveedor público, así que se ve también **sin
> wallet** conectada (FR-008).

## 3. Escenarios

Ver `pruebas-ui.md` (T1–T10) y `quickstart.md` §6.

## 4. Tests automatizados

```bash
npm test                         # árbitro: 235/235
cd blockchain && npm test        # Hardhat: 39/39 (pausa + retirada)
cd client-v2 && npm test         # Vitest: 364/364 (1 skipped)
cd client-v2 && npm run build    # tsc + Vite
```

## 5. No regresión del legado

```bash
git diff --stat -- client/ contracts/ installed_contracts/ migrations/ build/ server.js secret.js
git diff --check
git diff --stat -- test/caracterizacion/
```

Esperado: legado intacto; en `test/caracterizacion/` solo `c07` y el master
on-chain (P12).
