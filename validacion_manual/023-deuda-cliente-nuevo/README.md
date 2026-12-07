# Validación manual — Fase 12: deuda del cliente nuevo (A-50..A-54)

Kit de validación de la Fase 12 (spec 023). Referencias: `spec.md`, `plan.md` y
`tasks.md` en `specs/023-deuda-cliente-nuevo/`, y las entradas **A-50..A-54** de
`specs/000-reconocimiento/registro-de-anomalias.md`.

## 0. Estado de la validación

- **Automatizada**: ejecutada y en verde el 2026-12-07 —árbitro raíz
  **235/235**, `client-v2` **371 passed (1 skipped)** y `build` limpio—. Detalle
  en `pruebas-ui.md` §7.
- **UI manual (A-50..A-53)**: **ejecutada y confirmada por el operador** el
  2026-12-07 con MetaMask contra la cadena local — **ok**. Detalle en
  `pruebas-ui.md` §7 y en el índice de `validacion_manual/README.md`.

> Esta fase solo toca `client-v2/`. No cambia el contrato ni el árbitro
> (comportamiento congelado intacto, 235/235).

## 1. Prerrequisitos

- Node.js 20+; dependencias instaladas en la raíz, `blockchain/`, `catalog-api/`
  y `client-v2/`.
- Docker (PostgreSQL 16 + Kubo + IPFS Cluster del `docker-compose.yml`).
- MetaMask con al menos **dos cuentas** de la cadena local importadas.

## 2. Comandos

```bash
# Contrato compilado y cadena local
cd blockchain && npm run compile
cd blockchain && npx hardhat node          # terminal A (31337, 127.0.0.1:8545)
cd blockchain && npm run deploy            # terminal B

# Servicios de demo: PostgreSQL + Kubo + Cluster
docker compose up -d postgres kubo ipfs-cluster

# Índice del catálogo (S-02)
cd catalog-api && npm run migrate
cd catalog-api && npm start                # 127.0.0.1:3002

# Cliente nuevo
cd client-v2 && npm run dev                 # http://localhost:5173
```

Variables en `client-v2/.env.local`:

```bash
VITE_CONTRACT_ADDRESS=0x...                # salida de npm run deploy
VITE_CHAIN_ID=31337
VITE_RPC_URL=http://127.0.0.1:8545         # opcional; valor por defecto
```

El proxy `/catalog-api` → `3002` y `/kubo` → Kubo ya están en
`client-v2/vite.config.ts`.

## 3. Escenarios

Ver `pruebas-ui.md` (T1–T13), agrupados por hallazgo: A-50 (T1–T4), A-51
(T5–T7), A-52 (T8–T10), A-53 (T11–T13). A-54 no tiene caso manual: es un
artefacto del proxy de desarrollo, documentado sin cambio de código.

## 4. Tests automatizados

```bash
npm test                                   # árbitro: 235/235
cd client-v2 && npm test                   # Vitest: 371 passed, 1 skipped
cd client-v2 && npm run build              # tsc + vite
```

## 5. No regresión

```bash
git diff --stat -- client/ contracts/ installed_contracts/ migrations/ build/ server.js secret.js
git diff --check
git diff --stat -- test/caracterizacion/
```

Esperado: legado intacto y `test/caracterizacion/` sin cambios en esta fase.
