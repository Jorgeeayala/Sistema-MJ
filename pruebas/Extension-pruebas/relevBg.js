// ============================================================================
// RELEVAMIENTO — service worker
// ----------------------------------------------------------------------------
// Con el relevamiento activo (popup → «Iniciar registro», clave
// eku_relev_activo):
//   - registra relevamientoMain.js en el mundo de la página de Marangatu
//     (desde el arranque de cada página y en todos sus marcos) y lo inyecta en
//     las pestañas ya abiertas; al detener, lo quita;
//   - anota el árbol de pestañas: cuál se abrió desde cuál (openerTabId), si
//     es ventana emergente, cada navegación y cada cierre (sólo rutas y
//     nombres de parámetros, nunca valores).
// Además atiende «Relevar menú» (popup): enfoca la ventana madre y le pide que
// recorra el árbol de su menú lateral (relevamientoNav.js).
// ============================================================================

const RELEV_FLAG = 'eku_relev_activo';
const RELEV_PREFIX = 'eku_rel_';
const RELEV_SCRIPT_ID = 'eku-relev-main';
const RELEV_MAX_BG = 3000;
let relevEscritosBg = 0;

function relevLimpiar(t, max = 80) {
  return String(t == null ? '' : t).replace(/\s+/g, ' ').trim().replace(/\d{6,}/g, '#').slice(0, max);
}

function relevDir(u) {
  try {
    const x = new URL(u);
    return { ruta: relevLimpiar(x.pathname), claves: [...new Set([...x.searchParams.keys()].map((k) => relevLimpiar(k, 30)))].slice(0, 15) };
  } catch { return { ruta: '', claves: [] }; }
}

async function relevActivo() {
  try { return !!(await chrome.storage.local.get(RELEV_FLAG))[RELEV_FLAG]; } catch { return false; }
}

async function relevGuardar(rec) {
  if (relevEscritosBg >= RELEV_MAX_BG) return;
  relevEscritosBg += 1;
  const clave = RELEV_PREFIX + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  try { await chrome.storage.local.set({ [clave]: { ts: Date.now(), origen: 'pestanas', ...rec } }); } catch { /* sin storage */ }
}

async function relevTipoVentana(windowId) {
  try { return (await chrome.windows.get(windowId)).type || ''; } catch { return ''; }
}

// --- Script del mundo de la página: sólo mientras se registra -------------
async function relevActivarScript(activar) {
  try {
    const ya = await chrome.scripting.getRegisteredContentScripts({ ids: [RELEV_SCRIPT_ID] });
    if (activar && !ya.length) {
      await chrome.scripting.registerContentScripts([{
        id: RELEV_SCRIPT_ID,
        matches: ['https://marangatu.set.gov.py/*'],
        js: ['relevamientoMain.js'],
        runAt: 'document_start',
        world: 'MAIN',
        allFrames: true,
        persistAcrossSessions: false,
      }]);
    } else if (!activar && ya.length) {
      await chrome.scripting.unregisterContentScripts({ ids: [RELEV_SCRIPT_ID] });
    }
  } catch { /* Chrome sin soporte: queda el relevamiento clásico */ }
  if (!activar) return;
  // Pestañas que ya estaban abiertas: se inyecta ahora (lo que ya pasó en
  // ellas no se ve; conviene recargarlas o abrir de nuevo el módulo).
  const tabs = await chrome.tabs.query({ url: 'https://marangatu.set.gov.py/*' });
  for (const t of tabs) {
    try { await chrome.scripting.executeScript({ target: { tabId: t.id, allFrames: true }, world: 'MAIN', files: ['relevamientoMain.js'] }); } catch { /* pestaña cargando */ }
  }
}

chrome.storage.onChanged.addListener((cambios, area) => {
  if (area !== 'local' || !cambios[RELEV_FLAG]) return;
  const activo = !!cambios[RELEV_FLAG].newValue;
  if (activo) relevEscritosBg = 0;
  void relevActivarScript(activo);
  if (activo) void relevFotoInicial();
});
chrome.runtime.onStartup.addListener(async () => { void relevActivarScript(await relevActivo()); });
chrome.runtime.onInstalled.addListener(async () => { void relevActivarScript(await relevActivo()); });

// Al iniciar: cómo están las pestañas de Marangatu en ese momento.
async function relevFotoInicial() {
  const tabs = await chrome.tabs.query({ url: 'https://marangatu.set.gov.py/*' });
  for (const t of tabs) {
    await relevGuardar({ tipo: 'tab_existente', tab: t.id, abridor: t.openerTabId || null, ventana: t.windowId, tipoVentana: await relevTipoVentana(t.windowId), ...relevDir(t.url || '') });
  }
}

// --- Árbol de pestañas -----------------------------------------------------
chrome.tabs.onCreated.addListener(async (tab) => {
  if (!(await relevActivo())) return;
  const url = tab.pendingUrl || tab.url || '';
  let abridorEsMarangatu = false;
  if (tab.openerTabId) {
    try { abridorEsMarangatu = /^https:\/\/marangatu\.set\.gov\.py\//.test((await chrome.tabs.get(tab.openerTabId)).url || ''); } catch { /* cerrada */ }
  }
  if (!abridorEsMarangatu && !/^https:\/\/marangatu\.set\.gov\.py\//.test(url)) return;
  await relevGuardar({ tipo: 'tab_creada', tab: tab.id, abridor: tab.openerTabId || null, ventana: tab.windowId, tipoVentana: await relevTipoVentana(tab.windowId), ...relevDir(url) });
});

chrome.tabs.onUpdated.addListener(async (tabId, cambio, tab) => {
  if (!cambio.url || !/^https:\/\/marangatu\.set\.gov\.py\//.test(cambio.url)) return;
  if (!(await relevActivo())) return;
  await relevGuardar({ tipo: 'tab_navega', tab: tabId, abridor: tab.openerTabId || null, ...relevDir(cambio.url) });
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  if (!(await relevActivo())) return;
  await relevGuardar({ tipo: 'tab_cerrada', tab: tabId });
});

// --- Pedidos ------------------------------------------------------------------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg) return false;
  // La página pregunta en qué pestaña/ventana está (para unir sus registros
  // con el árbol de pestañas).
  if (msg.action === 'RELEV_MI_TAB' && sender.tab) {
    sendResponse({ tab: sender.tab.id, ventana: sender.tab.windowId, marco: sender.frameId || 0 });
    return false;
  }
  // Popup: «Relevar menú» → la madre recorre su menú lateral.
  if (msg.action === 'RELEV_MENU' && !sender.tab) {
    (async () => {
      const madre = typeof ventMadre === 'function' ? await ventMadre() : null;
      if (!madre) { sendResponse({ ok: false, error: 'Abrí Marangatu en el menú principal (ventana madre) y volvé a tocar «Relevar menú».' }); return; }
      try { await chrome.tabs.update(madre.id, { active: true }); await chrome.windows.update(madre.windowId, { focused: true }); } catch { /* sigue */ }
      try {
        await chrome.tabs.sendMessage(madre.id, { action: 'RELEV_EXPLORAR_MENU' }, { frameId: 0 });
        sendResponse({ ok: true });
      } catch {
        sendResponse({ ok: false, error: 'La ventana madre no respondió: recargala (F5) y volvé a intentar.' });
      }
    })();
    return true;
  }
  return false;
});
