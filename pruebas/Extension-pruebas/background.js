// Service worker del puente "Ekuatia Login".
//
// Atiende exclusivamente pedidos externos de Control Clientes:
//  - APP_AUTO_LOGIN: la app manda { user, pass }; se abre el login de
//    Marangatu y se inyecta una sola vez.
//  - APP_IVA_PREPARE: la app manda las casillas del Formulario 120 de un
//    cliente. Se guardan en chrome.storage.session (memoria del navegador,
//    se borra al cerrarlo) con vencimiento. Recorrido: sesión del cliente
//    (cierra la de otro cliente; si ya es la suya, la reutiliza) → login →
//    «Presentar Declaración» (en la misma ventana o en una nueva, como lo
//    abra Marangatu) → 211 · Mensual · año · mes → la persona toca «Abrir
//    declaración» → ivaContent.js espera el formulario y lo completa. Nunca
//    presenta la declaración.
// Las credenciales nunca se guardan, ni se colocan en la URL, el historial
// o el portapapeles.
// seleccionarObligacionIva y mostrarReferenciaIva viven en formulario120.js.
// La descarga de formularios IVA (APP_IVA_DESCARGAR, popup) vive en
// descargaBg.js, que comparte el ámbito global de este archivo. La pestaña de
// trabajo, el cierre de sesión y el estado compartido con la app viven en
// sesionBg.js.
importScripts('formulario120.js', 'sesionBg.js', 'descargaBg.js', 'whatsappBg.js', 'cdcLotesBg.js', 'descargaDirectaBg.js', 'buscadorBg.js', 'ventanasBg.js', 'relevBg.js', 'pestanaUnicaBg.js');

const LOGIN_URL = 'https://marangatu.set.gov.py/eset/login';
const MARANGATU_HOST = 'marangatu.set.gov.py';
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const IVA_STORAGE_KEY = 'ivaPendiente';
// El Formulario 120 pendiente vive poco para que no se autocomplete después,
// cuando la persona entra a Presentar Declaración por su cuenta:
//  - 2 min para llegar a Presentar Declaración (login incluido);
//  - elegida la obligación, 30 s para tocar «Abrir declaración»;
//  - completado el formulario, se borra.
const IVA_TTL_MS = 2 * 60 * 1000;
const IVA_TTL_TRAS_ELEGIR_MS = 30 * 1000;
const MAX_CASILLAS = 120;

// Orígenes exactos de Control Clientes que pueden hablarle a la extensión:
// el servidor de desarrollo y la app publicada en Vercel. El manifest de
// Chrome no permite restringir un patrón por puerto; por eso allí se declara
// localhost y acá se exige el origen completo. Los deploys de vista previa de
// Vercel (otro subdominio en cada deploy) no se agregan a propósito.
const ALLOWED_APP_ORIGINS = new Set([
  'http://localhost:3000',
  // App publicada con la cuenta nueva (Vercel, repo MJBackendPy/Sistema-Mj).
  'https://sistema-mj.vercel.app',
  // App con el módulo XML / KuDE (Jorgeeayala).
  'https://control-total-clientes-iva.vercel.app',
  // App de pruebas (mismo ID de extensión que la real).
  'https://sistema-mj.vercel.app',
  // App unificada anterior (Vercel, repo Jorgeeayala/Sistema-MJ).
  'https://sistema-mj-blue.vercel.app',
]);

chrome.runtime.onMessageExternal.addListener((msg, sender, sendResponse) => {
  if (!msg || (msg.action !== 'APP_AUTO_LOGIN' && msg.action !== 'APP_IVA_PREPARE')) return false;

  const senderOrigin = getVerifiedSenderOrigin(sender);
  if (!senderOrigin || !ALLOWED_APP_ORIGINS.has(senderOrigin)) {
    sendResponse({ ok: false, error: 'origen no autorizado' });
    return false;
  }

  const user = String(msg.user || '').trim();
  const pass = String(msg.pass || '');

  if (msg.action === 'APP_AUTO_LOGIN' && !user) {
    sendResponse({ ok: false, error: 'sin usuario' });
    return true;
  }
  let pendiente = null;
  if (msg.action === 'APP_IVA_PREPARE') {
    pendiente = validarIva(msg);
    if (!pendiente) {
      sendResponse({ ok: false, error: 'datos del formulario inválidos' });
      return true;
    }
  }

  // Una sola tarea a la vez: con una descarga en curso no se toca la sesión.
  (async () => {
    if (await leerJob()) { sendResponse({ ok: false, error: 'TAREA_EN_CURSO' }); return; }
    if (pendiente) {
      try { await chrome.storage.session.set({ [IVA_STORAGE_KEY]: pendiente }); } catch { sendResponse({ ok: false, error: 'no se pudieron guardar los datos' }); return; }
    }
    // Después del login (automático o a mano) el Formulario 120 entra a
    // "Presentar Declaración". Se reutiliza la pestaña de Marangatu que haya.
    // El RUC con que se entra identifica al cliente: si la sesión abierta es
    // la suya se reutiliza; si es de otro, se cierra antes.
    const ruc = String(user || (pendiente && pendiente.ruc) || '').replace(/\D/g, '');
    const r = await abrirLogin(user, pass, pendiente ? irAPresentarCuandoEntre : undefined, { ruc });
    sendResponse(r && r.ok ? { ok: true } : { ok: false, error: (r && r.error) || 'No se pudo abrir Marangatu.' });
  })();
  return true;
});

// Formulario 120 pendiente: lo piden las páginas de Marangatu (ivaContent.js,
// en todas sus ventanas y marcos) para elegir la obligación y completar el
// formulario cuando aparezca. Las pestañas de una descarga en curso no lo
// reciben.
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || sender.id !== chrome.runtime.id || !sender.tab) return false;
  const deMarangatu = (sender.origin === 'https://' + MARANGATU_HOST) || esUrlMarangatu(sender.url || '') || esUrlMarangatu(sender.tab.url || '');
  if (!deMarangatu) return false;

  if (msg.action === 'IVA_PENDIENTE_LEER') {
    chrome.storage.session.get([IVA_STORAGE_KEY, DESCARGA_KEY], (data) => {
      const d = data && data[DESCARGA_KEY];
      const tabId = sender.tab.id;
      if (d && (d.tabLista === tabId || d.tabForm === tabId || (d.tabsPropias || []).includes(tabId))) { sendResponse({ ok: false }); return; }
      const p = data && data[IVA_STORAGE_KEY];
      if (!p || p.expiresAt < Date.now()) { sendResponse({ ok: false }); return; }
      sendResponse({ ok: true, casillas: p.casillas, control: p.control || [], ref: referenciaPeriodo(p) });
    });
    return true;
  }

  if (msg.action === 'IVA_ELEGIDO') {
    // Se eligió 211 · Mensual · año · mes: queda medio minuto para abrir la
    // declaración; si no, se cancela (no queda «esperando» para después).
    chrome.storage.session.get(IVA_STORAGE_KEY, (data) => {
      const p = data && data[IVA_STORAGE_KEY];
      if (!p || p.expiresAt < Date.now() || p.elegidoEn) { sendResponse({ ok: !!p }); return; }
      const nuevo = { ...p, elegidoEn: Date.now(), expiresAt: Math.min(p.expiresAt, Date.now() + IVA_TTL_TRAS_ELEGIR_MS) };
      chrome.storage.session.set({ [IVA_STORAGE_KEY]: nuevo }, () => sendResponse({ ok: true }));
    });
    return true;
  }

  if (msg.action === 'IVA_RESULTADO') {
    const r = msg.resultado || {};
    // El resultado va al panel de la ventana principal de esa pestaña.
    chrome.storage.session.get(IVA_STORAGE_KEY, (data) => {
      const p = data && data[IVA_STORAGE_KEY];
      if (!p) return;
      chrome.tabs.sendMessage(sender.tab.id, { action: 'IVA_MOSTRAR', resultado: r }, { frameId: 0 }).catch(() => {});
      const n = Array.isArray(r.completadas) ? r.completadas.length : 0;
      const dif = Array.isArray(r.diferencias) ? r.diferencias.length : 0;
      publicarAviso('Formulario 120 de ' + (p.nombre || 'el cliente') + ': ' + n + (n === 1 ? ' casilla cargada' : ' casillas cargadas') +
        (dif ? ', ' + dif + ' con diferencias' : '') + '. Revisalo y presentalo vos.');
      // Ya se usó: no vuelve a completarse si se entra de nuevo al formulario.
      if (r.esFormulario) chrome.storage.session.remove(IVA_STORAGE_KEY);
    });
    sendResponse({ ok: true });
    return false;
  }
  return false;
});

// "2026-05" -> datos para la referencia: el IVA de mayo se presenta en junio.
function referenciaPeriodo(p) {
  const [anio, mes] = p.periodo.split('-').map(Number);
  const presenta = mes === 12 ? { m: 1, a: anio + 1 } : { m: mes + 1, a: anio };
  return {
    nombre: p.nombre || 'Cliente',
    ruc: p.ruc,
    anio,
    mes,
    mesTexto: MESES[mes - 1],
    periodoTexto: MESES[mes - 1] + ' ' + anio,
    presentaTexto: MESES[presenta.m - 1] + ' ' + presenta.a,
  };
}

// Espera a que la pestaña salga del login y, en una página con el menú,
// entra a «Presentar Declaración» haciendo clic en su enlace DENTRO de la
// página, como una persona: así Marangatu abre su ventana como siempre (en la
// misma o en una nueva, con su «ventana que la abrió»), y los botones de esa
// ventana que dependen de eso («Cerrar», volver) funcionan. Para que Chrome
// no bloquee esa ventana, la extensión permite las ventanas emergentes sólo
// en marangatu.set.gov.py. Si aun así no aparece, se abre como respaldo.
// Se rinde a los 3 minutos o cuando ya entró. No completa ni presenta nada
// (eso lo hace ivaContent.js en el formulario).
const PRESENTAR_TIMEOUT_MS = 3 * 60 * 1000;

function permitirVentanasMarangatu() {
  return new Promise((resolve) => {
    try {
      chrome.contentSettings.popups.set(
        { primaryPattern: 'https://' + MARANGATU_HOST + '/*', setting: 'allow' },
        () => { void chrome.runtime.lastError; resolve(); }
      );
    } catch { resolve(); }
  });
}
chrome.runtime.onInstalled.addListener(() => { permitirVentanasMarangatu(); });
chrome.runtime.onStartup.addListener(() => { permitirVentanasMarangatu(); });

// ¿Se abrió una pestaña nueva desde tabId en los próximos ms?
function esperarPestanaHija(tabId, ms) {
  return new Promise((resolve) => {
    const oyente = (tab) => { if (tab.openerTabId === tabId) { fin(tab); } };
    const fin = (v) => { clearTimeout(t); chrome.tabs.onCreated.removeListener(oyente); resolve(v || null); };
    const t = setTimeout(() => fin(null), ms);
    chrome.tabs.onCreated.addListener(oyente);
  });
}

function irAPresentarCuandoEntre(tabId) {
  // Se revisa la pestaña cada medio segundo (sin esperar a que la página
  // termine de cargar todo) hasta encontrar el enlace, entrar o rendirse.
  const limite = Date.now() + PRESENTAR_TIMEOUT_MS;
  (async () => {
    await dormir(400);
    while (Date.now() < limite) {
      let tab = null;
      try { tab = await chrome.tabs.get(tabId); } catch { return; } // pestaña cerrada
      const url = String(tab.url || '');
      if (url.includes('recibirDDJJContribuyente.do')) return; // ya entró
      // Mientras navega (p. ej. volviendo al inicio) todavía se ve la página
      // anterior: se espera a que termine para no tocar un enlace viejo.
      if (tab.status === 'loading' || (tab.pendingUrl && tab.pendingUrl !== tab.url)) { await dormir(400); continue; }
      if (esUrlMarangatu(url) && !enRutaLogin(url)) {
        let res = null;
        try { res = await chrome.scripting.executeScript({ target: { tabId }, func: buscarPresentarDeclaracion, injectImmediately: true }); } catch { res = null; }
        const enlace = res && res[0] && res[0].result;
        if (enlace) {
          if (enlace.nueva) await permitirVentanasMarangatu();
          const hija = enlace.nueva ? esperarPestanaHija(tabId, 10000) : null;
          try { await chrome.scripting.executeScript({ target: { tabId }, func: clicPresentarDeclaracion, injectImmediately: true }); } catch { /* respaldo abajo */ }
          if (hija && !(await hija)) {
            // Marangatu pudo reutilizar su ventana ya abierta (no se crea una
            // nueva): si alguna ya muestra Presentar Declaración, se usa esa.
            const abiertas = (await ventPestanas()).filter((t) => String(t.url || t.pendingUrl || '').includes('recibirDDJJContribuyente.do'));
            if (abiertas.length) { await ventEnfocar(abiertas[0]); return; }
            // Chrome bloqueó la ventana: se abre la pestaña igual (sin «ventana
            // de origen»; Marangatu sigue funcionando, salvo su botón «Cerrar»).
            chrome.tabs.create({ url: enlace.href, openerTabId: tabId, active: true }).catch(() => {});
          }
          return;
        }
      }
      await dormir(500);
    }
  })();
}

// Inyectadas en Marangatu. buscar: el enlace de «Presentar Declaración» y si
// Marangatu lo abre en otra ventana (target, o window.open en su onclick).
// clic: lo pulsa como una persona.
function buscarPresentarDeclaracion() {
  const link = document.querySelector('a[href*="recibirDDJJContribuyente.do"]')
    || [...document.querySelectorAll('a')].find((a) =>
      /presentar declaraci/i.test(a.title || a.getAttribute('data-tooltip') || a.textContent || ''));
  if (!link || !link.href) return null;
  const destino = (link.getAttribute('target') || '').toLowerCase();
  const nueva = (destino && destino !== '_self' && destino !== '_top' && destino !== '_parent') ||
    /window\.open/i.test(link.getAttribute('onclick') || '');
  return { href: link.href, nueva: !!nueva };
}

function clicPresentarDeclaracion() {
  const link = document.querySelector('a[href*="recibirDDJJContribuyente.do"]')
    || [...document.querySelectorAll('a')].find((a) =>
      /presentar declaraci/i.test(a.title || a.getAttribute('data-tooltip') || a.textContent || ''));
  if (!link) return false;
  link.click();
  return true;
}

// Sólo números: casilla (1 a 4 dígitos) e importe entero en guaraníes.
function validarIva(msg) {
  const periodo = String(msg.periodo || '');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)) return null;
  const casillas = validarLista(msg.casillas, true);
  const control = validarLista(msg.control || [], false);
  if (!casillas || !control) return null;
  return {
    ruc: String(msg.ruc || '').replace(/\D/g, '').slice(0, 12),
    nombre: String(msg.nombre || '').slice(0, 120),
    periodo,
    casillas,
    control,
    expiresAt: Date.now() + IVA_TTL_MS,
  };
}

function validarLista(lista, obligatoria) {
  if (!Array.isArray(lista) || lista.length > MAX_CASILLAS || (obligatoria && !lista.length)) return null;
  const out = [];
  for (const c of lista) {
    const cas = String(c && c.cas);
    const valor = Number(c && c.valor);
    if (!/^\d{1,4}$/.test(cas) || !Number.isFinite(valor) || !Number.isInteger(valor)) return null;
    out.push({ cas, valor });
  }
  return out;
}

// Deja UNA pestaña de Marangatu lista para el cliente (sesionBg.js: reutiliza
// la que exista; si hay sesión de otro cliente la cierra; si ya es la del
// mismo cliente la reutiliza) y entra con las credenciales si vienen.
// despues(tabId): opcional, se llama con la pestaña lista (ej. para seguir
// hasta «Presentar Declaración»). opciones: { ruc, permitirSesionActiva }.
// Devuelve { ok, tabId } o { ok: false, error }.
function abrirLogin(user, pass, despues, opciones = {}) {
  return conCandadoDeSesion(async () => {
    const rucPedido = String(opciones.ruc || user || '').replace(/\D/g, '');
    const r = await prepararPestanaLogin({ ...opciones, ruc: rucPedido });
    if (!r.ok) { await publicarAviso(r.error); return r; }
    const tabId = r.tabId;
    if (r.aviso) await publicarAviso(r.aviso);
    if (r.mismoCliente) {
      // Misma sesión del cliente: se vuelve al inicio para arrancar de ahí
      // (si ya está en el menú, no se recarga: el clic siguiente sale de ahí).
      let yaEnMenu = false;
      try { yaEnMenu = ventEsMenu((await chrome.tabs.get(tabId)).url || ''); } catch { yaEnMenu = false; }
      if (!yaEnMenu) { try { await chrome.tabs.update(tabId, { url: INICIO_URL }); } catch { /* sigue igual */ } }
      await publicarAviso('Se reutiliza la sesión abierta de este cliente en Marangatu.');
    }
    if (despues) await despues(tabId, r);
    if (user && !r.sesionActiva) {
      // Apenas aparece el formulario de acceso (sin esperar a que la página
      // termine de cargar todo); se reintenta hasta ~9 s.
      for (let i = 0; i < 30; i += 1) {
        let res = null;
        try { res = await chrome.scripting.executeScript({ target: { tabId }, func: inyectarLogin, args: [user, pass], injectImmediately: true }); } catch { res = null; }
        if (res && res[0] && res[0].result) {
          // Se recuerda con qué cliente se entró (sólo el RUC, nunca la clave).
          await chrome.storage.session.set({ [CLIENTE_KEY]: { ruc: rucPedido, ts: Date.now() } });
          break;
        }
        await dormir(300);
      }
    }
    return { ok: true, tabId, sesionActiva: !!r.sesionActiva, mismoCliente: !!r.mismoCliente };
  });
}

// Chrome informa tanto el origen como la URL de la página remitente. Ambos
// valores deben existir y coincidir: no se acepta un fallback permisivo cuando
// falta alguno, porque esta verificación protege la apertura automática.
function getVerifiedSenderOrigin(sender) {
  const declaredOrigin = normalizeHttpOrigin(sender?.origin);
  const urlOrigin = normalizeHttpOrigin(sender?.url);
  if (!declaredOrigin || !urlOrigin || declaredOrigin !== urlOrigin) return '';
  return declaredOrigin;
}

function normalizeHttpOrigin(value) {
  if (!value) return '';
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

// Se inyecta en la página de login (función serializada por executeScript).
function inyectarLogin(user, pass) {
  const u = document.querySelector(
    "input[type='text'], input[type='email'], input[name*='user'], input[id*='user']"
  );
  const p = document.querySelector(
    "input[type='password'], input[name*='pass'], input[id*='pass']"
  );
  if (!u || !p) return false;

  u.value = user;
  u.dispatchEvent(new Event('input', { bubbles: true }));
  p.value = pass;
  p.dispatchEvent(new Event('input', { bubbles: true }));

  setTimeout(() => {
    const btn = document.querySelector("button[type='submit'], input[type='submit']");
    if (btn) btn.click();
  }, 800);
  return true;
}
