# Decisiones de diseño de stack — Modernización de CypherDream_v2

> Fecha: 2026-12-02. Estado: APROBADAS por el negocio (titular del
> repositorio) en conversación directa con el agente, en la misma fecha.
> Constitución vigente: v2.0.0 (fase de modernización,
> `.specify/memory/constitution.md`). Este documento materializa las
> decisiones de DISEÑO que el acta de cierre del 2026-12-01 dejó
> pendientes (red de la fase de pruebas, base de datos índice,
> infraestructura de almacenamiento) y añade las del stack de desarrollo.
>
> Regla de constitución aplicada: son decisiones de diseño de
> modernización, no requieren nueva ratificación de negocio (acta de
> cierre §4), pero se registran aquí con fecha y quedan citables en
> commits y specs.

## 1. Blockchain: se mantiene Ethereum

- **Decisión**: NO se cambia de ecosistema blockchain. Las alternativas
  con mayor escalabilidad (L2 tipo Arbitrum/Base/Polygon, cadenas
  no-EVM) quedan registradas como MEJORA FUTURA, fuera del alcance de la
  modernización.
- **Fundamento**: (a) la estrategia ya acordada con el negocio es en dos
  fases — red sin dinero real primero, mainnet una vez validado (A-35,
  acta de cierre 2026-12-01 §1.2); (b) los 235 tests de caracterización
  congelan semántica EVM (wei a wei, timestamps de bloque, fronteras de
  `now`: test/caracterizacion/contrato/c05-retiro.test.js,
  c06-recuperacion.test.js, c01-roles.test.js); (c) todas las decisiones
  de negocio cerradas están formuladas sobre Ethereum (custodias, reparto
  95/5, checkpoints; RN-14 a RN-37).
- **Estado**: APROBADA (2026-12-02).

## 2. Red de la fase de pruebas: Hardhat/Anvil → Sepolia

- **Decisión**: la fase (a) «sin dinero real» se desarrolla contra
  **Anvil** (cadena local de Foundry) o **Hardhat Network** como cadena
  de desarrollo, y **Sepolia** como testnet pública. Truffle y Ganache
  QUEDAN DESCARTADOS: fueron sunseteados por Consensys (fin de
  mantenimiento); añadir tooling sin soporte contradice el propósito de
  la modernización.
- **Fundamento**: Truffle/Ganache deprecados (anuncio de sunset de
  Consensys, 2023); el proyecto debe migrar de todas formas
  (client/package.json usa `truffle-contract`, App.js:40-43, y el
  despliegue vive en migrations/). Hardhat/Foundry son el estándar
  actual del ecosistema EVM.
- **Consecuencia**: truffle.js y migrations/ quedan como artefactos
  históricos del sistema viejo (no se tocan); el despliegue nuevo usará
  scripts propios de Hardhat/Foundry (ficheros NUEVOS, sin reorganizar
  los existentes).
- **Estado**: APROBADA (2026-12-02).

## 3. Contrato: Solidity 0.8 + OpenZeppelin moderno, con portado verificado

- **Decisión**: el contrato se porta a **Solidity 0.8.x** con
  **OpenZeppelin moderno** (sustituye al zeppelin 0.4 vendido a mano en
  `installed_contracts/zeppelin/`).
- **Verificación previa ejecutada (2026-12-02)**: revisión de
  `contracts/Marketplace.sol` contra las breaking changes oficiales de
  Solidity (docs.soliditylang.org, v0.8.0) y del código real. La
  portabilidad es VIABLE pero NO es recompilar. Checklist acotado:
  1. `now` → `block.timestamp` (`now` eliminado en 0.7.0);
     evidencia: Marketplace.sol:198, 290, 310-311.
  2. `msg.sender.transfer(fees)` → `payable(msg.sender).transfer(fees)`
     (`msg.sender` ya no es `address payable` en 0.8); evidencia:
     Marketplace.sol:227.
  3. `constructor() public` → `constructor()` (visibilidad inválida en
     constructores desde 0.7.0); evidencia: Marketplace.sol:39.
  4. `selfdestruct`: irrelevante — Destructible.sol:19,23 se RETIRA junto
     con destroy (P12, acta 2026-11-18; A-34) y OpenZeppelin moderno no
     incluye Destructible.
  5. Aritmética con check de overflow (0.8): cambio de semántica
     silencioso; los reembolsos (`price - msg.value`) y el reparto 95/5
     (división entera, sin cambio) se validan test a test.
  6. Revisión de `byte`/conversiones restringidas línea a línea en el
     portado.
- **Impacto en el árbitro**: el golden master on-chain
  (test/caracterizacion/contrato/master-contrato/) congela valores de
  GAS byte a byte (master-contrato.test.js, 4 tests «CONGELA»). Un
  compilador nuevo produce gas distinto: la REGENERACIÓN del golden
  master está AUTORIZADA por esta decisión (citada en el commit que la
  ejecute), conforme al Principio II de la constitución.
- **Estado**: APROBADA (2026-12-02).

## 4. Base de datos del índice: PostgreSQL

- **Decisión**: el índice de catálogo se reimplementa sobre
  **PostgreSQL auto-alojado** (Docker para demo; sin coste). Para nube
  futura, Supabase/Neon como candidatas (capa gratuita), no requeridas.
- **Fundamento**: (a) lo que el índice guarda y consulta es un catálogo
  con pocas columnas (id/CID, precio, dirección, ~5 campos de taxonomía)
  y filtrado exacto por campos — unión o intersección — que es
  literalmente un `WHERE` SQL (evidencia: S-02 y S-06 en
  `propuesta-particion-specs.md`; Forms.js:185 escritura;
  GenomicsForm.js:98-165 búsqueda); (b) NoSQL era un accidente de
  Firebase, no un requisito («Firebase ya no lo tenemos», acta de cierre
  §2.5); (c) JSONB permite guardar los metadatos ricos conformes a
  estándares (sección 5) por tipo de dataset sin sacrificar el esquema
  relacional.
- **Equivalencia congelada**: las semánticas de búsqueda parciales/total
  (RN-39/40, test/caracterizacion/02-busqueda-parcial-total.test.js, 17
  tests) se preservan mediante una capa de API que devuelva la misma
  forma de datos que filtraba el cliente.
- **Estado**: APROBADA (2026-12-02).

## 5. Estándares de metadatos médicos

- **Decisión**: los metadatos del catálogo y de los datasets adoptan
  estándares del sector. Correspondencia con las taxonomías actuales
  (RN-38, congeladas en 09-formularios-taxonomias.test.js):
  | Taxonomía actual | Estándar adoptado |
  |---|---|
  | BAM-FILE / VCF (formato) | GA4GH: formatos BAM/CRAM/VCF ya son estándar; metadatos con **Phenopackets** / **MIxS** |
  | Male / Female (sexo) | FHIR AdministrativeGender / SNOMED CT |
  | XR / PET (modalidad) | **códigos DICOM** de modalidad + FHIR ImagingStudy |
  | Shimadzu / LG Biocare (dispositivo) | Open mHealth / FHIR Device |
  | Leg / Pancreas (anatomía) | **SNOMED CT** |
- **Licencia SNOMED CT — VERIFICADO (2026-12-02)**: España es país
  miembro de SNOMED International (lista oficial en snomed.org/members,
  sección Europa; existe además edición española mantenida). Uso
  gratuito para el proyecto en territorio miembro. LOINC, RadLex y los
  códigos DICOM son gratuitos. Sin bloqueos de licencia.
- **Alcance**: el índice es un CATÁLOGO de venta, no una historia
  clínica: los metadatos ricos viven dentro de los datasets; el índice
  guarda campos de búsqueda + JSONB conforme al estándar del tipo de
  dataset.
- **Impacto**: sustituir las taxonomías hardcodeadas por códigos
  estándar CAMBIA comportamiento congelado (RN-38). Lo autoriza esta
  decisión de diseño con aprobación del negocio (2026-12-02); se aplicará
  y se citará en las fases S-02 (publicación) y S-06 (búsqueda).
- **Estado**: APROBADA (2026-12-02).

## 6. Almacenamiento: Kubo + IPFS Cluster de prueba

- **Decisión**: infraestructura de almacenamiento de la fase de pruebas =
  **1 nodo Kubo** (IPFS) + **1 peer IPFS Cluster** en Docker,
  replicando la topología actual (client/src/ipfs.js:4-11: nodo
  127.0.0.1:5001 + clúster 9094). Verificado (2026-12-02): IPFS Cluster
  está vivo y mantenido (repositorio ipfs-cluster/ipfs-cluster, IPFS
  Shipyard, licencia MIT/Apache).
- **Fundamento**: el clúster de pruebas fue local y ya no existe («Era
  local. Lo mismo, ya no lo tenemos», acta de cierre §2.6); se diseña
  desde cero y para test esto es suficiente. El nodo remoto
  209.250.245.197 nunca fue producción (A-36, cerrada).
- **Nota para S-07**: el cliente usa `ipfs-http-client` (DEPRECADO, su
  sucesor es `kubo-rpc-client`), `ipfs-cluster-api` (stale),
  `@cubbit/enigma` y `web-file-stream` — todo el pipeline de
  cifrado/streaming se rediseña dentro del dominio S-07.
- **Estado**: APROBADA (2026-12-02).

## 7. Stack del cliente: Vite + React moderno + TypeScript

- **Decisión**: el cliente nuevo se construye con **Vite** (sustituye a
  CRA/react-app-rewired), **React moderno** (18/19; sustituye a React
  16), **TypeScript**, **Vitest** (sustituto del corredor de tests) y
  **TanStack Query** (capa de datos: índice + cadena).
- **Fundamento**: CRA está en fin de vida; React 16, node-sass, web3
  beta y axios 0.18 son deuda sin soporte (A-13). Las skills disponibles
  cubren exactamente este stack (vite, vercel-react-best-practices,
  vercel-composition-patterns, vitest, typescript-expert,
  tanstack-query-best-practices).
- **Equivalencia congelada**: los tests de caracterización de cliente
  (137 en JS puro) siguen siendo el árbitro de la lógica extraída; el
  corredor nativo se conserva para la red vieja y la adopción de Vitest
  se hace citando esta decisión.
- **Web3 del cliente**: sustituir `truffle-contract`+web3 beta por
  `ethers`/viem (se fija en el /speckit.plan de S-01).
- **Estado**: APROBADA (2026-12-02), incluido TypeScript (aprobado
  expresamente por el negocio).

## 8. UI: Tailwind CSS + shadcn/ui (look nuevo)

- **Decisión**: la UI se reconstruye con **Tailwind CSS + shadcn/ui**,
  con look NUEVO (no se replica el Bootstrap actual).
- **Fundamento**: el Bootstrap actual está abandonado a medias (imports
  comentados con clases `data-toggle` vivas sin su JS, A-30); replicar
  su look no aporta valor. Skills de apoyo: tailwind-design-system,
  shadcn.
- **Impacto**: el look nuevo es un cambio visible deliberado; las
  PANTALLAS y flujos (rutas, qué ve cada rol) se preservan salvo
  decisión en contra; el estilo visual no está congelado por ningún test
  de caracterización.
- **Estado**: APROBADA (2026-12-02).

## 9. Dependencias nuevas aprobadas

Principio IV de la constitución v2.0.0: las dependencias nuevas requieren
justificación y aprobación explícita. Quedan APROBADAS por esta decisión
(2026-12-02; `multiformats` se añade el 2026-12-06), en cuanto la spec
correspondiente las justifique:

| Dependencia | Justificación |
|---|---|
| Hardhat/Foundry (toolchain contrato) | sustituye Truffle/Ganache deprecados (decisión 2) |
| Solidity 0.8.x + OpenZeppelin moderno | decisión 3 |
| PostgreSQL + cliente (docker-compose) | decisión 4 |
| kubo-rpc-client + cliente IPFS Cluster | sustituye ipfs-http-client deprecado (decisión 6) |
| multiformats | CID/base58/base32/varint para la identidad del dataset (ya transitiva de kubo-rpc-client; aprobada 2026-12-06) |
| native-file-system-adapter | escritura a disco en streaming multiplataforma para la descarga de datasets (S-05); sustituye StreamSaver; aprobada 2026-12-06 |
| Vite, React 18/19, TypeScript, Vitest, TanStack Query, Tailwind, shadcn/ui | decisiones 7 y 8 |
| ethers o viem | sustituye web3 beta + truffle-contract (se concreta en S-01) |

QUEDAN DESCARTADAS: Truffle, Ganache, CRA, node-sass, axios 0.18,
`ipfs-http-client`, `@cubbit/enigma`, `web-file-stream` (se sustituyen en
sus dominios).

## Verificaciones pendientes restantes

- Ninguna bloqueante. La verificación de compilación 0.4→0.8 se ejecuta
  como primera tarea del portado (Fase 1 del plan, ver
  plan-de-modernizacion.md); España/SNOMED quedó verificada el
  2026-12-02.

## Historial

- 2026-12-02: aprobación del negocio (titular del repositorio) de las
  nueve decisiones en conversación directa; verificación SNOMED España y
  portabilidad Solidity ejecutadas el mismo día.
- 2026-12-06: aprobación del negocio de `multiformats` como dependencia directa
  para S-07 (ya transitiva de `kubo-rpc-client`) para CID, base58, base32 y
  varint.
- 2026-12-06: aprobación del negocio de `native-file-system-adapter` para S-05:
  descarga en streaming a disco multiplataforma (API nativa en Chromium y
  Service Worker autoalojado fuera de Chromium); sustituye `streamsaver` y evita
  `eth-ecies`.
