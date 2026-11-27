// Registro de comprobantes: modelo, validaciones, totales y pase al
// Formulario 120 (IVA). Sin React, para poder probarlo suelto.
//
// Un comprobante se guarda una vez por cliente y mes (el de su fecha) y se
// marca a qué impuestos se imputa, como en el registro de la RG 90. Los
// montos gravados se cargan con el IVA incluido (como figuran en la factura).

import { LIST_BY } from '../iva/ivaCore.js';

export const OPERACIONES = { venta: 'Venta', compra: 'Compra' };
export const TIPOS = { factura: 'Factura', nc: 'Nota de crédito', recibo: 'Recibo de dinero', ie: 'Otro ingreso / egreso' };
// Comprobantes de ingresos y egresos que no son facturas (liquidación de
// salario, extracto de IPS o de tarjeta, transferencias, diezmos…): van al
// IRP. La clase es el código de la Tabla 4 de la RG 90 (201 a 211).
export const esIE = (c) => c && c.tipo === 'ie';
const CLASES_IE_VALIDAS = [201, 202, 203, 204, 205, 206, 207, 208, 209, 210, 211];
// Recibos: quién lo emite. «cliente» = el cliente cobra (lo emite él);
// «tercero» = el cliente pagó y le dieron el recibo; «estudio» = honorarios
// que cobra el estudio al cliente.
export const EMISORES = { cliente: 'Emitido por el cliente', tercero: 'Recibido por el cliente', estudio: 'Emitido por el estudio (honorarios)' };
export const FORMAS_PAGO = { efectivo: 'Efectivo', transferencia: 'Transferencia', cheque: 'Cheque', tarjeta: 'Tarjeta', otro: 'Otro' };
export const esRecibo = (c) => c && c.tipo === 'recibo';
// El sistema numera los recibos que emite (el cliente o el estudio).
export const reciboEmitido = (c) => esRecibo(c) && c.emisor !== 'tercero';
export const CONDICIONES = { contado: 'Contado', credito: 'Crédito' };
export const MONEDAS = { PYG: 'Guaraníes', USD: 'Dólares' };
export const IMPUESTOS = { iva: 'IVA', ire: 'IRE', irp: 'IRP-RSP' };

const txt = (v, max) => String(v ?? '').trim().slice(0, max);
const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
};

export function nuevoId() {
  return 'cp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

export function comprobanteVacio(base = {}) {
  return {
    id: '',
    op: base.op || 'venta',
    tipo: base.tipo || 'factura',
    fecha: base.fecha || '',
    numero: '',
    timbrado: '',
    condicion: base.condicion || 'contado',
    moneda: base.moneda || 'PYG',
    cambio: base.cambio || '',
    ruc: '',
    nombre: '',
    g10: '',
    g5: '',
    ex: '',
    agro: false,
    imputa: { iva: true, ire: false, irp: false, ...(base.imputa || {}) },
    asociado: '',
    timbradoAsociado: '',
    deducible: 100,
    rubroIrp: '',
    nota: '',
    // Otro ingreso / egreso (IRP)
    clase: base.clase || '',
    gravado: '',
    especificar: '',
    cuenta: '',
    banco: '',
    empleadorIps: '',
    // Recibos
    emisor: base.emisor || 'cliente',
    monto: '',
    concepto: '',
    facturas: '',
    formaPago: base.formaPago || 'efectivo',
    detallePago: '',
  };
}

// Deja un comprobante con los tipos y largos correctos (lo que se guarda).
export function normalizar(c) {
  const tipo = TIPOS[c.tipo] ? c.tipo : 'factura';
  const moneda = c.moneda === 'USD' ? 'USD' : 'PYG';
  const comunes = {
    id: txt(c.id, 60) || nuevoId(),
    tipo,
    fecha: /^\d{4}-\d{2}-\d{2}$/.test(c.fecha || '') ? c.fecha : '',
    moneda,
    cambio: moneda === 'USD' ? num(c.cambio) : 0,
    ruc: txt(c.ruc, 20).toUpperCase(),
    nombre: txt(c.nombre, 120),
    nota: txt(c.nota, 200),
  };
  let out;
  if (tipo === 'ie') {
    const imp = c.imputa || {};
    const clase = CLASES_IE_VALIDAS.includes(Number(c.clase)) ? Number(c.clase) : 0;
    const op = c.op === 'compra' ? 'compra' : 'venta';
    const monto = num(c.monto);
    out = {
      ...comunes,
      op,
      clase,
      numero: txt(c.numero, 40),
      monto,
      gravado: op === 'venta' ? Math.min(num(c.gravado), monto) : 0,
      rubroIrp: Number(c.rubroIrp) || '',
      especificar: txt(c.especificar, 80),
      cuenta: txt(c.cuenta, 40),
      banco: txt(c.banco, 80),
      empleadorIps: txt(c.empleadorIps, 20),
      asociado: clase === 201 || clase === 203 ? txt(c.asociado, 40) : '',
      timbradoAsociado: clase === 201 || clase === 203 ? String(c.timbradoAsociado ?? '').replace(/\D/g, '').slice(0, 8) : '',
      imputa: { iva: clase === 207 && !!imp.iva, ire: !!imp.ire, irp: !!imp.irp },
    };
  } else if (tipo === 'recibo') {
    const emisor = EMISORES[c.emisor] ? c.emisor : 'cliente';
    out = {
      ...comunes,
      op: emisor === 'cliente' ? 'venta' : 'compra',
      emisor,
      numero: txt(c.numero, 40),
      monto: num(c.monto),
      concepto: txt(c.concepto, 300),
      facturas: txt(c.facturas, 200),
      formaPago: FORMAS_PAGO[c.formaPago] ? c.formaPago : 'efectivo',
      detallePago: txt(c.detallePago, 120),
      imputa: { iva: false, ire: false, irp: false },
    };
    // Datos de quien emite, tal como salen impresos (se guardan con el recibo
    // para poder volver a imprimirlo igual).
    if (emisor !== 'tercero' && c.emisorDatos) {
      const e = c.emisorDatos;
      out.emisorDatos = { nombre: txt(e.nombre, 120), ruc: txt(e.ruc, 20), direccion: txt(e.direccion, 120), telefono: txt(e.telefono, 40), ciudad: txt(e.ciudad, 60) };
    }
  } else {
    const imp = c.imputa || {};
    out = {
      ...comunes,
      op: c.op === 'compra' ? 'compra' : 'venta',
      numero: formatearNumero(c.numero),
      timbrado: String(c.timbrado ?? '').replace(/\D/g, '').slice(0, 8),
      condicion: c.condicion === 'credito' ? 'credito' : 'contado',
      g10: num(c.g10),
      g5: num(c.g5),
      ex: num(c.ex),
      agro: !!c.agro && num(c.g5) > 0,
      imputa: { iva: !!imp.iva, ire: !!imp.ire, irp: !!imp.irp },
      asociado: tipo === 'nc' ? txt(c.asociado, 40) : '',
      timbradoAsociado: tipo === 'nc' ? String(c.timbradoAsociado ?? '').replace(/\D/g, '').slice(0, 8) : '',
      deducible: pctDeducible({ ...c, tipo }),
      rubroIrp: imp.irp ? Number(c.rubroIrp) || '' : '',
    };
  }
  if (c.cargadoPor) out.cargadoPor = txt(c.cargadoPor, 80);
  if (c.cargadoEl) out.cargadoEl = txt(c.cargadoEl, 40);
  return out;
}

// "1-1-123" → "001-001-0000123". Si no tiene esa forma, se deja como vino.
export function formatearNumero(v) {
  const s = String(v ?? '').trim();
  const m = s.match(/^(\d{1,3})\s*-\s*(\d{1,3})\s*-\s*(\d{1,7})$/);
  if (m) return `${m[1].padStart(3, '0')}-${m[2].padStart(3, '0')}-${m[3].padStart(7, '0')}`;
  const solo = s.replace(/\D/g, '');
  if (solo.length === 13 && /^[\d\s-]+$/.test(s)) return `${solo.slice(0, 3)}-${solo.slice(3, 6)}-${solo.slice(6)}`;
  return s.slice(0, 40);
}
// Mientras se escribe: «001001245» → «001-001-245» (los guiones se ponen
// solos, hasta 13 dígitos); al salir de la casilla formatearNumero completa
// los ceros: «001-001-0000245». Si la persona escribe sus propios guiones
// antes de tiempo («1-1-123») o letras, se respeta lo escrito; al salir de la
// casilla formatearNumero lo completa.
export function mascaraNumero(v) {
  const s = String(v ?? '');
  if (!/^[\d\s-]*$/.test(s)) return s.slice(0, 40);
  const partes = s.replace(/\s/g, '').split('-');
  const manual = partes.slice(0, -1).some((p, i) => p.length !== [3, 3][i]) || partes.length > 3;
  if (manual) return s.slice(0, 40);
  const d = s.replace(/\D/g, '').slice(0, 13);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
}
export const numeroValido = (v) => /^\d{3}-\d{3}-\d{7}$/.test(String(v || ''));

// Dígito verificador del RUC paraguayo (módulo 11, base máxima 11).
export function dvRuc(base) {
  const s = String(base || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (!s) return null;
  const digitos = s.split('').map((ch) => (/\d/.test(ch) ? ch : String(ch.charCodeAt(0)))).join('');
  let k = 2;
  let total = 0;
  for (let i = digitos.length - 1; i >= 0; i--) {
    total += Number(digitos[i]) * k;
    k = k === 11 ? 2 : k + 1;
  }
  const resto = total % 11;
  return resto > 1 ? 11 - resto : 0;
}

// null = no se puede revisar (sin guion: cédula, documento extranjero, etc.)
export function rucValido(v) {
  const m = String(v || '').trim().match(/^([0-9A-Za-z]+)-(\d)$/);
  if (!m) return null;
  return dvRuc(m[1]) === Number(m[2]);
}

export const periodoDe = (fecha) => (/^\d{4}-\d{2}/.test(fecha || '') ? fecha.slice(0, 7) : '');

// Montos en guaraníes (los de dólares se pasan con el tipo de cambio).
// Crédito fiscal deducible (Decreto 8175/2022, art. 19 del Decreto 3107/2019):
// prestadores de servicios personales con sólo IVA, SIN IRE NI IRP (sólo esa
// actividad) pueden
// deducir el 30% del IVA crédito de alimentos (súper) y de la compra de
// vehículos, y el 50% del de alquiler compartido con la vivienda y de luz,
// agua y teléfono. Sólo en compras (facturas y NC recibidas). La factura se
// registra completa; el porcentaje se aplica a la GRAVADA (10% y 5%) que
// pasa al 120, y de ahí sale el IVA deducible.
export const DEDUCIBLES = [100, 50, 30];
export function pctDeducible(c) {
  if (!c || c.op !== 'compra' || esRecibo(c)) return 100;
  const n = Number(c.deducible);
  return n === 30 || n === 50 ? n : 100;
}

export function calcular(c) {
  const f = c.moneda === 'USD' ? Number(c.cambio) || 0 : 1;
  if (esRecibo(c) || esIE(c)) {
    const total = Math.round((Number(c.monto) || 0) * f);
    return { g10: 0, g5: 0, ex: 0, iva10: 0, iva5: 0, base10: 0, base5: 0, iva: 0, total, pct: 100, g10Ded: 0, g5Ded: 0, ivaDeducible: 0 };
  }
  const g10 = Math.round((Number(c.g10) || 0) * f);
  const g5 = Math.round((Number(c.g5) || 0) * f);
  const ex = Math.round((Number(c.ex) || 0) * f);
  const iva10 = Math.round(g10 / 11);
  const iva5 = Math.round(g5 / 21);
  const pct = pctDeducible(c);
  const g10Ded = pct === 100 ? g10 : Math.round((g10 * pct) / 100);
  const g5Ded = pct === 100 ? g5 : Math.round((g5 * pct) / 100);
  const ivaDeducible = pct === 100 ? iva10 + iva5 : Math.round(g10Ded / 11) + Math.round(g5Ded / 21);
  return { g10, g5, ex, iva10, iva5, base10: g10 - iva10, base5: g5 - iva5, iva: iva10 + iva5, total: g10 + g5 + ex, pct, g10Ded, g5Ded, ivaDeducible };
}

// Totales del mes, separando ventas y compras. Las notas de crédito restan.
export function totales(lista) {
  const t = {
    venta: { cantidad: 0, total: 0, iva: 0, g10: 0, g5: 0, ex: 0 },
    compra: { cantidad: 0, total: 0, iva: 0, g10: 0, g5: 0, ex: 0 },
  };
  t.recibos = { emitidos: { cantidad: 0, total: 0 }, recibidos: { cantidad: 0, total: 0 } };
  t.ie = { ingresos: { cantidad: 0, total: 0 }, egresos: { cantidad: 0, total: 0 } };
  for (const c of lista) {
    const k = calcular(c);
    if (esIE(c)) {
      const r = t.ie[c.op === 'compra' ? 'egresos' : 'ingresos'];
      r.cantidad += 1;
      r.total += k.total;
      continue;
    }
    if (esRecibo(c)) {
      const r = t.recibos[reciboEmitido(c) ? 'emitidos' : 'recibidos'];
      r.cantidad += 1;
      r.total += k.total;
      continue;
    }
    const s = c.tipo === 'nc' ? -1 : 1;
    const d = t[c.op === 'compra' ? 'compra' : 'venta'];
    d.cantidad += 1;
    d.total += s * k.total;
    d.iva += s * k.iva;
    d.g10 += s * k.g10;
    d.g5 += s * k.g5;
    d.ex += s * k.ex;
  }
  // Débito de ventas menos crédito de compras (sólo lo imputado a IVA).
  const ivaImputado = (op) => lista
    .filter((c) => !esRecibo(c) && c.op === op && c.imputa && c.imputa.iva)
    .reduce((s, c) => s + (c.tipo === 'nc' ? -1 : 1) * calcular(c).ivaDeducible, 0);
  t.saldoIva = ivaImputado('venta') - ivaImputado('compra');
  return t;
}

// Casilla del Formulario 120 a la que va cada parte de un comprobante.
// Ventas: factura emitida → débito; NC emitida → resta débito.
// Compras: factura recibida → crédito; NC recibida → resta crédito.
function casillas(c) {
  const venta = c.op !== 'compra';
  if (c.tipo === 'nc') {
    return venta
      ? { g10: 'ncv10', g5: 'ncv5', ex: 'ncvex' }
      : { g10: 'ncc10', g5: c.agro ? 'ncc5a' : 'ncc5', ex: 'nccex' };
  }
  return venta
    ? { g10: 'v10', g5: c.agro ? 'v5a' : 'v5', ex: 'vex' }
    : { g10: 'c10', g5: 'c5', ex: 'cex' };
}

// Arma las listas del editor de IVA (ivaCore LISTS) con los comprobantes
// imputados a IVA. Cada monto va con IVA incluido (iva: true = se extrae).
export function aListasIva(lista) {
  const out = {};
  const usados = [];
  const ordenados = [...lista].sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '') || (a.numero || '').localeCompare(b.numero || ''));
  for (const c of ordenados) {
    if (esRecibo(c) || esIE(c) || !c.imputa || !c.imputa.iva) continue;
    const k = calcular(c);
    const dest = casillas(c);
    const contraparte = [c.ruc, c.nombre].filter(Boolean).join(' ');
    // Crédito parcial (30% / 50%): al 120 pasa esa parte de la gravada, que
    // es la que genera ese porcentaje del IVA. El exento no cambia.
    const etiqueta = (k.pct < 100 ? `${k.pct}% deducible · ` : '') + contraparte;
    let alguno = false;
    for (const parte of ['g10', 'g5', 'ex']) {
      if (!k[parte]) continue;
      const key = dest[parte];
      if (!LIST_BY[key]) continue;
      const m = parte === 'g10' ? k.g10Ded : parte === 'g5' ? k.g5Ded : k.ex;
      (out[key] = out[key] || []).push({ m, iva: true, f: c.fecha || '', n: c.numero || '', tb: c.timbrado || '', t: etiqueta.slice(0, 80) });
      alguno = true;
    }
    if (alguno) usados.push(c.id);
  }
  return { listas: out, usados };
}

// Avisos (no bloquean) para mostrar en el formulario.
// sinDv: no revisar el dígito verificador con el cálculo propio (en el
// formulario el RUC con su DV viene del padrón de TuRuc).
export function revisar(c, lista = [], { sinDv = false } = {}) {
  if (esRecibo(c)) return revisarRecibo(c, lista, { sinDv });
  if (esIE(c)) return revisarIE(c);
  const avisos = [];
  const errores = [];
  if (!c.fecha) errores.push('Falta la fecha.');
  if (!c.numero) errores.push('Falta el número del comprobante.');
  else if (!numeroValido(c.numero)) avisos.push('El número no tiene la forma 001-001-0000001.');
  if (!c.timbrado) avisos.push('Falta el timbrado.');
  else if (c.timbrado.length !== 8) avisos.push('El timbrado suele tener 8 dígitos.');
  if (!c.nombre && !c.ruc) errores.push(`Falta el ${c.op === 'compra' ? 'proveedor' : 'cliente'}.`);
  if (!sinDv && rucValido(c.ruc) === false) avisos.push(`El dígito verificador del RUC no coincide (debería ser ${dvRuc(c.ruc.split('-')[0])}).`);
  if (c.moneda === 'USD' && !(Number(c.cambio) > 0)) errores.push('Falta el tipo de cambio.');
  if (!(Number(c.g10) > 0 || Number(c.g5) > 0 || Number(c.ex) > 0)) errores.push('Cargá al menos un monto.');
  if (!c.imputa || !(c.imputa.iva || c.imputa.ire || c.imputa.irp)) avisos.push('No se imputa a ningún impuesto.');
  if (c.tipo === 'nc' && !c.asociado) avisos.push('Indicá el comprobante al que corresponde la nota de crédito.');
  const dup = lista.find((x) => x.id !== c.id && x.op === c.op && x.tipo === c.tipo && x.numero === c.numero
    && (x.timbrado || '') === (c.timbrado || '') && String(x.ruc || '').replace(/\D/g, '') === String(c.ruc || '').replace(/\D/g, ''));
  if (dup && c.numero) errores.push('Ese comprobante ya está cargado este mes.');
  return { errores, avisos };
}

function revisarIE(c) {
  const avisos = [];
  const errores = [];
  const clase = Number(c.clase);
  if (!clase) errores.push('Elegí qué comprobante es.');
  if (!c.fecha) errores.push('Falta la fecha.');
  if (!(Number(c.monto) > 0)) errores.push('Falta el monto.');
  if (c.moneda === 'USD' && !(Number(c.cambio) > 0)) errores.push('Falta el tipo de cambio.');
  if (c.op === 'venta' && Number(c.gravado) > Number(c.monto)) errores.push('Lo gravado no puede ser mayor que el total.');
  const sinId = [206, 207, 211].includes(clase);
  if (!sinId && !c.ruc && !c.nombre) errores.push(c.op === 'compra' ? 'Falta a quién se pagó.' : 'Falta quién pagó.');
  if (![205, 206, 207, 208].includes(clase) && clase && !c.numero) avisos.push('Falta el número del comprobante.');
  if ((clase === 209 || clase === 210) && !c.especificar) errores.push('Indicá qué documento es.');
  if ((clase === 207 || clase === 211) && (!c.cuenta || !c.banco)) avisos.push('Marangatu pide el número de cuenta o tarjeta y el banco.');
  if (clase === 206 && !c.empleadorIps) avisos.push('Marangatu pide el número de empleador de IPS.');
  if ((clase === 201 || clase === 203) && !c.asociado) avisos.push('Indicá la factura a crédito que se paga o cobra.');
  if (!c.imputa || !(c.imputa.irp || c.imputa.ire || c.imputa.iva)) avisos.push('No se imputa a ningún impuesto.');
  return { errores, avisos };
}

function revisarRecibo(c, lista, { sinDv = false } = {}) {
  const avisos = [];
  const errores = [];
  if (!c.fecha) errores.push('Falta la fecha.');
  if (!c.nombre && !c.ruc) errores.push(c.emisor === 'tercero' ? 'Falta quién emitió el recibo.' : 'Falta de quién se recibe el dinero.');
  if (!(Number(c.monto) > 0)) errores.push('Falta el monto.');
  if (c.moneda === 'USD' && !(Number(c.cambio) > 0)) errores.push('Falta el tipo de cambio.');
  if (c.emisor === 'tercero' && !c.numero) avisos.push('Falta el número del recibo.');
  if (!c.concepto) avisos.push('Conviene indicar el concepto.');
  if (!sinDv && rucValido(c.ruc) === false) avisos.push(`El dígito verificador del RUC no coincide (debería ser ${dvRuc(c.ruc.split('-')[0])}).`);
  if (c.numero) {
    const dup = lista.find((x) => x.id !== c.id && x.tipo === 'recibo' && (x.emisor || 'cliente') === (c.emisor || 'cliente') && x.numero === c.numero
      && (c.emisor !== 'tercero' || String(x.ruc || '').replace(/\D/g, '') === String(c.ruc || '').replace(/\D/g, '')));
    if (dup) errores.push('Ya hay un recibo con ese número este mes.');
  }
  return { errores, avisos };
}

// ── Monto en letras (para el recibo) ───────────────────────────────────
const UNIDADES = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece',
  'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés',
  'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const DECENAS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const CENTENAS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

function menorMil(n) {
  if (n === 0) return '';
  if (n === 100) return 'cien';
  const c = Math.floor(n / 100);
  const r = n % 100;
  let t = CENTENAS[c];
  if (r) {
    const d = r < 30 ? UNIDADES[r] : DECENAS[Math.floor(r / 10)] + (r % 10 ? ' y ' + UNIDADES[r % 10] : '');
    t = (t ? t + ' ' : '') + d;
  }
  return t;
}

// 1234567 → "un millón doscientos treinta y cuatro mil quinientos sesenta y siete"
export function numeroALetras(valor) {
  let n = Math.floor(Math.abs(Number(valor) || 0));
  if (n === 0) return 'cero';
  const partes = [];
  const grupos = [[1e12, 'billón', 'billones'], [1e6, 'millón', 'millones'], [1e3, 'mil', 'mil']];
  for (const [base, sing, plur] of grupos) {
    const q = Math.floor(n / base);
    n %= base;
    if (!q) continue;
    if (base === 1e3) partes.push(q === 1 ? 'mil' : numeroALetras(q).replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un') + ' mil');
    else partes.push(q === 1 ? 'un ' + sing : numeroALetras(q).replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un') + ' ' + plur);
  }
  if (n) partes.push(menorMil(n));
  return partes.join(' ');
}

// Texto del monto del recibo: «un millón ... guaraníes» / «... dólares con 50/100».
export function montoEnLetras(monto, moneda) {
  const n = Math.round((Number(monto) || 0) * 100) / 100;
  const entero = Math.floor(n);
  const cent = Math.round((n - entero) * 100);
  let t = numeroALetras(entero).replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');
  if (/(millón|millones|billón|billones)$/.test(t)) t += ' de'; // «un millón de guaraníes»
  if (moneda === 'USD') return `${t} ${entero === 1 ? 'dólar americano' : 'dólares americanos'}${cent ? ` con ${String(cent).padStart(2, '0')}/100` : ''}`;
  return `${t} ${entero === 1 ? 'guaraní' : 'guaraníes'}`;
}

// Reparto del total de una factura entre gravado 10%, gravado 5% y exento
// (montos con IVA incluido). modo:
//   '10' | '5' | 'ex' → todo a esa columna;
//   'iva'  → con el IVA que figura en el ticket (súper, farmacia): gravado 10%
//            = IVA 10% × 11, gravado 5% = IVA 5% × 21, el resto es exento;
//   'resto' → lo que falta para llegar al total va al 10% (se usa al cargar a
//            mano el 5% o el exento).
// Devuelve { g10, g5, ex, diferencia } (diferencia = total − suma; 0 = cuadra).
export function repartirTotal(total, modo, { iva10 = 0, iva5 = 0, g5 = 0, ex = 0 } = {}, decimales = false) {
  const r = (n) => (decimales ? Math.round(n * 100) / 100 : Math.round(n));
  const T = Number(total) || 0;
  let out;
  if (modo === '5') out = { g10: 0, g5: T, ex: 0 };
  else if (modo === 'ex') out = { g10: 0, g5: 0, ex: T };
  else if (modo === 'iva') {
    let a = r((Number(iva10) || 0) * 11);
    let b = r((Number(iva5) || 0) * 21);
    let resto = r(T - a - b);
    // Redondeos del ticket (unos guaraníes de más): se ajusta el gravado.
    const tolerancia = decimales ? 0.05 : 21;
    if (resto < 0 && -resto <= tolerancia) {
      if (a > 0) a = r(a + resto); else b = r(b + resto);
      resto = 0;
    }
    out = { g10: a, g5: b, ex: Math.max(0, resto) };
  } else if (modo === 'resto') {
    const b = Number(g5) || 0;
    const e = Number(ex) || 0;
    out = { g10: Math.max(0, r(T - b - e)), g5: b, ex: e };
  } else out = { g10: T, g5: 0, ex: 0 };
  return { ...out, diferencia: r(T - out.g10 - out.g5 - out.ex) || 0 };
}
