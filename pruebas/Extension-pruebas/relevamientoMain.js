// ============================================================================
// RELEVAMIENTO — mundo de la página (MAIN)
// ----------------------------------------------------------------------------
// Se inyecta SOLO mientras el relevamiento está activo (relevBg.js lo registra
// al iniciar y lo quita al detener). Observa cómo trabaja Marangatu por dentro:
//   - window.open (ruta, nombre de la ventana, si es emergente) y window.close;
//   - llamadas internas XMLHttpRequest / fetch (método y ruta);
//   - envíos de formularios (a dónde, método, si abren otra ventana);
//   - si la página usa window.opener (la ventana que la abrió).
// Privacidad: de cada dirección sólo sale la ruta y los NOMBRES de los
// parámetros (p. ej. «_cyp»), nunca sus valores; nada de cuerpos de pedidos,
// respuestas ni campos. Los números largos se reemplazan por «#».
// Los datos salen como texto en un evento «eku-relev» que recoge
// relevamientoNav.js (mundo aislado), que decide si se guardan.
// ============================================================================
(() => {
  if (window.__ekuRelevMain) return;
  window.__ekuRelevMain = true;

  const limpiar = (t, max = 80) => String(t == null ? '' : t).replace(/\s+/g, ' ').trim().replace(/\d{6,}/g, '#').slice(0, max);

  // Ruta y nombres de parámetros (sin valores) de una dirección.
  function dir(u) {
    try {
      const x = new URL(String(u), location.href);
      const claves = [...new Set([...x.searchParams.keys()].map((k) => limpiar(k, 30)))].slice(0, 15);
      return {
        destino: limpiar((x.origin === location.origin ? '' : x.hostname) + x.pathname),
        claves,
        externo: x.origin !== location.origin,
      };
    } catch { return { destino: '', claves: [], externo: false }; }
  }

  // Este script arranca con la página (document_start) y relevamientoNav.js
  // recién al final de la carga: hasta que avisa «eku-relev-listo», los
  // eventos se guardan en una cola para no perderlos (p. ej. el análisis del
  // código de cada ventana nueva).
  let listo = false;
  const cola = [];
  function despachar(detalle) {
    try { window.dispatchEvent(new CustomEvent('eku-relev', { detail: detalle })); } catch { /* sin eventos */ }
  }
  window.addEventListener('eku-relev-listo', () => {
    if (listo) return;
    listo = true;
    cola.splice(0).forEach(despachar);
  });
  // Si se inyecta en una pestaña que ya estaba abierta, el otro lado ya
  // escuchaba desde antes: se le pregunta.
  setTimeout(() => { try { window.dispatchEvent(new CustomEvent('eku-relev-hola')); } catch { /* sin eventos */ } }, 0);
  function enviar(rec) {
    let detalle = '';
    try { detalle = JSON.stringify({ desde: limpiar(location.pathname), marco: window !== window.top, ...rec }); } catch { return; }
    if (listo) despachar(detalle);
    else if (cola.length < 200) cola.push(detalle);
  }

  // window.open
  try {
    const abrirOriginal = window.open;
    window.open = function (url, nombre, opciones) {
      enviar({
        tipo: 'window_open',
        ...dir(url || ''),
        nombreVentana: limpiar(nombre, 40),
        emergente: !!(opciones && /width|height|popup/i.test(String(opciones))),
      });
      return abrirOriginal.apply(this, arguments);
    };
  } catch { /* no se pudo envolver */ }

  // window.close
  try {
    const cerrarOriginal = window.close;
    window.close = function () {
      enviar({ tipo: 'window_close' });
      return cerrarOriginal.apply(this, arguments);
    };
  } catch { /* no se pudo envolver */ }

  // XMLHttpRequest / fetch: método y ruta, una vez por combinación y página.
  const vistos = new Set();
  function llamada(tipo, metodo, url) {
    const d = dir(url);
    const clave = tipo + metodo + d.destino;
    if (vistos.has(clave) || vistos.size > 300) return;
    vistos.add(clave);
    enviar({ tipo, metodo: limpiar(String(metodo || 'GET').toUpperCase(), 10), ...d });
  }
  try {
    const abrirXhr = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (metodo, url) {
      llamada('xhr', metodo, url);
      return abrirXhr.apply(this, arguments);
    };
  } catch { /* sin XHR */ }
  try {
    const fetchOriginal = window.fetch;
    if (typeof fetchOriginal === 'function') {
      window.fetch = function (entrada, init) {
        const url = typeof entrada === 'string' ? entrada : (entrada && entrada.url) || '';
        const metodo = (init && init.method) || (entrada && entrada.method) || 'GET';
        llamada('fetch', metodo, url);
        return fetchOriginal.apply(this, arguments);
      };
    }
  } catch { /* sin fetch */ }

  // Formularios (por botón o por form.submit() en código).
  function formulario(f, como) {
    if (!f || f.tagName !== 'FORM') return;
    const d = dir(f.getAttribute('action') || location.href);
    enviar({ tipo: 'form_submit', como, ...d, metodo: limpiar((f.getAttribute('method') || 'get').toUpperCase(), 10), target: limpiar(f.getAttribute('target'), 30) });
  }
  document.addEventListener('submit', (e) => formulario(e.target, 'boton'), true);
  try {
    const enviarOriginal = HTMLFormElement.prototype.submit;
    HTMLFormElement.prototype.submit = function () {
      formulario(this, 'codigo');
      return enviarOriginal.apply(this, arguments);
    };
  } catch { /* no se pudo envolver */ }

  // window.opener: primer uso en tiempo de ejecución. (El análisis propio lo
  // lee con el getter original, para no contarse a sí mismo como uso.)
  let desc = null;
  try { desc = Object.getOwnPropertyDescriptor(window, 'opener'); } catch { desc = null; }
  const leerOpener = () => { try { return desc && desc.get ? desc.get.call(window) : window.opener; } catch { return null; } };
  try {
    if (desc && desc.configurable && desc.get) {
      let avisado = false;
      Object.defineProperty(window, 'opener', {
        configurable: true,
        enumerable: desc.enumerable,
        get() {
          if (!avisado) { avisado = true; enviar({ tipo: 'usa_opener', hayOpener: !!desc.get.call(window) }); }
          return desc.get.call(window);
        },
        set: desc.set ? function (v) { desc.set.call(window, v); } : undefined,
      });
    }
  } catch { /* opener no envolvible: queda el análisis del código */ }

  // Análisis del código de la página (scripts en línea y onclick): ¿menciona
  // opener, window.close o window.open? Sólo sí/no, sin copiar el código.
  function analizarCodigo() {
    const textos = [...document.scripts].filter((s) => !s.src).map((s) => s.textContent || '');
    document.querySelectorAll('[onclick],[onload],[onunload]').forEach((el) => textos.push(el.getAttribute('onclick') || '', el.getAttribute('onload') || '', el.getAttribute('onunload') || ''));
    const todo = textos.join('\n');
    enviar({
      tipo: 'codigo_pagina',
      mencionaOpener: /\bopener\b/.test(todo),
      mencionaClose: /\b(window|self|top)\.close\s*\(/.test(todo),
      mencionaOpen: /\bwindow\.open\s*\(/.test(todo),
      scriptsExternos: [...new Set([...document.scripts].filter((s) => s.src).map((s) => dir(s.src).destino))].slice(0, 25),
      hayOpener: !!leerOpener(),
      nombreVentana: limpiar(window.name, 40),
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', analizarCodigo, { once: true });
  else analizarCodigo();
})();
