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

  // --- Menú de la madre en su estado inicial -------------------------------
  // El menú lateral (AngularJS) recuerda el submódulo donde quedó (breadcrumb
  // «Inicio › Declaraciones Informativas…») y la búsqueda escrita. Al volver
  // a la madre se deja como recién entrado: búsqueda vacía y clic en
  // «Inicio» (vm.opcion(null)), que muestra la lista de módulos por defecto.
  const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
  const migas = () => document.querySelectorAll('ol.breadcrumb.menu-sistema > li');
  const enlaceInicio = () => document.querySelector('ol.breadcrumb.menu-sistema a[data-ng-click="vm.opcion(null)"], ol.breadcrumb.menu-sistema a[ng-click="vm.opcion(null)"]');
  const busqueda = () => document.querySelector('.menu-vertical input[data-ng-model="vm.datos.busqueda"], .menu-vertical input[ng-model="vm.datos.busqueda"]');

  async function menuAInicio() {
    const caja = busqueda();
    if (caja && caja.value) {
      caja.value = '';
      caja.dispatchEvent(new Event('input', { bubbles: true }));
      caja.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const inicio = enlaceInicio();
    if (!inicio) return { ok: false, sinMenu: true };
    if (migas().length > 1) {
      inicio.click();
      for (let i = 0; i < 15 && migas().length > 1; i += 1) await dormir(200);
    }
    return { ok: migas().length <= 1 };
  }

  // También lo usa el asistente (asistenteMj.js, mismo mundo aislado) antes
  // de buscar un módulo en el menú.
  globalThis.EkuMenuInicio = menuAInicio;

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || sender.id !== chrome.runtime.id || msg.action !== 'MARANGATU_MENU_INICIO') return false;
    menuAInicio().then(sendResponse, () => sendResponse({ ok: false }));
    return true;
  });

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
