// ============================================================================
// MODO PESTAÑA ÚNICA (prueba) — mundo de la página (MAIN)
// ----------------------------------------------------------------------------
// Sólo se inyecta con el modo prendido (popup → Herramientas; pestanaUnicaBg.js
// lo registra). Marangatu abre cada módulo con window.open(url, "_menu_principal")
// y cada subpantalla con window.open(url, "blank"); el relevamiento mostró que
// esas pantallas no usan la ventana que las abrió (window.opener): sólo el
// _cyp que ya viene en la dirección. Entonces:
//   - window.open hacia Marangatu → la MISMA pestaña va a esa dirección;
//   - enlaces y formularios de Marangatu con target a otra ventana → igual;
//   - window.close («Cerrar Ventana») → vuelve al menú principal (/eset/) en
//     vez de cerrar la única pestaña;
//   - lo que no es de Marangatu (dnit.gov.py, redes) se abre aparte, normal.
// Apagar el modo y recargar deja todo como siempre.
// ============================================================================
(() => {
  if (window !== window.top || window.__ekuPestanaUnica) return;
  window.__ekuPestanaUnica = true;

  const MENU = '/eset/';
  const esDeMarangatu = (u) => {
    try { return new URL(String(u || ''), location.href).origin === location.origin; } catch { return false; }
  };
  const ir = (u) => { location.assign(new URL(String(u), location.href).href); };

  // window.open → misma pestaña (sólo direcciones de Marangatu con destino).
  const abrirOriginal = window.open;
  window.open = function (url) {
    const destino = String(url || '');
    if (destino && destino !== 'about:blank' && esDeMarangatu(destino)) {
      ir(destino);
      return window; // quien llama puede hacer .focus(): sigue funcionando
    }
    return abrirOriginal.apply(this, arguments);
  };

  // «Cerrar Ventana» → menú principal.
  window.close = function () { ir(MENU); };

  // Enlaces con target a otra ventana (target="_blank", nombres) → misma pestaña.
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const a = e.target && e.target.closest && e.target.closest('a[href][target]');
    if (!a) return;
    const t = (a.getAttribute('target') || '').toLowerCase();
    const href = a.getAttribute('href') || '';
    if (!t || t === '_self' || t === '_top' || t === '_parent' || /^(#|javascript:)/i.test(href) || !esDeMarangatu(a.href)) return;
    e.preventDefault();
    ir(a.href);
  }, true);

  // Formularios que envían a otra ventana → a ésta.
  function sinTarget(f) {
    if (!f || f.tagName !== 'FORM') return;
    const t = (f.getAttribute('target') || '').toLowerCase();
    if (t && t !== '_self' && t !== '_top' && t !== '_parent' && esDeMarangatu(f.getAttribute('action') || location.href)) f.setAttribute('target', '_self');
  }
  document.addEventListener('submit', (e) => sinTarget(e.target), true);
  try {
    const enviarOriginal = HTMLFormElement.prototype.submit;
    HTMLFormElement.prototype.submit = function () { sinTarget(this); return enviarOriginal.apply(this, arguments); };
  } catch { /* no se pudo envolver */ }
})();
