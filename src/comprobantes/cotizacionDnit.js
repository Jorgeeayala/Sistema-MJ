import { api } from '../api.js';

// Cotización del dólar de la DNIT del día anterior a la fecha del
// comprobante. Se guarda en el navegador: una vez publicada no cambia.
const CLAVE = 'mj.cotizDnit.v1';
const leer = () => {
  try { return JSON.parse(localStorage.getItem(CLAVE) || '{}') || {}; } catch { return {}; }
};
const guardar = (m) => {
  try {
    const claves = Object.keys(m).sort();
    const recortado = Object.fromEntries(claves.slice(-400).map((k) => [k, m[k]]));
    localStorage.setItem(CLAVE, JSON.stringify(recortado));
  } catch { /* sin almacenamiento: no pasa nada */ }
};
const pendientes = new Map();

// Día anterior en ISO (aaaa-mm-dd).
export function diaAnterior(fecha) {
  const d = new Date(fecha + 'T12:00:00Z');
  if (Number.isNaN(d.getTime())) return '';
  return new Date(d.getTime() - 86400000).toISOString().slice(0, 10);
}

// Compras: tipo de cambio vendedor (venta). Ventas: comprador (compra).
export const tasaPara = (dato, op) => (dato ? (op === 'venta' ? dato.compra : dato.venta) : 0);

// { fecha, compra, venta } · null si la DNIT no tiene publicación · undefined si falló.
export async function cotizacionDolar(fecha) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha || '')) return null;
  const cache = leer();
  if (cache[fecha]) return cache[fecha];
  if (pendientes.has(fecha)) return pendientes.get(fecha);
  const p = (async () => {
    try {
      const dato = await api.cotizaciones.dolar(fecha);
      // Sólo se recuerda si es justo el día anterior (si cayó más atrás,
      // puede que la DNIT todavía no haya publicado ese día).
      if (dato && dato.fecha === diaAnterior(fecha)) guardar({ ...leer(), [fecha]: dato });
      return dato;
    } catch {
      return undefined;
    } finally {
      pendientes.delete(fecha);
    }
  })();
  pendientes.set(fecha, p);
  return p;
}
