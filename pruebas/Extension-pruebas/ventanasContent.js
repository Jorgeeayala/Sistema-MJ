// ============================================================================
// GESTOR DE VENTANAS DE MARANGATU — lado página
// ----------------------------------------------------------------------------
// En una ventana hija (abierta por otra de Marangatu), el enlace propio de
// Marangatu para volver al menú principal convertiría esta ventana en una
// segunda madre. Se intercepta el clic: se enfoca la madre que ya existe y
// esta hija se cierra (ventanasBg.js). Si no hay madre abierta, el enlace
// funciona como siempre. Si el menú se carga por otro camino, ventanasBg.js
// lo resuelve igual al ver la navegación.
// ============================================================================
(() => {
  'use strict';
  if (window !== window.top || window.__ekuVentanas) return;
  window.__ekuVentanas = true;

  function esMenu(href) {
    try {
      const u = new URL(href, location.href);
      if (u.hostname !== location.hostname) return false;
      const p = u.pathname.toLowerCase().replace(/\/+$/, '');
      return p === '/eset' || p === '/eset/main.do' || p.startsWith('/eset/inicio');
    } catch { return false; }
  }

  // ¿Esta ventana la abrió otra de Marangatu (es hija)?
  function esHija() {
    try {
      return !!(window.opener && !window.opener.closed && window.opener.location.hostname === location.hostname);
    } catch { return false; } // opener de otro sitio
  }

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a || a.closest('#mjas-widget, [data-cdc-ui]')) return;
    const href = a.getAttribute('href') || '';
    if (/^(javascript:|#)/i.test(href) || !esMenu(a.href)) return;
    if (esMenu(location.href) || !esHija()) return; // ya es el menú, o es la madre
    e.preventDefault();
    e.stopImmediatePropagation();
    const destino = a.href;
    try {
      chrome.runtime.sendMessage({ action: 'MARANGATU_IR_MADRE', cerrarme: true }, (r) => {
        void chrome.runtime.lastError;
        if (!r || !r.ok) location.href = destino; // sin madre: comportamiento normal
      });
    } catch {
      location.href = destino; // extensión recargada
    }
  }, true);
})();
