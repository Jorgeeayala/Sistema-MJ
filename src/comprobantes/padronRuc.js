// Padrón de RUC vía la API pública de TuRuc (https://turuc.com.py), la misma
// que usa el cliente tu-ruc-js-client. No pide clave y responde desde el
// navegador. Solo viaja el RUC o el nombre que se escribe en el formulario.
//
// Si TuRuc no responde (caído, sin internet, lento) las funciones devuelven
// null / [] y el formulario sigue como antes, sin autocompletar. Respaldo
// oficial si algún día hace falta: los archivos ruc0..ruc9.zip de la DNIT
// («Listado de RUC con sus equivalencias», actualizados cada mes).
const BASE = 'https://turuc.com.py/api/contribuyente';
const ESPERA_MS = 4000;
const CACHE_KEY = 'padronRucCacheV1';
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
// «No figura» se recuerda poco: puede ser un RUC recién inscripto.
const CACHE_TTL_NO_ENCONTRADO_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX = 600;

const memoria = new Map(); // base → { t, dato | null }
const busquedas = new Map(); // texto → resultados

function leerCache() {
  try {
    const crudo = JSON.parse(window.localStorage.getItem(CACHE_KEY) || '{}');
    return crudo && typeof crudo === 'object' ? crudo : {};
  } catch { return {}; }
}

function guardarCache(base, dato) {
  try {
    const cache = leerCache();
    cache[base] = { t: Date.now(), dato };
    const claves = Object.keys(cache);
    if (claves.length > CACHE_MAX) {
      claves.sort((a, b) => cache[a].t - cache[b].t).slice(0, claves.length - CACHE_MAX).forEach((k) => delete cache[k]);
    }
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch { /* sin storage: queda solo en memoria */ }
}

async function pedir(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ESPERA_MS);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (r.status === 404) return { noEncontrado: true };
    if (!r.ok) throw new Error(`TuRuc respondió ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

// Deja el contribuyente con los campos que usa la app.
function normalizar(c) {
  if (!c || !c.ruc) return null;
  const [base, dv] = String(c.ruc).split('-');
  return {
    base: String(c.doc || base || ''),
    dv: String(c.dv ?? dv ?? ''),
    ruc: String(c.ruc),
    razonSocial: String(c.razonSocial || '').trim(),
    estado: String(c.estado || '').trim().toUpperCase(),
    esPersonaJuridica: !!c.esPersonaJuridica,
  };
}

// Base del RUC (sin DV) si tiene forma de RUC/CI paraguayo; si no, ''.
export function baseRuc(valor) {
  const base = String(valor || '').trim().split('-')[0];
  return /^\d{5,8}$/.test(base) ? base : '';
}

// Contribuyente por RUC (con o sin DV). Devuelve el dato, null si no figura
// en el padrón, o undefined si no se pudo consultar.
export async function consultarRuc(valor) {
  const base = baseRuc(valor);
  if (!base) return undefined;
  if (memoria.has(base)) return memoria.get(base).dato;
  const guardado = leerCache()[base];
  if (guardado && Date.now() - guardado.t < (guardado.dato ? CACHE_TTL_MS : CACHE_TTL_NO_ENCONTRADO_MS)) {
    memoria.set(base, guardado);
    return guardado.dato;
  }
  try {
    const r = await pedir(`${BASE}/${base}`);
    const dato = r.noEncontrado ? null : normalizar(r.data);
    memoria.set(base, { t: Date.now(), dato });
    guardarCache(base, dato);
    return dato;
  } catch {
    return undefined;
  }
}

// Contribuyente elegido de una búsqueda por nombre: queda guardado como si
// se hubiera consultado por RUC (no hace falta volver a pedirlo).
export function recordarContribuyente(dato) {
  const base = baseRuc(dato && dato.ruc);
  if (!base) return;
  const registro = { t: Date.now(), dato };
  memoria.set(base, registro);
  guardarCache(base, dato);
}

// Búsqueda por nombre o razón social (3 a 50 letras). Primera página de
// resultados; [] si no hay o si TuRuc no responde.
export async function buscarContribuyentes(texto) {
  const q = String(texto || '').trim().replace(/\s+/g, ' ');
  if (q.length < 3 || q.length > 50) return [];
  const clave = q.toUpperCase();
  if (busquedas.has(clave)) return busquedas.get(clave);
  try {
    const r = await pedir(`${BASE}/search?search=${encodeURIComponent(q)}&page=0`);
    const lista = ((r && r.data && r.data.contribuyentes) || []).map(normalizar).filter(Boolean);
    busquedas.set(clave, lista);
    if (busquedas.size > 100) busquedas.delete(busquedas.keys().next().value);
    return lista;
  } catch {
    return [];
  }
}
