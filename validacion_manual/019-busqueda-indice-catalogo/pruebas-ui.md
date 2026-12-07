# Pruebas de UI — S-06 Búsqueda e índice de catálogo

Validación manual del buscador moderno. Referencias:
`specs/019-busqueda-indice-catalogo/quickstart.md` §5 y
`contracts/search-semantics.md`.

## Entorno

- Cliente nuevo en `http://localhost:5173/marketplace`.
- API del índice en `http://127.0.0.1:3002` (proxy `/catalog-api`).
- PostgreSQL 16 con el seed de `README.md` §3 (contraste R1/R2/R3 + imagen +
  retirado).

## Escenarios

| # | Acción | Resultado esperado | Estado |
|---|---|---|---|
| T1 | Abrir `/marketplace` con el formulario vacío | Primera página del catálogo activo del tipo elegido, con total y paginación (A-58) | ok |
| T2 | Buscar 3 criterios en modo total (Formato=VCF, País=Francia, Edad=30) | Sin resultados: no hay intersección (RN-40) | ok |
| T3 | Misma entrada en modo parcial (casilla) | R1, R3 y R2 (unión deduplicada); difiere del total (RN-40) | ok |
| T4 | Buscar 1 criterio (Formato=VCF) en ambos modos | Mismo conjunto (R1, R2): convergencia (RN-40) | ok |
| T5 | Dejar un criterio vacío (p. ej. País) | No filtra (RN-39) | ok |
| T6 | Buscar País=España | Solo R1; R3 (`SPAIN`) no casa: igualdad exacta (RN-39) | ok |
| T7 | Avanzar/retroceder páginas (con >20 resultados) | Sin duplicados ni huecos; el total se mantiene | ok |
| T8 | Retirar un dataset (S-02) o usar el seed retirado y buscar | El retirado (`0x5555…`) no aparece | ok |
| T9 | Abrir un resultado | Navega a `/marketplace/:id` (detalle de S-03) | ok |
| T10 | Revisar la pestaña Red | Una sola petición a `/catalog-api/datasets` por búsqueda/página (A-26/A-28) | ok |
| T11 | Revisar la UI | Un solo formulario de búsqueda, sin acordeones ni JS no cargado (A-22/A-30) | ok |

## Registro de ejecuciones

| Fecha | Ejecutor | Alcance | Resultado |
|---|---|---|---|
| 2026-12-07 | titular del repositorio | T1-T11 de la UI (navegación A-58, total/parcial, convergencia, igualdad, vacío no filtra, paginación con 26 filas de imaging, solo activos, apertura por identificador, una lectura por acción y UI única) | 11/11 ok |
