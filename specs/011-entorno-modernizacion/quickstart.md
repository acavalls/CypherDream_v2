# Quickstart — Entorno de modernización (Fase 0)

Guía de validación de la salida de la Fase 0. Si los pasos de este
fichero funcionan tal cual, la fase está cumplida (criterios SC-001 a
SC-005 de la spec).

## Prerrequisitos

- Docker operativo (daemon arrancado). Verificado en el entorno de
  trabajo: Docker 26.1.1, Compose v2.27.0.
- Node 20 (v20.12.2) con npm/npx.
- Un checkout de la rama `011-entorno-modernizacion`.

## 1. Levantar el entorno de demo (SC-001)

```bash
docker compose up -d
```

Esperado: tres servicios operativos.

| Servicio | Comprobación |
|---|---|
| PostgreSQL (índice) | `docker compose exec postgres pg_isready` → «accepting connections» |
| Kubo (nodo IPFS) | `curl -X POST http://127.0.0.1:5001/api/v0/id` responde con el ID del nodo (la API de Kubo exige POST; un GET devuelve 405) |
| IPFS Cluster | `curl http://127.0.0.1:9094/id` responde con el ID del peer |

Persistencia (FR-003): `docker compose down` y `docker compose up -d`
no pierde los datos (volúmenes).

Si Docker no está arrancado o un puerto histórico (5001/9094) está
ocupado, el fallo se informa por servicio con mensaje claro (edge cases
de la spec). Mensajes observados (verificados el 2026-12-02):

- **Puerto ocupado** (arranque limpio con algo escuchando en 9094):
  `Error response from daemon: ... Error starting userland proxy: listen
  tcp4 0.0.0.0:9094: bind: address already in use` — nombra el servicio
  afectado (`cd2-ipfs-cluster`). Al liberar el puerto, `docker compose
  up -d` recupera el servicio sin intervención adicional.
- **Daemon de Docker parado**: `Cannot connect to the Docker daemon at
  unix:///var/run/docker.sock. Is the docker daemon running?` — arrancar
  el daemon (Docker Desktop / `systemctl start docker`) y reintentar.

Persistencia verificada (2026-12-02): una tabla de PostgreSQL, un
contenido añadido a Kubo (leído por su CID tras el reinicio) y un pin
del cluster sobreviven a `docker compose down` + `docker compose up -d`.

## 2. Compilar y desplegar el contrato portado (SC-002)

```bash
cd blockchain
npm install
npm run compile     # o npx hardhat compile
npm run deploy      # o npx hardhat run scripts/deploy.ts
```

Esperado:

- La compilación del Marketplace portado a Solidity 0.8 termina sin
  errores (checklist de portado resuelto: decisiones §3).
- El despliegue en Hardhat Network imprime la dirección del contrato.
- Consultando los roles del desplegador: es admin y propietario desde el
  minuto cero (equivalente a RN-01; test c01-roles).

## 3. Ejecutar la batería de caracterización (SC-003)

```bash
node test/caracterizacion/run.js
```

Esperado: **235/235 en verde**, con una excepción prevista y autorizada:
el golden master on-chain (`master-contrato/`) puede requerir
regeneración por valores de gas del compilador nuevo. Si procede, la
regeneración se hace EN EL MISMO COMMIT citando la decisión
(decisiones-de-diseno-stack.md §3) y el resultado vuelve a quedar en
verde. El corredor nativo y el resto de tests no se modifican.

## 4. Levantar el cliente nuevo (SC-004)

```bash
cd client-v2
npm install
npm run dev
```

Esperado: el shell con el aspecto nuevo (Tailwind/shadcn) navegable en
las cuatro rutas equivalentes al cliente actual:

| Ruta | Pantalla |
|---|---|
| `/` | Home |
| `/tutorial` | Tutorial |
| `/marketplace` | Marketplace (shell de formularios, sin negocio) |
| `/profile` | Profile (shell, sin roles todavía) |

Sin errores en consola al navegar entre ellas. El cliente nuevo no
necesita los servicios del entorno para renderizar el shell (FR-008).

## 5. Verificar que el legacy está intacto (SC-005)

```bash
git diff --stat main...HEAD -- client/ contracts/ migrations/ server.js secret.js truffle.js installed_contracts/
```

Esperado: salida vacía (cero ficheros legacy modificados).
