// ============================================================================
// GESTOR DE VENTANAS DE MARANGATU — service worker
// ----------------------------------------------------------------------------
// Marangatu encadena sus pantallas con tokens: el menú principal («madre»)
// abre cada módulo en otra ventana («hija») y Marangatu reutiliza esa hija al
// abrir otro módulo; lo que la hija abrió («nietas») queda colgado. Si en una
// hija se vuelve al menú, esa hija pasa a ser una segunda madre y se arma el
// desorden. Reglas:
//   1. Una sola madre. La extensión usa SIEMPRE la madre que existe para ir
//      al menú (asistente, login, cierre de sesión) en vez de convertir la
//      pestaña actual en otra madre. Al volver a ella, su menú lateral se deja
//      en «Inicio» (vm.opcion(null)): si no, queda en el submódulo donde
//      estaba antes de abrir la otra ventana.
//   2. Si una hija vuelve al menú principal (por el enlace de Marangatu o por
//      cualquier otro camino) y ya hay madre: se enfoca la madre y esa hija se
//      cierra (ventanasContent.js intercepta el clic; acá está el respaldo).
//   3. Cuando desde la madre se abre otro módulo, la hija se reemplaza y sus
//      nietas quedan huérfanas (tokens de otro módulo): se cierran solas.
// El árbol sale de openerTabId (quién abrió a quién), que Chrome conserva.
// Nunca se toca nada mientras corre una descarga de formularios (descargaBg).
// ============================================================================

const VENT_HOST = 'marangatu.set.gov.py';
const VENT_ACTIVA_KEY = 'ventMarangatuActivaV1';

function ventEsMarangatu(url) {
  try { return new URL(url).hostname === VENT_HOST; } catch { return false; }
}

// ¿Es el menú principal? /eset/, /eset/main.do, /eset/inicio… (no el login).
function ventEsMenu(url) {
  try {
    const u = new URL(url);
    if (u.hostname !== VENT_HOST) return false;
    const p = u.pathname.toLowerCase().replace(/\/+$/, '');
    return p === '/eset' || p === '/eset/main.do' || p.startsWith('/eset/inicio');
  } catch { return false; }
}

function ventEsLogin(url) {
  try { return new URL(url).pathname.toLowerCase().includes('/login'); } catch { return false; }
}

async function ventPestanas() {
  try { return await chrome.tabs.query({ url: 'https://' + VENT_HOST + '/*' }); } catch { return []; }
}

// La madre: pestaña de Marangatu en el menú. Se prefiere la que no fue abierta
// por otra de Marangatu (la original) y, entre esas, la más vieja.
async function ventMadre(excluir) {
  const todas = await ventPestanas();
  const ids = new Set(todas.map((t) => t.id));
  const menus = todas.filter((t) => t.id !== excluir && ventEsMenu(t.url || t.pendingUrl || ''));
  if (!menus.length) return null;
  const sinPadre = menus.filter((t) => !t.openerTabId || !ids.has(t.openerTabId));
  return (sinPadre.length ? sinPadre : menus).sort((a, b) => a.id - b.id)[0];
}

// Hijas, nietas, etc. de una pestaña (recorrido por openerTabId).
function ventDescendientes(todas, raizId) {
  const salida = [];
  const pendientes = [raizId];
  while (pendientes.length) {
    const actual = pendientes.shift();
    for (const t of todas) {
      if (t.openerTabId === actual && !salida.includes(t)) { salida.push(t); pendientes.push(t.id); }
    }
  }
  return salida;
}

async function ventDescargaEnCurso() {
  try { return typeof leerJob === 'function' ? !!(await leerJob()) : false; } catch { return false; }
}

async function ventEnfocar(tab) {
  try { await chrome.tabs.update(tab.id, { active: true }); } catch { /* cerrada */ }
  try { await chrome.windows.update(tab.windowId, { focused: true }); } catch { /* sin ventana */ }
}

// Deja el menú lateral de la madre en «Inicio» (ventanasContent.js): sin
// búsqueda escrita y con la lista de módulos por defecto. Espera la respuesta
// (hasta ~4 s) para que el asistente encuentre los módulos donde los busca.
async function ventMenuAInicio(tabId) {
  try {
    await Promise.race([
      chrome.tabs.sendMessage(tabId, { action: 'MARANGATU_MENU_INICIO' }, { frameId: 0 }),
      new Promise((r) => setTimeout(r, 4000)),
    ]);
  } catch { /* la página está cargando o no tiene el menú */ }
}

async function ventCerrar(tabIds) {
  for (const id of tabIds) {
    try { await chrome.tabs.remove(id); } catch { /* ya cerrada */ }
  }
}

// --- Última pestaña de Marangatu en la que estuvo la persona ---------------
// Sirve para saber si un cambio en la hija vino de la madre (abrir otro
// módulo) o de la propia hija (seguir navegando dentro del módulo).
async function ventMarcarActiva(tabId) {
  try {
    const tab = await chrome.tabs.get(tabId);
    if (!ventEsMarangatu(tab.url || '')) return;
    await chrome.storage.session.set({ [VENT_ACTIVA_KEY]: { tabId, t: Date.now() } });
  } catch { /* pestaña cerrada */ }
}

chrome.tabs.onActivated.addListener(({ tabId }) => { void ventMarcarActiva(tabId); });
chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) return;
  try {
    const [tab] = await chrome.tabs.query({ active: true, windowId });
    if (tab) await ventMarcarActiva(tab.id);
  } catch { /* sin ventana */ }
});

// --- Regla 2 (respaldo) y regla 3 ---------------------------------------
chrome.tabs.onUpdated.addListener((tabId, cambio, tab) => {
  if (!cambio.url || !ventEsMarangatu(cambio.url)) return;
  void ventAlNavegar(tabId, cambio.url, tab);
});

async function ventAlNavegar(tabId, url, tab) {
  if (await ventDescargaEnCurso()) return;
  const todas = await ventPestanas();
  const ids = new Set(todas.map((t) => t.id));

  // Regla 2: una hija que llegó al menú, con otra madre abierta.
  if (ventEsMenu(url) && tab.openerTabId && ids.has(tab.openerTabId)) {
    const madre = await ventMadre(tabId);
    if (madre) {
      await ventEnfocar(madre);
      await ventCerrar([tabId]);
      await ventMenuAInicio(madre.id);
      return;
    }
  }

  // Regla 3: la madre abrió otro módulo en su hija → nietas huérfanas.
  if (!tab.openerTabId || ventEsMenu(url) || ventEsLogin(url)) return;
  const madre = await ventMadre();
  if (!madre || tab.openerTabId !== madre.id) return; // sólo hijas directas de la madre
  let activa = null;
  try { activa = (await chrome.storage.session.get(VENT_ACTIVA_KEY))[VENT_ACTIVA_KEY]; } catch { activa = null; }
  const vinoDeLaMadre = activa && activa.tabId === madre.id && Date.now() - activa.t < 15000;
  if (!vinoDeLaMadre) return; // la persona navega dentro del módulo: no se toca
  const nietas = ventDescendientes(todas, tabId).filter((t) => ids.has(t.id));
  if (nietas.length) await ventCerrar(nietas.map((t) => t.id));
}

// --- Pedidos de las páginas de Marangatu ---------------------------------
// MARANGATU_IR_MADRE: la hija quiere volver al menú (clic interceptado o
// destino del asistente). { cerrarme, destino } → enfoca la madre, le pasa el
// destino del asistente y, si corresponde, cierra la hija.
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.action !== 'MARANGATU_IR_MADRE' || !sender.tab || !ventEsMarangatu(sender.tab.url || '')) return false;
  (async () => {
    const madre = await ventMadre(sender.tab.id);
    if (!madre) { sendResponse({ ok: false, sinMadre: true }); return; }
    await ventEnfocar(madre);
    await ventMenuAInicio(madre.id);
    if (msg.destino) {
      try { await chrome.tabs.sendMessage(madre.id, { action: 'MJAS_SEGUIR_DESDE_MENU', destino: String(msg.destino) }, { frameId: 0 }); } catch { /* sin asistente */ }
    }
    sendResponse({ ok: true });
    if (msg.cerrarme && !(await ventDescargaEnCurso())) await ventCerrar([sender.tab.id]);
  })();
  return true;
});
