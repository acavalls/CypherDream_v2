# Quickstart — validación de Tiempos y plazos (Fase 2, S-08)

> Guía de validación de la fase. Referencia al modelo en `data-model.md` y a
> las decisiones en `research.md`. Comandos desde la raíz del repositorio
> salvo que se indique otra cosa.

## 1. Requisitos

- Node 20 y dependencias ya instaladas (raíz, `blockchain/`, `client-v2/`).
- Sin Docker ni cadena externa: el árbitro corre sobre EVM in-process.

## 2. Árbitro de caracterización

```bash
npm test          # = node test/caracterizacion/run.js
```

**Esperado**: 235/235 en verde. Los tests de frontera de `c01`/`c05`/`c06`
congelan el comportamiento DESTINO (5 días e inclusivo) y el master on-chain
está regenerado con P1/P11 citadas.

Comprobar que el legado no cambió:

```bash
git diff --stat main...HEAD -- client/ contracts/ migrations/ server.js \
  secret.js truffle.js installed_contracts/ build/
```

**Esperado**: salida vacía (SC-002).

## 3. Contrato: compilar y desplegar en local

```bash
cd blockchain
npm run compile
npx hardhat node --port 8545        # terminal 1
npx hardhat run scripts/deploy.ts --network localhost   # terminal 2
```

Comprobar el periodo (con la dirección impresa):

```bash
# getWithdrawalPeriod() debe devolver 432000
```

**Esperado**: 432 000 s (5 días), no 300 (SC-003).

## 4. Cliente nuevo: cuenta atrás

```bash
cd client-v2
cat > .env.local <<EOF
VITE_CONTRACT_ADDRESS=0x<DIRECCIÓN_DEL_DESPLIEGUE>
VITE_CHAIN_ID=31337
EOF
npm run dev        # http://localhost:5173
npm test           # Vitest
```

**Esperado**:

- `Profile` muestra la tarjeta de cuenta atrás de 5 días y el número avanza
  en vivo (A-16).
- Los tests Vitest cubren: frontera inclusiva, tick vivo, estado vacío
  (`checkpoint = 0`) y formato días/horas/minutos/segundos (SC-004/SC-005).

## 5. Frontera on-chain (manual o guion)

Con timestamps controlados, para entrega/compra en `T`:

| Instante | Retirada (puerta 2) | Recuperación |
|---|---|---|
| `T + 431 999` | revierte | revierte |
| `T + 432 000` | **prospera** (inclusiva) | **prospera** (inclusiva) |
| `T + 432 001` | prospera | prospera |

Puerta 1: `allowWithdrawal` permite retirar sin esperar (RN-29, sin cambio).

## 6. Criterio de cierre de la fase

- Árbitro 235/235 (SC-001).
- Diff del legado vacío (SC-002).
- Despliegue local con periodo 432 000 (SC-003).
- Cuenta atrás viva y estado vacío en `client-v2/` (SC-004/SC-005).
- Acta de revisión de cumplimiento constitucional documentada.

## 7. Registro de validación (2026-12-05)

| Comprobación | Resultado | Evidencia |
|---|---|---|
| Árbitro de caracterización | **235/235**, 0 fallos | `node test/caracterizacion/run.js` |
| Contrato compila | ok (Solidity 0.8.24, constantinople) | `npm run compile` en `blockchain/` |
| Despliegue local | ok; desplegador admin+owner | `npm run deploy` (0x5FbDB2…0aa3) |
| Periodo on-chain | 432 000 s (5 días) | `c01-roles` «CONGELA comportamiento DESTINO (P1/P1b)» |
| Frontera inclusiva | exacto prospera; −1 s revierte | `c05-retiro` / `c06-recuperacion` |
| Master on-chain | regenerado 2026-12-05 | `master-contrato/` |
| Vitest client-v2 | **29/29** en verde | `npm test` en `client-v2/` |
| Type-check client-v2 | limpio | `npx tsc -b` |
| Legado intacto | diff vacío | `git diff --stat main...HEAD -- client/ contracts/ …` |

La cuenta atrás del cliente nuevo se valida con Vitest (frontera, tick,
estado vacío y formato); la tarjeta de `Profile` la muestra en modo lectura
hasta que S-03/S-05 cableen los deals reales.
