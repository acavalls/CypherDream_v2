# CypherDream

**Un mercado de datos biológicos y una plataforma de servicios científicos**

> ✅ **Proyecto legacy (2018) modernizado.** La modernización está
> completada (Fases 1-12, 2026-12-07): el comportamiento original quedó
> congelado con 235 pruebas automáticas y especificado en 10
> especificaciones inversas, y se reconstruyó sobre el stack nuevo
> (Hardhat + React/Vite + PostgreSQL) respetando ese contrato. Las nuevas
> funcionalidades (p. ej. los servicios científicos descritos en el
> whitepaper fundacional, hoy fuera de alcance) se planifican en la fase de
> **evolución del producto**
> (`specs/000-reconocimiento/backlog-evolucion.md`).

## ¿Qué es CypherDream?

CypherDream es una plataforma de compraventa de datos biológicos (genómicos
BAM/VCF e imagen médica DICOM) sobre Ethereum:

- El **vendedor** cifra el dataset en su propio navegador (AES, clave
  aleatoria), lo trocea y lo sube a un almacenamiento distribuido (IPFS), y
  registra el identificador y el precio en el contrato.
- El **comprador** paga en ETH: el dinero queda en **custodia** en el
  contrato hasta que la operación se resuelve.
- El vendedor entrega las **claves cifradas** del dataset (cifradas con la
  clave pública del comprador); el comprador descarga, descifra y autoriza
  el cobro (95 % para el vendedor, 5 % de comisión) o recupera su dinero
  íntegro.
- El propietario del contrato dispone de un **interruptor de emergencia**
  (pausa) y de capacidades de administración (altas de vendedores,
  retirada de comisiones, destrucción).

## Cómo funciona (flujo de una operación)

```mermaid
flowchart LR
    V[Vendedor] -->|1. cifra AES<br/>en su navegador| P[Partes cifradas<br/>en IPFS]
    V -->|2. registra id + precio| C[Contrato Marketplace<br/>Ethereum]
    P -.->|identificador| C
    CO[Comprador] -->|3. paga ETH| C
    C -->|4. custodia<br/>el pago| C
    V -->|5. entrega claves<br/>cifradas ECIES| C
    C -->|6. comprador descarga<br/>y descifra| CO
    CO -->|7a. autoriza: cobro<br/>95% vendedor / 5% comisión| C
    CO -->|7b. o recupera:<br/>devolución 100%| C
```

## Estado actual del proyecto

| Elemento | Estado |
|---|---|
| Reconocimiento (ingeniería inversa) | ✅ Completo: 10 especificaciones (`specs/001..010/`) |
| Red de seguridad | ✅ 235/235 pruebas en verde (`npm test`) |
| Registro de anomalías | ✅ 60 hallazgos documentados (A-01..A-60) |
| Decisiones de negocio | ✅ Todas ratificadas (lista de pendientes vacía) |
| Congelado pendiente | ✅ Completo: rutas HTTP y remesa end-to-end congeladas |
| Modernización | ✅ Completada (Fases 1-12, 2026-12-07): specs `011..023` |
| Evolución del producto | 🔜 Siguiente fase (`backlog-evolucion.md`) |
| Servicios científicos / token | 🚫 Fuera de alcance (solo en una ampliación futura) |

## Ejecutar las pruebas

```bash
npm test    # red completa: 235 pruebas (cliente + contrato + masters)
```

Regla de oro: si una prueba falla, **se corrige la prueba, nunca el
sistema**. Los «golden masters» (fotografías completas de operaciones) solo
se regeneran con decisión de negocio documentada.

## Entorno de desarrollo (demo local)

El script `scripts/dev-stack.sh` levanta **todo el stack** de desarrollo con un
único comando (requiere Node.js 20+ y el daemon de Docker en marcha):

```bash
./scripts/dev-stack.sh            # levanta todo (up)
./scripts/dev-stack.sh status     # estado de procesos, puertos y Docker
./scripts/dev-stack.sh logs [hardhat|catalog|vite]
./scripts/dev-stack.sh down       # para la app y los contenedores (conserva datos)
./scripts/dev-stack.sh down --wipe  # además borra los volúmenes (datos)
```

Arranca PostgreSQL + Kubo + IPFS Cluster (Docker), el índice (`catalog-api`), un
nodo Hardhat local con el contrato desplegado y el cliente Vite, esperando a que
cada pieza esté lista:

- Cliente: <http://localhost:5173>
- Catálogo API: <http://127.0.0.1:3002/catalog-api/health>
- RPC local: <http://127.0.0.1:8545> (chainId `31337`)

La configuración se toma de un único **`.env` en la raíz** (si no existe, el
script lo crea desde [`.env.example`](.env.example)); tras el despliegue, el
script añade ahí mismo la dirección del contrato y las variables `VITE_*`. **No
subas `.env` a git**: solo se versiona `.env.example`.

## Documentación

| Documento | Contenido |
|---|---|
| [`specs/PROYECTO.md`](specs/PROYECTO.md) | Documento genérico de proyecto: qué es, qué existe, hacia dónde va |
| [`specs/SPEC-PACK.md`](specs/SPEC-PACK.md) | Entrada única al paquete: resumen ejecutivo, riesgos, índice, glosario |
| [`specs/000-reconocimiento/whitepaper.md`](specs/000-reconocimiento/whitepaper.md) | Whitepaper fundacional (transcripción del PDF) |
| [`specs/000-reconocimiento/estado-y-limitaciones.md`](specs/000-reconocimiento/estado-y-limitaciones.md) | Estado y limitaciones declarados por el fundador (transcripción) |
| [`specs/001..010/`](specs/) | Las 10 especificaciones inversas del comportamiento actual |
| [`specs/000-reconocimiento/registro-de-anomalias.md`](specs/000-reconocimiento/registro-de-anomalias.md) | Los 49 hallazgos con clasificación y tratamiento |

## Avisos

- **Credenciales**: el repositorio contiene material de despliegue
  versionado; su rotación total está decidida y debe ejecutarse antes de
  exponer el proyecto (riesgo R3).
- **Código legacy congelado**: `Marketplace.sol`, `migrations/`, `build/`
  y la configuración de despliegue no se modifican en esta fase
  (constitución v1.0.0).
- Contenido nuevo en español de España; sin autoría atribuible en
  documentación nueva (decisión de negocio).
