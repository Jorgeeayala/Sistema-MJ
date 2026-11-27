// Núcleo del IRP (Impuesto a la Renta Personal): qué aporta cada comprobante
// del registro y la liquidación del Formulario 515 (IRP-RSP, servicios
// personales) y del 516 (IRP-RGC, rentas y ganancias de capital).
// Sin React, para poder probarlo suelto.
//
// Reglas (Ley 6380/2019, Decreto 3184/2019, RG 69/2020, instructivo del 515):
//  · Los ingresos se declaran SIN IVA.
//  · El IVA de un egreso no se deduce si se usó como crédito fiscal: una
//    compra imputada también a IVA entra sin el IVA deducible; si no se
//    imputó a IVA, entra con el total.
//  · Los egresos deducibles (casilla 22) sólo hasta el monto de los ingresos
//    gravados; las donaciones y diezmos (21) hasta el 5% de la renta bruta.
//  · La pérdida de años anteriores compensa hasta el 20% de la renta neta.
//  · Tasas progresivas: 8% hasta Gs. 50.000.000, 9% hasta 150.000.000 y 10%
//    por lo que exceda.

import { calcular } from '../comprobantes/comprobantesCore.js';
import { lastDigit, vencAuto } from '../iva/ivaCore.js';

// Vencimiento del 515/516 del ejercicio `anio`: marzo del año siguiente, el
// día de la terminación del RUC (calendario perpetuo), como el IVA de febrero.
export function vencimientoIrp(config, ruc, anio) {
  const t = lastDigit(ruc);
  if (t === null) return null;
  return vencAuto(config || {}, t, `${Number(anio) + 1}-02`);
}

// ── Casillas del 515 a las que puede ir un comprobante ──────────────────
export const RUBROS_INGRESO = {
  12: 'Servicios personales (gravado)',
  13: 'De hijos o personas a cargo (gravado)',
  10: 'Servicios personales (exonerado: aguinaldo, IPS, etc.)',
  11: 'De hijos o personas a cargo (exonerado)',
};
export const RUBROS_EGRESO = {
  15: 'Relacionado con la actividad gravada',
  16: 'Personales y de familiares a cargo, en el país',
  17: 'Salud o educación en el exterior',
  18: 'Autovehículo (uno cada 3 años)',
  19: 'Aporte patronal a IPS',
  20: 'Aporte a seguridad social privada',
  21: 'Cuotas, aportes, diezmos y donaciones (hasta el 5%)',
  23: 'Inmueble para la vivienda, al contado (uno cada 5 años)',
};
export const RUBRO_INGRESO_DEFECTO = 12;
export const RUBRO_EGRESO_DEFECTO = 16;

// Comprobantes de ingresos y egresos que no son facturas (Tabla 4 de la
// especificación técnica de la RG 90). lado: 'ingreso' | 'egreso' | 'ambos'.
export const CLASES_IE = {
  208: { t: 'Liquidación de salario', lado: 'ambos', sinNumero: true, periodo: true },
  210: { t: 'Otro comprobante de ingreso', lado: 'ingreso', especificar: true },
  203: { t: 'Ingreso por ventas a crédito (cobro)', lado: 'ingreso', asociado: true },
  206: { t: 'Extracto de IPS', lado: 'egreso', sinNumero: true, periodo: true, sinId: true, ips: true },
  207: { t: 'Extracto de tarjeta de crédito o débito', lado: 'egreso', sinNumero: true, sinId: true, cuenta: true, ivaPosible: true },
  211: { t: 'Transferencia, giro o depósito bancario', lado: 'egreso', sinId: true, cuenta: true },
  204: { t: 'Comprobante de entidad pública, religiosa o de bien público', lado: 'egreso' },
  202: { t: 'Comprobante del exterior legalizado', lado: 'egreso' },
  205: { t: 'Extracto de billetaje electrónico', lado: 'egreso', sinNumero: true },
  201: { t: 'Egreso por compra a crédito (pago)', lado: 'egreso', asociado: true },
  209: { t: 'Otro comprobante de egreso', lado: 'egreso', especificar: true },
};
export const clasesPara = (lado) => Object.entries(CLASES_IE)
  .filter(([, v]) => v.lado === lado || v.lado === 'ambos')
  .map(([k, v]) => [Number(k), v.t]);

const r0 = (n) => Math.round(Number(n) || 0);
const rubroValido = (n, tabla, defecto) => (tabla[Number(n)] ? Number(n) : defecto);

// Lo que un comprobante aporta al 515: [{ casilla, monto }] (monto con signo:
// las notas de crédito restan). [] si no se imputa a IRP-RSP.
export function aporteIrp(c) {
  if (!c || !c.imputa || !c.imputa.irp || c.tipo === 'recibo') return [];
  const ingreso = c.op !== 'compra';
  const signo = c.tipo === 'nc' ? -1 : 1;
  if (c.tipo === 'ie') {
    const f = c.moneda === 'USD' ? Number(c.cambio) || 0 : 1;
    const total = r0((Number(c.monto) || 0) * f);
    if (!total) return [];
    if (ingreso) {
      const gravado = Math.min(total, r0((Number(c.gravado) || 0) * f));
      const hijos = Number(c.rubroIrp) === 13 || Number(c.rubroIrp) === 11;
      const out = [];
      if (gravado) out.push({ casilla: hijos ? 13 : 12, monto: gravado });
      if (total - gravado) out.push({ casilla: hijos ? 11 : 10, monto: total - gravado });
      return out;
    }
    return [{ casilla: rubroValido(c.rubroIrp, RUBROS_EGRESO, RUBRO_EGRESO_DEFECTO), monto: total }];
  }
  const k = calcular(c);
  if (ingreso) {
    const sinIva = k.total - k.iva;
    if (!sinIva) return [];
    return [{ casilla: rubroValido(c.rubroIrp, RUBROS_INGRESO, RUBRO_INGRESO_DEFECTO), monto: signo * sinIva }];
  }
  const monto = k.total - (c.imputa.iva ? k.ivaDeducible : 0);
  if (!monto) return [];
  return [{ casilla: rubroValido(c.rubroIrp, RUBROS_EGRESO, RUBRO_EGRESO_DEFECTO), monto: signo * monto }];
}

// Suma del año: { casillas: { 12: n, ... }, porMes: { '2026-01': { 12: n } },
// usados: [{ c, aportes }] }.
export function sumarAnio(comprobantes) {
  const casillas = {};
  const porMes = {};
  const usados = [];
  for (const c of comprobantes || []) {
    const aportes = aporteIrp(c);
    if (!aportes.length) continue;
    usados.push({ c, aportes });
    const mes = String(c.fecha || '').slice(0, 7) || 'sin fecha';
    porMes[mes] = porMes[mes] || {};
    for (const a of aportes) {
      casillas[a.casilla] = (casillas[a.casilla] || 0) + a.monto;
      porMes[mes][a.casilla] = (porMes[mes][a.casilla] || 0) + a.monto;
    }
  }
  return { casillas, porMes, usados };
}

// Casillas del 515 que se cargan a mano (no salen de los comprobantes o se
// suman a lo del registro).
export const MANUALES_515 = {
  ajuste10: 'Ingresos exonerados por servicios (sumar a la casilla 10)',
  ajuste12: 'Ingresos gravados por servicios (sumar a la casilla 12)',
  ajuste13: 'Ingresos gravados de hijos / tutela (sumar a la casilla 13)',
  c102: 'Préstamos o remanente de ingresos de los 5 años anteriores (casilla 102 del Anexo)',
  c34: 'Pérdida arrastrable por inmueble del ejercicio anterior',
  c36: 'Pérdida que se excluye por superar los 5 años',
  c40: 'Saldo a favor del ejercicio anterior',
  c41: 'Retenciones computables',
  c42: 'Percepciones computables',
  c49: 'Multa por presentar fuera de plazo',
};

export const TRAMOS = [
  { hasta: 50000000, tasa: 0.08, casilla: 46 },
  { hasta: 150000000, tasa: 0.09, casilla: 47 },
  { hasta: Infinity, tasa: 0.1, casilla: 48 },
];

// Liquidación completa del 515. auto = casillas que salen del registro
// (sumarAnio().casillas); man = casillas manuales (MANUALES_515 y ajustes de
// egresos: e15…e23 se suman a lo del registro).
export function liquidar515(auto = {}, man = {}) {
  const a = (k) => r0(auto[k]);
  const m = (k) => r0(man[k]);
  const pos = (n) => Math.max(0, r0(n));
  const c = {};
  c[10] = pos(a(10) + m('ajuste10'));
  c[11] = pos(a(11));
  c[12] = pos(a(12) + m('ajuste12'));
  c[13] = pos(a(13) + m('ajuste13'));
  c[14] = c[12] + c[13];
  for (const k of [15, 16, 17, 18, 19, 20, 21, 23]) c[k] = pos(a(k) + m('e' + k));
  // Donaciones y diezmos: hasta el 5% de la renta bruta gravada.
  c.tope21 = r0(c[14] * 0.05);
  c.excedente21 = Math.max(0, c[21] - c.tope21);
  c[21] = Math.min(c[21], c.tope21);
  c[22] = c[15] + c[16] + c[17] + c[18] + c[19] + c[20] + c[21];
  c[24] = c[22] + c[23];
  c[25] = c[14];
  c[26] = Math.min(c[22], c[25]);
  c[27] = c[25] - c[26];
  c[28] = Math.min(c[23], c[27]);
  c[29] = c[27] - c[28];
  const faltaInmueble = Math.max(0, c[23] - c[27]);
  c[30] = Math.min(m('c102'), faltaInmueble);
  c[31] = faltaInmueble - c[30];
  c[32] = c[30];
  c[33] = c[32];
  c[34] = m('c34');
  c[35] = c[33] + c[34];
  c[36] = Math.min(m('c36'), c[35]);
  c[37] = c[35] - c[36];
  // Sólo la pérdida de años anteriores compensa, hasta el 20% de la renta neta.
  c[38] = Math.min(Math.max(0, c[34] - c[36]), r0(c[29] * 0.2));
  c[39] = c[37] - c[38];
  c[45] = Math.max(0, c[29] - c[38]);
  let desde = 0;
  for (const t of TRAMOS) {
    const porcion = Math.max(0, Math.min(c[45], t.hasta) - desde);
    c[t.casilla] = r0(porcion * t.tasa);
    desde = t.hasta;
  }
  c[40] = m('c40');
  c[41] = m('c41');
  c[42] = m('c42');
  c[49] = m('c49');
  c[43] = c[40] + c[41] + c[42];
  c[50] = c[46] + c[47] + c[48] + c[49];
  c[44] = Math.max(0, c[43] - c[50]);
  c[51] = Math.max(0, c[50] - c[43]);
  c.impuesto = c[46] + c[47] + c[48];
  return c;
}

// ── 516 · IRP-RGC ──────────────────────────────────────────────────────
// Cada operación: { tipo, precio (sin IVA), costo, detalle }.
//  · Rubros 1 y 2: renta imponible = la MENOR entre la renta neta real
//    (precio − costo y gastos) y la presunta (30% en ventas, 50% en
//    alquileres). Sin comprobantes de costo, la real es el precio entero y
//    queda la presunta. Si el precio no supera el costo, no hay renta.
//  · Rubro 3 (rescate de acciones o cuotas): importe − costo.
//  · Rubro 4: regalías al 70% del monto; lo demás entero.
//  · Impuesto: 8% del total (casilla 130) más la multa (131).
export const OPERACIONES_516 = {
  muebles: { t: 'Venta de bienes muebles', rubro: 1, presunta: 0.3, cas: [10, 11, 12] },
  inmuebles: { t: 'Venta de inmueble a plazo (cobrada antes de transferir, sin retención)', rubro: 1, presunta: 0.3, cas: [133, 134, 135] },
  acciones: { t: 'Venta de acciones', rubro: 1, presunta: 0.3, cas: [15, 16, 17] },
  cuotas: { t: 'Venta de cuotas de capital', rubro: 1, presunta: 0.3, cas: [18, 19, 20] },
  derechos: { t: 'Cesión de derechos y similares', rubro: 1, presunta: 0.3, cas: [21, 22, 23] },
  alquiler: { t: 'Alquiler de inmueble', rubro: 2, presunta: 0.5, cas: [77, 78, 79] },
  subalquiler: { t: 'Subalquiler de inmueble', rubro: 2, presunta: 0.5, cas: [80, 81, 82] },
  rescateAcciones: { t: 'Rescate de acciones (sin IDU)', rubro: 3, cas: [108, 109] },
  rescateCuotas: { t: 'Rescate de cuotas partes (sin IDU)', rubro: 3, cas: [110, 111] },
  regalias: { t: 'Regalías (aprovechamiento parcial en el país)', rubro: 4, factor: 0.7, cas: [122] },
  incorporacion: { t: 'Incorporación de dinero sin contraprestación', rubro: 4, factor: 1, cas: [124] },
  indemnizacion: { t: 'Indemnización de seguro de vida o prestaciones', rubro: 4, factor: 1, cas: [126] },
  otros: { t: 'Otras rentas o ganancias de capital sin retención', rubro: 4, factor: 1, cas: [127] },
};
export const RUBROS_516 = {
  1: { t: 'Enajenación de bienes, acciones, cuotas y derechos', total: 76 },
  2: { t: 'Arrendamiento y subarrendamiento de inmuebles', total: 107 },
  3: { t: 'Rescate de acciones o cuotas partes', total: 120 },
  4: { t: 'Otras rentas y ganancias de capital sin retención', total: 128 },
};
export const TASA_RGC = 0.08;

export function rentaOperacion(op) {
  const def = OPERACIONES_516[op && op.tipo] || OPERACIONES_516.otros;
  const precio = r0(op && op.precio);
  const costo = def.rubro === 4 ? 0 : r0(op && op.costo);
  const real = precio - costo;
  let presunta = null;
  let imponible;
  let casilla;
  if (def.rubro === 1 || def.rubro === 2) {
    presunta = r0(precio * def.presunta);
    imponible = Math.max(0, Math.min(real, presunta));
    // Fila del formulario: presunta (sin costo), real con ganancia, real sin ganancia.
    casilla = !costo ? def.cas[0] : real > 0 ? def.cas[1] : def.cas[2];
  } else if (def.rubro === 3) {
    imponible = Math.max(0, real);
    casilla = real > 0 ? def.cas[0] : def.cas[1];
  } else {
    imponible = r0(precio * def.factor);
    casilla = def.cas[0];
  }
  return { rubro: def.rubro, precio, costo, real, presunta, imponible, casilla };
}

export function liquidar516(ops = [], man = {}) {
  const filas = (ops || []).filter((op) => r0(op && op.precio) > 0).map((op) => ({ op, ...rentaOperacion(op) }));
  const porRubro = { 1: 0, 2: 0, 3: 0, 4: 0 };
  filas.forEach((f) => { porRubro[f.rubro] += f.imponible; });
  const c = { 76: porRubro[1], 107: porRubro[2], 120: porRubro[3], 128: porRubro[4] };
  c[129] = c[76] + c[107] + c[120] + c[128];
  c[130] = r0(c[129] * TASA_RGC);
  c[131] = r0(man.multa);
  c[132] = c[130] + c[131];
  return { filas, porRubro, c, aPagar: c[132] };
}
