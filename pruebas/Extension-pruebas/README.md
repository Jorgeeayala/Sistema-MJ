# Ekuatia Login (extensión Chrome/Edge)

Puente exclusivo entre **Control Clientes** y Marangatu. Hace tres cosas:

1. **Login:** al pulsar el botón Marangatu de un cliente, Control Clientes
   envía el `R.U.C.` y la `Clave MH` por mensajería externa de Chromium. El
   service worker abre la página oficial de acceso e inyecta los datos una
   sola vez.
2. **Formulario 120 (IVA):** desde la ficha IVA del cliente, **Copiar a
   Marangatu** envía las casillas calculadas y la extensión hace el recorrido:
   sesión del cliente (cierra la de otro cliente y sus ventanas; si ya es la
   suya, la reutiliza) → login con su clave → **Presentar Declaración** (en la
   misma ventana o en una nueva, como lo abra Marangatu) → elige 211 · Mensual
   · año · mes → la persona toca **Abrir declaración** → apenas aparece el
   formulario (en la misma pantalla, en otra ventana o en un marco) lo
   completa y marca en amarillo (`ivaContent.js`). El ícono → **Completar
   formulario** sigue disponible a mano. **La extensión nunca presenta la
   declaración:** la revisión y el botón "Presentar" son siempre de la
   persona.
3. **Descarga de formularios IVA (v2.0):** baja como PDF las declaraciones de
   IVA ya presentadas de un cliente. Se puede pedir desde la ficha IVA de la
   app (**Descargar formularios**, con el avance en vivo) o desde el ícono de
   la extensión → **Descargar formularios IVA**, con la sesión del cliente ya
   iniciada. Recorre Consultas → Visión Integral → Búsqueda → 211 IVA General,
   lee la tabla de DDJJ y, por cada período pedido, abre el formulario en una
   pestaña propia y abre el diálogo de impresión: hay que elegir **Guardar como
   PDF**. Los archivos se llaman `{PREFIJO}_{AÑO}_{MES}_{RUC}.pdf`.

## Novedades 2.33

- Seguridad: la extensión sólo acepta pedidos de `http://localhost:3000` y `https://mjsistema.vercel.app`. Se quitaron las direcciones viejas (control-total-clientes-iva, que ya no existía en Vercel, sistema-mj y sistema-mj-blue): una dirección abandonada la puede registrar otra persona y darle órdenes a la extensión.

## Novedades 2.32

- Modo pestaña única (prueba, apagado por defecto; popup → Herramientas): todo Marangatu en una sola pestaña. window.open hacia Marangatu (módulos «_menu_principal», subpantallas «blank»), enlaces y formularios con target van a la misma pestaña con su _cyp; «Cerrar Ventana» (window.close) vuelve al menú principal; los sitios externos se abren aparte. Basado en el relevamiento: esas pantallas no usan window.opener. Apagarlo y recargar vuelve al comportamiento normal (pestanaUnicaMain.js + pestanaUnicaBg.js).

## Novedades 2.31

- Relevamiento: los datos que la página emite al arrancar (análisis de su código: uso de window.opener / window.close / window.open) ya no se pierden en las ventanas nuevas; quedan en cola hasta que el registro está escuchando.

## Novedades 2.30

- Relevamiento ampliado (popup → Herramientas → Relevamiento de navegación), en dos partes:
  1. «Relevar menú»: la ventana madre recorre sola su menú lateral y guarda el árbol completo (sólo entra a submenús; las opciones finales se anotan sin abrirlas) y vuelve a Inicio.
  2. «Iniciar registro»: además de la estructura de cada pantalla, registra el árbol de pestañas (quién abrió a quién, si es emergente, navegaciones y cierres; relevBg.js), y desde el mundo de la página (relevamientoMain.js, sólo mientras se registra) cada window.open (ruta, nombre de ventana), window.close, llamadas internas (método y ruta), envíos de formularios y si la pantalla usa window.opener. De las direcciones sólo la ruta y los NOMBRES de los parámetros, nunca valores.
  - «Descargar archivo» baja todo en un .json para compartir.

## Novedades 2.29

- Al volver a la ventana madre (desde una hija, por el asistente o por el «volver al menú» interceptado), su menú lateral queda en «Inicio»: se limpia la búsqueda y se toca el Inicio del breadcrumb (vm.opcion(null)), así se ve la lista de módulos por defecto en vez del submódulo donde había quedado. El asistente hace lo mismo antes de buscar un módulo desde la madre.

## Novedades 2.28

- Copiar a Marangatu ya no queda «esperando»: el Formulario 120 pendiente vence a los 2 min si no se llega a Presentar Declaración, a los 30 s de elegir 211 · Mensual · año · mes si no se abre la declaración, y se borra apenas se completa. Así no se autocompleta después al entrar a Presentar Declaración por cuenta propia.

## Novedades 2.27

- Un solo notificador en Marangatu: el resultado de «Copiar a Marangatu» (cliente, período, casillas cargadas, totales de control y diferencias) se muestra en la sección «Formulario 120» del panel de Ekuatia. Se quitó el recuadro amarillo aparte, que se superponía con el panel, y el aviso repetido.

## Novedades 2.26

- Gestor de ventanas de Marangatu (ventanasBg.js + ventanasContent.js): una sola ventana madre (menú principal). Si en una ventana hija se vuelve al menú (enlace de Marangatu o asistente), se enfoca la madre y la hija se cierra; cuando la madre abre otro módulo, las ventanas «nietas» del módulo anterior se cierran solas. El asistente, el login y el cierre de sesión usan la madre existente. No toca nada durante una descarga de formularios.
- Copiar a Marangatu (Formulario 120): espera a que la ventana termine de cargar antes de buscar «Presentar Declaración», no duplica la ventana si Marangatu tarda en abrirla y reintenta la selección 211 · Mensual · año · mes si las opciones todavía no cargaron.

## Novedades 2.25

- Marcar para imputar: al terminar la revisión en XML / KuDE, «Marcar en Marangatu» manda la lista a la extensión, que enfoca Marangatu y en Imputar Comprobantes recorre todas las páginas tildando las facturas que quedaron y destildando las descartadas (recolectorCdcImputar.js). Si la página todavía no está abierta, se tildan solas al entrar y buscar el período. El botón de imputar lo aprieta la persona.

## Novedades 2.24

- Lotes CDC directos: la barra del recolector suma un «Nombre del lote» opcional. «Crear lote» abre (o enfoca) Control Clientes, que registra el lote sola, entra a XML / KuDE y lo descarga entero antes de mostrar las facturas. Ya no hace falta Configuración → Sincronizar ni «Actualizar».

## Novedades 2.23

- Descarga directa de XML: la app muestra cada factura apenas se baja y el paso en curso (captcha con segundos); si Chrome detiene la extensión a mitad de una descarga, se informa como interrumpida en vez de quedar «en curso».

## Instalar

1. Abrí `chrome://extensions` (o `edge://extensions`).
2. Activá **Modo de desarrollador**.
3. Elegí **Cargar descomprimida** y seleccioná esta carpeta `Extension/`.
4. Verificá que el ID debajo del nombre sea
   **`dffknnjnidhfldehfalchalikfkjbehm`**.
5. Fijá el ícono en la barra (pieza de rompecabezas → alfiler) para tener a
   mano **Completar formulario**.

Después de modificar sus archivos, usá el botón **Recargar** de la extensión en
esa misma pantalla.

### ID fijo en todas las PCs

Desde la 2.3, `manifest.json` lleva una clave pública (`"key"`). Con ella
Chrome le da a la extensión descomprimida **el mismo ID en cualquier PC**
(`dffknnjnidhfldehfalchalikfkjbehm`), en lugar de uno distinto según la
carpeta. Así la app publicada usa un solo `VITE_MARANGATU_EXT_ID`.

- Si una PC tenía cargada una versión anterior (con otro ID): **Quitar** la
  extensión y volver a **Cargar descomprimida**. Un "Recargar" no cambia el ID.
- No borres ni cambies `"key"` del manifest: el ID cambiaría y habría que
  actualizar la variable en Vercel.
- La clave **privada** que corresponde a esa clave pública no está en el
  repositorio (ni debe estar). Sólo hace falta para empaquetar la extensión
  como `.crx` o para publicarla conservando el mismo ID; para usarla
  descomprimida no se necesita.

## Conectar con Control Clientes

1. En Vercel (Settings → Environment Variables) y en el `.env` local:
   `VITE_MARANGATU_EXT_ID=dffknnjnidhfldehfalchalikfkjbehm`.
2. Redeploy en Vercel (o reiniciá `npm run dev`): Vite incorpora el ID al
   compilar.
3. Usá el botón Marangatu desde una tarjeta de cliente, o **Copiar a
   Marangatu** desde su ficha IVA.

## Reconocimiento de páginas y relevamiento de navegación

Marangatu avanza por validaciones: algunos menús cambian la pantalla dentro de
la misma ventana y otros abren una ventana nueva. Para que las tareas (descargar
IVA, cargar el Formulario 120) puedan orientarse y retomar, hay dos piezas:

- **Reconocimiento (`paginas.js`):** `identificarPagina()` dice en qué pantalla
  está la pestaña (`INICIO`, `VISION_INTEGRAL`, `VISION_RESULTADO`, `LISTA_DDJJ`,
  `FORMULARIO_DDJJ`, `PRESENTAR_DECLARACION`, `FORMULARIO_120`, `LOGIN`…) según
  la ruta y marcadores de la página. El popup lo muestra en **Página actual**.
  Las reglas de `INICIO` (la página madre) son provisorias hasta relevar el portal.
- **Relevamiento (`relevamientoNav.js` + popup):** **Iniciar registro**, navegá el
  recorrido normal y **Copiar listado**. Registra la estructura de cada pantalla
  (ruta sin valores de consulta, menús, botones, tablas, nombres de campos), los
  clics, los cambios dentro de la misma ventana y si una página la abrió otra
  ventana; cada foto incluye la página reconocida. No registra valores de campos
  y omite el texto dentro de tablas, pero **revisá el listado antes de
  compartirlo**: un botón o enlace fuera de una tabla podría llevar un nombre.

Con ese listado se arma el mapa de rutas (cómo se pasa de una pantalla a otra y
si abre ventana nueva) y se ajusta el catálogo. El relevamiento sólo actúa
mientras está activado.

## Descarga de formularios IVA

- **Archivos:** `descargaContent.js` es el content script de "Marangatu Pro"
  (M-dulo-EXTIVA) con su máquina de etapas, guardadas en `chrome.storage.local`
  bajo `eku_descarga_etapa`: cada página de Marangatu retoma la etapa pendiente
  al cargar (Consultas → Visión Integral → Búsqueda → 211 → tabla de DDJJ →
  imprimir cada formulario). Sin etapa pendiente no hace nada. `descargaBg.js`
  (service worker) recibe el pedido, abre el login, le manda el inicio al
  content script, abre el formulario en otra pestaña cuando éste lo pide y
  publica el avance. `background.js` sólo lo carga con `importScripts`.
- **Mensajes de la app** (mismo control de origen que el resto del puente):
  `APP_PING`, `APP_IVA_DESCARGAR` (`ruc`, `nombre`, `periodos` AAAA-MM o
  `ultimos`, `prefijo`, `demora`, `user`/`pass` opcionales) y
  `APP_DESCARGA_CANCELAR`. Además la app abre un puerto `eku-app` y recibe
  `{ tipo: 'estado', estado }` en cada avance; si el service worker se duerme el
  puerto se cierra y la app lo reabre.
- **Estado:** un solo trabajo a la vez, en `chrome.storage.session` (se borra al
  cerrar el navegador y vence a los 30 min sin avance). Cancelar o cerrar la
  pestaña de Marangatu lo detiene.
- **Límites:** hasta 24 períodos por pedido. El navegador no informa si se
  guardó el PDF o se canceló el diálogo: al cerrarse el diálogo el formulario
  se cuenta como hecho.
- **Preferencias:** el popup recuerda sólo el prefijo y la demora entre
  formularios en `chrome.storage.local`.

## Sesión, pestaña única y panel en Marangatu

- **Una sola pestaña de trabajo:** el login, el Formulario 120 y la descarga
  reutilizan la pestaña de Marangatu que ya esté abierta (o crean una sola).
  La app ya no abre ventanas propias salvo que la extensión no responda.
- **Sesión del cliente (v2.9):** la extensión recuerda con qué RUC entró
  (sólo el RUC, nunca la clave). Si se pide el mismo cliente, reutiliza la
  sesión; si es otro (o una sesión iniciada a mano), la cierra y cierra las
  demás pestañas de Marangatu que quedaron de esa sesión.
- **Ventanas de Marangatu (v2.11):** «Presentar Declaración» se abre con un
  clic dentro de la página (como una persona), así Marangatu abre su ventana
  con su «ventana de origen» y su botón «Cerrar» funciona. Para que Chrome no
  bloquee esa ventana, la extensión permite las ventanas emergentes sólo en
  `marangatu.set.gov.py` (permiso `contentSettings`).
- **Cerrar sesión (v2.10, confirmado en el portal real):** la pestaña de
  trabajo va al menú principal `https://marangatu.set.gov.py/eset/` (espera a
  que termine de cargar y a que se dibuje el menú) y se hace clic en «Salir»
  (`<a class="dropdown-item" href="/eset/logout">`); el resultado se confirma
  viendo la pantalla de acceso (v2.11: antes se perdía con el cambio de página
  y la primera vez parecía fallar). Respaldo: `/eset/logout`.
  v2.12: el clic se hace apenas aparece «Salir», sin esperar a que la página
  termine de cargar todo (el portal real tarda en «terminar» y la extensión
  parecía quieta); si ya está en el menú principal, no recarga. El botón del
  panel queda en «Cerrando sesión…» hasta terminar (antes se redibujaba como
  si nada y había que tocarlo otra vez). Login y «Presentar Declaración»
  tampoco esperan la carga completa. Después se cierran todas
  las demás ventanas de Marangatu. Lo mismo hacen el botón «Cerrar sesión» del
  panel y el pedido de la app (`APP_CERRAR_SESION`).
- **Mensajes a las pestañas:** cada content script responde sólo a sus
  propios mensajes (antes `descargaContent.js` respondía a todos y tapaba la
  respuesta del panel: la extensión creía que no había sesión y no la
  cerraba).
- **Nunca se traba por la sesión previa:** desde la app, si no se puede cerrar
  la sesión que había (no se reconoce «Salir», o la pestaña se abrió antes de
  cargar la extensión: en ese caso se recarga sola) se sigue con esa sesión y se
  avisa. En ese caso, y si se entró a mano, un RUC distinto detiene la descarga;
  si la extensión entró con la clave del cliente, sólo avisa.
- **Recorrido real (relevamiento del 12/10):** inicio `/eset/` → «CONSULTAS» →
  «VISIÓN INTEGRAL DEL CONTRIBUYENTE» (ventana nueva, `mantenerAbmXsl.do`) →
  Búsqueda → fila 211 (otra ventana nueva, `consultarTransacciones.do`) → cada
  declaración (otra ventana, `consultarDDJJCompleta.do`). Por eso todas las
  ventanas que abre la tarea (en cadena) son parte de ella; la pestaña de lista
  pasa a ser la que informa los formularios encontrados.
- **Sesión:** el encabezado muestra el NOMBRE del usuario (menú
  `#navbarDropdownMenuLink`), no el RUC; «Cerrar sesión» está dentro de ese menú
  y el panel lo abre para buscarlo.
- **Un cliente a la vez:** con una tarea en curso, un segundo pedido responde
  `TAREA_EN_CURSO` (o `DESCARGA_EN_CURSO`). Sólo la pestaña dueña de la descarga
  actúa sobre su etapa (`ETAPA_PERMISO`): otra pestaña de Marangatu abierta a
  mano no la ejecuta.
- **RUC de la sesión:** al entrar desde la app, si la sesión es de otro RUC que
  el pedido se detiene la descarga y se avisa en la app y en el panel. Desde el
  popup sólo se avisa (un contador puede consultar clientes con su propia
  sesión). Si no se logra leer ningún RUC no se bloquea nada.
- **Panel flotante** (`panelContent.js`, Shadow DOM, se oculta al imprimir y no
  aparece en el formulario presentado): muestra el cliente de la app, la sesión
  y los RUC leídos, la pantalla actual y el avance de la tarea; permite cancelar
  y cerrar la sesión, y al terminar ofrece «Cerrar sesión / Dejar abierta».
- **App ↔ extensión:** la app informa el cliente abierto (`APP_CONTEXTO`) y
  puede pedir `APP_CERRAR_SESION`; ambos lados reciben el mismo estado (tarea,
  `contexto`, `sesion`, `aviso`) por el puerto `eku-app` y por `eku-panel`.
- **Provisorio:** el control «Salir» y la ubicación del RUC en el encabezado se
  buscan por heurística (enlaces `logout…`, textos «Salir», «Cerrar sesión»…).
  Se ajustan con el relevamiento de navegación.

## Formulario 120: correspondencia de casillas

`formulario120.js` tiene `MAPA_CASILLAS` (casilla → selector CSS del campo en
Marangatu) y `FORMATO_IMPORTE`. Mientras una casilla no esté en el mapa, se
intenta reconocer por `id`/`name` del tipo `casilla10`, `cas_10` o `c10`. Si
no aparece, se informa como "no encontrada" y no se escribe en ningún otro
campo. Los campos de sólo lectura (los calcula el formulario) no se tocan.

Para completar el mapa:

1. Iniciá sesión en Marangatu y abrí el Formulario 120 **sin cargar datos**.
2. Ícono de la extensión → **Relevar formulario** → **Copiar listado**.
3. El listado tiene, por cada campo, su `id`, `name`, etiqueta y el texto de
   la fila. **No incluye valores ni contraseñas.** Revisalo antes de
   compartirlo y pasalo a quien mantiene la app para armar el mapa.

Si el formulario está dividido en pasos o pestañas, relevá cada paso.

## Origen autorizado

La extensión admite mensajes sólo desde estos orígenes exactos:

- `http://localhost:3000` (desarrollo). El manifest declara
  `http://localhost/*` porque los patrones de Chrome no aceptan puertos, pero
  el service worker vuelve a validar el origen completo y rechaza cualquier
  otro puerto.
- `https://mjsistema.vercel.app/` (app publicada, desde la 2.22).

Desde la 2.33 no hay otras: las direcciones viejas (control-total-clientes-iva,
sistema-mj, sistema-mj-blue) se quitaron porque una dirección de Vercel que se
deja de usar la puede registrar otra persona y, si sigue en esta lista, darle
órdenes a la extensión. Al cambiar de dirección, agregar la nueva y quitar la
vieja en `manifest.json` (externally_connectable) y `background.js`
(ALLOWED_APP_ORIGINS). La extensión de pruebas (pruebas/) tiene su propio ID y
sus propias direcciones.

Los deploys de vista previa de Vercel (un subdominio distinto en cada deploy)
quedan afuera a propósito: la extensión sólo funciona desde la dirección de
producción.

Para sumar otro origen (por ejemplo un dominio propio) hay que agregarlo en
`ALLOWED_APP_ORIGINS` (background.js) **y** en
`externally_connectable.matches` (manifest.json), y recargar la extensión. No
debe agregarse un comodín de dominios ni un puerto ficticio.

## Permisos

- `scripting`: inyecta el login y las casillas únicamente en Marangatu.
- `tabs`: abre la página oficial, espera a que cargue y detecta si la
  pestaña activa es Marangatu.
- `storage`: `chrome.storage.session` para las casillas pendientes y la
  descarga en curso; `chrome.storage.local` para el prefijo, la demora y la
  etapa de la descarga en curso (RUC, nombre, períodos y enlaces de los
  formularios; se borra al terminar o cancelar y vence a los 30 min).
- `content_scripts` (`descargaContent.js`): corre sólo en
  `https://marangatu.set.gov.py/*` y sólo actúa si hay una descarga en curso.
- `host_permissions`: limita la inyección a `https://marangatu.set.gov.py/*`
  y, desde la 2.2, a `https://web.whatsapp.com/*` (sólo para pegar la ficha;
  ver abajo).

## Envío de la ficha por WhatsApp Web (v2.2; una pestaña y sin recarga desde la 2.7)

Desde la ficha IVA, **Enviar por WhatsApp** (con "WhatsApp Web" elegido)
manda a la extensión el número del cliente, un mensaje corto y la imagen de
la ficha (`APP_WA_ENVIAR`, sólo desde los orígenes autorizados). La
extensión (`whatsappBg.js`):

1. **Si ya hay una pestaña de WhatsApp Web abierta, usa esa y no la recarga:**
   abre el chat del número con las funciones internas de WhatsApp Web
   (`WAWebCmd.openChatBottom`, `WAWebFindChatAction`, `WAWebWidFactory`,
   `WAWebQueryExistsJob`), pega el texto y pega la imagen. Queda la vista
   previa con la imagen y el texto como pie. **Si no hay ninguna**, abre una
   sola y hace lo mismo cuando WhatsApp termina de cargar. Si WhatsApp
   cambiara esas funciones internas, usa el método anterior (lleva esa misma
   pestaña a `/send?phone=…`), nunca una pestaña nueva. Se inyecta en el
   mundo de la página (`world: 'MAIN'`) porque esas funciones no se ven desde
   el mundo aislado de la extensión.
2. Muestra un aviso arriba de la página con el resultado.
3. **Nunca envía:** la persona revisa la vista previa y toca Enviar. Enviar
   mensajes automáticamente va contra las condiciones de uso de WhatsApp.

No hay content script permanente en WhatsApp Web: no se leen chats ni
mensajes. El pedido (número, texto e imagen) vive en
`chrome.storage.session` y se borra al pegar o a los 3 minutos. Sólo se
aceptan teléfonos de 8 a 15 dígitos e imágenes PNG.

Si WhatsApp cambia su página y el pegado no funciona, el aviso lo dice y la
imagen igual queda en el portapapeles (la app la copia antes de abrir el
chat): se pega con Ctrl+V. Con la app de escritorio de WhatsApp no hay pegado
automático (la extensión no puede actuar sobre otros programas).

## Seguridad

- **Credenciales:** nunca se guardan. El RUC y la clave existen sólo en
  memoria durante la apertura del login; no se colocan en la URL, el
  historial ni el portapapeles.
- **Casillas del Formulario 120:** se guardan en `chrome.storage.session`,
  que vive en la memoria del navegador (no en disco), se borra al cerrarlo y,
  además, vence a los 30 minutos. **Descartar datos** las elimina antes.
  Sólo se aceptan números (casilla e importe) y un período AAAA-MM válido.
- La extensión no usa `localStorage` ni archivos CSV y no conserva listas de
  clientes. En `chrome.storage.local` guarda el prefijo, la demora y la etapa de
  la descarga en curso (sin claves, y se borra al terminar o cancelar).
- `externally_connectable.matches` no admite sandboxes ni dominios con comodín;
  además, el service worker exige que el origen declarado y la URL remitente
  coincidan con la lista interna de orígenes exactos.
- Si un CSV con contraseñas fue compartido o versionado anteriormente, las
  claves afectadas deben rotarse y el archivo debe eliminarse también del
  historial correspondiente.

> La mensajería directa con la extensión funciona en Chrome, Edge y otros
> navegadores Chromium. Sin la extensión, Control Clientes abre Marangatu para
> realizar el acceso manual, y **Copiar lista** deja las casillas en el
> portapapeles para cargarlas a mano.

## Ventana del ícono (v2.13)

Ícono nuevo: el emblema MJ (sin texto) en 16/32/48/128 px (`icono-*.png`).
La ventana tiene encabezado con el logo y un indicador «En Marangatu /
Fuera de Marangatu», y tres pestañas: **Inicio** (Formulario 120 y página
actual), **Descargas** (formularios IVA) y **Herramientas** (relevamientos,
plegados). Claro y oscuro según el sistema. Los IDs de los controles no
cambiaron: `popupUi.js` sólo maneja las pestañas, el indicador y la versión.

## Buscador de clientes y botón «Comprobantes» (v2.16)

Integra lo útil de dos extensiones sueltas («Ekuatia Login» con CSV y
«Marangatu Helper»), sin sus partes inseguras o repetidas.

- **Entrar a Marangatu (popup → Inicio):** se busca un cliente por nombre o
  RUC y, al elegirlo, se entra con su Clave MH. **No hay CSV ni claves en la
  extensión:** el popup pregunta a Control Clientes, que tiene que estar
  abierta en una pestaña con sesión y un mes elegido. La app mantiene un
  puerto `eku-buscador` (`src/components/BuscadorMarangatu.jsx`) y
  `buscadorBg.js` le reenvía las preguntas del popup (`popupBuscador.js`):
  - `buscar` → la app responde hasta 8 clientes de **su** lista (los que esa
    persona ve), sólo nombre, RUC y si tiene clave.
  - `entrar` → la app confirma el RUC de la fila y hace lo mismo que el botón
    Marangatu de la fila (`APP_AUTO_LOGIN`). La clave va de la app al login
    por el camino de siempre; nunca pasa por el popup ni se guarda.
  El puerto valida el origen igual que el resto del puente.
- **Asistente MJ en Marangatu (`asistenteMj.js/.css`, v2.18):** botón
  redondo con el logo de MJ, abajo a la izquierda (el panel de tareas va a la
  derecha). Abre un menú «¿A dónde vamos?» con: **Obtener comprobantes**
  (Declaraciones Informativas → Gestión de Comprobantes → Obtener Comprob.
  Elect. y Virtuales; cada ventana nueva retoma el paso; ahí, elegir mes y
  año busca con un clic), **Visión integral** (Consultas), **Presentar
  declaración** y **Menú principal**. Desde otra pantalla vuelve primero al
  menú principal y sigue solo. Se arrastra, se bloquea y cambia de tamaño
  (engranaje). Desde la 2.19 los íconos son SVG en línea (trazos de Lucide)
  con animaciones CSS al pasar el mouse; nada de emojis. Desde la 2.20 el
  botón es sólo el logo (`asistente-logo.png`: el ícono sin su cuadro blanco,
  sin borde ni sombra) y los nombres internos usan el prefijo `mjas-`/`mjas_`
  para no chocar con el Marangatu Helper original si sigue instalado. El logo se carga desde la extensión (`web_accessible_resources`, sólo
  para Marangatu). Los CDC se marcan con la
  columna **XML** del recolector: el «Extraer / Procesar KuDE» del helper
  original no se integró (repetía el recolector, y el proceso de KuDE no
  funcionaba entre Marangatu y eKuatia).
- No se integraron: el CSV con contraseñas ni el script de AutoHotkey.

## Simulador del flujo (pruebas)

`pruebas/extension-sim/flujo-iva.mjs` carga esta extensión en Chromium contra
un Marangatu falso (acceso, menú con «Salir» que se dibuja tarde, «Presentar
Declaración», selección de obligación, formulario y su botón «Cerrar», con el
bloqueador de ventanas emergentes activo) y recorre: cliente nuevo, mismo
cliente, otro cliente desde una ventana sin menú, cierre desde la app y sesión
iniciada a mano. Variantes `NUEVA=0|1` y `FORM_VENTANA=0|1`.
