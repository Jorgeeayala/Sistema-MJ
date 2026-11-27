/**
 * MÓDULO IRP - archivo aparte del backend de Control Clientes.
 *
 * Liquidación anual del Impuesto a la Renta Personal por cliente:
 * Formulario 515 (IRP-RSP, servicios personales) y 516 (IRP-RGC, rentas y
 * ganancias de capital). Lo que sale de los comprobantes imputados a IRP se
 * calcula en la app; acá se guarda lo que se carga a mano (retenciones,
 * saldos, pérdidas, operaciones de capital), el estado y un resumen.
 *
 * Instalación en el proyecto de Apps Script:
 *   1. Archivo nuevo (+ > Secuencia de comandos) llamado "Irp" y pegar este
 *      contenido completo.
 *   2. Reemplazar también Avisos (deriva las acciones irp* a este archivo) y
 *      Comprobantes (lee el año completo de un cliente).
 *   3. Implementar > Administrar implementaciones > editar > Nueva versión.
 *
 * Hoja "IRP" en la planilla de administración (se crea sola): una fila por
 * cliente + año. Los datos (JSON) van en la columna 9.
 * Usa funciones de Code.gs (getAdminSpreadsheet, jsonResponse, errorResponse)
 * y de Comprobantes (ensureComprobantesSheet, cpRuc_, cpTexto_, cpLeerAnio_).
 */

const IRP_SHEET_NAME = 'IRP';
const IRP_HEADERS = ['ID', 'RUC', 'Cliente', 'Año', 'Estado', 'Resumen', 'Modificado por', 'Modificado el', 'Datos'];
const IRP_ESTADOS = ['pend', 'revision', 'pres'];

function ensureIrpSheet() {
  const ss = getAdminSpreadsheet();
  let sheet = ss.getSheetByName(IRP_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(IRP_SHEET_NAME);
    sheet.getRange(1, 1, 1, IRP_HEADERS.length).setValues([IRP_HEADERS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function irpFilas_(sheet) {
  const last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, 1, last - 1, IRP_HEADERS.length).getValues().map(function (r, i) {
    let resumen = {};
    try { resumen = JSON.parse(String(r[5] || '{}')) || {}; } catch (e) { resumen = {}; }
    return {
      fila: i + 2, id: String(r[0] || ''), ruc: cpRuc_(r[1]), cliente: String(r[2] || ''), anio: String(r[3] || ''),
      estado: String(r[4] || 'pend'), resumen: resumen, modificadoPor: String(r[6] || ''), modificadoEl: String(r[7] || ''),
      datos: String(r[8] || '')
    };
  }).filter(function (x) { return x.id; });
}

const irpAnioValido_ = function (a) { a = Number(a); return a >= 2020 && a <= 2100 ? a : 0; };

// Clientes del año: los que tienen IRP guardado y los que tienen
// comprobantes imputados a IRP (cuántos). body: { anio }
function handleIrpListar(body) {
  const anio = irpAnioValido_(body.anio);
  if (!anio) return errorResponse('Año no válido', 'IRP_DATOS');
  const docs = irpFilas_(ensureIrpSheet())
    .filter(function (x) { return x.anio === String(anio); })
    .map(function (x) {
      return { ruc: x.ruc, cliente: x.cliente, estado: x.estado, resumen: x.resumen, modificadoPor: x.modificadoPor, modificadoEl: x.modificadoEl };
    });
  const conIrp = {};
  const valores = ensureComprobantesSheet().getDataRange().getValues();
  for (let i = 1; i < valores.length; i++) {
    const r = valores[i];
    if (String(r[3]).slice(0, 4) !== String(anio)) continue;
    const json = r.slice(COMPROBANTES_COL_DATOS - 1).map(function (t) { return String(t || ''); }).join('');
    if (!json) continue;
    let lista = [];
    try { lista = JSON.parse(json) || []; } catch (e) { continue; }
    const n = lista.filter(function (c) { return c && c.imputa && c.imputa.irp; }).length;
    if (n) { const ruc = cpRuc_(r[1]); conIrp[ruc] = (conIrp[ruc] || 0) + n; }
  }
  return jsonResponse({ ok: true, docs: docs, conIrp: conIrp });
}

// body: { ruc, anio } → { doc, comprobantes del año }
function handleIrpLeer(body) {
  const ruc = cpRuc_(body.ruc);
  const anio = irpAnioValido_(body.anio);
  if (!ruc || !anio) return errorResponse('Cliente o año no válido', 'IRP_DATOS');
  const fila = irpFilas_(ensureIrpSheet()).filter(function (x) { return x.ruc === ruc && x.anio === String(anio); })[0];
  let doc = null;
  if (fila && fila.datos) {
    try { doc = JSON.parse(fila.datos); } catch (e) { return errorResponse('El IRP guardado está dañado: avisá a un administrador', 'IRP_DANADO'); }
  }
  return jsonResponse({ ok: true, doc: doc, comprobantes: cpLeerAnio_(ruc, anio) });
}

// body: { ruc, anio, cliente, doc, resumen }
function handleIrpGuardar(body, sessionUser) {
  const ruc = cpRuc_(body.ruc);
  const anio = irpAnioValido_(body.anio);
  if (!ruc || !anio || !body.doc) return errorResponse('Faltan datos para guardar el IRP', 'IRP_DATOS');
  const doc = body.doc;
  doc.estado = IRP_ESTADOS.indexOf(doc.estado) >= 0 ? doc.estado : 'pend';
  const json = JSON.stringify(doc);
  if (json.length > 45000) return errorResponse('El IRP es demasiado grande para guardarse', 'IRP_GRANDE');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = ensureIrpSheet();
    const existente = irpFilas_(sheet).filter(function (x) { return x.ruc === ruc && x.anio === String(anio); })[0];
    const filaN = existente ? existente.fila : sheet.getLastRow() + 1;
    const valores = [
      existente ? existente.id : 'irp-' + Utilities.getUuid(), ruc,
      cpTexto_(body.cliente, 200) || (existente && existente.cliente) || '', String(anio), doc.estado,
      JSON.stringify(body.resumen || {}).slice(0, 2000), String(sessionUser || ''), new Date().toISOString(), json
    ];
    const rango = sheet.getRange(filaN, 1, 1, valores.length);
    rango.setNumberFormat('@');
    rango.setValues([valores.map(function (v) { return String(v); })]);
  } finally {
    lock.releaseLock();
  }
  return jsonResponse({ ok: true });
}

function handleIrpAction(action, body, sessionUser) {
  const routes = {
    irpListar: function () { return handleIrpListar(body); },
    irpLeer: function () { return handleIrpLeer(body); },
    irpGuardar: function () { return handleIrpGuardar(body, sessionUser); }
  };
  if (!Object.prototype.hasOwnProperty.call(routes, action)) return errorResponse('Acción desconocida: ' + action, 'IRP_ACCION');
  try {
    return routes[action]();
  } catch (err) {
    return errorResponse(err.message, 'IRP_ERROR');
  }
}
