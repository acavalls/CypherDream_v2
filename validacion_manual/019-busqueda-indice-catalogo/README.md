# Validación manual — S-06 Búsqueda e índice de catálogo

Kit de validación de la fase 8 (S-06). Referencias: `spec.md`, `plan.md`,
`quickstart.md`, `contracts/catalog-search.openapi.yaml` y
`contracts/search-semantics.md` en `specs/019-busqueda-indice-catalogo/`.

## 1. Prerrequisitos

- Node.js 20+; dependencias instaladas en la raíz, `catalog-api/` y
  `client-v2/`.
- Docker (PostgreSQL 16 del índice).
- Opcional: cadena local Hardhat (8545/8546) solo si se siembra publicando con
  S-02; para validar la búsqueda basta con sembrar el índice (apartado 3).

## 2. Comandos

```bash
# PostgreSQL del índice
docker compose up -d postgres

# Esquema del índice (S-02)
cd catalog-api && npm run migrate

# API del índice en 127.0.0.1:3002
cd catalog-api && npm start

# Comprobación
curl -s http://127.0.0.1:3002/catalog-api/health      # {"ok":true}

# Cliente nuevo
cd client-v2 && npm run dev                            # http://localhost:5173/marketplace
```

El proxy `/catalog-api` → `3002` ya está en `client-v2/vite.config.ts`.

## 3. Seed del índice (sin cadena)

Para probar la UI sin publicar on-chain, inserta datasets de ejemplo en la tabla
`datasets` (proyección de S-02). Con el Postgres de `docker-compose.yml`:

```bash
docker compose exec -T postgres psql -U demo -d indice <<'SQL'
TRUNCATE datasets, catalog_events;
INSERT INTO datasets (id, owner, price_wei, active, metadata, state_block, state_log_index, last_tx_hash) VALUES
('0x1111111111111111111111111111111111111111111111111111111111111111', '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', '10000000000000000', true,
 '{"schemaVersion":"1.0","type":"genomics","format":"VCF","sex":{"system":"http://hl7.org/fhir/administrative-gender","code":"female","display":"Female"},"age":30,"country":"España"}', 1, 0, '0xaa'),
('0x2222222222222222222222222222222222222222222222222222222222222222', '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', '20000000000000000', true,
 '{"schemaVersion":"1.0","type":"genomics","format":"VCF","sex":{"system":"http://hl7.org/fhir/administrative-gender","code":"female","display":"Female"},"age":40,"country":"Francia"}', 1, 1, '0xbb'),
('0x3333333333333333333333333333333333333333333333333333333333333333', '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', '30000000000000000', true,
 '{"schemaVersion":"1.0","type":"genomics","format":"BAM","sex":{"system":"http://hl7.org/fhir/administrative-gender","code":"female","display":"Female"},"age":30,"country":"SPAIN"}', 1, 2, '0xcc'),
('0x4444444444444444444444444444444444444444444444444444444444444444', '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '40000000000000000', true,
 '{"schemaVersion":"1.0","type":"imaging","format":"DICOM","modality":{"system":"http://dicom.nema.org/resources/ontology/DCM","code":"XR","display":"X-ray"},"anatomy":{"system":"http://snomed.info/sct","code":"30021000","display":"Leg"},"device":{"manufacturer":"Shimadzu"}}', 1, 3, '0xdd'),
('0x5555555555555555555555555555555555555555555555555555555555555555', '0xcccccccccccccccccccccccccccccccccccccccc', '50000000000000000', false,
 '{"schemaVersion":"1.0","type":"genomics","format":"VCF","sex":{"system":"http://hl7.org/fhir/administrative-gender","code":"female","display":"Female"},"age":30,"country":"España"}', 1, 4, '0xee');
SQL
```

Esto produce el contraste R1/R2/R3 de `contracts/search-semantics.md` §3, un
dataset de imagen y uno retirado (que no debe aparecer).

Para el escenario de **paginación (T7, >20 resultados)** añade 25 filas de imagen
activas; el catálogo de imagen pasa a 26 (página 1 = 20, página 2 = 6):

```bash
docker compose exec -T postgres psql -U demo -d indice <<'SQL'
INSERT INTO datasets (id, owner, price_wei, active, metadata, state_block, state_log_index, last_tx_hash)
SELECT
  '0x' || lpad(to_hex(1000 + g), 64, '0'),
  '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  '10000000000000000',
  true,
  jsonb_build_object(
    'schemaVersion','1.0','type','imaging','format','DICOM',
    'modality', jsonb_build_object('system','http://dicom.nema.org/resources/ontology/DCM','code','XR','display','X-ray'),
    'anatomy',  jsonb_build_object('system','http://snomed.info/sct','code','30021000','display','Leg'),
    'device',   jsonb_build_object('manufacturer','Shimadzu')
  ),
  1, g, '0xee'
FROM generate_series(1,25) g;
SQL
```

## 4. Escenarios

Ver `pruebas-ui.md` (T1–T11) y `quickstart.md` §5.

## 5. Tests automatizados

```bash
npm test                         # árbitro: 235/235
cd catalog-api && npm test       # API: 23/23 (se salta PostgreSQL si no hay base)
cd client-v2 && npm test         # cliente: 338/338
cd client-v2 && npm run build    # tsc + vite
```

## 6. No regresión del legado

```bash
git diff --stat -- client/ contracts/ installed_contracts/ migrations/ build/ server.js secret.js
git diff --check
git diff --stat -- test/caracterizacion/
```

Esperado: sin cambios en el legado ni en los tests congelados.
