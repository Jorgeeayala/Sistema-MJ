// Archivo para importar el registro de comprobantes en Marangatu (RG 90/2021),
// según la «Especificación Técnica para Importación» de la DNIT:
//
//  · .TXT delimitado por tabulaciones (no se usa CSV para no romper con las
//    comas de las razones sociales), UTF-8, sin encabezado, hasta 5.000 filas.
//  · Nombre: <RUC sin DV>_REG_MMAAAA_<id de hasta 5 caracteres>, comprimido en
//    un .zip con el mismo nombre.
//  · Ventas (registro 1): 19 columnas. Compras (registro 2): 20 columnas (la
//    18 es «No imputa»).
//  · Montos en guaraníes, enteros, sin decimales. Fechas dd/mm/aaaa.
//
// Lado de cada comprobante (Guía paso a paso de la DNIT): en Ventas van las
// facturas emitidas y las notas de crédito RECIBIDAS; en Compras, las
// facturas recibidas y las notas de crédito EMITIDAS. En la app, una NC con
// op «venta» es la que emite el cliente (resta ventas) y con op «compra» la
// que recibe (resta compras); por eso las NC cambian de lado.

import { calcular, esIE, esRecibo, numeroValido, periodoDe } from './comprobantesCore.js';

export const MAX_FILAS = 5000;

// Tipo de comprobante (Tabla 4). Lo importado de Marangatu que no es factura
// ni NC se guarda como factura con el tipo en la nota.
const TIPOS_EN_NOTA = [
  [/AUTOFACTURA/, 101],
  [/BOLETA DE TRANSPORTE/, 102],
  [/BOLETA RESIMPLE/, 104],
  [/BOLETA DE VENTA/, 103],
  [/LOTERIA|JUEGOS DE AZAR/, 105],
  [/TRANSPORTE AEREO|BOLETO AEREO/, 106],
  [/DESPACHO/, 107],
  [/ESPECTACULO/, 108],
  [/NOTA DE DEBITO/, 111],
  [/TICKET|MAQUINA REGISTRADORA/, 112],
];
const sinTildes = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();

export function codigoTipo(c) {
  if (c.tipo === 'nc') return 110;
  const nota = sinTildes(c.nota);
  for (const [re, cod] of TIPOS_EN_NOTA) if (re.test(nota)) return cod;
  return 109;
}

// 1 = Ventas, 2 = Compras.
export function registroDe(c) {
  const venta = c.op !== 'compra';
  if (c.tipo === 'nc') return venta ? 2 : 1;
  return venta ? 1 : 2;
}

// Identificación de la contraparte (Tabla 3).
export function identificacion(ruc) {
  const s = String(ruc || '').trim().toUpperCase();
  if (!s || s === 'X' || /^SIN NOMBRE/.test(s) || /^0+$/.test(s)) return { tipo: 15, numero: 'X' };
  const m = s.match(/^([0-9A-Z]+)-(\d)$/);
  if (m) return { tipo: 11, numero: m[1] };
  if (/^\d{3,10}$/.test(s)) return { tipo: 12, numero: s };
  return { tipo: 17, numero: s.replace(/\s+/g, '').slice(0, 20) };
}

// NC: número y timbrado de la factura que corrige. Los importados de
// Marangatu traen «001-001-0000001 · timbrado 12345678» en un solo texto.
export function asociadoDe(c) {
  const texto = String(c.asociado || '');
  const num = (texto.match(/\d{3}-\d{3}-\d{7}/) || [''])[0];
  const timb = String(c.timbradoAsociado || (texto.match(/timbrado\s*(\d{1,8})/i) || ['', ''])[1] || '').replace(/\D/g, '');
  return { numero: num, timbrado: timb };
}

const fechaDma = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const limpio = (s, max) => String(s ?? '').replace(/[\t\r\n]+/g, ' ').trim().slice(0, max);
const sn = (b) => (b ? 'S' : 'N');

// Un comprobante → { registro, campos } o { errores }.
export function filaRg90(c) {
  const errores = [];
  const registro = registroDe(c);
  const tipo = codigoTipo(c);
  const id = identificacion(c.ruc);
  if (registro === 2 && id.tipo !== 11 && tipo !== 101 && tipo !== 107) {
    errores.push(c.tipo === 'nc'
      ? 'La nota de crédito emitida va en Compras y ahí Marangatu sólo acepta RUC: cargá el RUC del cliente que la recibió.'
      : 'En compras Marangatu sólo acepta proveedores con RUC (con su DV).');
  }
  if (!c.fecha) errores.push('Falta la fecha.');
  else if (c.fecha < '2021-01-01' && c.condicion !== 'credito') errores.push('Marangatu no acepta fechas anteriores al 01/01/2021.');
  const timbrado = String(c.timbrado || '').replace(/\D/g, '');
  const sinTimbrado = tipo === 107;
  if (!sinTimbrado && !/^\d{8}$/.test(timbrado)) errores.push('El timbrado tiene que tener 8 dígitos.');
  const sinNumero = tipo === 112 || tipo === 106 || tipo === 107;
  if (!sinNumero && !numeroValido(c.numero)) errores.push('El número tiene que ser 001-001-0000001.');
  const k = calcular(c);
  if (c.moneda === 'USD' && !(Number(c.cambio) > 0)) errores.push('Falta el tipo de cambio.');
  if (!(k.total > 0)) errores.push('El total tiene que ser mayor a cero.');
  const imp = c.imputa || {};
  const imputa = imp.iva || imp.ire || imp.irp;
  if (registro === 1 && !imputa) errores.push('Marcá a qué impuesto se imputa (IVA, IRE o IRP).');
  let asoc = { numero: '', timbrado: '' };
  if (tipo === 110 || tipo === 111) {
    asoc = asociadoDe(c);
    if (!numeroValido(asoc.numero)) errores.push('Falta el número de la factura que corrige la nota de crédito.');
    if (!/^\d{8}$/.test(asoc.timbrado)) errores.push('Falta el timbrado (8 dígitos) de la factura que corrige.');
  }
  if (errores.length) return { registro, errores };

  // Tickets, boletas resimple, loterías y autofacturas (en compras): sólo el total.
  const soloTotal = registro === 2 && [101, 104, 105, 112].includes(tipo);
  const g10 = soloTotal ? 0 : k.g10;
  const g5 = soloTotal ? 0 : k.g5;
  const ex = soloTotal ? 0 : k.ex;
  const total = soloTotal ? k.total : g10 + g5 + ex;
  const campos = [
    registro,
    id.tipo,
    id.numero,
    limpio(c.nombre, 250),
    tipo,
    fechaDma(c.fecha),
    sinTimbrado ? 0 : timbrado,
    sinNumero && !numeroValido(c.numero) ? '' : c.numero,
    g10,
    g5,
    ex,
    total,
    c.condicion === 'credito' ? 2 : 1,
    sn(c.moneda === 'USD'),
    sn(imp.iva),
    sn(imp.ire),
    sn(imp.irp),
  ];
  if (registro === 2) campos.push(sn(!imputa));
  campos.push(asoc.numero, asoc.timbrado);
  return { registro, campos };
}

// Todo el mes de un cliente.
export function armarRg90(lista, { ruc, periodo }) {
  const ok = [];
  const conErrores = [];
  const fueraDeMes = [];
  let recibos = 0;
  let ingresosEgresos = 0;
  for (const c of lista) {
    if (esRecibo(c)) { recibos += 1; continue; }
    // Ingresos y egresos del IRP: van en el registro anual (956), desde IRP.
    if (esIE(c)) { ingresosEgresos += 1; continue; }
    if (periodo && periodoDe(c.fecha) && periodoDe(c.fecha) !== periodo) { fueraDeMes.push(c); continue; }
    const r = filaRg90(c);
    if (r.errores) conErrores.push({ c, errores: r.errores });
    else ok.push({ c, registro: r.registro, campos: r.campos });
  }
  ok.sort((a, b) => a.registro - b.registro || String(a.c.fecha).localeCompare(String(b.c.fecha)) || String(a.c.numero).localeCompare(String(b.c.numero)));
  return {
    ok,
    conErrores,
    fueraDeMes,
    recibos,
    ingresosEgresos,
    ventas: ok.filter((x) => x.registro === 1).length,
    compras: ok.filter((x) => x.registro === 2).length,
    base: String(ruc || '').replace(/-\d$/, '').replace(/\D/g, ''),
  };
}

export const nombreArchivo = (base, periodo, ident) => {
  const [a, m] = String(periodo).split('-');
  return `${base}_REG_${m}${a}_${ident}`;
};

export const aTexto = (filas) => filas.map((f) => f.campos.join('\t')).join('\r\n') + '\r\n';

// --- ZIP mínimo (sin compresión), suficiente para un archivo de texto ---
let tablaCrc;
function crc32(bytes) {
  if (!tablaCrc) {
    tablaCrc = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      tablaCrc[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = tablaCrc[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export function zipUnArchivo(nombre, texto, fecha = new Date()) {
  const enc = new TextEncoder();
  const datos = enc.encode(texto);
  const nom = enc.encode(nombre);
  const crc = crc32(datos);
  const hora = (fecha.getHours() << 11) | (fecha.getMinutes() << 5) | (fecha.getSeconds() >> 1);
  const dia = ((fecha.getFullYear() - 1980) << 9) | ((fecha.getMonth() + 1) << 5) | fecha.getDate();
  const local = new DataView(new ArrayBuffer(30));
  local.setUint32(0, 0x04034b50, true);
  local.setUint16(4, 20, true);
  local.setUint16(6, 0x0800, true); // nombre en UTF-8
  local.setUint16(8, 0, true); // sin compresión
  local.setUint16(10, hora, true);
  local.setUint16(12, dia, true);
  local.setUint32(14, crc, true);
  local.setUint32(18, datos.length, true);
  local.setUint32(22, datos.length, true);
  local.setUint16(26, nom.length, true);
  local.setUint16(28, 0, true);
  const central = new DataView(new ArrayBuffer(46));
  central.setUint32(0, 0x02014b50, true);
  central.setUint16(4, 20, true);
  central.setUint16(6, 20, true);
  central.setUint16(8, 0x0800, true);
  central.setUint16(10, 0, true);
  central.setUint16(12, hora, true);
  central.setUint16(14, dia, true);
  central.setUint32(16, crc, true);
  central.setUint32(20, datos.length, true);
  central.setUint32(24, datos.length, true);
  central.setUint16(28, nom.length, true);
  central.setUint32(42, 0, true); // offset del archivo local
  const tamCentral = 46 + nom.length;
  const offCentral = 30 + nom.length + datos.length;
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true);
  fin.setUint16(8, 1, true);
  fin.setUint16(10, 1, true);
  fin.setUint32(12, tamCentral, true);
  fin.setUint32(16, offCentral, true);
  return new Blob([local, nom, datos, central, nom, fin], { type: 'application/zip' });
}

// Identificador de archivo: tiene que cambiar en cada importación.
const CLAVE_ID = 'mj.rg90.ids.v1';
export function siguienteId(base, periodo) {
  let m = {};
  try { m = JSON.parse(localStorage.getItem(CLAVE_ID) || '{}') || {}; } catch { m = {}; }
  const k = `${base}|${periodo}`;
  const n = (Number(m[k]) || 0) + 1;
  m[k] = n;
  try { localStorage.setItem(CLAVE_ID, JSON.stringify(m)); } catch { /* sin almacenamiento */ }
  return 'V' + String(n).padStart(4, '0');
}

// ── Registro ANUAL (obligación 956, IRP-RSP) ─────────────────────────────
// Ingresos (registro 3, 15 columnas) y egresos (registro 4, 18 columnas)
// de los comprobantes «Otro ingreso / egreso», más —si el cliente no tiene
// IVA, que ya los registra cada mes— sus facturas de venta y compra
// imputadas a IRP-RSP. Nombre: <RUC sin DV>_REG_AAAA_<id>.
const fechaMa = (iso) => (iso ? `${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
const enGs = (c, n) => Math.round((Number(n) || 0) * (c.moneda === 'USD' ? Number(c.cambio) || 0 : 1));

export function filaIngresoEgreso(c) {
  const errores = [];
  const clase = Number(c.clase);
  const ingreso = c.op !== 'compra';
  const imp = c.imputa || {};
  if (!clase) errores.push('Falta qué comprobante es.');
  if (!c.fecha) errores.push('Falta la fecha.');
  else if (c.fecha < '2021-01-01') errores.push('Marangatu no acepta fechas anteriores al 01/01/2021.');
  const total = enGs(c, c.monto);
  if (!(total > 0)) errores.push('El monto tiene que ser mayor a cero.');
  if (c.moneda === 'USD' && !(Number(c.cambio) > 0)) errores.push('Falta el tipo de cambio.');
  const porPeriodo = clase === 208 || clase === 206;
  const fecha = porPeriodo ? fechaMa(c.fecha) : fechaDma(c.fecha);
  const asoc = { numero: '', timbrado: '' };
  if (clase === 201 || clase === 203) {
    const a = asociadoDe(c);
    if (!numeroValido(a.numero)) errores.push('Falta el número de la factura a crédito (001-001-0000001).');
    if (!/^\d{8}$/.test(a.timbrado)) errores.push('Falta el timbrado (8 dígitos) de la factura a crédito.');
    Object.assign(asoc, a);
  }
  if (ingreso) {
    if (![203, 208, 210].includes(clase)) errores.push('Ese tipo de comprobante no es de ingresos.');
    const id = identificacion(c.ruc);
    if (clase === 208 && id.tipo !== 11) errores.push('En la liquidación de salario va el RUC del empleador (con DV).');
    if (clase === 210 && ![11, 12, 13].includes(id.tipo)) errores.push('Falta el RUC o la cédula de quien pagó.');
    if (clase !== 208 && !c.numero) errores.push('Falta el número del comprobante.');
    if (clase === 210 && !c.especificar) errores.push('Falta especificar qué documento es.');
    if (!(imp.irp || imp.ire)) errores.push('Marcá IRP-RSP (o IRE).');
    if (errores.length) return { registro: 3, errores };
    const gravado = clase === 203 ? 0 : Math.min(total, enGs(c, c.gravado));
    const noGravado = clase === 203 ? 0 : total - gravado;
    return {
      registro: 3,
      campos: [3, clase, fecha, clase === 208 ? '' : limpio(c.numero, 40), id.tipo, id.numero, limpio(c.nombre, 250),
        gravado, noGravado, total, sn(imp.ire), sn(imp.irp), clase === 210 ? limpio(c.especificar, 80) : '', asoc.numero, asoc.timbrado],
    };
  }
  if (![201, 202, 204, 205, 206, 207, 208, 209, 211].includes(clase)) errores.push('Ese tipo de comprobante no es de egresos.');
  const sinId = [206, 207, 211].includes(clase);
  let id = sinId ? { tipo: '', numero: '' } : identificacion(c.ruc);
  if (clase === 202) id = { tipo: 17, numero: String(c.ruc || '').replace(/\s+/g, '').slice(0, 20) || 'X' };
  if ((clase === 204 || clase === 205) && id.tipo !== 11) errores.push('Va el RUC (con DV) de la entidad.');
  if (!sinId && id.tipo === 15) errores.push('Falta a quién se pagó (RUC o cédula).');
  if (![205, 206, 207, 208].includes(clase) && !c.numero) errores.push('Falta el número del comprobante o de la transacción.');
  if ((clase === 207 || clase === 211) && (!c.cuenta || !c.banco)) errores.push('Faltan el número de cuenta o tarjeta y el banco.');
  if (clase === 206 && !c.empleadorIps) errores.push('Falta el número de empleador de IPS.');
  if (clase === 209 && !c.especificar) errores.push('Falta especificar qué documento es.');
  const imputa = imp.irp || imp.ire || (clase === 207 && imp.iva);
  if (!imputa) errores.push('Marcá IRP-RSP (o IRE).');
  if (errores.length) return { registro: 4, errores };
  return {
    registro: 4,
    campos: [4, clase, fecha, [205, 206, 207, 208].includes(clase) ? '' : limpio(c.numero, 40), id.tipo, id.numero,
      limpio(c.nombre, 250), total, sn(clase === 207 && imp.iva), sn(imp.ire), sn(imp.irp), 'N',
      clase === 207 || clase === 211 ? limpio(c.cuenta, 40) : '', clase === 207 || clase === 211 ? limpio(c.banco, 80) : '',
      clase === 206 ? limpio(c.empleadorIps, 20) : '', clase === 209 ? limpio(c.especificar, 80) : '', asoc.numero, asoc.timbrado],
  };
}

// ¿El cliente registra IVA? (si alguna factura del año se imputó a IVA, ya
// registra sus facturas cada mes y no van de nuevo en el anual).
export const tieneIva = (lista) => (lista || []).some((c) => !esRecibo(c) && !esIE(c) && c.imputa && c.imputa.iva);

export function armarRg90Anual(lista, { ruc, anio, incluirFacturas }) {
  const ok = [];
  const conErrores = [];
  let facturasOmitidas = 0;
  for (const c of lista || []) {
    if (esRecibo(c) || !c.imputa) continue;
    if (String(c.fecha || '').slice(0, 4) !== String(anio)) continue;
    if (esIE(c)) {
      if (!(c.imputa.irp || c.imputa.ire)) continue;
      const r = filaIngresoEgreso(c);
      if (r.errores) conErrores.push({ c, errores: r.errores });
      else ok.push({ c, registro: r.registro, campos: r.campos });
      continue;
    }
    if (!c.imputa.irp) continue;
    if (!incluirFacturas) { facturasOmitidas += 1; continue; }
    const r = filaRg90(c);
    if (r.errores) conErrores.push({ c, errores: r.errores });
    else ok.push({ c, registro: r.registro, campos: r.campos });
  }
  ok.sort((a, b) => a.registro - b.registro || String(a.c.fecha).localeCompare(String(b.c.fecha)) || String(a.c.numero || '').localeCompare(String(b.c.numero || '')));
  const cuenta = (n) => ok.filter((x) => x.registro === n).length;
  return {
    ok,
    conErrores,
    facturasOmitidas,
    ventas: cuenta(1),
    compras: cuenta(2),
    ingresos: cuenta(3),
    egresos: cuenta(4),
    base: String(ruc || '').replace(/-\d$/, '').replace(/\D/g, ''),
  };
}

export const nombreArchivoAnual = (base, anio, ident) => `${base}_REG_${anio}_${ident}`;
