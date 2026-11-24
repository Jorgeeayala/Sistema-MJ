// ============================================================================
// MODO PESTAÑA ÚNICA (prueba) — service worker
// ----------------------------------------------------------------------------
// Con la clave ekuPestanaUnicaV1 en true (popup → Herramientas), registra
// pestanaUnicaMain.js en el mundo de la página de Marangatu desde el arranque
// de cada página, y lo inyecta en las pestañas ya abiertas. Al apagarlo lo
// quita: las páginas que se carguen después vuelven al comportamiento normal
// (las ya abiertas, al recargarlas).
// ============================================================================

const PU_FLAG = 'ekuPestanaUnicaV1';
const PU_SCRIPT_ID = 'eku-pestana-unica';

async function puActivar(activar) {
  try {
    const ya = await chrome.scripting.getRegisteredContentScripts({ ids: [PU_SCRIPT_ID] });
    if (activar && !ya.length) {
      await chrome.scripting.registerContentScripts([{
        id: PU_SCRIPT_ID,
        matches: ['https://marangatu.set.gov.py/*'],
        js: ['pestanaUnicaMain.js'],
        runAt: 'document_start',
        world: 'MAIN',
        allFrames: false,
        persistAcrossSessions: true,
      }]);
    } else if (!activar && ya.length) {
      await chrome.scripting.unregisterContentScripts({ ids: [PU_SCRIPT_ID] });
    }
  } catch { /* Chrome sin soporte: queda el modo normal */ }
  if (!activar) return;
  const tabs = await chrome.tabs.query({ url: 'https://marangatu.set.gov.py/*' });
  for (const t of tabs) {
    try { await chrome.scripting.executeScript({ target: { tabId: t.id }, world: 'MAIN', files: ['pestanaUnicaMain.js'] }); } catch { /* cargando */ }
  }
}

async function puEstado() {
  try { return !!(await chrome.storage.local.get(PU_FLAG))[PU_FLAG]; } catch { return false; }
}

chrome.storage.onChanged.addListener((cambios, area) => {
  if (area === 'local' && cambios[PU_FLAG]) void puActivar(!!cambios[PU_FLAG].newValue);
});
chrome.runtime.onStartup.addListener(async () => { void puActivar(await puEstado()); });
chrome.runtime.onInstalled.addListener(async () => { void puActivar(await puEstado()); });
