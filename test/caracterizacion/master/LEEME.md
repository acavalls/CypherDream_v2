# LEEME — Golden Master del flujo central de negocio

## Qué es

`golden-master.json` es la fotografía congelada de la SALIDA COMPLETA (con
todos los decimales) de las funciones puras del flujo central de negocio,
para un juego FIJO de 10 casos de entrada (`C1` a `C10`). El flujo congelado
es el nominal del mapa-sistema (sección 3) reducido a sus partes
congelables sin infraestructura:

| Campo de salida | Congela | Evidencia |
|---|---|---|
| `receta` (partes, nombres, chunk, size 37, directorio base) | la receta física de publicación | Forms.js:301, 313-317, 363, 414-440 (RN-43) |
| `weiFormulario` | precio -> wei al publicar/cambiar precio | Forms.js:180, MyDatasets.js:74 (RN-23) |
| `weiCompraGenomics` / `weiCompraDicom` | precio -> wei al comprar (dos copias separadas) | GenomicsForm.js:233, DicomForm.js:232 (contradicción-04) |
| `precioMostrado` | wei -> ETH en pantalla | MyDatasets.js:43, Buyer.js:82, 91 |
| `busquedaParcial` / `busquedaTotal` | las dos semánticas de búsqueda (unión/intersección) | GenomicsForm.js:98-165 (RN-39, RN-40, A-20) |
| `idBase58` | identidad bytes32 <-> base58 con prefijo "1220" | MyDatasets.js:36-38, 73 (RN-42) |
| `minutosRestantesComprador` / `...Vendedor` | cuenta atrás mostrada (incluye el negativo gigante A-16) | Buyer.js:390, MyDeals.js:220 (RN-45/46/47) |
| `reparto95y5` | reparto 95/5 con división entera y wei bloqueados | Marketplace.sol:294-297 (RN-30, A-10; aritmética replicada, ver nota) |

Nota: `reparto95y5` replica la aritmética entera de las líneas 295-296 del
contrato con BigInt porque `truffle` no está disponible en este entorno y
la constitución prohíbe instalar dependencias. El test on-chain del
contrato real queda registrado como cobertura pendiente.

Los casos cubren: el ejemplo de contraste de RN-14/RN-40 (C1), custodia
inexistente A-16 (C2, C9), precio 0 (C4), precio vacío -> 0 wei A-42 (C5),
fronteras de plazos RN-47 (C1, C3, C5, C10), bytes32 cero y máximo (C2, C3),
0 bytes (C8), criterios de búsqueda 0/1/2/3 y campo inexistente (todas),
reparto exacto y con wei bloqueados (todas).

## Cuándo DEBE regenerarse

SOLO con una decisión de negocio DOCUMENTADA (acta, issue o decisión
registrada en `.specify/` o `specs/`). No se regenera para "arreglar un
test": si el master falla es porque el comportamiento del sistema cambió,
y ese cambio es exactamente lo que la red de caracterización debe detectar
(constitución, Principio I).

Motivos legítimos de regeneración (todos con decisión de negocio
documentada):

1. La modernización corrige deliberadamente una anomalía congelada
   (p. ej. A-23: conversión exacta; A-16: cuenta atrás; A-10: reparto 95/5).
2. El negocio decide cambiar una regla congelada (p. ej. la frontera de
   plazos pasa a inclusiva, decisión registrada en A-34 del
   2026-11-18, pendiente de implementación).
3. Se añade al juego un caso nuevo para cubrir una regla o anomalía que
   antes quedaba fuera.

## Cómo regenerar

```bash
node test/caracterizacion/master/generar.js
git diff test/caracterizacion/master/golden-master.json
```

1. Ejecutar el generador (produce el fichero completo con claves
   ordenadas y 2 espacios de sangría; formato estable).
2. Revisar el `git diff` línea a línea: cada línea cambiada es un
   comportamiento que cambia. Verificar que cada cambio corresponde a la
   decisión de negocio documentada.
3. Actualizar la referencia a la decisión (añadir una línea "Regenerado:
   fecha — decisión <ID/acta>") en este LEEME.
4. Ejecutar la suite completa: `npm test` debe quedar en verde.

Si el diff muestra un comportamiento que NADIE decidió cambiar: parar,
registrar la divergencia en el registro de anomalías
(`specs/000-reconocimiento/registro-de-anomalias.md`) e investigar antes de
continuar.

## Historial de regeneraciones

- 2026-12-01 — Creación inicial (fase de protección, constitución v1.0.0).
  Congela el comportamiento actual tal cual, incluidas las anomalías
  A-10, A-16, A-20, A-23, A-42 y A-43.
- 2026-12-06 — Regenerado por la decisión A-10 (S-04, módulo
  `016-cobro-comisiones-cierre`): reparto 95/5 con un solo truncado; la
  comisión absorbe el redondeo y `bloqueado` pasa a 0 en los 6 casos
  afectados. Solo cambian los campos de `reparto95y5`.
