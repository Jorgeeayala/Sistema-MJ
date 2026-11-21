// ============================================================================
// LOTES CDC — lado service worker.
// ----------------------------------------------------------------------------
// Guarda localmente los lotes creados desde el recolector de Marangatu y los
// entrega a Control Clientes cuando la app los pide. La extensión NO habla
// directo con Apps Script: Control Clientes registra el lote en el backend y
// después confirma acá la sincronización. Así no se duplica el token del
// backend dentro de la extensión.
//
// Flujo:
//   recolector (content script) --CDC_CREAR_LOTE--> este módulo (storage.local)
//   Control Clientes --APP_CDC_LOTES_PENDIENTES--> recibe los lotes
//   Control Clientes --APP_CDC_LOTE_CONFIRMADO--> se marcan sincronizados
// ============================================================================

const CDC_LOTES_KEY = 'cdcLotesPendientesV1';
const CDC_LOTES_SYNC_KEY = 'cdcLotesSincronizadosV1';
const CDC_MAX_POR_LOTE = 1000;
const CDC_MAX_LOTES_PENDIENTES = 50;

function cdcNormalizarLista(lista) {
  if (!Array.isArray(lista)) return null;
  const vistos = new Set();
  const salida = [];
  for (const valor of lista) {
    const cdc = String(valor || '').replace(/\D/g, '');
    if (!/^\d{44}$/.test(cdc)) return null;
    if (!vistos.has(cdc)) { vistos.add(cdc); salida.push(cdc); }
  }
  return salida.length && salida.length <= CDC_MAX_POR_LOTE ? salida : null;
}

async function cdcLeerPendientes() {
  const d = await chrome.storage.local.get(CDC_LOTES_KEY);
  return Array.isArray(d[CDC_LOTES_KEY]) ? d[CDC_LOTES_KEY] : [];
}

async function cdcGuardarPendientes(lotes) {
  await chrome.storage.local.set({ [CDC_LOTES_KEY]: lotes });
}

async function cdcCrearLoteLocal(msg, sender) {
  const cdcs = cdcNormalizarLista(msg.cdcs);
  const fuente = ['FUENTE_REGISTRO_VIRTUAL', 'FUENTE_CONSULTA_REGISTRADOS'].includes(msg.fuente)
    ? msg.fuente
    : null;
  if (!cdcs || !fuente) return { ok: false, error: 'Datos del lote inválidos.' };

  const pendientes = await cdcLeerPendientes();
  if (pendientes.length >= CDC_MAX_LOTES_PENDIENTES) {
    return { ok: false, error: 'Hay demasiados lotes sin sincronizar. Abrí Control Clientes para registrarlos.' };
  }

  const lote = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    creadoEn: new Date().toISOString(),
    fuente,
    cdcs,
    total: cdcs.length,
    nombre: String(msg.nombre || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60),
    // La app lo abre en XML / KuDE y lo descarga sola al registrarlo.
    abrirEnApp: !!msg.abrirEnApp,
    estado: 'pendiente_sincronizar',
    // Solo la ruta, nunca la URL completa ni el token _cyp.
    pagina: (() => { try { return new URL(sender.tab.url).pathname; } catch { return ''; } })(),
  };
  pendientes.push(lote);
  await cdcGuardarPendientes(pendientes);
  let appAbierta;
  if (lote.abrirEnApp) appAbierta = await cdcAbrirApp();
  return { ok: true, loteId: lote.id, total: lote.total, estado: lote.estado, appAbierta };
}

// Origen de Control Clientes que habló último con la extensión: ahí se abre
// la app cuando no hay ninguna pestaña suya.
const CDC_APP_ORIGEN_KEY = 'cdcUltimaAppOrigenV1';
const CDC_APP_ORIGEN_DEFECTO = 'https://mjsistema.vercel.app';

async function cdcRecordarOrigenApp(origen) {
  try {
    const d = await chrome.storage.local.get(CDC_APP_ORIGEN_KEY);
    if (d[CDC_APP_ORIGEN_KEY] !== origen) await chrome.storage.local.set({ [CDC_APP_ORIGEN_KEY]: origen });
  } catch { /* sin storage: se usa el origen por defecto */ }
}

// Enfoca la pestaña de Control Clientes (la del último origen usado, si hay
// varias) o abre una nueva. Al volver a estar visible, la app pide los
// lotes pendientes, los registra y abre XML / KuDE con el nuevo.
async function cdcAbrirApp() {
  try {
    const d = await chrome.storage.local.get(CDC_APP_ORIGEN_KEY);
    const preferido = ALLOWED_APP_ORIGINS.has(d[CDC_APP_ORIGEN_KEY]) ? d[CDC_APP_ORIGEN_KEY] : CDC_APP_ORIGEN_DEFECTO;
    const pestanas = (await chrome.tabs.query({})).filter((t) => {
      try { return ALLOWED_APP_ORIGINS.has(new URL(t.url || '').origin); } catch { return false; }
    });
    const elegida = pestanas.find((t) => t.url.startsWith(preferido + '/')) || pestanas[0];
    if (elegida) {
      await chrome.tabs.update(elegida.id, { active: true });
      try { await chrome.windows.update(elegida.windowId, { focused: true }); } catch { /* ventana cerrada */ }
      return true;
    }
    await chrome.tabs.create({ url: preferido + '/' });
    return true;
  } catch {
    return false;
  }
}

async function cdcConfirmarSincronizado(msg) {
  const localId = String(msg.localId || '');
  const loteServidorId = String(msg.loteServidorId || '');
  if (!localId || !loteServidorId) return { ok: false, error: 'Confirmación inválida.' };

  const pendientes = await cdcLeerPendientes();
  const indice = pendientes.findIndex((l) => l.id === localId);
  if (indice === -1) return { ok: true, yaConfirmado: true };

  const [lote] = pendientes.splice(indice, 1);
  await cdcGuardarPendientes(pendientes);

  const d = await chrome.storage.local.get(CDC_LOTES_SYNC_KEY);
  const sincronizados = Array.isArray(d[CDC_LOTES_SYNC_KEY]) ? d[CDC_LOTES_SYNC_KEY] : [];
  sincronizados.unshift({
    localId: lote.id,
    loteServidorId,
    sincronizadoEn: new Date().toISOString(),
    total: lote.total,
    fuente: lote.fuente,
  });
  await chrome.storage.local.set({ [CDC_LOTES_SYNC_KEY]: sincronizados.slice(0, 20) });
  return { ok: true };
}

// ── Marcar para imputar ────────────────────────────────────────────────
// La app manda las facturas que quedaron (marcar) y las descartadas
// (desmarcar). Se guardan como tarea y recolectorCdcImputar.js las tilda en
// Imputar Comprobantes. Se enfoca la pestaña de Marangatu (la de esa página
// si hay una) y se le avisa.
const CDC_TAREA_IMPUTAR_KEY = 'cdcTareaImputarV1';

function cdcListaValida(lista, max) {
  if (!Array.isArray(lista) || lista.length > max) return null;
  const salida = [];
  for (const v of lista) {
    const cdc = String(v || '').replace(/\D/g, '');
    if (!/^\d{44}$/.test(cdc)) return null;
    if (!salida.includes(cdc)) salida.push(cdc);
  }
  return salida;
}

async function cdcMarcarParaImputar(msg) {
  const marcar = cdcListaValida(msg.marcar, CDC_MAX_POR_LOTE);
  const desmarcar = cdcListaValida(msg.desmarcar || [], CDC_MAX_POR_LOTE);
  if (!marcar || !desmarcar || !marcar.length) return { ok: false, error: 'La lista de facturas para imputar es inválida.' };
  const tarea = {
    id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    creadoEn: new Date().toISOString(),
    nombre: String(msg.nombre || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 60),
    marcar,
    desmarcar: desmarcar.filter((c) => !marcar.includes(c)),
  };
  await chrome.storage.local.set({ [CDC_TAREA_IMPUTAR_KEY]: tarea });

  const pestanas = await chrome.tabs.query({ url: 'https://marangatu.set.gov.py/*' });
  const enPagina = pestanas.find((t) => /registrocomprobantesvirtuales\.do/i.test(t.url || ''));
  const elegida = enPagina || pestanas.find((t) => t.active) || pestanas[0];
  if (elegida) {
    try {
      await chrome.tabs.update(elegida.id, { active: true });
      await chrome.windows.update(elegida.windowId, { focused: true });
    } catch { /* pestaña o ventana cerrada */ }
  }
  if (enPagina) {
    try { await chrome.tabs.sendMessage(enPagina.id, { action: 'CDC_IMPUTAR_REVISAR' }); } catch { /* la página lo toma sola al cargar */ }
  }
  return { ok: true, total: marcar.length, enPagina: !!enPagina, hayMarangatu: !!elegida };
}

// Mensajes internos: solo el recolector, desde una pestaña de Marangatu.
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.action !== 'CDC_CREAR_LOTE') return false;
  if (!sender.tab || !/^https:\/\/marangatu\.set\.gov\.py\//.test(sender.tab.url || '')) {
    sendResponse({ ok: false, error: 'Origen no autorizado.' });
    return false;
  }
  cdcCrearLoteLocal(msg, sender).then(sendResponse).catch(() => sendResponse({ ok: false, error: 'No se pudo guardar el lote.' }));
  return true;
});

// Mensajes de Control Clientes. Mismo control de origen que el resto del puente.
chrome.runtime.onMessageExternal.addListener((msg, sender, sendResponse) => {
  if (!msg || !['APP_CDC_LOTES_PENDIENTES', 'APP_CDC_LOTE_CONFIRMADO', 'APP_CDC_MARCAR_IMPUTAR'].includes(msg.action)) return false;

  const origen = getVerifiedSenderOrigin(sender);
  if (!origen || !ALLOWED_APP_ORIGINS.has(origen)) {
    sendResponse({ ok: false, error: 'origen no autorizado' });
    return false;
  }

  if (msg.action === 'APP_CDC_LOTES_PENDIENTES') {
    void cdcRecordarOrigenApp(origen);
    cdcLeerPendientes()
      .then((lotes) => sendResponse({ ok: true, lotes }))
      .catch(() => sendResponse({ ok: false, error: 'No se pudieron leer los lotes.' }));
    return true;
  }

  if (msg.action === 'APP_CDC_MARCAR_IMPUTAR') {
    cdcMarcarParaImputar(msg)
      .then(sendResponse)
      .catch(() => sendResponse({ ok: false, error: 'No se pudo preparar el marcado en Marangatu.' }));
    return true;
  }

  cdcConfirmarSincronizado(msg)
    .then(sendResponse)
    .catch(() => sendResponse({ ok: false, error: 'No se pudo confirmar el lote.' }));
  return true;
});
