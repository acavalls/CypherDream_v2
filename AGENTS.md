# AGENTS.md — Guía para agentes en CypherDream_v2

## Qué es este proyecto

CypherDream es "a biological data marketplace and a scientific services
platform" (README.md:1-2). Internamente el paquete se llama `newmarketplace`
(package.json:2). Es un marketplace de datos biológicos sobre Ethereum con
almacenamiento off-chain en IPFS. Tras la Fase 11 (corte, 2026-12-07) solo
existe la versión modernizada:

- **Contrato inteligente**: `blockchain/contracts/Marketplace.sol`
  (Solidity `^0.8.24`, OpenZeppelin 5: `Ownable` + `Pausable`; sin
  `Destructible` por P12). Gestiona registro de datasets, compra, entrega de
  IV/clave cifradas, retiradas con 5 % de comisión y plazos de negocio de 5
  días. Su artefacto compilado
  (`blockchain/artifacts/contracts/Marketplace.sol/Marketplace.json`) está
  versionado porque es la referencia del árbitro.
- **Cliente**: `client-v2/`, Vite + React 19 + TypeScript + Vitest +
  TanStack Query + Tailwind/shadcn. Consume el contrato por ABI vendada
  (`client-v2/src/lib/marketplace-abi.json`) y `VITE_CONTRACT_ADDRESS`.
- **Índice del catálogo**: `catalog-api/` (`node:http` + PostgreSQL; A-06).
- **Entorno de demo**: `docker-compose.yml` (Postgres + Kubo + IPFS Cluster,
  decisiones §4 y §6).

El árbol legado (`contracts/`, `installed_contracts/`, `migrations/`,
`build/`, `client/`, `server.js`, `truffle*.js`, `secret.js` y
`test/TestMarketplace.*`) se retiró en la Fase 11 por decisión del negocio
(titular, 2026-12-07). Solo permanece en el historial git.

## Constitución (obligatoria antes de cualquier trabajo)

Lee y respeta `.specify/memory/constitution.md`. La fase de documentación y
protección quedó CERRADA; estamos en fase de **modernización** (v2.2.0,
ratificada 2026-11-17, modificada 2026-12-03). Principios en vigor:

1. **El comportamiento actual es sagrado POR DEFECTO**: ningún cambio de
   comportamiento observable sin decisión de negocio registrada en
   `specs/000-reconocimiento/registro-de-anomalias.md` (o documento que lo
   sustituya), citando quién la tomó y cuándo (constitution.md:35-42).
2. **Los tests de caracterización son el árbitro**: la batería congelada
   (235 tests, `npm test` = `node test/caracterizacion/run.js`) es la única
   autoridad. Un test `CONGELA comportamiento actual:` en rojo sin decisión
   que lo ampare ⇒ revertir el cambio, nunca «ajustar el test»
   (constitution.md:44-52).
3. **Estrangulamiento antes que reescritura**: modernización por módulos
   (specs 001-010), un módulo activo cada vez; prohibido reescribir más de
   uno a la vez (constitution.md:54-59).
4. **Dependencias nuevas con justificación y aprobación**: permitidas, pero
   cada una debe justificarse en la spec del módulo y tener aprobación
   explícita antes de tocar los package.json y sus locks (constitution.md:61-66).
   Aprobadas en bloque en `specs/000-reconocimiento/decisiones-de-diseno-stack.md` §9.
5. **Idiomas — código en inglés y contenido en español** (constitution.md:68-78,
   v2.2.0, 2026-12-03): TODO lo que sea código en inglés (identificadores
   y textos de interfaz para el usuario); documentación y commits en
   español de España. El código existente (legado y tests congelados)
   se conserva tal cual.

Restricciones vigentes: evidencia obligatoria (fichero:línea, dato real o
testimonio del negocio) en toda afirmación (constitution.md:104-107); los
hallazgos se registran, no se corrigen, salvo dentro del módulo con
decisión registrada (constitution.md:108-111); el material sensible o legado
retirado en la Fase 11 (`secret.js`, `truffle*.js`, `migrations/`, `build/`,
`client/`, `server.js`) no se reintroduce sin decisión de negocio; sin
despliegues a redes nuevas (constitution.md:115-117).

Esta guía no sustituye a la constitución: si hay conflicto, gana la
constitución.

## Comandos

| Acción | Comando | Evidencia |
|--------|---------|-----------|
| Árbitro (tests de caracterización) | `npm test` (raíz; = `node test/caracterizacion/run.js`) | package.json:10; test/caracterizacion/run.js:13 |
| Entorno de demo (Postgres+Kubo+Cluster) | `docker compose up -d` | docker-compose.yml; specs/011-entorno-modernizacion/quickstart.md §1 |
| Compilar contrato nuevo | `npm run compile` en `blockchain/` (Hardhat, Solidity 0.8) | blockchain/package.json:4-9 |
| Desplegar contrato nuevo | `npm run deploy` en `blockchain/` (Hardhat Network local) | blockchain/scripts/deploy.ts; decisión §2 |
| Shell del cliente nuevo | `npm run dev` en `client-v2/` (Vite) | client-v2/package.json: scripts |
| Migrar índice del catálogo (S-02) | `npm run migrate` en `catalog-api/` (PostgreSQL) | catalog-api/package.json; specs/014-catalogo-publicacion-precio/plan.md |
| Arrancar API del catálogo (S-02) | `npm start` en `catalog-api/` (127.0.0.1:3002) | catalog-api/src/server.js; specs/014-catalogo-publicacion-precio/plan.md |
| Tests del catálogo (S-02) | `npm test` en `catalog-api/` (`node --test`; los de PostgreSQL se saltan si no hay base) | catalog-api/package.json |
| Instalar dependencias de la raíz | `npm ci` (reproduce el árbol del árbitro desde `package-lock.json`) | package.json; package-lock.json |
| Tests del cliente nuevo (S-01..S-09, Fase 10) | `npm test` en `client-v2/` (Vitest) | client-v2/package.json: scripts |
| Build del cliente nuevo | `npm run build` en `client-v2/` | client-v2/package.json: scripts |

Nota: la fase de protección usó el corredor nativo
`node test/caracterizacion/run.js` como desviación documentada
(test/caracterizacion/contrato/LEEME.md). La red de caracterización corre
sobre EVM in-process: no necesita Docker ni cadena externa. El árbol legado de
Truffle se retiró en la Fase 11.

## Estructura

```
blockchain/             contrato moderno (Solidity 0.8 + OpenZeppelin 5) y deploy.ts;
                        artifacts/contracts/Marketplace.sol/Marketplace.json VERSIONADO
                        (referencia del árbitro); Hardhat
client-v2/              cliente nuevo: Vite + React 19 + TS + Vitest; shell retro-futurista
                        (Fase 10, spec 021) y UI de catálogo (S-02) en src/components/catalog
catalog-api/            índice derivado del catálogo (S-02): node:http + pg, migraciones y tests
docker-compose.yml      entorno de demo: Postgres 16 + Kubo + IPFS Cluster
test/caracterizacion/   red congelada (árbitro: 235 tests) + vendor/bs58 (dependencia
                        vendorizada del árbitro)
specs/                  specs de la modernización (000 reconocimiento; 001-010 inversas;
                        011 entorno; 012-022 implementación) y registro de anomalías
                        (000-reconocimiento/)
ipfs-config/            configuración del clúster IPFS local
.specify/               andamiaje Spec Kit; memory/ solo constitution.md
.opencode/              comandos spec-kit y skills del agente
```

## Reglas operativas para agentes

- **Árbitro primero**: antes de dar cualquier fase o módulo por cerrado,
  `npm test` debe estar 235/235 en verde. Un test `CONGELA` en rojo sin
  decisión citada en el commit ⇒ revertir, nunca ajustar el test.
- **Comportamiento inmutable por defecto**: cambiar comportamiento observable
  exige decisión de negocio registrada en
  `specs/000-reconocimiento/registro-de-anomalias.md` citada en el commit.
- **Registra, no corrijas**: bugs, riesgos y rarezas van a
  `specs/000-reconocimiento/registro-de-anomalias.md` (ID secuencial,
  clasificación, evidencia); corregirlos solo dentro del módulo con decisión.
- **Dependencias**: nada de paquetes nuevos sin justificación en la spec del
  módulo y aprobación explícita (bloque aprobado en
  `specs/000-reconocimiento/decisiones-de-diseno-stack.md` §9). El árbol del
  árbitro se reproduce con `npm ci`; no se edita `package-lock.json` a mano.
- **Un módulo a la vez**: cada spec de modernización delimita su módulo;
  prohibido reescribir más de uno simultáneamente (strangler).
- **Ficheros intocables** sin autorización de la spec del módulo: la red
  congelada `test/caracterizacion/` (salvo desacoples autorizados) y el
  artefacto versionado del contrato. El material legado retirado en la Fase 11
  no se reintroduce sin decisión de negocio.
- **Evidencia obligatoria**: cita fichero:línea, dato real o testimonio del
  negocio (nombre y fecha) en toda afirmación; lo no verificable es
  SUPOSICIÓN y se convierte en pregunta.
- **Español de España** en todo contenido nuevo que no sea código
  (docs, commits).
- **Secretos**: `secret.js` se retiró del árbol; no lo reintroduzcas ni copies
  credenciales en logs, commits o documentación.
- **Cierre de módulo**: exige revisión de cumplimiento constitucional
  documentada antes de darlo por cerrado (constitution.md:134-135; ejemplo:
  specs/011-entorno-modernizacion/revision-cumplimiento-constitucional.md).

## Flujo de trabajo Spec Kit

Este proyecto usa Spec Kit integrado con opencode. Comandos disponibles:

- `/speckit.constitution` — crear o enmendar la constitución
- `/speckit.specify` — especificación de una feature
- `/speckit.clarify` — preguntas de clarificación
- `/speckit.plan` — plan técnico
- `/speckit.tasks` — descomposición en tareas
- `/speckit.implement` — implementación
- `/speckit.analyze` y `/speckit.checklist` — verificación
- `/speckit.git.*` — operaciones git de soporte

La fase de modernización avanza por módulos (specs 011-022): cada módulo
sigue el ciclo spec → extracción → verificación de equivalencia
(constitution.md:119-135) y cierra con revisión de cumplimiento
constitucional documentada.
