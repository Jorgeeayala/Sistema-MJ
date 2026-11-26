// Compara la liquidación de IVA ya guardada de un cliente y mes con la que
// saldría del registro de comprobantes, y la actualiza sólo si el usuario lo
// acepta. Se usa después de subir documentos o libros.

import { api } from '../api';
import { aListasIva } from '../comprobantes/comprobantesCore.js';
import { LISTS, calc, cleanDraft, getItems, normDraft, resumenHoja } from './ivaCore.js';
import { getIvaConfig } from './ivaConfigCache';

const firmaListas = (d) => JSON.stringify(LISTS.map((L) => getItems(d, L.k)
  .filter((x) => Number(x.m) > 0)
  .map((x) => [Math.round(Number(x.m)), !!x.iva])
  .sort((a, b) => a[0] - b[0] || Number(a[1]) - Number(b[1]))));

// cliente = { ruc, dv, nombre }. Devuelve null si no hay IVA guardado para
// ese mes (no hay nada que avisar) o { cambia, antes, despues, estado, aplicar }.
export async function compararIva(cliente, periodo) {
  const [doc, registro, config] = await Promise.all([
    api.iva.getDoc(periodo, cliente.ruc),
    api.comprobantes.leer(cliente.ruc, periodo),
    getIvaConfig(),
  ]);
  if (!doc) return null;
  const { listas, usados } = aListasIva((registro && registro.comprobantes) || []);
  const actual = normDraft({ ...doc });
  const nuevo = normDraft({ ...doc });
  LISTS.forEach((L) => { nuevo[L.k] = listas[L.k] || []; });
  normDraft(nuevo);
  const ctx = { config: config || {}, cliente, periodo };
  const antes = calc(actual, ctx);
  const despues = calc(nuevo, ctx);
  const cambia = firmaListas(actual) !== firmaListas(nuevo);
  return {
    cambia,
    estado: actual.estado || 'pend',
    manual: !!actual.manual,
    comprobantes: usados.length,
    antes,
    despues,
    aplicar: async () => {
      const data = { ...cleanDraft(nuevo), clienteId: cliente.ruc, periodo, actualizado: Date.now() };
      await api.iva.saveDoc(periodo, cliente.ruc, data, resumenHoja(ctx, nuevo));
      // Para que Vencimientos IVA recargue si está abierto.
      try { window.dispatchEvent(new CustomEvent('ctc:iva-actualizado', { detail: { ruc: cliente.ruc, periodo } })); } catch { /* opcional */ }
    },
  };
}

// Después de guardar o borrar un comprobante A MANO en el registro: deja el
// cuadro del IVA del cliente y mes igual al registro (sólo cuentan los
// comprobantes imputados a IVA).
//  · Sin IVA cargado ese mes → se crea con los comprobantes.
//  · Con IVA que venía igual al registro (antes del cambio), sin tocar a mano
//    y sin presentar → se actualiza solo.
//  · Presentado, modificado a mano o distinto del registro → 'decidir': se
//    muestra el aviso para aceptar o rechazar (no se pisa en silencio).
// listaAnterior = comprobantes del mes antes del cambio (null si no se sabe).
// Devuelve { accion: 'creado' | 'actualizado' | 'igual' | 'decidir' | 'nada' }.
export async function sincronizarTrasCambio(cliente, periodo, listaAnterior) {
  const [doc, registro, config] = await Promise.all([
    api.iva.getDoc(periodo, cliente.ruc),
    api.comprobantes.leer(cliente.ruc, periodo),
    getIvaConfig(),
  ]);
  const ctx = { config: config || {}, cliente, periodo };
  const { listas, usados } = aListasIva((registro && registro.comprobantes) || []);
  const guardar = async (draft) => {
    const data = { ...cleanDraft(draft), clienteId: cliente.ruc, periodo, actualizado: Date.now() };
    await api.iva.saveDoc(periodo, cliente.ruc, data, resumenHoja(ctx, draft));
    try { window.dispatchEvent(new CustomEvent('ctc:iva-actualizado', { detail: { ruc: cliente.ruc, periodo } })); } catch { /* opcional */ }
  };
  if (!doc) {
    if (!usados.length) return { accion: 'nada' };
    const nuevo = normDraft({});
    LISTS.forEach((L) => { nuevo[L.k] = listas[L.k] || []; });
    normDraft(nuevo);
    await guardar(nuevo);
    return { accion: 'creado' };
  }
  const actual = normDraft({ ...doc });
  const nuevo = normDraft({ ...doc });
  LISTS.forEach((L) => { nuevo[L.k] = listas[L.k] || []; });
  normDraft(nuevo);
  if (firmaListas(actual) === firmaListas(nuevo)) return { accion: 'igual' };
  let enSincronia = false;
  if (Array.isArray(listaAnterior)) {
    const previo = normDraft({ ...doc });
    const ant = aListasIva(listaAnterior).listas;
    LISTS.forEach((L) => { previo[L.k] = ant[L.k] || []; });
    normDraft(previo);
    enSincronia = firmaListas(actual) === firmaListas(previo);
  }
  if (enSincronia && !actual.manual && (actual.estado || 'pend') !== 'pres') {
    await guardar(nuevo);
    return { accion: 'actualizado' };
  }
  return { accion: 'decidir' };
}
