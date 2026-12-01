# SPEC-PACK — CypherDream: paquete de reconocimiento y protección

**Fecha**: 2026-12-01 · **Fase**: documentación y protección (constitución v1.0.0)
**Entrada única al paquete**: este documento resume, prioriza e indexa todo lo
producido. Nada de lo aquí descrito se ha corregido: la fase actual protege y
documenta; las correcciones corresponden a la modernización.

**Documento genérico de proyecto** (qué es CypherDream, qué existe hoy, hacia
dónde va): `specs/PROYECTO.md`. La temática del proyecto está documentada en
los dos documentos FUNDACIONALES (~2019) del fundador, transcritos verbatim al
paquete: `specs/000-reconocimiento/whitepaper.md` y
`specs/000-reconocimiento/estado-y-limitaciones.md` (PDF originales en
`.opencode/resources/`).

---

## (1) Resumen ejecutivo para el gerente

### Qué se ha hecho

El sistema (un mercado de datos biológicos con pagos en la cadena de bloques)
ha sido documentado por completo: comportamiento, reglas de negocio, riesgos e
historia. Después se le ha instalado una red de seguridad de 235 pruebas
automáticas que reproducen lo que el sistema hace hoy, comprobado valor a
valor. Todo está firmado con evidencia (fichero y línea) y guardado en este
repositorio.

### Qué se ha descubierto (lo que más importa)

1. **Un comprador con la clave mal copiada pierde su dinero.** El vendedor
   entrega una clave para abrir el dataset; si llega con un error de copia, el
   comprador no tiene forma de reclamar en la aplicación: la pantalla de
   rechazo está inaccesible, y el sistema permite al vendedor cobrar a los
   cinco minutos. Ejemplo: pago de 2 ETH por un dataset que nunca se podrá
   abrir. *Es el hallazgo más grave: dinero de clientes irrecuperable.*
2. **El pago se dirige con un catálogo externo sin verificación.** El
   comprador paga al destinatario que dice el catálogo, y el sistema no
   comprueba que ese destinatario sea el dueño real. Ejemplo: si el catálogo
   apunta mal, la compra prospera, el dueño real cobra 0 y el dinero queda
   congelado para todos.
3. **Dos vendedores pueden vender lo mismo, y el último manda en el precio.**
   El sistema no impide que otro vendedor registre el mismo dataset; su precio
   sobrescribe el anterior, cambiando lo que pagan los compradores del
   primero. Además, un dataset retirado sigue comprable: la compra se anula
   sola y deja una operación «fantasma» imposible de entregar.
4. **Detalles de cobro que nadie reclama.** Al repartir el dinero (95 % %
   vendedor, 5 % % comisión), los restos de la división quedan en el contrato
   sin dueño; y si el vendedor publica con el precio vacío, el dataset sale
   GRATIS sin ningún aviso.

### Qué protección se ha instalado

**235 pruebas automáticas que capturan el comportamiento actual de punta a
punta (pagos, plazos, claves, catálogo) y lo congelan: si algo cambia sin
querer, una prueba se rompe y avisa.** Incluyen una «fotografía» completa de
una operación real (compra, entrega, cobro) que solo puede regenerarse con
decisión expresa del negocio.

### Qué decisiones tiene pendientes el negocio

| Decisión | Estado | Recomendación |
|---|---|---|
| Rotación total de credenciales en el corte | Ratificada, pendiente de ejecutar | Ejecutarla ANTES de abrir el repositorio o dar acceso a nadie |
| Red concreta de la estrategia «sin dinero real primero» | Estrategia ratificada; red abierta | Decidir red de pruebas en el arranque de la modernización |
| Reemplazo del índice de catálogo (el actual está extinto) | Obligatorio: no hay índice vivo | Primera decisión de diseño; condiciona búsqueda y compra |
| Sistema de validación de entregas con dinero congelado | Principio ratificado; diseño abierto | Diseñarlo junto con la corrección de la pérdida de dinero (hallazgo 1) |
| Subinfraestructura de almacenamiento (nodos IPFS) | Abierta | Decidir junto al índice; el nodo remoto anterior está desactivado sin constancia |

El resto de decisiones de negocio del reconocimiento está cerrado y ratificado
(acta de cierre de 2026-12-01); la lista de pendientes del registro de
anomalías está vacía.

---

## (2) Inventario de riesgos priorizado

Orden del registro original (impacto % probabilidad, de mayor a menor).
Fuente: `registro-riesgos.md` y `registro-de-anomalias.md`.

| ID | Riesgo | Impacto (una frase) | Recomendación para continuar la implementación |
|----|--------|---------------------|------------------------------------------------|
| R1 | Comprador con contraseña errónea pierde el dinero | Pérdida directa de fondos de clientes y quiebra de la promesa central del mercado. | Diseñar la custodia con validación de entregas (P2) y cablear el rechazo; primero en la modernización. |
| R4 | Sin red de seguridad de tests históricos | Errores no detectados llegan a producción en el componente que custodia el dinero. | Resuelto de facto por la red de caracterización (235 en verde): mantenerla en verde y ampliarla (rutas HTTP y remesa: ver sección 4). |
| R10 | Cuenta atrás casera con tiempos obsoletos | Información de plazos engañosa para decisiones de dinero (recuperar o autorizar). | Rehacer la cuenta atrás en vivo en la modernización usando la frontera de S-08 (hoy: lectura única e instante cero con minutos negativos). |
| R12 | server.js no arranca por dependencia ausente | Un componente del servidor es inoperativo tal cual está instalado. | Ratificado como banco de pruebas (P17): no reconstruirlo; retirarlo o aislarlo en la modernización. |
| R23 | Comentarios y mensajes prometen otro comportamiento | Cualquiera que opere con los mensajes obtendrá plazos y conductas falsas (5 min del contrato frente a 4 días del tutorial). | Alinear la documentación emitida al plazo de negocio de 5 días (P1) como tarea documental de la modernización. |
| R2 | Datasets retirados siguen comprables «gratis» y sin entrega | Compras fantasma que dañan la confianza del comprador. | Ratificado (P6): un dataset retirado no debe estar en el catálogo; exigirlo al nuevo índice y al contrato. |
| R3 | Credenciales de despliegue en el repositorio | Compromiso total de las carteras de despliegue del negocio. | Rotación TOTAL en el corte (acta de cierre §2.7): ejecutarla antes de cualquier exposición del repositorio. |
| R5 | Publicación a medias sin transacción distribuida | Inventario inconsistente: datasets invisibles u ofrecidos en falso. | La doble escritura (registro + índice) ya está documentada como contrato de reemplazo (S-02/S-06); exigir atomicidad o reconciliación al nuevo índice. |
| R6 | El pago se decide con metadatos no verificados | Pago por el dataset equivocado o a un propietario suplantado. | La nueva fuente de pago (reemplazo del índice extinto) debe verificar propiedad; el dinero congelado actual (A-04) queda documentado en S-03. |
| R7 | Dependencias obsoletas con avisos públicos conocidos | Superficie de ataque y rotura de builds en el cliente que maneja claves y pagos. | Ejecutar `npm audit` como primera tarea técnica y planificar la actualización en la modernización. |
| R8 | Precio del dataset sin validación | Venta involuntaria por precio nulo y publicaciones que fallan en silencio. | El precio 0 es legítimo (P9); tratar solo el caso «precio vacío» en la interfaz (A-42) y avisar al vendedor. |
| R9 | Carrera de índices en la lista de solicitudes | Se aprueba o rechaza a la persona equivocada: quién puede vender. | Ratificado (P13): aprobar por identidad; implementarlo en la concesión on-chain (acta de cierre §2.9). |
| R11 | Subida de ficheros sin temporizadores ni manejo de fallos | Publicación colgada sin diagnóstico: soporte manual y datasets que nunca salen a la venta. | Añadir temporizadores y estados de error en la nueva subida; el comportamiento colgado está congelado en S-07. |
| R13 | Claves simétricas gestionadas a mano y expuestas en pantalla | Fugas o pérdidas de la llave de datos biomédicos sensibles. | Requisito ratificado (P14): claves accesibles solo por el vendedor; automatizar el flujo en la modernización. |
| R14 | Dependencia transitiva importada directamente | El flujo que crea el inventario del mercado depende de un efecto colateral. | Declarar la dependencia propia (o sustituirla) al modernizar la publicación. |
| R15 | El mismo dataset puede registrarse por dos propietarios | Colisiones de catálogo y confusión de precios sobre el mismo bien. | Ratificado (P8): unicidad global por identificador; implementarla en el registro nuevo. |
| R16 | La promesa pública no coincide con la arquitectura | Riesgo reputacional y de expectativas frente a clientes y reguladores. | Decisión de comunicación del negocio: alinear el mensaje público con la arquitectura real antes de captar clientes. |
| R17 | El propietario puede drenar todo el depósito | Pérdida catastrófica de fondos de terceros bajo una sola clave. | Ratificado (P12): retirar la capacidad de destrucción; conservar solo el interruptor de pausa (P11). |
| R18 | La clave pública no es rotable | Datos pagados e irrecuperables ante la pérdida de una clave de navegador. | Decidir en diseño si la rotación se permite con verificación; hoy el comportamiento está congelado (S-03). |
| R19 | Dependencias muertas que amplían superficie y peso | Mantenimiento y auditoría más caros; superficie de ataque innecesaria. | Limpieza de dependencias como tarea técnica junto a `npm audit` (R7). |
| R20 | node_modules y builds rastreados en git | Auditorías degradadas y riesgo de ingestión de código no revisado. | Excluir del control de versiones en la primera reorganización de la modernización. |
| R21 | Compilador y librería base sin soporte | Vulnerabilidades conocidas del ecosistema sin vía de parche. | La modernización de contrato y cliente ya planificada resuelve la versión; no parchear sobre la actual. |
| R22 | Ventana teórica de reentrada en la compra | Riesgo de fondos en un contrato que custodia el dinero del mercado. | Reordenar efectos (cobrar después de registrar estado) al reescribir la compra; improbable hoy por el coste de gas. |

Nota: R2/R5 sin tratamiento retroactivo («todos los datos se han perdido y no
tenían valor», acta P25). R3 sigue vivo hasta la rotación.

---

## (3) Índice comentado del paquete

### Documentos de reconocimiento (specs/000-reconocimiento/)

| Documento | Qué contiene | Cuándo consultarlo |
|---|---|---|
| **`specs/PROYECTO.md`** | Documento genérico de proyecto: qué es CypherDream (visión fundacional), qué existe hoy, decisiones del negocio y objetivo de la modernización. | Primera lectura de cualquiera que llegue al proyecto. |
| **`whitepaper.md`** | Transcripción verbatim del whitepaper fundacional (~2019): visión, stack y los dos módulos (mercado + servicios científicos). Documento FUNDACIONAL, no visión vigente. | Para conocer la idea original y citar la intención fundacional. |
| **`estado-y-limitaciones.md`** | Transcripción verbatim del complemento fundacional: estado declarado en su época, pruebas de rendimiento (33 GB en 6 h), 9 limitaciones reconocidas por el fundador y la hoja de ruta nunca ejecutada. | Para entender por qué el sistema es como es y qué quedó pendiente. |
| `mapa-sistema.md` | Mapa completo del sistema: contrato, cliente, servidor e infraestructura, con evidencia fichero:línea. | Para localizar cualquier componente antes de tocarlo. |
| **Glosario** | No existe como fichero: está como **Anexo A de este SPEC-PACK** (abajo). | Ante cualquier término ambiguo. |
| `reglas-de-negocio.md` | Las 50 reglas de negocio numeradas (RN-01..RN-51; RN-28 no existe). | Para ver la regla original detrás de cualquier requisito de spec. |
| `flujo-aplicacion.md` | Los recorridos de usuario paso a paso (publicar, buscar, comprar, entregar, cobrar, recuperar). | Para entender el orden real de las operaciones. |
| `registro-de-anomalias.md` | Las 48 anomalías (A-01..A-48) con clasificación, tratamiento y estado (cerradas/abiertas). Lista de pendientes: vacía. | Antes de cualquier corrección: verificar si la rareza ya está registrada. |
| `registro-riesgos.md` | Los 23 riesgos con impacto y probabilidad (resumidos en la sección 2). | En la planificación de la modernización. |
| `memoria-historica.md` | La historia del proyecto reconstruida (decisiones pasadas, trabajos abandonados). | Para no repetir decisiones ya tomadas ni revivir caminos ya cerrados. |
| `entrevista-negocio.md` | Acta de la entrevista de 2026-11-18: las decisiones P1..P25 con sus respuestas literales. | Para citar la voluntad del negocio. |
| `acta-cierre-pendientes.md` | Acta de cierre de 2026-12-01: respuestas a los últimos pendientes (credenciales, autoría, índice extinto, apelación). | Como fuente de las decisiones más recientes. |
| `contradiccion-01..14-*.md` | Las 14 contradicciones internas detectadas, cada una con su veredicto. | Cuando dos fuentes del sistema se contradigan. |
| `propuesta-particion-specs.md` | La propuesta que partió el sistema en 10 dominios, con la tabla de trazabilidad completa. | Para ver por qué cada regla/anomalía está en su spec. |

### Especificaciones formales (specs/001..010/)

Cada spec es de ingeniería inversa: documenta lo que el sistema YA hace, con
sus requisitos congelados, su checklist de calidad y su trazabilidad a reglas
(RN) y anomalías (A).

| Spec | Dominio | Trazabilidad | Rama |
|---|---|---|---|
| S-01 | Acceso, roles y personal | RN-01..06, 48, 49 · A-11, A-18, A-32½, A-41, A-43, A-24 | `001-acceso-roles-personal` |
| S-02 | Catálogo: publicación, precio y baja | RN-07..13 · A-03, A-06, A-09, A-42, A-24 (A-08 cerrada) | `002-catalogo-publicacion-precio` |
| S-03 | Compra, custodia y pago | RN-14..19, 21, 41 · A-02, A-04, A-33½ | `003-compra-custodia-pago` |
| S-04 | Cobro, comisiones y cierre de deals | RN-23, 29..33 · A-10, A-19, A-23, A-33½, A-44..A-46 | `004-cobro-comisiones-deals` |
| S-05 | Entrega, rechazo y recuperación | RN-20, 22, 24..27, 34..37 · A-01, A-07, A-14, A-27 | `005-entrega-claves-recuperacion` |
| S-06 | Búsqueda e índice de catálogo | RN-38..40 · A-20, A-22, A-26, A-28, A-30 | `006-busqueda-indice-catalogo` |
| S-07 | Dataset físico: cifrado, troceado e identificación | RN-42..44 · A-15, A-17, A-21, A-25 | `007-dataset-cifrado-receta` |
| S-08 | Tiempos y plazos | RN-45..47 · A-16, A-48 | `008-tiempos-plazos` |
| S-09 | Emergencia y ciclo de vida | RN-50, 51 · A-34½, A-47 | `009-emergencia-ciclo-vida` |
| S-10 | Gobernanza, infraestructura y deuda | inventario (12 estados) · A-05, A-12, A-13, A-21, A-29, A-31, A-35..A-40 | `010-gobernanza-infraestructura-deuda` |

Cobertura total: 50 reglas y 48 anomalías asignadas (A-32/33/34 repartidas por
mitades; A-24 compartida S-02/S-10). Ninguna queda sin spec.

### Suite de pruebas de caracterización (test/caracterizacion/)

235 pruebas que congelan el comportamiento actual, sin dependencias nuevas.

- **Cliente** (01-09): conversión de importes, búsqueda, identificador, cuenta
  atrás, receta del dataset, reparto 95/5, mutación de solicitudes, roles,
  taxonomías y formularios.
- **Contrato** (c01-c07): roles, catálogo, compra, entrega, retiro,
  recuperación y emergencia, ejecutadas en una cadena real en memoria.
- **Masters**: fotografía completa del cliente y del contrato (compra, entrega,
  cobro, recuperación), con saldos exactos.

**Ejecución** (desde la raíz del repositorio):

```
npm test        # red completa: 235 pruebas (cliente + contrato + masters)
```

**Regla de oro**: si una prueba falla, se corrige la PRUEBA, nunca el sistema.
Regenerar un master (`node
test/caracterizacion/contrato/master-contrato/generar.js`) SOLO con decisión
de negocio documentada.

---

## (4) Estado de la red de seguridad

### Congelado (235/235 en verde, ejecución de 2026-12-01)

- **Contrato on-chain** (98 pruebas): despliegue y roles; alta/baja de
  administradores y vendedores; las tres fronteras del pago con saldos en wei;
  custodia con precio no pagado; dinero congelado por propietario erróneo;
  entrega única e irrevocable; recuperación estricta que deshace la compra;
  las dos puertas de cobro con la frontera del segundo exacto (t+300 revierte,
  t+301 prospera); reparto 95/5 con wei huérfanos (99 → 94+4+1); retiro de
  comisiones; pausa total con lecturas vivas; destrucción con transferencia
  total y no-ops silenciosos posteriores.
- **Cliente** (137 pruebas): conversión de importes (32), búsqueda parcial y
  total (17), roundtrip del identificador (7), cuenta atrás e instante cero
  (14), receta física del dataset (19), reparto 95/5 (9), mutación de la lista
  de solicitudes (7), roles deducidos (8), taxonomías y formularios (incluida
  la seed que no interviene).
- **Masters**: fotografía del cliente (incluye el caso C5 de publicación) y
  fotografía del contrato de 18 pasos con saldos byte a byte.

### NO congelado (primera tarea de la siguiente fase)

1. **Las rutas HTTP**: las comunicaciones web del sistema (peticiones del
   navegador, respuestas del índice) no tienen ninguna prueba que congele su
   comportamiento. El servidor del repositorio, además, está extinto (banco de
   pruebas roto). Congelar el comportamiento HTTP observable es la PRIMERA
   tarea de la fase de modernización.
2. **La remesa end-to-end**: el recorrido completo «comprar → cifrar →
   entregar → descargar → descifrar» con datos reales a través de toda la pila
   (navegador, cadena, almacenamiento) no está cubierto como flujo único: cada
   tramo está congelado por separado, pero el viaje completo no. Congelar una
   remesa end-to-end es la SEGUNDA tarea de esa fase.

Complemento: el índice de catálogo está extinto (acta de cierre §2.5): sus
puntos de acceso se documentaron como contrato de reemplazo en S-02, S-03 y
S-06, no como sistema vivo.

---

## Anexo A — Glosario mínimo

| Término | Significado en este sistema |
|---|---|
| Dataset | El producto que se vende: un directorio de partes cifradas en el almacenamiento distribuido, identificado por el hash de ese directorio. |
| Identificador (id) | El hash del directorio de partes, escrito en base58 con prefijo «1220»; es la llave de todo el sistema. |
| Vendedor | Cuenta aprobada (por un administrador) que publica datasets con precio. |
| Comprador | Cuenta que compra; el rol se deduce por exclusión (no es administrador ni vendedor). |
| Administrador / Propietario | El propietario es quien despliega el sistema (único, nace con el rol); los administradores los nombra cualquier administrador y solo el propietario los destituye. |
| Custodia | Dinero del comprador retenido por el contrato desde el pago hasta el cobro del vendedor o la recuperación; registra el PRECIO, no lo pagado. |
| Deal (operación) | La compra concreta de un dataset por un comprador; «cerrada» cuando el vendedor cobra. |
| Comisión | 5 % del precio que el mercado retiene al vendedor al cobrar; acumulada en un contador sin consulta pública. |
| Wei | La unidad mínima de la moneda; todos los saldos congelados del paquete están en wei. |
| Wei huérfanos | Restos de la división 95/5 que quedan en el contrato sin dueño y sin camino para reclamarlos. |
| Reloj del vendedor | Arranca cuando envía las claves; le permite cobrar al vencer el plazo. |
| Reloj del comprador | Arranca cuando paga; le permite recuperar su dinero al vencer el plazo, si no hubo entrega. |
| Entrega | Envío único e irrevocable de la IV y la clave cifradas del dataset al contrato. |
| Autorización | Conformidad del comprador que permite al vendedor cobrar inmediatamente; irreversible e idempotente. |
| Rechazo | Acto del comprador que borra la entrega y reabre su recuperación; hoy inalcanzable desde la aplicación. |
| Recuperación | Devolución íntegra (100 %) al comprador, con la compra deshecha y recompra posible. |
| Pausa | Interruptor del propietario que congela toda mutación (las lecturas siguen vivas) sin mover el dinero custodiado. |
| Destrucción | Transferencia de TODO el balance (custodias incluidas) a la cuenta que el propietario designe; después, todas las llamadas prosperan vacías. |
| Índice | Catálogo externo público donde se publican y buscan los datasets; el actual está extinto. |
| Clúster IPFS | El almacenamiento distribuido donde viven las partes cifradas del dataset; el anclaje lo hace el navegador del vendedor. |
| Receta física | La regla congelada de troceado: partes de 30 000 000 bytes, nombres part_0000.txt con renombrado en 10/100/1000, enlace de tamaño 37. |
| Clave AES e IV | La llave aleatoria de 32 bytes y su vector de 16 bytes que cifran el dataset; generadas en el navegador; la «seed» no interviene. |
| Clave pública | La llave de recepción del comprador (para las claves cifradas); se deduce de su firma de compra, se registra una sola vez y no es rotable. |
| Seed | El texto que se pide al vendedor al publicar; hoy no interviene en nada (decisión ratificada: cumplirá su función diseñada en la modernización). |
| Golden master | La «fotografía» completa de una operación real (cliente o contrato) con saldos y valores exactos; solo se regenera con decisión de negocio. |
| Caracterización | Prueba que captura el comportamiento ACTUAL tal cual, sea correcto o no; la referencia de verdad de este paquete. |

---

**Estado del paquete**: completo. 10 specs aprobadas y publicadas en
`origin/main` (S-01..S-10 fusionadas desde `7776dd2f`), suite 235/235 en
verde, registro de pendientes de negocio vacío. Siguiente fase:
modernización, empezando por el congelado de rutas HTTP y de la remesa
end-to-end.
