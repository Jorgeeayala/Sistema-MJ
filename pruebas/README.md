# Entorno de pruebas

Este repositorio (`mauro-rojas-corp/Sistema-MJ`) es
una **copia** de `MJEstudioContable/Control-Total-Clientes-IVA` para probar
cambios sin tocar el original. Lo que funciona acá se pasa después al
original.

> La carpeta `pruebas/` es sólo de este entorno: **nunca** se pasa al
> repositorio original.

## Cómo trabajamos

1. **Pedido:** Mauro indica qué modificar.
2. **Cambio:** Claude lo hace en `main` de este repositorio, en uno o más
   commits que empiezan con `[CAMBIO-n]` (ej. `[CAMBIO-3] IVA: …`), y anota
   el cambio en la tabla de abajo como *En prueba*.
3. **Prueba:** Vercel publica solo la app de pruebas. Si el cambio toca la
   extensión, se regenera `pruebas/Extension-pruebas` y se recarga en Chrome.
   Si toca Apps Script, se regenera `pruebas/backend-pruebas/Codigo-PRUEBAS.gs`
   y se pega en el proyecto **de pruebas** (ver abajo).
4. **Aprobación:** si anda, el cambio pasa a *Aprobado*; si no, se corrige
   en un commit nuevo con el mismo `[CAMBIO-n]`.
5. **Pase al original:** se llevan los archivos de los commits `[CAMBIO-n]`
   aprobados (nunca `pruebas/`), con alguna de estas vías:
   - Claude abre un pull request en el original, si tiene permiso de
     escritura ahí (app de Claude instalada en `MJEstudioContable`).
   - O Claude entrega la lista de archivos y Mauro los sube con
     **Add file → Upload files**, como hasta ahora.
6. **Original al día:** si alguien sube cambios directamente al original, se
   traen acá antes de seguir (`git fetch` del original + merge) para no
   probar sobre una versión vieja.

### Registro de cambios

| Cambio | Descripción | Estado | Pasado al original |
| ------ | ----------- | ------ | ------------------ |
| —      | Copia inicial del original (`5f250f6`, 05/11/2026) | — | — |
| CAMBIO-1 | Ficha del cliente rediseñada (documentación recibida + aviso al Encargado) y Buzón con campana | En prueba | No |
| CAMBIO-2 | Guía interactiva del sistema (botón «?» y automática la primera vez) | En prueba | No |
| CAMBIO-3 | Sugerencias de los usuarios (lamparita junto al Buzón); el administrador las ve con el nombre | En prueba | No |
| CAMBIO-4 | Ambientación por época (fechas especiales y estaciones), guardada por usuario | En prueba | No |
| CAMBIO-5 | Traído de `Jorgeeayala/Sistema-MJ`: actualizar usuarios en «¿Quién sos?» y columnas parejas en la lista de clientes | En prueba | No |
| CAMBIO-6 | Cada hoja vence el mes siguiente (hoja OCTUBRE → noviembre): ficha, días de retraso y Vencimientos IVA | En prueba | No |
| CAMBIO-7 | Extensión 2.13: flujo del Formulario 120 + ícono MJ y ventana rediseñada (sesión por cliente, cierre de sesión confiable, ventanas como las abre Marangatu, completar al aparecer el formulario) | En prueba | No |
| CAMBIO-8 | Enlace «Sitio web del estudio» (menú lateral, Configuración, ingreso), editable por un administrador | En prueba | No |
| CAMBIO-9 | Sección «Libros IVA»: importar los libros de compras y ventas de SIGA (Excel/CSV) por cliente y mes, y consultarlos | En prueba | No |
| CAMBIO-13 | Mantenimiento (PR #4): cambio del token sin cortes (acepta API_TOKEN y API_TOKEN_ANTERIOR), APK 1.1, PENDIENTES al día | En prueba | No |
| CAMBIO-14 | Aviso diario de vencimientos al grupo contable por Whaticket (PR #5, `AppsScript-AvisoDiario.gs`). Mensaje corto: cantidades por encargado, sólo se nombran los que tienen monto a pagar | En prueba | No |
| CAMBIO-15 | Campo «Timbrado» en la carga de comprobantes del IVA (y columna en el PDF del libro) | En prueba | No |
| CAMBIO-16 | Sección «Comprobantes»: registro de facturas y notas de crédito por cliente y mes (timbrado, RUC con DV, moneda, imputación IVA/IRE/IRP) y botón «Traer al formulario» en el IVA | En prueba | No |
| CAMBIO-17 | Recibos de dinero en «Comprobantes»: emitidos por el cliente o por el estudio (honorarios), numerados solos y en PDF A4 original/duplicado con monto en letras; y recibidos por el cliente | En prueba | No |
| CAMBIO-18 | Importar el «Detalle de comprobantes registrados» de Marangatu (RG 90): al registro de Comprobantes (todos, sin duplicar) y en Libros IVA | En prueba | No |
| CAMBIO-19 | Traído de `Jorgeeayala/Sistema-MJ`: pestaña «XML / KuDE», lotes CDC y descarga directa de XML; extensión 2.15 (en los commits figura como CAMBIO-15) | En prueba (backend CDC nuevo: `AppsScript-CdcLotes.gs`) | No |
| CAMBIO-20 | «Subir documentos»: lectura con Claude de PDF, fotos y planillas de cualquier formato → revisión → registro; aviso para aceptar o rechazar cuando cambia un IVA ya cargado (también al importar libros); se quita «Cargar detalle de comprobantes» del IVA | En prueba | No |
| CAMBIO-21 | Unión con `MJBackendPy/Sistema-Mj` (XML / KuDE, lotes CDC, buscador, extensión 2.15) y lector XML SIFEN integrado en «Subir documentos» y en la pestaña XML («Pasar a Comprobantes») | En prueba | No |
| CAMBIO-22 | Descarga directa de XML: cada factura aparece apenas se baja, se ve el paso en curso (captcha con segundos), motivo de los fallos y aviso si la descarga se cortó; extensión 2.23 | En prueba | No |
| CAMBIO-23 | Carga con teclado: Enter pasa a la casilla siguiente (Shift+Enter, a la anterior), fecha dd/mm/aaaa que avanza sola, Enter en la última guarda y sigue; en el IVA, Enter con el monto vacío pasa a la categoría siguiente | En prueba | No |
| CAMBIO-24 | N° de comprobante con guiones automáticos y ceros completados (001001245 → 001-001-0000245); panel izquierdo que siempre entra en la pantalla | En prueba | No |
| CAMBIO-25 | RUC sólo por la API de TuRuc: al cambiar el RUC se reemplaza el nombre, RUC con DV del padrón, estado de la consulta visible; sin cálculo propio del DV ni autocompletado local | En prueba | No |
| CAMBIO-26 | Nombre → RUC: al escribir el nombre se buscan contribuyentes en TuRuc (aunque ya haya RUC); al elegir uno se actualizan nombre y RUC con DV; aviso si el nombre no corresponde al RUC | En prueba | No |
| CAMBIO-27 | Facturas y recibos en dólares: el tipo de cambio se completa solo con la cotización de la DNIT del día anterior (compras: vendedor; ventas: comprador); editable, con botón «Usar». Apps Script nuevo `AppsScript-Cotizaciones.gs` | En prueba | No |
| CAMBIO-28 | Vencimientos IVA: al marcar «Presentado» y volver a la lista, ya no queda «Al cliente» con días de retraso (la recarga pisaba el guardado); también cuenta el «Presentado» de la ficha del cliente; PDF con el estado «Al grupo» | En prueba | No |
| CAMBIO-29 | Comprobantes → botón «Marangatu»: archivo .zip para importar el registro de comprobantes (RG 90) del mes, con revisión previa; NC con timbrado de la factura asociada; al importar de Marangatu las NC quedan del lado correcto | En prueba | No |
| CAMBIO-30 | Comprobantes: «Total de la factura» y reparto entre gravado 10%, 5% y exento (todo a una tasa, con el IVA del ticket para súper/farmacia, o a mano con el resto al 10%); no guarda si no cuadra | En prueba | No |
| CAMBIO-31 | Compras: «Crédito fiscal deducible» 100% / 50% / 30% (Decreto 8175/2022), sólo clientes con IVA sin IRE ni IRP; al 120 pasa sólo la parte deducible; al elegirlo se imputa sólo a IVA; se recuerda por proveedor | En prueba | No |
| CAMBIO-32 | Carga a mano en Comprobantes → el cuadro del IVA del cliente y mes se crea o actualiza solo (aviso si está presentado o tocado a mano); el 30%/50% se aplica a la gravada del 10% y 5%; sólo cuenta lo imputado a IVA | En prueba | No |
| CAMBIO-33 | Apartado IRP: formulario 515 que se llena solo con lo imputado a IRP-RSP y formulario 516 con operaciones de capital; en Comprobantes, casilla del 515 y tipo «Otro ingreso / egreso» | En prueba | No |
| CAMBIO-34 | IRP: vencimiento por cliente, archivo anual para Marangatu (956), PDF del 515/516, traspaso de saldos del año anterior y bloque IRP en el aviso diario de marzo | En prueba | No |
| CAMBIO-33 | Vencimientos IVA: el editor espera las liquidaciones antes de abrirse (entrando desde la ficha del cliente arrancaba en blanco, «Pendiente», y podía pisar lo guardado); el «Presentado» del IVA cuenta en Estadísticas y Clientes | En prueba | No |
| CAMBIO-35 | Comprobantes → «Marangatu»: también baja el Excel para Starsoft SIGA (Compras y Ventas por separado), con el formato del «Detalle de comprobantes registrados» de Marangatu | En prueba | No |
| CAMBIO-36 | Excel para SIGA: lista de proveedores/clientes del mes con las cuentas que necesita cada uno, y consulta SQL de sólo lectura que dice cuáles faltan en SIGA y qué cuentas les faltan (código de empresa recordado por cliente) | En prueba | No |

### CAMBIO-1 · Ficha del cliente y Buzón

Archivos: `src/screens/ClientDetail.jsx`, `src/components/BuzonPanel.jsx`,
`src/components/PendingClientOpener.jsx`, `src/hooks/useAvisos.js`,
`src/ui-executive/recepcion-buzon.css`, `src/App.jsx`, `src/api.js`,
`src/utils.js`, `AppsScript-Avisos.gs` (nuevo) y
`AppsScript-Codigo.gs` (2 líneas en `doPost`).
`tools/smoke/server.mjs` suma `PLANILLA=mj` y el Buzón para probar sin Google.

Para probarlo con tu Apps Script:
1. En el proyecto, **+ → Secuencia de comandos** llamada `Avisos` y pegá
   `AppsScript-Avisos.gs`.
2. En `Code.gs`, dentro de `doPost`, justo antes de
   `return errorResponse('Acción desconocida: ' + action, 'UNKNOWN_ACTION');`
   agregá:
   ```
   const avisosResponse = handleAvisosAction(action, body, sessionUser, sessionRole);
   if (avisosResponse) return avisosResponse;
   ```
3. **Implementar → Administrar implementaciones → editar → Nueva versión**.
   La hoja `Avisos` se crea sola en la planilla de administración.
4. En tu PC: `git pull` y `npm run dev`.

Qué revisar:
- Ficha: botones Ventas / Compras / Nota de crédito / Despacho, resumen
  opcional de lo que llegó, Observaciones, fecha automática y
  **Registrar recepción y avisar**. En la planilla deben quedar `✓` (o
  `✓ resumen`), la observación y la fecha del día.
- Se registra aunque el cliente no tenga Encargado (sin aviso).
- Retraso de la documentación (ficha): cada hoja es el mes de los
  documentos y vence el mes siguiente (hoja OCTUBRE → VENC. 0 el 7/11,
  VENC. 3 el 13/11). Los papeles deben llegar hasta ese día; el 8/11 ya es
  1 día de retraso para VENC. 0. Si todavía no
  llegaron, "Documentación pendiente: N días de retraso" (hasta hoy); una
  vez registrada la llegada (columna Fecha), "Llegó con N días de retraso"
  queda fijo en esa fecha. Si llegó a tiempo, no aparece nada. El aviso del
  Buzón dice con cuántos días de retraso llegó.
- Vencimientos IVA: en la lista y en la liquidación, "N días de retraso" para
  cada cliente todavía no presentado cuyo vencimiento ya pasó.
- Color del vencimiento: chip "VENC. n" en la ficha y, al registrar, la fila
  se pinta de B a K en la planilla con el color de ese VENC. configurado en
  Vencimientos IVA. Si la fila no tiene RUC, se usa el color de la columna A.
- Datos del cliente: plegados por defecto, todos editables, Clave MH oculta.
- Buzón: entrar con el usuario Encargado, ver la campana con el número,
  abrir el aviso (queda leído y abre la ficha), filtros y "Marcar todo".


### CAMBIO-2 · Guía interactiva

Archivos: `src/components/GuidedTour.jsx` (nuevo), `src/guia/pasosGuia.jsx`
(nuevo: el texto de cada paso), `src/App.jsx` (botón «?» y apertura) y
`src/ui-executive/recepcion-buzon.css` (estilos `rx-tour-*`). No toca Apps
Script ni la extensión.

Qué revisar:
- La primera vez que cada usuario entra a un período, la guía arranca sola
  (se recuerda por usuario en ese dispositivo).
- Recorre Estadísticas, Clientes, la ficha, Vencimientos IVA y la barra de
  arriba; ADMINISTRADOR y SUPERUSUARIO ven además Asignar y Marcaciones
  (USUARIO: 20 pasos; administradores: 22).
- Oscurece la pantalla e ilumina el elemento del que habla; cambia sola de
  sección. En el celular apunta a la barra de abajo.
- Botones Anterior / Siguiente / Saltar guía, teclas ← → Enter y Esc.
- Al terminar vuelve a Clientes; el botón **?** de la barra la repite.
- Entra de verdad a cada parte: abre la ficha del primer cliente (cabecera y
  Registro de documentación) y su liquidación de IVA (formulario y ficha para
  el cliente), sin cambiar nada, y vuelve sola con «Volver» al seguir o al
  ir hacia atrás. Espera hasta 12 s a que cargue cada sección («Abriendo
  esta parte del sistema…»), pensado para la planilla real de Google.
- En el celular la tarjeta es compacta, va abajo y no tapa lo iluminado.

### CAMBIO-3 · Sugerencias

Archivos: `AppsScript-Sugerencias.gs` (nuevo), `AppsScript-Avisos.gs` (deriva
las acciones `sugerencias*`, así no se toca `Code.gs`),
`src/components/SugerenciasPanel.jsx` y `src/hooks/useSugerencias.js`
(nuevos), `src/App.jsx`, `src/api.js`, `src/guia/pasosGuia.jsx` (paso nuevo),
`src/ui-executive/recepcion-buzon.css` y `tools/smoke/server.mjs`.

Para probarlo con tu Apps Script:
1. **+ → Secuencia de comandos** llamada `Sugerencias` y pegá
   `AppsScript-Sugerencias.gs`.
2. En el archivo `Avisos`, reemplazá todo por el `AppsScript-Avisos.gs` nuevo.
3. **Implementar → Administrar implementaciones → editar → Nueva versión**.
   La hoja `Sugerencias` se crea sola en la planilla de administración.

Qué revisar:
- Lamparita al lado de la campana; abre una ventanita debajo.
- Usuario: elige Recomendación / Fallo / Consejo / Otro, escribe (hasta 1500
  caracteres) y envía. En **Mis sugerencias** ve si quedó Enviada, Vista por
  el administrador o Resuelta. Sólo ve las suyas.
- ADMINISTRADOR y SUPERUSUARIO: número rojo con las nuevas; en **Recibidas**
  ven todas con el nombre de quien la escribió, la fecha y la sección donde
  estaba; filtros Pendientes / Resueltas / Todas y por tipo; **Marcar
  resuelta** y **Reabrir**. Al abrir Recibidas, las nuevas pasan a vistas.
- En la planilla, hoja `Sugerencias`: una fila por sugerencia con usuario,
  rol, tipo, sección, texto, estado y quién la revisó.

### CAMBIO-4 · Ambientación por época

Archivos: `AppsScript-Preferencias.gs` (nuevo), `AppsScript-Avisos.gs` (deriva
las acciones `preferencias*`), `src/ambiente/ambientes.js`,
`src/ambiente/AmbienteIntro.jsx`, `src/ambiente/ambiente.css` y
`src/hooks/useAmbiente.js` (nuevos), `src/App.jsx`,
`src/components/SettingsDialog.jsx`, `src/api.js`, `src/guia/pasosGuia.jsx`
y `tools/smoke/server.mjs` (con `AMBIENTE=navidad` arranca con esa).

Para probarlo con tu Apps Script:
1. **+ → Secuencia de comandos** llamada `Preferencias` y pegá
   `AppsScript-Preferencias.gs`.
2. En el archivo `Avisos`, reemplazá todo por el `AppsScript-Avisos.gs` nuevo.
3. **Implementar → Administrar implementaciones → editar → Nueva versión**.
   La hoja `Preferencias` se crea sola (una fila por usuario).

Qué revisar:
- Configuración → **Ambientación** (un solo selector desplegable; la casilla
  de animación aparece sólo si hay una elegida): Ninguna (por defecto),
  Automática, y a mano: Navidad (1–26/12), Año Nuevo (27/12–2/1), Semana Santa (Ramos a
  Pascua, se calcula cada año), Independencia (10–15/5), San Juan (16–30/6),
  Verano (21/12–20/3), Otoño (21/3–20/6), Invierno (21/6–20/9) y Primavera
  (21/9–20/12). En Automática las fechas especiales ganan a la estación.
- Cambia los acentos (botones, menú), el panel de Estadísticas, un adorno al
  pie de la barra (guirnalda de luces en Navidad, franja tricolor en
  Independencia…) y un saludo «¡Felices fiestas, Nombre!» (en el celular,
  sólo el ícono). Los colores de vencimiento y los estados no cambian.
- Animación al ingresar: pocos copos, hojas o confeti repartidos en toda la
  pantalla (PC y celular) durante unos 6 segundos, sin bloquear la pantalla. Una vez por ingreso (no al recargar),
  se puede apagar y no aparece si el dispositivo pide reducir el movimiento.
  Al elegir una ambientación se muestra como vista previa.
- Se guarda en el usuario: la misma elección en la PC y en el celular; cada
  usuario tiene la suya.

### CAMBIO-5 · Cambios de `Jorgeeayala/Sistema-MJ`

Ese repositorio es una copia de este en el `9c1175b` (06/11) con 3 archivos
propios, que se trajeron tal cual (no los habíamos tocado después):
- `src/screens/NamePicker.jsx`: botón ↻ junto a «¿Quién sos?» que vuelve a
  leer la hoja Usuarios sin perder la lista visible; nombres largos en
  varias líneas.
- `src/styles.css`: estilos de esa pantalla.
- `src/ui-executive/preview.css`: columnas de la lista de clientes con una
  sola plantilla (más parejas y livianas).

### CAMBIO-6 · La hoja es el mes de los documentos

Antes (como en el original) cada hoja era el mes en que vencía: la hoja
OCTUBRE vencía en octubre y abría en Vencimientos IVA el período septiembre.
Ahora la hoja es el mes de los documentos y vence el mes siguiente:
- Hoja OCTUBRE 2026 → período fiscal octubre 2026 → VENC. 0 el 7/11,
  VENC. 3 el 13/11 … VENC. 9 el 25/11.
- Ficha: chip VENC., días de retraso y la llegada (cuenta desde el 1/11).
- Vencimientos IVA abre el período de la hoja («Octubre 2026 · Vence en
  noviembre 2026»); sin hoja elegida abre el mes anterior al actual.
- Las liquidaciones se guardan por período, así que no se mueve ningún dato.

Archivos: `src/iva/ivaCore.js` (`periodoFiscalDeHoja`), `src/iva/IvaModule.jsx`,
`src/screens/ClientDetail.jsx` y `src/guia/pasosGuia.jsx` (texto).

### CAMBIO-7 · Extensión 2.9: flujo del Formulario 120

Archivos: `Extension/` (`background.js`, `sesionBg.js`, `panelContent.js`,
`descargaContent.js`, `descargaBg.js`, `ivaContent.js` nuevo, `manifest.json`,
`README.md`) y los pasos que muestra la app (`src/iva/IvaEditor.jsx`).

Qué se corrigió:
- **Cerrar sesión no se ejecutaba:** `descargaContent.js` contestaba a todos
  los mensajes y tapaba al panel; la extensión creía que no había sesión.
  Además el panel hacía clic en «Salir» antes de responder (la respuesta se
  perdía con el cambio de página).
- **Otro cliente / mismo cliente:** recuerda con qué RUC entró; mismo cliente
  → reutiliza la sesión; otro → cierra la sesión (desde la ventana que tenga
  el menú o con la dirección de salida) y las pestañas del cliente anterior.
- **Cierre de sesión (2.10):** menú principal `/eset/` → «Salir»
  (`/eset/logout`), como en el portal real, y se cierran todas las demás
  ventanas de Marangatu de esa sesión (también desde el panel y la app).
- **Ventanas:** «Presentar Declaración» se abre en la misma ventana o en una
  nueva según el enlace de Marangatu.
- **Contexto del formulario:** `ivaContent.js` corre en todas las ventanas y
  marcos de Marangatu, elige 211 · Mensual · año · mes y espera a que aparezca
  el formulario (después de «Abrir declaración») para completarlo.

- **2.11:** «Salir» al primer intento (la respuesta del clic se perdía con
  el cambio de página) y el botón «Cerrar» de la declaración funciona (la
  ventana la abre la propia página de Marangatu; ventanas emergentes
  permitidas sólo para marangatu.set.gov.py).

- **2.12:** cerrar sesión con UN clic: «Salir» se pulsa apenas aparece (sin
  esperar la carga completa de la página, que en el portal real tarda) y el
  botón del panel queda en «Cerrando sesión…» hasta terminar.

Simulador: `pruebas/extension-sim/flujo-iva.mjs` (ver Extension/README.md).
Probado con un Marangatu simulado (acceso, menú del usuario con «Cerrar
sesión» escondido, «Presentar Declaración» en ventana nueva o en la misma,
formulario en la misma pantalla o en otra ventana, ventana sin menú): cliente
nuevo, mismo cliente, otro cliente desde una ventana sin menú, sesión
iniciada a mano y cierre desde la app.

### CAMBIO-8 · Sitio web del estudio

- Enlace discreto «Sitio web del estudio» (se abre en otra pestaña): al pie
  del menú lateral (PC), en **Configuración → Estudio** (PC y celular) y al
  pie de la pantalla «¿Quién sos?».
- Por defecto `https://mj-estudio-contable.lovable.app`. Un administrador lo
  cambia en **Vencimientos IVA → Colores y feriados → Nombre del estudio →
  Sitio web** (acepta `www.dominio.com.py`; vacío vuelve al de Lovable). Se
  guarda en la configuración de IVA (planilla), sin publicar de nuevo ni
  tocar Apps Script.

Archivos: `src/estudio/` (nuevo), `src/iva/ivaCore.js`, `src/iva/IvaModule.jsx`,
`src/components/DesktopSidebar.jsx`, `src/components/SettingsDialog.jsx`,
`src/screens/NamePicker.jsx`, `src/App.jsx`, `src/guia/pasosGuia.jsx`.

### CAMBIO-9 · Libros IVA (compras y ventas de SIGA)

Sección nueva **Libros IVA** («Libros» en el celular), para todos los usuarios.
- **Importar libro:** el Excel (o CSV) que exporta SIGA desde *Libro Iva
  Compra/Venta → Exportar Consulta*. Detecta compras o ventas, el mes, el
  año y el nombre del cliente del archivo, y propone el cliente de la lista
  (se puede cambiar; avisa si no se parece). Compara los totales leídos con
  la fila TOTAL del archivo antes de guardar. Un libro por cliente + mes +
  tipo: si ya existe, avisa quién lo importó y pregunta si reemplazarlo.
- **Consultar:** cliente + año → los 12 meses con Compras y Ventas (cargado o
  no); al abrir uno: resumen (gravadas, IVA, exentas, total), detalle con
  búsqueda por proveedor/cliente, RUC o documento, fila de totales, anulados
  tachados, cambio Compras ↔ Ventas y descarga en Excel.
- Eliminar: sólo ADMINISTRADOR y SUPERUSUARIO.

Para probarlo con tu Apps Script:
1. **+ → Secuencia de comandos** llamada `Libros` y pegá `AppsScript-Libros.gs`.
2. En `Avisos`, reemplazá todo por el `AppsScript-Avisos.gs` nuevo.
3. **Implementar → Administrar implementaciones → editar → Nueva versión**.
   La hoja `Libros IVA` se crea sola (una fila por libro; el detalle va
   repartido en celdas de hasta 45.000 caracteres).

Archivos: `AppsScript-Libros.gs` (nuevo), `AppsScript-Avisos.gs`,
`src/libros/` (nuevo), `src/api.js`, `src/App.jsx`,
`src/components/DesktopSidebar.jsx`, `src/components/MobileTabBar.jsx`,
`src/guia/pasosGuia.jsx`, `tools/smoke/server.mjs`.

### CAMBIO-19 · XML / KuDE (de Jorgeeayala/Sistema-MJ)

Unificación con el commit `dd191c3` de `Jorgeeayala/Sistema-MJ`
(«Actualizacion De Version Modulo XML/KUDE»), aplicado sobre CAMBIO-13.
Esa copia partía de CAMBIO-1 + lo traído en CAMBIO-5, así que lo único nuevo
era este commit.

- Pestaña «XML / KuDE» (junto a «Libros IVA»): cargar XML SIFEN, ver el KuDE
  e imprimirlo; «Imprimir todo» empaqueta de a 2 facturas cortas por hoja
  Oficio.
- Configuración → «Lotes XML (CDC)»: registrar los lotes de CDC que la
  extensión junta en Marangatu / eKuatia.
- Extensión **2.15** (2.13 de acá con el ícono MJ y la ventana nueva + 2.14 de
  Jorge): recolector de CDC en Marangatu y eKuatia, y descarga directa de XML
  (usa un servicio de captcha con clave propia: pestaña **Descargas** de la
  ventana de la extensión). Acepta las tres apps:
  `control-total-clientes`, `control-total-clientes-iva` y `sistema-mj`.
- Dependencias nuevas: `qrcode`, Tailwind 4 (sólo para `src/xml/xml.css`,
  sin preflight) y TypeScript. Hace falta `npm install`.
- XML de ejemplo para probar el KuDE: `pruebas/xml-kude/factura-prueba.xml`
  (factura de ₲ 131.000).

**Backend de los lotes:** `AppsScript-CdcLotes.gs` es el módulo original del
proyecto de Apps Script (no estaba en ningún repositorio; se sumó el
20/11/2026). Acciones de la app (`cdcCrearLote`, `cdcListarLotes`,
`cdcObtenerItems`, `cdcObtenerXml`, `cdcSubirXml`, `cdcReintentarFallidos`,
`cdcBorrarLote`) y del worker (`cdcTomarLote`, `cdcReportarItem`,
`cdcLiberarLote`). Lotes e ítems en las hojas «CDC Lotes» y «CDC Items» de la
planilla de administración; los XML en la carpeta de Drive «CDC XML
descargados» (hay que ejecutar una vez `autorizarDriveCdc`). El
`AppsScript-Avisos.gs` de este repo ya deriva las acciones `cdc*`.
Pendiente: la pestaña XML en la guía interactiva (`src/guia/pasosGuia.jsx`).

Archivos: `src/xml/` y `src/cdc/` (nuevos), `tsconfig.json`, `package.json`,
`package-lock.json`, `vite.config.js`, `src/App.jsx`, `src/api.js`,
`src/marangatu.js`, `src/styles.css`, `src/components/DesktopSidebar.jsx`,
`src/components/MobileTabBar.jsx`, `src/components/SettingsDialog.jsx`,
`Extension/` (manifest, background, popup y 10 archivos nuevos).

## Las tres piezas separadas

| Pieza | Real | Pruebas |
| ----- | ---- | ------- |
| Código | `MJEstudioContable/Control-Total-Clientes-IVA` | este repositorio |
| App | `https://control-total-clientes.vercel.app` | `https://sistema-mj.vercel.app` |
| Backend | Apps Script y planillas reales | proyecto `Control Total PRUEBAS` y planillas `PRUEBAS - …` con datos ficticios |
| Extensión | Ekuatia Login · `dffknnjnidhfldehfalchalikfkjbehm` | la misma (`Extension/`, ID fijo `dffknnjnidhfldehfalchalikfkjbehm`), que también acepta `https://sistema-mj.vercel.app`. `pruebas/Extension-pruebas` (`hljage…`) queda como alternativa |

## Armado (una sola vez)

### 1. Backend de pruebas (Apps Script, con datos ficticios)

No hace falta acceso a las planillas ni al Apps Script reales: el instalador
crea todo nuevo en tu Google Drive, con clientes inventados.

1. Entrá a <https://script.google.com> con tu cuenta de Google y tocá
   **Nuevo proyecto**. Arriba a la izquierda, renombralo a
   `Control Total PRUEBAS`.
2. En GitHub abrí `pruebas/backend-pruebas/Codigo-PRUEBAS.gs` y tocá el
   botón **Copy raw file** (ícono de copiar, arriba a la derecha del archivo).
3. En Apps Script, en `Código.gs`, borrá lo que haya, pegá y guardá
   (Ctrl+S).
4. En la barra de arriba elegí la función **`instalarEntornoPruebas`** y tocá
   **Ejecutar**. Google pide permisos la primera vez: **Revisar permisos** →
   tu cuenta → *Configuración avanzada* → *Ir a Control Total PRUEBAS* →
   **Permitir** (es tu propio script).
5. En el **Registro de ejecución** aparecen las dos planillas creadas, el
   `VITE_API_TOKEN` y los usuarios. Copiá el token (se vuelve a ver con
   `mostrarDatosEntornoPruebas`).
6. **Implementar → Nueva implementación** → engranaje → **Aplicación web**:
   *Ejecutar como*: **Yo**; *Quién tiene acceso*: **Cualquier usuario**.
   **Implementar** y copiá la **URL de la aplicación web** (termina en `/exec`).

Usuarios de prueba (PIN `1234` para todos): `Super Pruebas` (SUPERUSUARIO),
`Admin Pruebas` (ADMINISTRADOR) y `Usuario Pruebas` (USUARIO).

**Cuando cambia el backend** (`AppsScript-*.gs`): Claude regenera
`Codigo-PRUEBAS.gs`; se vuelve a pegar todo en `Código.gs`, se guarda y
**Implementar → Administrar implementaciones → editar (lápiz) → Versión:
Nueva versión → Implementar**. La URL no cambia. No volver a ejecutar el
instalador.

### 2. App de pruebas (Vercel)

1. En <https://vercel.com/new>, importá
   `mauro-rojas-corp/Sistema-MJ`.
2. Dirección fija: en **Settings → Domains** del proyecto, `sistema-mj.vercel.app`
   (si se cambia, regenerar la extensión con la nueva; ver abajo).
3. **Environment Variables:**
   - `VITE_BACKEND_URL` = URL `…/exec` del Apps Script **de pruebas**
   - `VITE_API_TOKEN` = el `API_TOKEN` **de pruebas**
   - `VITE_MARANGATU_EXT_ID` = `dffknnjnidhfldehfalchalikfkjbehm` (la extensión de `Extension/`)
4. **Deploy.** Usar siempre la dirección fija, no las de cada deploy.

### 3. Extensión de pruebas (Chrome)

Recomendado: un **perfil de Chrome aparte** ("Pruebas"), para que la
extensión real y la de pruebas no actúen las dos sobre Marangatu.

1. En ese perfil, `chrome://extensions` → **Modo de desarrollador** →
   **Cargar descomprimida** → carpeta `pruebas/Extension-pruebas`.
2. Verificá que se llame **Ekuatia Login PRUEBAS** y que el ID sea
   `hljageieeeljncgmbbpmkflpdminodom`.
3. Tras cada cambio en la extensión: `git pull` y **Recargar**.

Para regenerarla (después de tocar `Extension/`, o si cambia la dirección de
la app de pruebas):

```
node pruebas/generar-extension.mjs https://sistema-mj.vercel.app
```

## Ojo: lo que las pruebas NO aíslan

- **Marangatu es el portal real de la SET.** Los clientes de pruebas tienen
  RUC y Clave MH ficticios, así que el login automático falla (es lo
  esperado). Para probar Marangatu de punta a punta hace falta cargar a mano
  en la planilla de pruebas un cliente real: en ese caso se actúa sobre su
  cuenta real, y no se presenta nada.
- **WhatsApp Web es real**: probar el envío con el número propio.
- Las planillas de pruebas quedan en tu Drive: si cargás datos reales en
  ellas, compartirlas sólo con quien hace las pruebas.

### CAMBIO-15 · Timbrado en la carga de comprobantes

- En la ficha del IVA, con «Cargar detalle de comprobantes» activado, cada comprobante tiene ahora el campo **Timbrado**, junto al número.
- El campo acepta solo números (hasta 8). Si se pega con guiones o espacios (`1764-5321`), se limpian solos.
- El timbrado se guarda con el resto del detalle (campo `tb` en el JSON de la liquidación). No hace falta tocar el Apps Script.
- El PDF «Libro de compras y ventas» suma la columna **Timbrado**, entre Comprobante y Cliente/Proveedor.
- Archivos: `src/iva/IvaEditor.jsx`, `src/iva/ivaCore.js`, `src/iva/iva.css`.

### CAMBIO-16 · Registro de comprobantes (etapa 1)

Es la primera etapa del plan para cargar distintos tipos de documento. Cada comprobante se carga **una sola vez** por cliente, y cada impuesto lee de ahí lo que le corresponde.

- **Sección «Comprobantes»:** está en el menú lateral; en el celular aparece como «Comprob.». Se elige el cliente y el mes, y se ven:
  - el resumen del mes: ventas, compras e IVA imputado;
  - filtros por Ventas y Compras, y búsqueda por nombre, RUC, número o timbrado;
  - la tabla de comprobantes, que en el celular se muestra como tarjetas;
  - descarga en Excel.
- **Nuevo comprobante:**
  - **Operación y tipo:** venta o compra; factura o nota de crédito. En las notas de crédito se indica la factura que corrigen.
  - **Datos del documento:** fecha, condición, número (`1-1-123` se completa como `001-001-0000123`) y timbrado.
  - **Contraparte:** RUC y nombre. Si se escribe el RUC sin DV, el dígito verificador se completa solo; si el DV no coincide, aparece un aviso. Los RUC ya usados se sugieren con su nombre.
  - **Montos:** gravado 10%, gravado 5% y exento, con IVA incluido. El IVA y el total se calculan en el momento. Hay una opción para marcar el 5% agrícola.
  - **Moneda:** guaraníes o dólares. En dólares se acepta coma decimal y se pide el tipo de cambio.
  - **Imputación:** a IVA, IRE o IRP-RSP.
  - **«Guardar y cargar otro»:** deja la fecha, la operación y el tipo listos para el siguiente.
  - **Duplicados:** si ya hay un comprobante del mismo mes con el mismo número, timbrado y RUC, avisa y no lo guarda.
  - **Fecha de otro mes:** el comprobante se guarda en ese mes y se avisa antes de guardar.
- **IVA (Formulario 120):** en Vencimientos IVA → cliente aparece el aviso «N comprobantes imputados a IVA en el registro» con el botón **Traer al formulario**. Ese botón:
  - carga las casillas con lo imputado a IVA, incluyendo fecha, número, timbrado y RUC para el libro;
  - pide confirmar si ya había montos cargados, porque los reemplaza.
- **Backend:** archivo nuevo `AppsScript-Comprobantes.gs`, que crea la hoja «Comprobantes» con una fila por cliente y mes.
  - Cada alta, cambio o baja toca **un solo** comprobante, con bloqueo, así dos personas pueden cargar el mismo mes a la vez.
  - Todos los usuarios pueden cargar, editar y borrar. Queda registrado quién cargó y quién modificó cada comprobante.
- **Hay que pegar en Apps Script:** `AppsScript-Comprobantes.gs` (archivo nuevo) y el `AppsScript-Avisos.gs` actualizado. Después, publicar una nueva versión.
- **Otros cambios:**
  - El selector de cliente pasó a `src/comun/` y lo comparten Libros IVA y Comprobantes.
  - `MoneyInput` está ahora en su propio archivo y acepta decimales.
  - En la barra inferior del celular, «Estadísticas» se llama «Métricas» para que entren todas las pestañas.
- **Próximas etapas:**
  - 2 · Recibos de dinero, emitidos y recibidos.
  - 3 · IRP: Formularios 515 y 516 con la misma vista que en Marangatu.
  - 4 · Retenciones, autofacturas e importación RG 90.

### CAMBIO-17 · Recibos de dinero (etapa 2)

- **Dónde está:** en **Comprobantes → Nuevo comprobante**, arriba se elige el tipo: *Factura*, *Nota de crédito* o **Recibo de dinero**.
- **Quién emite el recibo:**
  - **Emitido por el cliente:** el cliente cobra. Se cargan quién paga (RUC y nombre), el monto, el concepto, las facturas que cancela, la forma de pago y el detalle (banco o cheque). La dirección, el teléfono y la ciudad del cliente son opcionales; se recuerdan en ese equipo para el próximo recibo.
  - **Recibido por el cliente:** se registra un recibo que le dieron al cliente, con su número y quién lo emitió.
  - **Emitido por el estudio (honorarios):** el que paga es el propio cliente y se completa solo. Los datos del estudio salen de *Vencimientos IVA → Colores y feriados → Datos del estudio para los recibos* (RUC, dirección, teléfono y ciudad, campos nuevos).
- **Numeración:** los recibos emitidos (por el cliente o por el estudio) se numeran solos al guardar (0000001, 0000002…).
  - Hay un contador por cliente y otro para el estudio, guardados en las propiedades del script (`CP_RECIBO_<RUC>` y `CP_RECIBO_ESTUDIO`).
  - Si se escribe un número a mano, por ejemplo para seguir la numeración de un talonario, se continúa desde ese.
  - Al editar un recibo se conserva su número, y no se permiten números repetidos en el mismo mes.
- **PDF:** con «Guardar y descargar PDF», o después con el ícono de impresora de la lista, se descarga una hoja A4 con **original y duplicado** y una línea de corte entre los dos. Lleva:
  - los datos de quien emite, el número y el monto destacado;
  - «Recibí de», la suma **en letras** (en guaraníes o en dólares con centavos), el concepto, las facturas y la forma de pago;
  - el lugar, la fecha y la línea de firma.
  
  Los datos de quien emite quedan guardados con el recibo, así una reimpresión sale igual que la original.
- **Lista:**
  - Hay una pestaña **Recibos**. Ventas y Compras muestran solo facturas y notas de crédito.
  - Se agrega la tarjeta «Recibos» al resumen.
  - El Excel incluye los recibos.
  - Los recibos **no** cuentan en los totales de ventas y compras ni pasan al Formulario 120.
- **Para que funcione con los datos reales:** pegar el `AppsScript-Comprobantes.gs` nuevo y publicar una nueva versión.

### CAMBIO-18 · Importar el detalle de comprobantes registrados de Marangatu

- **El formato:** es el Excel `DetalleComprobantesRegistrados_….xlsx` que baja de Marangatu (registro de comprobantes, RG 90). Trae una fila por comprobante con informante, informado, tipo de registro, tipo de comprobante, fecha, timbrado, número, CDC, montos gravados con IVA incluido, IVA, exento, total, imputación y comprobante asociado. Las columnas se reconocen por su título, no por su posición.
- **Comprobantes → «Importar de Marangatu»:**
  - Lee el archivo y muestra cuántos comprobantes hay de ventas y de compras, y de qué meses.
  - Compara el IVA calculado con el que trae el archivo.
  - Propone el cliente por el RUC del informante. Si ese RUC no está en la lista, se elige a mano; si no coincide con el cliente elegido, avisa.
  - Muestra una vista previa antes de importar.
  - Importa **todos** los comprobantes, de cualquier mes, cada uno en su mes, con su timbrado, el RUC del informado con el DV calculado, la condición y la imputación IVA/IRE/IRP.
  - Las notas de crédito pasan como NC, con el comprobante asociado. Los demás tipos (autofactura, boleta, ticket…) se cargan como factura, con el tipo original en la nota. El CDC también queda en la nota.
  - Si se vuelve a importar el mismo archivo, **no se duplica**: avisa «N ya estaban».
- **Libros IVA → Importar libro:** además de SIGA, acepta este archivo.
  - Arma el libro de ventas o de compras del mes. Si el archivo trae los dos, se elige con «Libro» y se importa otra vez.
  - Propone el cliente por el RUC del informante.
  - Avisa si el archivo trae comprobantes de otros meses que no entran en ese libro.
- **Backend:** acción nueva `comprobantesImportar`, que guarda en bloque, un mes por escritura, con bloqueo. Hay que pegar el `AppsScript-Comprobantes.gs` nuevo y publicar una nueva versión.
- **Prueba hecha:** con el archivo de ejemplo, 4 facturas de venta de octubre 2026. El IVA calculado coincide con el de Marangatu (Gs. 2.706.400) y el DV de los 4 RUC da bien. Ese archivo **no** se sube al repositorio.

### CAMBIO-20 · Lectura de documentos con Claude y aviso de cambio del IVA

- **Comprobantes → «Subir documentos»** reemplaza al botón «Importar de Marangatu», que ahora está incluido. Se pueden arrastrar **varios archivos a la vez**:
  - **Se leen en la app, sin costo:** el detalle de comprobantes de Marangatu.
  - **Los lee Claude**, a través de `AppsScript-Lectura.gs`: PDF (incluido el KuDE), fotos (JPG, PNG, WEBP; se achican a 2000 px antes de enviarlas), Excel o CSV de cualquier sistema (se convierten a texto en la app) y XML o TXT.
  - Si un archivo falla, se muestra su error y los demás siguen.
- **Cómo decide dónde va cada comprobante:** busca el RUC del emisor y del receptor en la cartera.
  - Si el cliente **emitió**, es una venta (o un recibo emitido).
  - Si **recibió**, es una compra (o un recibo recibido).
  - Si el emisor es el RUC del estudio, es un recibo de honorarios.
  - Si ninguno está en la cartera, usa el cliente elegido en pantalla, o pide elegirlo.
- **Revisión antes de guardar (no se guarda nada sin confirmar):** cada comprobante aparece con su cliente (se puede cambiar), su tipo, número, fecha, contraparte y total.
  - **En rojo** lo que falta (fecha, cliente, monto) o lo repetido entre los archivos subidos. Mientras haya algo en rojo no se puede guardar.
  - **En amarillo** lo que conviene revisar:
    - la lectura es dudosa;
    - el IVA o el total del documento no coincide con lo calculado;
    - el DV del RUC no coincide;
    - falta el timbrado;
    - lo que Claude haya anotado como duda.
  - Con el lápiz se abre el formulario completo para corregir; con la casilla se excluye un comprobante; con la papelera se quita.
  - Al guardar, lo que ya estaba en el registro no se duplica.
- **Aviso de cambio del IVA:** después de guardar documentos (y también al **importar un libro en Libros IVA**, que ahora pasa sus comprobantes al registro), si el cliente **ya tiene el IVA de ese mes cargado** y con el registro cambiaría, aparece un aviso con **Ahora** y **Con el registro** (IVA débito, crédito y resultado).
  - **Aceptar:** se reemplazan las ventas y compras del formulario por las del registro. Los saldos anteriores, las retenciones y los demás datos no se tocan.
  - **Rechazar:** **nada cambia**.
  - Si el IVA figura como presentado, avisa que puede hacer falta rectificar. Si no hay IVA cargado o no cambia nada, no aparece ningún aviso.
- **IVA:** se quitó la casilla «Cargar detalle de comprobantes»; el detalle se carga desde el registro. Los montos que vienen del registro muestran debajo, en gris, el número y la contraparte.
- **Backend nuevo, `AppsScript-Lectura.gs`:** la acción `lecturaDocumento` usa la clave, el límite diario y la hoja «Agente Uso» del módulo Agente, y pide a Claude una respuesta con formato JSON fijo (`output_config.format`).
  - El modelo es el del asistente (Haiku 5.5), o el que se ponga en la propiedad `LECTURA_MODELO` (por ejemplo `claude-sonnet-5-5` para fotos difíciles).
  - No guarda nada.
- **Hay que pegar:** `AppsScript-Lectura.gs` (nuevo), `AppsScript-Avisos.gs` y `AppsScript-Comprobantes.gs`, y publicar una nueva versión.
- **Pruebas hechas:**
  - Punta a punta en PC y celular con el servidor de prueba (la lectura con IA es simulada), incluidos los dos caminos del aviso (aceptar y rechazar).
  - Importación de un libro con aviso.
  - Simulador del Apps Script de lectura (8/8).
  - **Pendiente:** la lectura real con Claude, que se prueba una vez pegado el backend.

### CAMBIO-21 · Unión con MJBackendPy/Sistema-Mj y lectura de XML de factura electrónica

- **Unión del repositorio:** se trajo `MJBackendPy/Sistema-Mj` (ZIP de `main` del 20/11/2026). Ese repositorio partió de esta copia en el CAMBIO-18. Se unió con un merge de tres vías: lo de allá, más lo de acá (CAMBIO-20, lectura con Claude).
  - **Lo que trajo:**
    - pestaña **XML / KuDE** (`src/xml/`);
    - **lotes CDC** (`src/cdc/` y `AppsScript-CdcLotes.gs`);
    - buscador de Marangatu (`src/components/BuscadorMarangatu.jsx`);
    - `SettingsHost.jsx`;
    - extensión con asistente, recolector de CDC y descarga directa;
    - `tsconfig.json`, `tools/medir-configuracion.js` y la factura de ejemplo `pruebas/xml-kude/factura-prueba.xml` (datos ficticios).
  - **Lo que se borró allá y se acepta:** `metadata.json` (resto de AI Studio, sin uso) y `pruebas/Extension-pruebas/logo.png`.
  - **Conflictos:** solo en el registro, el generador del backend (se incluyen los dos módulos nuevos, Lectura y CdcLotes) y el backend combinado (regenerado).
  - Su «CAMBIO-19» (XML / KuDE) conserva el número; la lectura con Claude pasa a **CAMBIO-20**.
  - Hay dependencias nuevas, así que hace falta `npm install`. Vercel lo hace solo.
- **Lector XML unificado:**
  - En **Comprobantes → Subir documentos**, los **XML de factura electrónica SIFEN** (también los lotes con varias) se leen con el lector de la pestaña XML (`parseXmlToKudeMultiple`), **en la app, exactos y sin costo**. Se toman fecha, número, timbrado, CDC, condición, moneda y cambio, emisor y receptor con su DV, gravado 10% y 5% con IVA, exento, IVA y total. Después siguen la misma asignación de cliente por RUC, la misma revisión y el mismo aviso del IVA.
  - Las notas de remisión no tienen montos fiscales: se informan y no se cargan.
  - Un XML que no sea SIFEN lo lee Claude.
- **Pestaña XML / KuDE:** botón nuevo **«Pasar a Comprobantes»**. Manda las facturas cargadas a la misma pantalla de revisión, que guarda en el registro sin duplicar y avisa si cambia un IVA ya cargado.
- **Prueba hecha:**
  - Con `factura-prueba.xml`: Gs. 131.000, 110.000 al 10% y 21.000 al 5%, timbrado 17234567, fecha 15/01/2024, por los dos caminos. Al subirla de nuevo, detecta «1 ya estaban».
  - Se repitió la prueba completa de CAMBIO-20 (subir, revisar, aviso y aceptar), sin errores.
- **Para el backend real:** pegar también `AppsScript-CdcLotes.gs` si todavía no está en el proyecto de Apps Script. El `AppsScript-Avisos.gs` de este repositorio ya deriva `cdc*`, `lectura*` y `comprobantes*`.

### CAMBIO-22 · Descarga directa de XML más clara (extensión 2.23)

- **El problema:** con la descarga directa, la app no mostraba ninguna factura hasta que terminaban todas. Cada factura espera un captcha que resuelve un servicio externo, de a una, con hasta 120 s por intento y un reintento. Con el servicio lento parecía trabado.
- **Ahora:**
  - **Cada XML aparece en la lista apenas la extensión lo baja**, aunque falten otros.
  - Debajo de la barra se ve **qué está haciendo**, por ejemplo «Ahora: resolviendo el captcha para …567891 (45 s)».
  - Al terminar se muestra el **motivo** de los que fallaron, por ejemplo «El token de captcha no estuvo listo en 120 s».
  - Si Chrome detiene la extensión a mitad de camino, el estado sale como **interrumpido**: la app avisa y deja volver a empezar (solo baja lo que falta), en vez de quedar «Descargando…» para siempre.
- **El ritmo no se cambió:** sigue de a una, el modo «Actual (seguro)» del popup. En **Descargas → Ritmo** se puede elegir **«Prudente rápido (3 tokens)»**: resuelve 3 captchas en paralelo y las consultas a eKuatia siguen de a una, con pausa.
- **Archivos:**
  - `Extension/descargaDirectaBg.js`: estado con `paso`, `detalle` e `interrumpido`, y segundos de espera del captcha.
  - `Extension/manifest.json`: versión 2.23.
  - `src/xml/XmlToolModule.jsx`: muestra incremental, detalle y motivos.
  - `tools/smoke/server.mjs`: lotes CDC mínimos para probar.
  - Se regeneró `pruebas/Extension-pruebas`.
- **Prueba hecha:**
  - Con una extensión simulada (3 facturas, una cada 4 s, la tercera falla): aparecen 1, después 2, se ve el captcha en curso y al final el motivo del fallo.
  - Con la extensión real en Chrome sin pantalla: un trabajo que quedó «corriendo» de un worker anterior se informa como interrumpido y no bloquea uno nuevo.

**Ajuste (20/11):** si el Apps Script publicado es anterior al CAMBIO-18 y no tiene `comprobantesImportar`, la app guarda igual. Pasa los comprobantes de a uno con `comprobantesGuardar` y cuenta los repetidos («N ya estaban»). Esto vale para «Subir documentos», «Pasar a Comprobantes» y Libros IVA. Antes mostraba «El backend todavía no tiene la importación». En el servidor de prueba se simula con `SIN_IMPORTAR=1`. Probado: la primera carga guarda 3 y la segunda avisa «3 ya estaban».

### CAMBIO-23 · Carga rápida con Enter

- **Formulario de comprobantes** (facturas, notas de crédito y recibos, imputados a IVA, IRE o IRP; también al revisar lo leído en «Subir documentos»):
  - **Enter** pasa a la casilla siguiente y **Shift+Enter** a la anterior. Recorre fecha, condición, número, timbrado, RUC, nombre, moneda, montos, imputación y nota.
  - Al salir del RUC se completa el dígito verificador. Si el RUC ya se usó antes, el **nombre se completa solo y Enter lo saltea**.
  - **Enter en la última casilla guarda**. Si es un comprobante nuevo, deja el formulario listo para el siguiente, con la misma fecha, tipo y operación, y el cursor en la fecha. Si falta algo, muestra el error y no guarda.
- **Fecha nueva (`src/comun/FechaInput.jsx`):**
  - Se escribe solo con números (`05102026` → `05/10/2026`) y **al completar los 8 dígitos pasa sola** a la casilla siguiente.
  - **Atajos:** `7` + Enter → día 7 del mes del período que se está viendo; `0510` + Enter → 05/10 del año del período.
  - El botón del calendario abre el selector de siempre.
- **Editor del IVA:** Enter con monto agrega otra línea en la misma categoría (como antes). **Enter con el monto vacío pasa al primer monto de la categoría siguiente**, en vez de quedarse en la misma casilla. Shift+Enter vuelve al monto anterior.
- **Archivos:**
  - `src/comun/navegacionEnter.js` (reutilizable en cualquier formulario: `onKeyDown={(e) => manejarEnter(e, { alFinal })}`; con `data-saltar-si-lleno` y `data-sin-enter`);
  - `src/comun/FechaInput.jsx` y `fechaInput.css`;
  - `src/comprobantes/FormComprobante.jsx`;
  - `src/iva/IvaEditor.jsx`.
- **Prueba hecha:**
  - Recorrido completo solo con el teclado en el servidor de prueba: fecha, Enter por todas las casillas, Shift+Enter, guardar con Enter, atajo del día, nombre salteado con RUC conocido.
  - Enter en el editor del IVA (con monto, vacío y Shift+Enter).

### CAMBIO-24 · Número de comprobante automático y panel izquierdo que entra en cualquier pantalla

- **N° de comprobante** (y «Factura que corrige» en las notas de crédito):
  - Se escriben solo los dígitos y los **guiones se ponen solos**: `001001245` → `001-001-245`.
  - Al pasar de casilla, con Enter, Tab o el mouse, **se completan los ceros**: `001-001-0000245`.
  - Con los 13 dígitos completos (`0010010000540`) pasa solo al timbrado.
  - Si se escriben guiones propios (`1-1-77`), se respeta lo escrito y al salir queda `001-001-0000077`.
  - Archivos: `mascaraNumero` en `comprobantesCore.js` y `FormComprobante.jsx`.
- **Panel izquierdo (escritorio):** nunca es más alto que la ventana.
  - En pantallas de hasta 820 px de alto se compacta.
  - Hasta 760 px de alto se ocultan las descripciones bajo cada sección.
  - Si aun así no entra (pantallas muy chicas o mucho zoom), se desplaza dentro del panel, con una barra fina. Antes se cortaba lo de abajo.
  - En celular y tablet vertical sigue la barra inferior con el menú ☰.
  - Archivo: `src/ui-executive/preview.css`.
- **Prueba hecha:**
  - Panel medido en 1366×640, 1280×720, 1440×900, 1920×1080 y 1024×600: entra completo, sin desplazar. En 900×560 se desplaza y se llega a todo. 768×1024 y 390×844 usan la barra inferior.
  - Número probado: escritura, Enter, 13 dígitos, guiones propios y borrado.

### CAMBIO-25 · RUC completado sólo con la API de TuRuc

- **La falla:** al escribir un RUC se completaba el nombre, pero al **cambiar el RUC el nombre quedaba el del anterior**. Pasaba porque solo se completaba si la casilla estaba vacía. Además se mezclaban tres fuentes: el padrón de TuRuc, un cálculo propio del dígito verificador al salir de la casilla y una lista local de RUC ya usados.
- **Ahora el RUC y el nombre salen únicamente de TuRuc** (`padronRuc.js`):
  - Cada vez que cambia el número de RUC, se **borra al instante el nombre que se había completado** con el RUC anterior, se consulta TuRuc y se ponen el **RUC con el DV del padrón** y la **razón social**.
  - El nombre se reemplaza aunque se haya escrito a mano para el RUC anterior.
  - Debajo de la casilla se ve el estado de la consulta:
    - «Buscando en el padrón…»;
    - «✓ razón social», con el estado del contribuyente si no es ACTIVO (por ejemplo «CANCELADO»);
    - «No figura en el padrón de TuRuc», para revisar el número o cargar el nombre a mano;
    - «No se pudo consultar TuRuc», sin conexión o lento.
  - **No se calcula el DV en la app.** Se quitó el cálculo al salir de la casilla y el aviso de «DV no coincide» en este formulario. Si TuRuc no responde, el RUC queda como se escribió.
  - La lista de RUC ya usados se sigue ofreciendo para elegir, pero ya no completa el nombre por su cuenta: eso lo hace TuRuc.
  - **Al abrir un comprobante guardado para editarlo** no se consulta ni se pisa el nombre guardado hasta que se cambie el RUC.
  - En la memoria del navegador, un «no figura» se recuerda 1 día (puede ser un RUC recién inscripto); los encontrados, 30 días, como antes.
- **Prueba hecha** (con TuRuc simulado): RUC encontrado; cambio de RUC (el nombre se borra al instante y se reemplaza); RUC inexistente; TuRuc caído; contribuyente cancelado; nombre escrito a mano y cambio de RUC; edición de un comprobante guardado (0 consultas, nombre intacto). También se repitió la carga solo con el teclado (CAMBIO-23).

### CAMBIO-26 · Buscar por nombre en TuRuc y actualizar el RUC

- **Casilla del nombre** del comprobante (componente nuevo `src/comprobantes/NombrePadron.jsx`):
  - Al escribir 3 letras o más se buscan contribuyentes en TuRuc, **aunque ya haya un RUC cargado**, y aparece una lista con razón social, RUC con DV y estado si no es ACTIVO.
  - Se elige con el mouse o con el teclado: **↑ ↓ y Enter** (el primero ya viene marcado). Al elegir, **se actualizan el nombre y el RUC** con el DV del padrón y se pasa a la casilla siguiente.
  - **Escape** cierra la lista sin cerrar el formulario.
  - Si se escribe un nombre sin elegirlo de la lista y no corresponde al RUC cargado, aparece el aviso «El nombre no corresponde al RUC cargado (…): elegí de la lista para actualizar el RUC».
- Reemplaza a la lista nativa del navegador, que solo sugería cuando el RUC estaba vacío.
- El contribuyente elegido queda en la memoria del padrón, así el RUC no se vuelve a consultar.
- `navegacionEnter.js` ignora un Enter que ya usó la casilla (`defaultPrevented`), para no saltar dos casillas.
- **Prueba hecha** (TuRuc simulado):
  - RUC `123456` → `123456-7` y «PEREZ GOMEZ, JUAN».
  - Escribir «BENITEZ» muestra 2 contribuyentes; elegir con teclado actualiza RUC y nombre y pasa a Moneda.
  - Elegir con el mouse.
  - Escape no cierra el formulario.
  - Nombre sin elegir → aviso.
  - Cambiar el RUC después vuelve a poner el nombre del padrón.

### CAMBIO-27 · Cotización de la DNIT del día anterior en comprobantes en dólares

- **Antes** el tipo de cambio se cargaba siempre a mano.
- **Ahora**, en factura, nota de crédito o recibo con **moneda Dólares** y fecha cargada, el «Tipo de cambio» se completa solo con la cotización publicada por la DNIT para el **día anterior** a la fecha del comprobante:
  - **Compras** (recibido por el cliente): tipo de cambio **vendedor** (columna Venta).
  - **Ventas** (emitido por el cliente): tipo de cambio **comprador** (columna Compra).
  - Si la DNIT todavía no publicó ese día, se toma el último publicado (hasta 10 días hacia atrás) y se muestra la fecha usada.
- Debajo de la casilla: «DNIT dd/mm/aaaa · vendedor: Gs. X». Si el valor de la casilla es distinto aparece **«Usar»** para ponerlo.
- **No se pisa** un tipo de cambio escrito a mano, ni el de un comprobante guardado o leído de un documento. Sí se actualiza si era el automático y se cambia la fecha o Compra/Venta.
- La casilla acepta decimales (6.425,09).
- **Backend:** archivo nuevo `AppsScript-Cotizaciones.gs`, acción `cotizacionDolar { fecha }`, enrutada desde `AppsScript-Avisos.gs`.
  - Lee las páginas mensuales «Tipos de cambios del mes de …» de dnit.gov.py. Reconoce el mes por el título, porque las direcciones no siguen un patrón.
  - Meses cerrados: guardados para siempre en Script Properties. Mes en curso: 3 horas en caché, y se vuelve a leer si falta el día pedido.
  - En el navegador cada fecha se recuerda (`cotizacionDnit.js`).
- **Prueba hecha:**
  - Parser con páginas simuladas idénticas a las de la DNIT: día anterior; cambio de mes (01/11 → 31/10); día no publicado → último publicado; fecha inválida.
  - Formulario (Playwright, backend simulado): compra → vendedor; pasar a venta → comprador; valor a mano + cambio de fecha → no se pisa y aparece «Usar»; guardar y volver a abrir → se conserva, 0 consultas.

### CAMBIO-28 · «Presentado» que no se reflejaba en Vencimientos IVA

- **Síntoma:** se cambiaba el Estado a «Presentado» en el IVA de un cliente y, al volver a la lista, seguía «Al cliente» con días de retraso. Se corregía solo al tocar Actualizar o con la recarga automática de cada minuto.
- **Causa:** al volver, la lista pedía los datos al servidor **al mismo tiempo** que se guardaba el cambio. En Apps Script el guardado tarda 1–3 s, así que la respuesta traía el estado anterior y pisaba el nuevo.
- **Arreglo** (`IvaModule.jsx`, `IvaEditor.jsx`):
  - Al volver, la lista espera a que termine el guardado y recién entonces recarga.
  - Mientras haya un guardado en curso, o si lo de la pantalla es más nuevo (`actualizado`), una respuesta del servidor no lo reemplaza. Esto también vale para la recarga automática.
- **Además:**
  - Si la planilla tiene la columna «Presentado» y en la ficha del cliente figura SÍ, en la lista cuenta como Presentado y no muestra retraso, igual que en el aviso diario. En el editor aparece una nota.
  - El PDF de la lista no tenía texto para el estado «Al grupo»; ahora lo tiene.
- **Prueba hecha** (Playwright, backend simulado, guardado con 2,5 s de demora como Apps Script):
  - Antes del arreglo: Presentado → volver → «Al cliente | 17 días de retraso».
  - Después: «Presentado | sin retraso» enseguida, a los 4 s y tras Actualizar. En el servidor quedaron los guardados `env` y `pres` en orden.

### CAMBIO-29 · Archivo RG 90 para importar en Marangatu

- Primer paso para reemplazar la carga de facturas del SIGA: lo cargado en **Comprobantes** se sube a Marangatu con un archivo, sin volver a tipearlo.
- **Botón «Marangatu»** (junto a Excel) → ventana de revisión del mes del cliente:
  - Cuántos van a **Ventas** (facturas emitidas y NC recibidas) y a **Compras** (facturas recibidas y NC emitidas), según la guía de la DNIT.
  - **Para corregir**: los que Marangatu rechazaría, con el motivo y un botón **Corregir** que abre el comprobante. Al guardar, la ventana se actualiza.
    - Motivos: timbrado que no tiene 8 dígitos, número sin la forma 001-001-0000001, total en cero, falta el tipo de cambio, proveedor sin RUC en compras, falta el impuesto imputado en ventas, NC sin número o timbrado de la factura que corrige.
  - No van los recibos de dinero ni los comprobantes con fecha de otro mes; se avisa cuántos son.
  - **Descargar .zip**:
    - Nombre `RUC_REG_MMAAAA_V0001` (sin DV); el número cambia en cada descarga.
    - Adentro, un .txt UTF-8 separado por tabulaciones, sin encabezado: ventas de 19 columnas y compras de 20 (con «No imputa»).
    - Montos en guaraníes enteros; los de dólares se pasan con el tipo de cambio y van con moneda extranjera «S».
    - Si son más de 5.000 comprobantes, se divide en varios archivos.
  - Tipo de comprobante: factura 109, NC 110. Lo importado de Marangatu con otro tipo en la nota (ticket 112, autofactura 101, nota de débito 111, despacho 107…) conserva su código.
  - Identificación: RUC con DV → 11 (sin DV); sólo números → cédula 12; vacío → «Sin nombre» 15 con «X».
- **Nota de crédito:** casilla nueva «Timbrado de esa factura», que el archivo exige. Se guarda en el Apps Script (actualizar `AppsScript-Comprobantes.gs`).
- **Corrección al importar el detalle de Marangatu:** en Marangatu las NC recibidas se registran en Ventas y las emitidas en Compras, y la app las importaba al revés. Una NC de un proveedor entraba como emitida por el cliente y restaba ventas en vez de compras. Ahora quedan del lado correcto y traen el timbrado de la factura asociada en su casilla.
- **Prueba hecha:**
  - Generador (Node): factura de venta, factura de compra a crédito, NC recibida, NC emitida (con el timbrado en el texto viejo «· timbrado …»), compra en USD (110 × 6.412,54 = 705.379), venta sin RUC (15/X), compra sin imputar (No imputa S), ticket 112 (sólo total), recibo excluido, comprobante de otro mes excluido, uno con errores.
  - El .zip pasa `unzip -t`.
  - Pantalla (Playwright): 3 comprobantes cargados; la NC sin timbrado asociado aparece en «Para corregir»; Corregir → guardar → 2 en Ventas y 1 en Compras; descarga `80001184_REG_102026_V0001.zip` con las 3 filas correctas.
  - Importador: una NC en VENTAS queda «compra» (recibida) y una en COMPRAS queda «venta» (emitida).

### CAMBIO-30 · Total de la factura y reparto entre 10%, 5% y exento

- **Pedido:** cargar el total de la factura y que se reparta en las gravadas y el IVA. En el súper y la farmacia un mismo ticket mezcla tasas: el 5% es para la canasta básica (arroz, fideos, aceite, yerba, leche, huevos, harina, sal) y los medicamentos, y el resto va al 10%.
- **En el formulario** (factura y nota de crédito), dentro de los montos:
  - **Total de la factura** primero, y **Repartir** con estas opciones:
    - **Todo 10%** (lo que viene marcado en un comprobante nuevo), **Todo 5%** o **Exento**.
    - **Con el IVA del ticket:** se copian «IVA 10%» e «IVA 5%» de la liquidación del ticket. Gravado 10% = IVA × 11, gravado 5% = IVA × 21, y lo que sobra del total es exento. Si el ticket redondea unos guaraníes, se ajusta solo.
    - **A mano:** al cargar el 5% o el exento, lo que falta para el total va al 10%. Escribir cualquier columna pasa a este modo.
  - El cuadro de la derecha muestra el total y el **IVA total**.
  - Si las columnas no suman el total, aparece «Faltan Gs. X…» o «suman Gs. X más…», y **no deja guardar** hasta que cuadre.
  - Al editar un comprobante guardado, el total es la suma de sus columnas y el modo es «A mano». El total no se guarda aparte: es la suma, como siempre.
  - En dólares funciona igual, con decimales.
- Función `repartirTotal` en `comprobantesCore.js`.
- **Prueba hecha:**
  - Función (Node): 10.000 todo 10%, 5% y exento. Ticket con IVA 600 / 150 → 6.600 / 3.150 / 250. Ticket con redondeo (9.980, IVA 545 / 190) → 5.990 / 3.990 / 0. Resto al 10%. Montos en USD.
  - Pantalla (Playwright): total 10.000 → Todo 10% → Todo 5% → IVA del ticket → 5% a mano (el 10% se recalcula a 7.650) → 10% a mano (aviso «Faltan Gs. 2.650», no guarda) → vuelve a cuadrar y guarda → al editar, total 10.000 y «A mano». Vista de celular (390 px) revisada.

### CAMBIO-31 · Crédito fiscal deducible al 30% y al 50%

- **Norma:** Decreto 8175/2022 (modifica el art. 19 del Decreto 3107/2019).
  - Alcanza a los prestadores de servicios personales y profesionales que tienen **únicamente** esa actividad, sin IRE simple ni general.
  - Alimentos (súper) y compra de vehículos: hasta el 30% del IVA crédito.
  - Alquiler de inmueble compartido con la vivienda y servicios básicos (luz, agua, teléfono): 50%.
  - Un local usado sólo para trabajar se deduce entero.
- **En el formulario** (sólo compras, facturas y NC):
  - Casilla «Crédito fiscal deducible» con 100% (por defecto), 50% y 30%, una ayuda corta y el cálculo («IVA Gs. 750 → deducible Gs. 225»).
  - Se ve en todas las compras, sin marcar clientes (lo pidió el estudio).
- **Se recuerda por proveedor:** al cargar otra compra del mismo RUC viene con el último porcentaje usado. Elegirlo a mano manda.
- **Qué cambia y qué no:**
  - La factura se registra **completa**: montos, total, tabla y archivo para Marangatu (RG 90) no cambian.
  - Al pasar al **120** sólo entra la parte deducible de la gravada (30% o 50%), con la etiqueta «30% deducible · proveedor». El exento no cambia.
  - El saldo de IVA del mes usa el IVA deducible.
  - En la tabla aparece la etiqueta «30% créd.».
  - El Excel suma dos columnas: «% crédito deducible» e «IVA deducible».
- Se guarda en el campo `deducible` (100/50/30). **Hay que actualizar `AppsScript-Comprobantes.gs`**; sin eso vuelve a 100% al guardar.
- **Prueba hecha:**
  - Cálculo (Node): súper con IVA 750 al 30% → 225. Alquiler de casa al 5% (IVA 100.000) al 50% → 50.000. Una venta nunca toma porcentaje. Un valor inválido vuelve a 100. El saldo de IVA del mes da bien. Al 120 pasan 1.980 al 10% (IVA 180) y 945 al 5% (IVA 45) = 225.
  - Pantalla (Playwright): en ventas no aparece; en una compra nueva viene 100%; se elige 30% → cálculo, guardar → etiqueta en la tabla; otra compra del mismo proveedor viene al 30%; otro proveedor viene al 100%; elegido a mano (50%) no se pisa al volver al proveedor anterior.
- **Ajuste (pedido del estudio):** la aclaración dice «sólo IVA (sin IRE ni IRP)» y «cuenta sólo para el IVA». Al elegir 30% o 50%, el comprobante queda imputado **sólo a IVA** (se destildan IRE e IRP; se pueden volver a marcar a mano). Probado: compra con IVA + IRP-RSP → al elegir 30% queda sólo IVA.

### CAMBIO-32 · El IVA del cliente se arma solo al cargar comprobantes a mano

- **Pedido:** cargar todo desde Comprobantes y que quede registrado en el cuadro del IVA del cliente de ese mes, sólo con lo imputado a IVA. Lo imputado sólo a IRP no lo afecta; para eso habrá otra sección.
- **Al guardar o borrar a mano** un comprobante imputado a IVA (o que lo estaba antes del cambio), `sincronizarTrasCambio` en `sincronizarIva.js`:
  - **Sin IVA ese mes** → lo crea con los comprobantes del registro (aviso «IVA de … creado con los comprobantes»).
  - **IVA igual al registro antes del cambio**, sin resultado manual y sin presentar → lo actualiza solo (aviso «IVA de … actualizado»).
  - **Presentado, con resultado manual o con montos tocados a mano** en el cuadro → aparece el aviso de siempre: «Ahora» y «Con el registro», para aceptar o rechazar. No se pisa en silencio.
  - Si el comprobante cambia de mes, se revisan los dos meses.
  - Si falla, avisa que se puede usar «Traer al formulario».
- Sólo cuentan los comprobantes **imputados a IVA**. Si se imputa sólo a IRP o IRE, el IVA no se toca y no aparece el bloque de crédito deducible.
- **30% / 50% sobre la gravada:**
  - El porcentaje se aplica a la gravada del 10% y del 5%. El formulario muestra «Gravado 10% Gs. 6.600 → 1.980 · Gravado 5% Gs. 3.150 → 945 · IVA deducible Gs. 225».
  - Al cuadro del IVA pasa esa gravada recortada.
  - El Excel suma «Gravado 10% deducible» y «Gravado 5% deducible».
- **Prueba hecha** (Playwright, backend simulado):
  1. Primera compra imputada a IVA → IVA de octubre creado.
  2. Súper al 30% → actualizado; al cuadro pasan 1.980 (10%), 945 (5%) y 250 (exento).
  3. Compra sólo IRP → no se toca el IVA y no aparece el bloque deducible.
  4. Con el IVA marcado Presentado → aviso con crédito 1.134 → 2.043; al aceptar se actualiza y sigue Presentado.

### CAMBIO-33 · «Presentado» del IVA que volvía a Pendiente y no sumaba en Estadísticas

- **Síntoma:** se marcaba «Presentado» en Vencimientos IVA y, al volver a entrar, el cliente aparecía «Pendiente». Además, Estadísticas no lo contaba como presentado.
- **Causa 1 (vuelta a Pendiente):** entrando desde la ficha del cliente (botón de la liquidación IVA), el editor se abría **antes** de que llegaran las liquidaciones del servidor. Arrancaba con una liquidación en blanco: «Pendiente», sin montos y con los saldos del mes anterior en 0. Si se tocaba algo, esa liquidación vacía se guardaba encima de la real.
- **Arreglo 1** (`IvaModule.jsx`): el editor espera a que lleguen las liquidaciones del período («Cargando liquidación…») y recién ahí se abre, con lo guardado.
- **Causa 2 (Estadísticas):** Estadísticas y la lista de Clientes sólo miraban la columna «Presentado» de la planilla. El estado del IVA no contaba.
- **Arreglo 2** (`ClientsContext.jsx`):
  - Un cliente cuenta como presentado si lo dice la planilla **o** si su IVA del período está en «Presentado», igual que en el aviso diario.
  - El cambio hecho en el IVA se refleja al instante. Lo que marcan otros usuarios aparece al entrar a la hoja o con «Actualizar».
  - El botón de Presentado de la lista sigue escribiendo sólo la columna de la planilla.
- **Prueba hecha** (backend simulado con las columnas de la planilla del estudio, 1,5 s de demora):
  - Antes: Presentado guardado → ficha del cliente → IVA → el editor mostraba «Pendiente». Estadísticas: 0 presentados.
  - Después:
    - Desde la ficha, «Cargando liquidación…» y luego «Presentado».
    - Estadísticas: 1 presentado. Al pasar a Pendiente baja a 0 al instante; al volver a Presentado y recargar la página sigue en 1.

### CAMBIO-33 · Apartado IRP (formularios 515 y 516)

- **Reglas** (Ley 6380/2019, Decreto 3184/2019, RG 69/2020, RG 04/2018, instructivo del 515, especificación técnica de la RG 90):
  - Ingresos sin IVA.
  - El IVA usado como crédito fiscal no se deduce en el IRP.
  - Egresos deducidos hasta el monto de los ingresos gravados.
  - Donaciones y diezmos hasta el 5% de la renta bruta.
  - La pérdida de años anteriores compensa hasta el 20% de la renta neta.
  - Tasas progresivas: 8% hasta Gs. 50.000.000, 9% hasta 150.000.000, 10% por encima.
  - IRP-RGC al 8%: en ventas y alquileres se toma la menor entre renta real y presunta (30% / 50%); regalías al 70%.
- **En Comprobantes:**
  - Si se marca IRP-RSP aparece **«Ingreso / Egreso del IRP (casilla del 515)»**.
    - Ventas: 12 (por defecto) o 13.
    - Compras: 15, 16 (por defecto), 17, 18, 19, 20, 21 o 23.
    - Una ayuda dice si va sin IVA, sin el IVA crédito o con el total.
  - Tipo nuevo **«Otro ingreso / egreso»** con las clases de la Tabla 4 de la RG 90:
    - Ingresos: 203, 208, 210.
    - Egresos: 201, 202, 204, 205, 206, 207, 208, 209, 211.
    - Cada clase muestra los campos que pide Marangatu (cuenta y banco, empleador IPS, factura asociada, «especificar»).
    - En los ingresos se indica cuánto es gravado; el resto va a exonerado.
  - La tabla, el Excel y el archivo mensual para Marangatu lo reconocen. Los ingresos y egresos no van al archivo mensual: corresponden al registro anual.
- **Apartado «IRP»** en el menú (computadora y celular):
  - Año (anterior, actual, siguiente) y cliente.
  - Lista «Con IRP en el año»: clientes con comprobantes imputados a IRP o con IRP guardado, con cantidad, resultado y estado.
  - Resumen: ingresos gravados, egresos deducidos, renta neta, resultado del 515 y del 516.
  - **515** con el diseño de Marangatu, rubros 1 a 5:
    - Lo del registro, con un ajuste a mano en cada casilla de ingresos y egresos.
    - Casillas a mano: 34, 36, 40, 41, 42, 49 y la 102 del Anexo (si el inmueble supera la renta).
    - Aviso si las donaciones superan el 5%.
    - «Mes a mes desde el registro».
  - **516:** operaciones (alquiler, subalquiler, venta de muebles, inmuebles a plazo, acciones, cuotas, cesión de derechos, rescates, regalías, incorporación de dinero, indemnizaciones, otras) con precio sin IVA y costo. Calcula renta real y presunta, la imponible y su casilla, los totales 76, 107, 120 y 128, y las casillas 129 a 132 (con multa).
  - Pestaña **Comprobantes**: qué aportó cada uno y a qué casilla.
  - Estado (pendiente / en revisión / presentado) y **Guardar**.
- **Backend:**
  - `AppsScript-Irp.gs` (nuevo, hoja «IRP», una fila por cliente y año).
  - `AppsScript-Comprobantes.gs`: tipo `ie`, `rubroIrp`, lectura del año completo `comprobantesLeerAnio`. Se corrigió que rechazaba un «Otro ingreso / egreso» por no tener montos gravados.
  - `AppsScript-Avisos.gs`: ruta `irp*`.
- **Núcleo:** `src/irp/irpCore.js` (`aporteIrp`, `sumarAnio`, `liquidar515`, `liquidar516`).
- **Prueba hecha:**
  - Cálculo (Node):
    - Factura 11M → 10M a la casilla 12; la NC resta.
    - Compra 2,2M con IVA → 2M; compra sin IVA → total.
    - Salario 5M con 4M gravado → 12 y 10.
    - Diezmo topeado al 5%.
    - Renta de 200M → impuesto de 18M.
    - Inmueble, préstamo (102) y pérdida arrastrable.
    - 516: alquiler a presunta, alquiler con gastos a real, venta con pérdida (0), acciones, rescate, regalías al 70%, multa.
  - Pantalla (Playwright, backend simulado):
    - Carga de venta, dos compras (rubro 15 y 16), salario y diezmo.
    - En IRP: 14M ingresos, 3,8M egresos (diezmo topeado a 700.000), renta 10,2M, impuesto 816.000; con retención de 100.000 → 716.000 a pagar.
    - 516 con alquiler de 60M → 30M imponible → 2.400.000.
    - Guardar → «Guardado»; en la lista aparecen el resultado y el estado «En revisión».
- **Pendiente:**
  - El archivo anual para Marangatu (registro 956: ingresos y egresos).
  - Vencimientos del IRP en el aviso diario.
  - PDF del formulario.
- **Ajuste visual:** las casillas que se cargan a mano (40, 41, 42, 49, 34, 36, 102 y los ajustes) ya no aparecen como recuadros blancos del navegador. Usan el fondo suave del tema (claro u oscuro), el «0» en gris y un borde de color al escribir. El número de la casilla lleva un ✎ para indicar que se carga a mano. Revisado en tema oscuro.

### CAMBIO-34 · IRP para la temporada: vencimientos, archivo anual, PDF y saldos

- **Vencimiento:**
  - El 515 y el 516 vencen en marzo del año siguiente, el día de la terminación del RUC (calendario perpetuo; DNIT, Preguntas frecuentes y calendarios de marzo). Se calcula con la misma función que el IVA (`vencimientoIrp` en `irpCore.js`, el IVA de febrero del año siguiente).
  - La ficha muestra «Vence el …», si cae en día inhábil (según los feriados configurados, p. ej. Jueves Santo 2027) y cuántos días faltan o hace cuánto venció. En la lista va la fecha de cada cliente.
- **Archivo anual para Marangatu (obligación 956):** botón «Marangatu» en la ficha del IRP.
  - Registro 3, **ingresos** (15 columnas): 203, 208 y 210. Gravado y no gravado; en 208, mes/año y RUC del empleador.
  - Registro 4, **egresos** (18 columnas): 201 a 211. En 206 y 208, mes/año; cuenta y banco para 207 y 211; empleador IPS para 206; identificación 17 para 202; «especificar» para 209.
  - **Facturas imputadas a IRP:** se incluyen sólo si el cliente no registra IVA (si alguna factura del año se imputó a IVA, ya van cada mes); se puede cambiar con una casilla.
  - Muestra cuántos van y lo que Marangatu rechazaría, con el motivo.
  - Nombre `RUC_REG_AAAA_V0001.zip`; el número cambia en cada descarga.
- **PDF:** botón «PDF». El 515 casilla por casilla, con el resultado resaltado, y el 516 si hay operaciones. Pie: «Liquidación de control preparada por el estudio. No reemplaza la declaración presentada en Marangatu».
- **Saldos del año anterior:** al abrir un IRP, si en el ejercicio anterior quedó saldo a favor (casilla 44) o pérdida arrastrable por inmueble (39), aparece «¿Pasarlo a este año (casillas 40 y 34)?» con el botón **Traer**.
- **Aviso diario** (`AppsScript-AvisoDiario.gs`): cuando alguno de los días cae en marzo, suma el bloque «IRP AAAA (515 / 516)».
  - Por día: «Hoy 09/03 · VENC. 1: 2 sin presentar de 5 (nombres)», o «todo presentado».
  - Más «Vencidos sin presentar: N».
  - Los clientes salen de la hoja «IRP» y de los comprobantes imputados a IRP del año.
  - Fuera de marzo no cambia nada.
- **Prueba hecha:**
  - Archivo anual (Node): salario, otro ingreso con cédula, diezmo, IPS, tarjeta, transferencia sin cuenta (error), comprobante del exterior; facturas con y sin «incluir»; columnas y nombre correctos.
  - Aviso (Node, con datos simulados): 08/03/2027 → un vencimiento mañana y 1 vencido; 12/03 → 3 vencidos; febrero → nada.
  - Pantalla (Playwright):
    - Vencimiento «jueves 25 de marzo de 2027 (cae en día inhábil…)», que es Jueves Santo.
    - Archivo anual con salario e IPS, y la tarjeta sin banco en «Para corregir»; descarga `80000999_REG_2026_V0001.zip` con las 2 filas correctas.
    - PDF descargado y revisado.
    - IRP 2025 con 1.500.000 a favor y 2.000.000 de pérdida → en 2026 aparece el traspaso; al traer quedan 40 y 34 cargados, la pérdida compensa el 20% de la renta (930.000) y el saldo a favor queda en 1.202.400.
- **Hay que actualizar:** `AppsScript-AvisoDiario.gs`.

### CAMBIO-35 · Excel de comprobantes para importar en Starsoft SIGA

- **Pedido:** pasar a SIGA los comprobantes cargados en el sistema, con el formato que SIGA ya acepta: el «Detalle de comprobantes registrados» que se descarga de Marangatu.
- **Qué hace:** en Comprobantes → «Marangatu», la ventana tiene una sección «Excel para SIGA (Starsoft)» con dos botones, **Compras** y **Ventas**. Cada uno baja un `.xlsx` para «Importar Compras (o Ventas) (Planilla Marangatú Doc. Electrónicos)» de SIGA.
- **Formato** (`src/comprobantes/sigaExcel.js`):
  - Hoja «Datos» con las 28 columnas y los títulos de Marangatu, incluido el espacio final de «Monto No Gravado / Exento ».
  - RUC, timbrado, número y fechas van como texto; los montos, como números, con el IVA incluido. El IVA es gravado/11 y gravado/21.
  - Con CDC el origen es ELECTRONICO; sin CDC, MANUAL. La «Fecha de Registro» es la fecha de carga en el sistema.
  - Usa las mismas validaciones y montos que el .zip de la RG 90. Los que hay que corregir no entran.
- **Prueba hecha:** un Excel real de Marangatu (40 compras de enero 2026) se leyó con el lector del sistema, se volvió a exportar y se comparó celda por celda.
  - Encabezados y 40 filas iguales.
  - Diferencias sólo de montos: Marangatu guarda decimales y el sistema los redondea a guaraníes. En algunas facturas electrónicas el total de Marangatu no es la suma de sus columnas; el sistema manda la suma.
- **Ajuste (probado en SIGA):** el RUC del informado va **con DV** (`80163033-9`). Sin DV, SIGA sólo reconoce los RUC de su padrón interno; los proveedores dados de alta a mano en «Definición de Proveedores» los busca por el RUC completo y, si no, deja la razón social en blanco. Con DV y el proveedor cargado, la migración los reconoce. Hay que dar de alta en SIGA, una vez, los proveedores que no tiene.
- **Lo que se averiguó de SIGA con pruebas** (el ejecutable está cifrado y no hay documentación):
  - La planilla se lee **por posición**: con los títulos cambiados entra igual; con «Exento» y «Total» intercambiados, el total sale 0. Columnas extra no sirven para mandar cuentas.
  - Las cuentas salen de la ficha del proveedor. Sin ellas la migración avisa «Existe Monto Gravadas 10% pero no existe Cuenta Contable» (igual con 5% y exenta).
  - La opción «Importar Compras (SQL)» no tiene tabla intermedia en la base SIGA (sólo `RUCVENPREMIG`, de ventas, vacía). Las compras importadas quedan con origen `AU` en `RUCCOM`.

### CAMBIO-36 · Proveedores y clientes para dar de alta en SIGA

- **Pedido:** saber, antes de migrar, qué proveedores hay que dar de alta en SIGA y qué cuentas necesita cada uno.
- **Qué hace** (en la misma ventana, sección «Proveedores y clientes para dar de alta en SIGA»):
  - **Proveedores (n) / Clientes (n):** Excel con una fila por RUC: RUC con DV, razón social, tipo de identificación, comprobantes del mes, totales de gravado 10%, 5% y exento, y si necesita cuenta de 10%, 5%, exento, del proveedor (si hay crédito) y en moneda extranjera.
  - **Código de la empresa en SIGA** (por ejemplo `DEMO2026`): se recuerda por cliente en ese navegador.
  - **Consulta proveedores / clientes:** copia una consulta de **sólo lectura** para SQL Server Management Studio (base SIGA). Por RUC dice «NO EXISTE: dar de alta», «CARGADO SIN DV o distinto» o «OK», más las cuentas que faltan, y muestra las que tiene. Si el navegador no deja copiar, la baja como `.sql`.
  - Columnas usadas: `PROVEEDOR` (`PrvEmp`, `PrvRuc`, `PrvNom`, `PrvCtaGra10`, `PrvCtaGra05`, `PrvCtaExe`, `PrvCtaMl`, `PrvCtaMe`) y `CLIENTE` (`CliEmp`, `CliRuc`, `CliNom`, `CliCtaGra`, `CliCtaGra05`, `CliCtaExe`, `CliCtaml`, `CliCtaME`), según el diccionario de SIGA (`estructura.dbf`).
- **Prueba hecha:** las 40 compras de enero 2026 dan 11 proveedores (CADENA REAL primero, con 20). En la app con el backend simulado: el código se guarda en mayúsculas y se recuerda; se bajan la lista y la consulta; sin errores en la consola. Un código de empresa inválido se rechaza.
- **Falta:** correr la consulta en SSMS sobre la base real.

