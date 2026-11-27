// Backend SIMULADO del Apps Script, para probar la app sin planilla real.
// Responde las acciones que usa src/api.js (login, session, changePin,
// adminListUsers, adminResetPin, adminSetUserActive, adminRevokeUserSessions,
// users, years, months, read, update/updateBatch, create y las acciones iva*
// del módulo Vencimientos IVA) con datos inventados.
//
//   node tools/smoke/server.mjs            # escucha en :8787
//   VITE_BACKEND_URL=http://localhost:8787 npm run dev
//
// Variables: PORT (8787), ROWS (300), LATENCY_MS (250), SOLO_SELLO (0/1),
// PLANILLA=mj (columnas de la planilla real del estudio: documentación
// recibida, datos del cliente, Encargado).
import http from 'node:http';

const PORT = Number(process.env.PORT || 8787);
const ROWS = Number(process.env.ROWS || 300);
const LATENCY_MS = Number(process.env.LATENCY_MS || 250);

const USERS = ['Jorge', 'María', 'Lucía', 'Carlos', 'Ana'];
const userRecords = new Map(
  USERS.map((name, index) => [
    name,
    {
      name,
      role: index === 0 ? 'SUPERUSUARIO' : index === 1 ? 'ADMINISTRADOR' : 'USUARIO',
      active: true,
      hasPin: true,
      mustChangePin: false,
      pin: '1234',
    },
  ])
);

// SOLO_SELLO=1 simula una planilla sin columnas SI/NO: el estado vive sólo
// en "Presentado por:" / "Archivado por:" (nombre de quien lo hizo).
const SOLO_SELLO = process.env.SOLO_SELLO === '1';
const PLANILLA_MJ = process.env.PLANILLA === 'mj';
const MJ_HEADERS = [
  'Vencimiento', 'CLIENTE O RAZON SOCIAL', 'R.U.C.', 'D.V.', 'CLAVE MH', 'ZONA', 'Nº DE CASA', 'BARRIO',
  'CONTACTO', 'TELEFONO', 'ESTADO', 'OBSERVACIONES', 'VENTAS', 'Compras', 'Nota de Credito', 'Despacho ',
  'Fecha', 'Archivado por:', 'Encargado',
];
const BASE_HEADERS = [
  'Razón Social', 'R.U.C.', 'Clave MH', 'Vencimiento', 'Encargado',
  'Presentado', 'Presentado por:', 'Archivado', 'Archivado por:', 'Observaciones',
].filter((h) => !SOLO_SELLO || (h !== 'Presentado' && h !== 'Archivado'));
const HEADERS = PLANILLA_MJ ? MJ_HEADERS : BASE_HEADERS;
const NAMES = ['Comercial', 'Ferretería', 'Distribuidora', 'Estudio', 'Panadería', 'Transportes', 'Farmacia', 'Consultora'];
const SURNAMES = ['Sur', 'del Este', 'Ñandutí', 'Guaraní', 'Central', 'Paraná', 'Chaco', 'Ypacaraí'];

function makeMjRows(count) {
  const zonas = ['Centro', 'Norte', 'Sur', 'Este'];
  const barrios = ['San Vicente', 'Villa Morra', 'Recoleta', 'Sajonia', 'Trinidad'];
  const rows = [];
  for (let i = 0; i < count; i++) {
    rows.push({
      _row: i + 2,
      'Vencimiento': `Día ${((i * 3) % 25) + 1}`,
      'CLIENTE O RAZON SOCIAL': `${NAMES[i % NAMES.length]} ${SURNAMES[(i * 7) % SURNAMES.length]} ${i + 1} S.A.`,
      'R.U.C.': String(80000000 + i * 37),
      'D.V.': String(i % 10),
      'CLAVE MH': i % 4 === 0 ? '' : `clave${i}`,
      'ZONA': zonas[i % zonas.length],
      'Nº DE CASA': String(100 + i),
      'BARRIO': barrios[i % barrios.length],
      'CONTACTO': `Contacto ${i + 1}`,
      'TELEFONO': `0981 ${String(100000 + i * 13).slice(0, 6)}`,
      'ESTADO': i % 9 === 0 ? 'INACTIVO' : 'ACTIVO',
      'OBSERVACIONES': i % 5 === 0 ? 'Trae los papeles a fin de mes' : '',
      'VENTAS': i % 3 === 0 ? '\u2713' : '',
      'Compras': i % 3 === 0 ? '\u2713 12 facturas' : '',
      'Nota de Credito': '',
      'Despacho ': '',
      'Fecha': i % 3 === 0 ? '2026-11-02T03:00:00.000Z' : '',
      'Archivado por:': i % 11 === 0 ? 'Jorge' : '',
      'Encargado': i % 5 === 4 ? '' : USERS[i % USERS.length],
    });
  }
  return rows;
}

function makeRows(count) {
  if (PLANILLA_MJ) return makeMjRows(count);
  const rows = [];
  for (let i = 0; i < count; i++) {
    const presentado = i % 3 === 0;
    rows.push({
      _row: i + 2,
      'Razón Social': `${NAMES[i % NAMES.length]} ${SURNAMES[(i * 7) % SURNAMES.length]} ${i + 1} S.A.`,
      'R.U.C.': `${80000000 + i * 37}-${i % 10}`,
      'Clave MH': i % 4 === 0 ? '' : `clave${i}`,
      'Vencimiento': `Día ${((i * 3) % 25) + 1}`,
      'Encargado': i % 5 === 4 ? '' : USERS[i % USERS.length],
      'Presentado': presentado ? 'SI' : 'NO',
      'Presentado por:': presentado ? USERS[i % USERS.length] : '',
      'Archivado': i % 11 === 0 ? 'SI' : 'NO',
      'Archivado por:': i % 11 === 0 ? 'Jorge' : '',
      'Observaciones': i % 6 === 0 ? 'Cliente con IVA mensual' : '',
    });
    if (SOLO_SELLO) {
      delete rows[i]['Presentado'];
      delete rows[i]['Archivado'];
    }
  }
  return rows;
}

export const sheets = new Map(); // `${year}_${month}` -> rows
function getRows(year, month) {
  const key = `${year}_${month}`;
  if (!sheets.has(key)) sheets.set(key, makeRows(ROWS));
  return sheets.get(key);
}

// Módulo Vencimientos IVA: liquidaciones por período y RUC, en memoria.
const iva = { liq: {}, clientes: {}, config: null };
function summarizeIvaDoc(doc) {
  return Object.fromEntries(
    Object.entries(doc || {}).map(([k, v]) => [k, Array.isArray(v) ? v.map((x) => ({ m: x.m, iva: x.iva })) : v])
  );
}

// Lotes CDC registrados en esta corrida (AppsScript-CdcLotes.gs).
const cdcLotesSmoke = [];
// Buzón: avisos en memoria (mismo contrato que AppsScript-Avisos.gs).
const avisos = [];
// Sugerencias en memoria (mismo contrato que AppsScript-Sugerencias.gs).
const sugerencias = [];
// Libros IVA (mismo contrato que AppsScript-Libros.gs).
const libros = [];
// Registro de comprobantes (mismo contrato que AppsScript-Comprobantes.gs).
// clave `${ruc}|${periodo}` → lista de comprobantes.
const comprobantes = new Map();
const irpDocs = new Map();
const cpTotales = (lista) => {
  const t = { ventas: 0, compras: 0, ivaVentas: 0, ivaCompras: 0 };
  for (const c of lista) {
    if (c.tipo === 'recibo') continue;
    const f = c.moneda === 'USD' ? Number(c.cambio) || 0 : 1;
    const g10 = Math.round((Number(c.g10) || 0) * f), g5 = Math.round((Number(c.g5) || 0) * f), ex = Math.round((Number(c.ex) || 0) * f);
    const s = c.tipo === 'nc' ? -1 : 1, iva = Math.round(g10 / 11) + Math.round(g5 / 21);
    if (c.op === 'compra') { t.compras += s * (g10 + g5 + ex); t.ivaCompras += s * iva; } else { t.ventas += s * (g10 + g5 + ex); t.ivaVentas += s * iva; }
  }
  return t;
};
const cpMeta = new Map(); // clave → { cliente, modificadoPor, modificadoEl }
const cpContadores = new Map(); // numeración de recibos: 'ESTUDIO' o RUC → último número
// Preferencias por usuario (AppsScript-Preferencias.gs).
const preferencias = new Map();
const AMBIENTES_OK = ['ninguna', 'automatica', 'navidad', 'anio-nuevo', 'semana-santa', 'independencia', 'san-juan', 'verano', 'otono', 'invierno', 'primavera'];
const pinturas = []; // filas pintadas por recepcionPintarFila
// Asistente (AppsScript-Agente.gs): pedidos recibidos y envíos por Whaticket.
const agentePedidos = [];
let equipoExcluidos = [];
const whaticketEnvios = [];
// Chats simulados por número. El primer cliente de la planilla mj (595981100000)
// tiene una conversación reciente; los demás no tienen chat.
const whaticketChats = new Map([[
  '595981100000',
  {
    nombre: 'Comercial Sur 1',
    ultimoRecibido: new Date(Date.now() - 3600_000).toISOString(),
    mensajes: [
      { id: 'h1', texto: 'Buen día, ¿ya está la liquidación de octubre?', deMi: false, tipo: '', mediaUrl: '', ack: null, fecha: new Date(Date.now() - 7200_000).toISOString() },
      { id: 'h2', texto: '*María:*\nHola! Hoy te la mandamos.', deMi: true, tipo: '', mediaUrl: '', ack: 3, fecha: new Date(Date.now() - 5400_000).toISOString() },
      { id: 'h3', texto: 'Perfecto, gracias', deMi: false, tipo: '', mediaUrl: '', ack: null, fecha: new Date(Date.now() - 3600_000).toISOString() },
    ],
  },
]]);

// "IA" simulada: imita el contrato de la API de Claude con herramientas. Con
// una pregunta nueva pide una herramienta según palabras clave; con los
// resultados de la herramienta responde un texto que los resume.
function agenteSimulado(messages) {
  const ultimo = messages[messages.length - 1];
  if (Array.isArray(ultimo.content) && ultimo.content.some((b) => b.type === 'tool_result')) {
    const partes = ultimo.content.map((b) => {
      let data = {};
      try { data = JSON.parse(b.content); } catch { /* texto */ }
      if (data.error) return 'No pude: ' + data.error;
      if (data.total_clientes !== undefined) return `**Resumen de ${data.hoja}**\n- Clientes: ${data.total_clientes}\n- Presentados: ${data.presentados}\n- Pendientes: ${data.pendientes}\n- Avance: ${data.avance_pct} %`;
      if (data.fechas_con_clientes) return `Vencimientos del ${data.desde} al ${data.hasta}:\n` + data.calendario_venc.map((c) => `- ${c.fecha}: VENC. ${c.venc_digito}`).join('\n') + `\nClientes: ${data.fechas_con_clientes.reduce((n, f) => n + f.total_clientes, 0)}`;
      if (data.totales_del_periodo) return `IVA ${data.periodo_fiscal}: ${data.encontrados} clientes coinciden.\n` + (data.clientes || []).slice(0, 3).map((c) => `- ${c.cliente}: ${c.estado}, vence ${c.vence}${c.dias_retraso ? ` (**${c.dias_retraso} días de retraso**)` : ''}`).join('\n');
      if (data.clientes) return `Encontré **${data.encontrados}** clientes:\n` + data.clientes.slice(0, 5).map((c) => `- ${c.cliente} (vence día ${c.vence_dia})`).join('\n');
      if (data.columnas) return `Ficha de **${data.cliente}**: ` + Object.keys(data.columnas).join(', ');
      return JSON.stringify(data).slice(0, 300);
    });
    return { stop_reason: 'end_turn', content: [{ type: 'text', text: partes.join('\n\n') }] };
  }
  const q = String(ultimo.content || '').toLowerCase();
  const usar = (name, input) => ({
    stop_reason: 'tool_use',
    content: [
      // Haiku 5.5 piensa por defecto: el bloque tiene que volver tal cual.
      { type: 'thinking', thinking: '', signature: 'firma-simulada' },
      { type: 'text', text: 'Dejame revisar.' },
      { type: 'tool_use', id: 'toolu_' + Math.random().toString(36).slice(2), name, input },
    ],
  });
  if (/hoy|semana|ma[ñn]ana/.test(q)) return usar('vencimientos_por_fecha', { desde: '2026-11-16', hasta: '2026-11-22' });
  if (/iva|vencid/.test(q)) return usar('estado_iva', { estado: 'no_presentado', limite: 10 });
  if (/c[oó]mo viene|mes/.test(q)) return usar('resumen_periodo', {});
  if (/m[ií]os|mis /.test(q)) return usar('buscar_clientes', { encargado: 'yo', estado: 'pendiente' });
  if (/ficha|datos de/.test(q)) return usar('ver_cliente', { cliente: q.replace(/.*(ficha|datos) de\s*/, '') });
  return { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Para registrar la documentación abrí la ficha del cliente, marcá **Ventas** y **Compras** y tocá **Registrar recepción**.' }] };
}
const MOCK_COLORES_IVA = { 0: '#ffff99', 1: '#cc99ff', 2: '#4285f4', 3: '#ffcc99', 4: '#ccecff', 5: '#ffff99', 6: '#b6d7a8', 7: '#ffccff', 8: '#cde9de', 9: '#8e7cc3' };
const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

const sessions = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function serializeAdminUser(record) {
  return {
    name: record.name,
    role: record.role,
    active: Boolean(record.active),
    hasPin: Boolean(record.hasPin),
    mustChangePin: Boolean(record.mustChangePin),
  };
}

function revokeUserSessions(userName) {
  for (const [tok, sess] of sessions.entries()) {
    if (sess.user === userName) sessions.delete(tok);
  }
}

function sessionResponse(user) {
  const record = userRecords.get(user) || {
    name: user,
    role: 'SUPERUSUARIO',
    active: true,
    hasPin: true,
    mustChangePin: false,
  };
  const token = `tok-${Math.random().toString(36).slice(2)}`;
  sessions.set(token, { user: record.name, role: record.role });
  return {
    ok: true,
    sessionToken: token,
    user: { name: record.name, role: record.role },
    pinless: true,
    mustChangePin: Boolean(record.mustChangePin),
    expiresAt: Date.now() + 8 * 3600_000,
    idleTimeoutMs: 30 * 60_000,
  };
}

export async function handle(body) {
  await sleep(LATENCY_MS);
  const { action } = body || {};
  if (action === 'ping') return { ok: true };
  if (action === 'login') {
    const userName = String(body.user || 'Jorge');
    const record = userRecords.get(userName);
    if (record && !record.active) {
      return { ok: false, code: 'USER_NOT_FOUND', error: 'Usuario no autorizado' };
    }
    return sessionResponse(userName);
  }
  // Como en Apps Script, la lista de usuarios se pide antes de iniciar sesión.
  if (action === 'users') {
    return {
      ok: true,
      users: Array.from(userRecords.values()).filter((u) => u.active).map((u) => ({ name: u.name })),
    };
  }
  const session = sessions.get(body.sessionToken);
  if (!session) return { ok: false, code: 'SESSION_REQUIRED', error: 'Sesión requerida' };
  const activeRecord = userRecords.get(session.user);
  if (activeRecord && !activeRecord.active) {
    sessions.delete(body.sessionToken);
    return { ok: false, code: 'SESSION_REVOKED', error: 'El usuario ya no está autorizado' };
  }

  switch (action) {
    case 'session':
      return {
        ...sessionResponse(session.user),
        sessionToken: body.sessionToken,
      };
    case 'logout':
      sessions.delete(body.sessionToken);
      return { ok: true };
    case 'changePin': {
      const rec = userRecords.get(session.user);
      if (rec) {
        rec.pin = String(body.newPin || '1234');
        rec.hasPin = true;
        rec.mustChangePin = false;
      }
      revokeUserSessions(session.user);
      return sessionResponse(session.user);
    }
    case 'adminListUsers': {
      if (session.role !== 'SUPERUSUARIO') {
        return { ok: false, code: 'FORBIDDEN', error: 'Requiere permisos de SUPERUSUARIO' };
      }
      return {
        ok: true,
        users: Array.from(userRecords.values()).map(serializeAdminUser),
      };
    }
    case 'adminResetPin': {
      if (session.role !== 'SUPERUSUARIO') {
        return { ok: false, code: 'FORBIDDEN', error: 'Requiere permisos de SUPERUSUARIO' };
      }
      const target = userRecords.get(String(body.targetUser || ''));
      if (!target) return { ok: false, code: 'USER_NOT_FOUND', error: 'Usuario no encontrado' };
      if (!/^\d{4}$/.test(String(body.tempPin || ''))) {
        return { ok: false, code: 'PIN_INVALID_FORMAT', error: 'El PIN temporal debe tener 4 dígitos' };
      }
      target.pin = String(body.tempPin);
      target.hasPin = true;
      target.mustChangePin = true;
      revokeUserSessions(target.name);
      return { ok: true, user: serializeAdminUser(target) };
    }
    case 'adminSetUserActive': {
      if (session.role !== 'SUPERUSUARIO') {
        return { ok: false, code: 'FORBIDDEN', error: 'Requiere permisos de SUPERUSUARIO' };
      }
      const target = userRecords.get(String(body.targetUser || ''));
      if (!target) return { ok: false, code: 'USER_NOT_FOUND', error: 'Usuario no encontrado' };
      if (!body.active && target.name === session.user) {
        return { ok: false, code: 'SELF_DEACTIVATION_FORBIDDEN', error: 'No podés dar de baja tu propio usuario' };
      }
      target.active = Boolean(body.active);
      revokeUserSessions(target.name);
      return { ok: true, user: serializeAdminUser(target) };
    }
    case 'adminRevokeUserSessions': {
      if (session.role !== 'SUPERUSUARIO') {
        return { ok: false, code: 'FORBIDDEN', error: 'Requiere permisos de SUPERUSUARIO' };
      }
      const target = userRecords.get(String(body.targetUser || ''));
      if (!target) return { ok: false, code: 'USER_NOT_FOUND', error: 'Usuario no encontrado' };
      revokeUserSessions(target.name);
      return { ok: true, user: serializeAdminUser(target) };
    }
    case 'users':
      return {
        ok: true,
        users: Array.from(userRecords.values())
          .filter((u) => u.active)
          .map((u) => ({ name: u.name })),
      };
    case 'years':
      return { ok: true, years: ['2025', '2026'] };
    case 'months':
      return { ok: true, months: ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'] };
    case 'read':
      return { ok: true, headers: HEADERS, rows: getRows(body.year, body.sheet) };
    case 'update': {
      const row = getRows(body.year, body.sheet).find((r) => r._row === Number(body.row));
      if (!row) return { ok: false, code: 'ROW_NOT_FOUND', error: 'Fila inexistente' };
      row[body.column] = body.value;
      return { ok: true };
    }
    case 'updateBatch': {
      const results = (body.updates || []).map((update) => {
        const row = getRows(update.year, update.sheet).find((item) => item._row === Number(update.row));
        if (!row) return { row: update.row, column: update.column, ok: false, error: 'Fila inexistente' };
        row[update.column] = update.value;
        return { row: update.row, column: update.column, ok: true };
      });
      return { ok: true, results };
    }
    case 'create': {
      const rows = getRows(body.year, body.sheet);
      const nextRow = rows.reduce((maximum, row) => Math.max(maximum, row._row), 1) + 1;
      rows.push({ ...Object.fromEntries(HEADERS.map((header) => [header, ''])), ...body.values, _row: nextRow });
      return { ok: true, row: nextRow };
    }
    case 'ivaLoad': {
      const liq = {};
      (body.periodos || []).forEach((p) => {
        liq[p] = Object.fromEntries(
          Object.entries(iva.liq[p] || {}).map(([ruc, doc]) => [ruc, summarizeIvaDoc(doc)])
        );
      });
      return { ok: true, clientes: iva.clientes, config: iva.config, liq };
    }
    case 'ivaGetDoc':
      return { ok: true, doc: (iva.liq[body.periodo] || {})[body.ruc] || null };
    case 'ivaSaveDoc':
      iva.liq[body.periodo] = { ...(iva.liq[body.periodo] || {}), [body.ruc]: body.data };
      return { ok: true };
    case 'ivaSaveCliente':
      iva.clientes[body.ruc] = { wa: body.data?.wa || '', notas: body.data?.notas || '' };
      return { ok: true };
    case 'ivaSaveConfig':
      if (session.role === 'USUARIO') {
        return { ok: false, code: 'IVA_CONFIG_ERROR', error: 'Sólo un administrador puede cambiar la configuración de IVA' };
      }
      iva.config = body.data;
      return { ok: true };
    case 'avisosCrear': {
      const dest = Array.from(userRecords.values()).find((u) => u.active && sameName(u.name, body.para));
      if (!dest) {
        return { ok: false, code: 'AVISO_DESTINATARIO', error: `El Encargado "${body.para}" no es un usuario activo: no se pudo dejar el aviso.` };
      }
      if (!body.anio || !body.mes || !(Number(body.fila) >= 2) || !body.cliente) {
        return { ok: false, code: 'AVISO_DATOS', error: 'Faltan datos del cliente para el aviso' };
      }
      const id = `av-${Math.random().toString(36).slice(2)}`;
      avisos.push({
        id, creado: new Date().toISOString(), para: dest.name, de: session.user,
        anio: String(body.anio), mes: String(body.mes), fila: Number(body.fila), cliente: String(body.cliente),
        ruc: String(body.ruc || ''), documentos: Array.isArray(body.documentos) ? body.documentos : [],
        nota: String(body.nota || ''), vencimiento: String(body.vencimiento || ''), leido: false,
      });
      return { ok: true, id, para: dest.name };
    }
    case 'avisosListar': {
      const mios = avisos.filter((a) => sameName(a.para, session.user)).slice().reverse();
      return {
        ok: true,
        avisos: mios.map(({ para: _para, ...a }) => a),
        noLeidos: mios.filter((a) => !a.leido).length,
      };
    }
    case 'avisosMarcarLeidos': {
      const ids = new Set(Array.isArray(body.ids) ? body.ids : []);
      let marcados = 0;
      avisos.forEach((a) => {
        if (a.leido || !sameName(a.para, session.user)) return;
        if (body.todos !== true && !ids.has(a.id)) return;
        a.leido = true;
        marcados++;
      });
      return { ok: true, marcados };
    }
    case 'recepcionPintarFila': {
      const row = getRows(body.year, body.sheet).find((r) => r._row === Number(body.row));
      if (!row) return { ok: false, code: 'ROW_INVALID', error: 'Fila inválida' };
      const ruc = String(row['R.U.C.'] || '').split('-')[0].replace(/\D/g, '');
      if (!ruc) return { ok: true, pintado: false, motivo: 'El cliente no tiene RUC y el Vencimiento de la columna A no tiene un color definido.' };
      const digito = Number(ruc.slice(-1));
      const colores = { ...MOCK_COLORES_IVA, ...((iva.config && iva.config.colores) || {}) };
      pinturas.push({ year: body.year, sheet: body.sheet, row: row._row, color: colores[digito] });
      return { ok: true, pintado: true, color: colores[digito], origen: `vencimientos IVA (VENC. ${digito})`, digito };
    }
    // Preferencia del equipo (AppsScript-Preferencias.gs): excluidos de la asignación.
    case 'preferenciasEquipoObtener':
      return { ok: true, excluidosAsignacion: equipoExcluidos };
    case 'preferenciasEquipoGuardar': {
      if (session.role !== 'ADMINISTRADOR' && session.role !== 'SUPERUSUARIO') {
        return { ok: false, code: 'EQUIPO_SIN_PERMISO', error: 'Sólo un ADMINISTRADOR o SUPERUSUARIO puede excluir personas de la asignación.' };
      }
      if (!Array.isArray(body.excluidosAsignacion)) return { ok: false, code: 'EQUIPO_LISTA_INVALIDA', error: 'Lista de excluidos inválida.' };
      equipoExcluidos = [...new Set(body.excluidosAsignacion.map((n) => String(n).trim()).filter(Boolean))];
      return { ok: true, excluidosAsignacion: equipoExcluidos };
    }
    case 'preferenciasObtener': {
      const p = preferencias.get(session.user) || { ambientacion: process.env.AMBIENTE || 'ninguna', animacion: true };
      return { ok: true, ...p };
    }
    case 'preferenciasGuardar': {
      const p = { ...(preferencias.get(session.user) || { ambientacion: process.env.AMBIENTE || 'ninguna', animacion: true }) };
      if (body.ambientacion !== undefined) {
        if (!AMBIENTES_OK.includes(body.ambientacion)) return { ok: false, code: 'PREFERENCIA_AMBIENTACION', error: 'Ambientación no válida' };
        p.ambientacion = body.ambientacion;
      }
      if (body.animacion !== undefined) p.animacion = body.animacion === true;
      preferencias.set(session.user, p);
      return { ok: true, ...p };
    }
    case 'cotizacionDolar': {
      // Imita la tabla de la DNIT: el día anterior a la fecha (o hacia atrás).
      if (process.env.COTIZ_FALLA) return { ok: false, code: 'COTIZ_ERROR', error: 'DNIT no responde' };
      const f = new Date(String(body.fecha) + 'T12:00:00Z');
      if (Number.isNaN(f.getTime())) return { ok: false, code: 'COTIZ_FECHA', error: 'Fecha inválida.' };
      const ant = new Date(f.getTime() - 86400000);
      const dia = ant.getUTCDate();
      return { ok: true, encontrado: true, fecha: ant.toISOString().slice(0, 10), compra: 6400 + dia + 0.25, venta: 6420 + dia + 0.5, fuente: 'DNIT' };
    }
    case 'comprobantesListar': {
      const ruc = String(body.ruc || '').replace(/\D/g, '');
      const registros = [...comprobantes.entries()].map(([k, lista]) => {
        const [r, periodo] = k.split('|');
        return { id: 'cm-' + k, ruc: r, periodo, cantidad: lista.length, totales: cpTotales(lista), ...(cpMeta.get(k) || {}) };
      }).filter((x) => !ruc || x.ruc === ruc);
      return { ok: true, registros };
    }
    case 'comprobantesLeerAnio': {
      const ruc = String(body.ruc || '').replace(/\D/g, '');
      const out = [];
      for (const [k, lista] of comprobantes) if (k.startsWith(ruc + '|' + body.anio + '-')) out.push(...lista);
      return { ok: true, comprobantes: JSON.parse(JSON.stringify(out)) };
    }
    case 'irpListar': {
      const anio = String(body.anio);
      const docs = [...irpDocs.values()].filter((x) => x.anio === anio).map(({ doc, ...x }) => x);
      const conIrp = {};
      for (const [k, lista] of comprobantes) {
        const [ruc, per] = k.split('|');
        if (!per.startsWith(anio + '-')) continue;
        const n = lista.filter((c) => c.imputa && c.imputa.irp).length;
        if (n) conIrp[ruc] = (conIrp[ruc] || 0) + n;
      }
      return { ok: true, docs, conIrp };
    }
    case 'irpLeer': {
      const ruc = String(body.ruc || '').replace(/\D/g, '');
      const x = irpDocs.get(ruc + '|' + body.anio);
      const out = [];
      for (const [k, lista] of comprobantes) if (k.startsWith(ruc + '|' + body.anio + '-')) out.push(...lista);
      return { ok: true, doc: x ? JSON.parse(JSON.stringify(x.doc)) : null, comprobantes: JSON.parse(JSON.stringify(out)) };
    }
    case 'irpGuardar': {
      const ruc = String(body.ruc || '').replace(/\D/g, '');
      if (!ruc || !body.doc) return { ok: false, code: 'IRP_DATOS', error: 'Faltan datos' };
      irpDocs.set(ruc + '|' + body.anio, { ruc, anio: String(body.anio), cliente: body.cliente || '', estado: body.doc.estado || 'pend', resumen: body.resumen || {}, modificadoPor: 'Jorge', modificadoEl: new Date().toISOString(), doc: body.doc });
      return { ok: true };
    }
    case 'comprobantesLeer': {
      const ruc = String(body.ruc || '').replace(/\D/g, '');
      const k = `${ruc}|${body.periodo}`;
      const lista = comprobantes.get(k) || [];
      return { ok: true, registro: { ruc, periodo: body.periodo, cantidad: lista.length, ...(cpMeta.get(k) || {}), comprobantes: JSON.parse(JSON.stringify(lista)) } };
    }
    case 'comprobantesGuardar': {
      const ruc = String(body.ruc || '').replace(/\D/g, '');
      const c = { ...(body.comprobante || {}) };
      if (!ruc) return { ok: false, code: 'COMPROBANTES_DATOS', error: 'Elegí el cliente' };
      if (!/^\d{4}-\d{2}-\d{2}$/.test(c.fecha || '')) return { ok: false, code: 'COMPROBANTE_FECHA', error: 'Falta la fecha del comprobante' };
      const esRec = c.tipo === 'recibo';
      if (esRec || c.tipo === 'ie' ? !(Number(c.monto) > 0) : !(Number(c.g10) || Number(c.g5) || Number(c.ex))) return { ok: false, code: 'COMPROBANTE_VACIO', error: 'El comprobante no tiene montos' };
      if (esRec) { c.emisor = ['cliente', 'tercero', 'estudio'].includes(c.emisor) ? c.emisor : 'cliente'; c.op = c.emisor === 'cliente' ? 'venta' : 'compra'; c.numero = String(c.numero || '').trim(); }
      c.id = c.id || `cp-${Math.random().toString(36).slice(2)}`;
      c.timbrado = String(c.timbrado || '').replace(/\D/g, '').slice(0, 8);
      const periodo = c.fecha.slice(0, 7);
      const k = `${ruc}|${periodo}`;
      const lista = comprobantes.get(k) || [];
      const sinDv = (r) => String(r || '').replace(/\D/g, '');
      const previo = lista.find((x) => x.id === c.id);
      if (esRec && !c.numero && previo && previo.numero) c.numero = previo.numero;
      const dup = lista.find((x) => {
        if (x.id === c.id || x.tipo !== c.tipo || !c.numero || x.numero !== c.numero) return false;
        if (esRec) return (x.emisor || 'cliente') === c.emisor && (c.emisor !== 'tercero' || sinDv(x.ruc) === sinDv(c.ruc));
        return x.op === c.op && (x.timbrado || '') === c.timbrado && sinDv(x.ruc) === sinDv(c.ruc);
      });
      if (dup) return { ok: false, code: 'COMPROBANTE_DUPLICADO', error: 'Ese comprobante ya está cargado en ese mes', existente: dup };
      if (esRec && c.emisor !== 'tercero') {
        const kc = c.emisor === 'estudio' ? 'ESTUDIO' : ruc;
        const act = cpContadores.get(kc) || 0;
        if (!c.numero) { c.numero = String(act + 1).padStart(7, '0'); cpContadores.set(kc, act + 1); }
        else if (/^\d+$/.test(c.numero) && Number(c.numero) > act) cpContadores.set(kc, Number(c.numero));
      }
      const i = lista.findIndex((x) => x.id === c.id);
      if (i >= 0) { c.cargadoPor = lista[i].cargadoPor; c.cargadoEl = lista[i].cargadoEl; c.modificadoPor = session.user; lista[i] = c; }
      else { c.cargadoPor = session.user; c.cargadoEl = new Date().toISOString(); lista.push(c); }
      const ant = String(body.periodoAnterior || '');
      if (ant && ant !== periodo) {
        const ka = `${ruc}|${ant}`;
        const orig = (comprobantes.get(ka) || []).find((x) => x.id === c.id);
        if (orig) { c.cargadoPor = orig.cargadoPor; c.cargadoEl = orig.cargadoEl; c.modificadoPor = session.user; }
        const resto = (comprobantes.get(ka) || []).filter((x) => x.id !== c.id);
        if (resto.length) comprobantes.set(ka, resto); else comprobantes.delete(ka);
      }
      comprobantes.set(k, lista);
      cpMeta.set(k, { cliente: String(body.cliente || (cpMeta.get(k) || {}).cliente || ''), modificadoPor: session.user, modificadoEl: new Date().toISOString() });
      return { ok: true, comprobante: c, periodo, cantidad: lista.length };
    }
    // Lectura con IA simulada: devuelve un comprobante armado a partir del
    // nombre del archivo (para probar la pantalla de revisión sin la API).
    case 'lecturaDocumento': {
      const n = String(body.nombre || '').toLowerCase();
      if (n.includes('error')) return { ok: false, code: 'LECTURA_API_ERROR', error: 'No se pudo leer el documento (prueba).' };
      if (n.includes('vacio')) return { ok: true, documentos: [], nota: 'No parece un comprobante.' };
      const base = { cdc: '', condicion: 'contado', moneda: 'PYG', cambio: 0, gravado5: 0, exento: 0, iva5: 0, monto: 0, concepto: '', facturas: '', forma_pago: '', comprobante_asociado: '', observaciones: '' };
      const cliente = (body.contexto || '').match(/RUC (\d+)/);
      const rucCli = cliente ? cliente[1] : '80000000';
      if (n.includes('recibo')) {
        return { ok: true, nota: '', documentos: [{ ...base, clase: 'recibo', fecha: '2026-10-20', numero: '0000777', timbrado: '', emisor_ruc: '80012345-6', emisor_nombre: 'PROVEEDOR SA', receptor_ruc: rucCli, receptor_nombre: 'CLIENTE', gravado10: 0, iva10: 0, total: 300000, monto: 300000, concepto: 'Pago de alquiler', forma_pago: 'Transferencia', confianza: 'alta' }] };
      }
      const compra = n.includes('compra');
      return { ok: true, nota: '', documentos: [{
        ...base, clase: 'factura', fecha: '2026-10-12', numero: compra ? '001-002-0000456' : '001-001-0000999', timbrado: '16543210',
        emisor_ruc: compra ? '80012345-6' : rucCli, emisor_nombre: compra ? 'PROVEEDOR SA' : 'CLIENTE',
        receptor_ruc: compra ? rucCli : '2318278-4', receptor_nombre: compra ? 'CLIENTE' : 'BACCHETTA MATTEUCCI ALDO',
        gravado10: 1100000, iva10: 100000, total: 1100000, confianza: n.includes('borrosa') ? 'baja' : 'alta',
        observaciones: n.includes('borrosa') ? 'Número parcialmente ilegible' : '',
      }] };
    }
    // Lotes CDC (sólo lo que usa la pestaña XML / KuDE para la descarga directa).
    case 'cdcListarLotes':
      return { ok: true, lotes: [...cdcLotesSmoke].reverse().map((l) => ({ ...l, totalItems: l.cdcs.length, descargados: 0, cdcs: undefined })).concat([{ loteId: 'CDC-PRUEBA-0001', estado: 'en_cola', totalItems: 3, descargados: 0, creado: new Date().toISOString() }]) };
    case 'cdcCrearLote': {
      // Mismo contrato que AppsScript-CdcLotes.gs (idempotente por loteLocalId).
      const ya = cdcLotesSmoke.find((l) => l.localId === body.loteLocalId);
      if (ya) return { ok: true, duplicado: true, lote: { ...ya, cdcs: undefined } };
      const lote = {
        loteId: `CDC-SMOKE-${String(cdcLotesSmoke.length + 2).padStart(4, '0')}`,
        localId: String(body.loteLocalId || ''),
        creadoEn: new Date().toISOString(),
        fuente: body.fuente,
        estado: 'en_cola',
        total: (body.cdcs || []).length,
        nombre: String(body.nombre || '').trim().slice(0, 60),
        cdcs: body.cdcs || [],
      };
      cdcLotesSmoke.push(lote);
      return { ok: true, lote: { ...lote, cdcs: undefined } };
    }
    case 'cdcObtenerItems': {
      const lote = cdcLotesSmoke.find((l) => l.loteId === body.loteId);
      const cdcs = lote ? lote.cdcs : ['01800281163001001000123412024011511234567890', '01800281163001001000123512024011511234567891', '01800281163001001000123612024011511234567892'];
      const rev = (lote && lote.revision) || {};
      const xml = (lote && lote.xml) || {};
      return { ok: true, loteId: body.loteId, items: cdcs.map((cdc) => ({ cdc, estado: xml[cdc] ? 'descargado' : 'pendiente', tieneXml: !!xml[cdc], revision: rev[cdc] || '' })) };
    }
    case 'cdcGuardarRevision': {
      const lote = cdcLotesSmoke.find((l) => l.loteId === body.loteId);
      if (!lote) return { ok: false, code: 'CDC_REVISION_ERROR', error: 'No existe el lote indicado.' };
      lote.revision = { ...(lote.revision || {}) };
      let guardados = 0;
      for (const [cdc, estado] of Object.entries(body.cambios || {})) {
        if (!lote.cdcs.includes(cdc)) continue;
        if (estado) lote.revision[cdc] = estado; else delete lote.revision[cdc];
        guardados += 1;
      }
      return { ok: true, guardados };
    }
    case 'cdcSubirXml': {
      const lote = cdcLotesSmoke.find((l) => l.loteId === body.loteId);
      if (!lote || !lote.cdcs.includes(body.cdc)) return { ok: false, code: 'CDC_SUBIR_XML_ERROR', error: 'Ese CDC no pertenece al lote indicado.' };
      lote.xml = { ...(lote.xml || {}), [body.cdc]: String(body.contenido || '') };
      return { ok: true, loteId: lote.loteId, cdc: body.cdc, referencia: 'drive:smoke' };
    }
    case 'cdcObtenerXml': {
      const lote = cdcLotesSmoke.find((l) => l.loteId === body.loteId);
      const contenido = lote && lote.xml && lote.xml[body.cdc];
      if (!contenido) return { ok: false, code: 'CDC_OBTENER_XML_ERROR', error: 'Ese CDC todavía no tiene XML subido al sistema.' };
      return { ok: true, cdc: body.cdc, nombre: `${body.cdc}.xml`, contenido };
    }
    case 'comprobantesImportar': {
      // SIN_IMPORTAR=1 simula un Apps Script anterior al CAMBIO-18.
      if (process.env.SIN_IMPORTAR) return { ok: false, code: 'UNKNOWN_ACTION', error: `Acción desconocida: ${action}` };
      const ruc = String(body.ruc || '').replace(/\D/g, '');
      if (!ruc) return { ok: false, code: 'COMPROBANTES_DATOS', error: 'Elegí el cliente' };
      const clave = (x) => [x.op, x.tipo, x.numero, x.timbrado || '', String(x.ruc || '').replace(/\D/g, '')].join('|');
      let agregados = 0, repetidos = 0, invalidos = 0;
      const meses = {};
      for (const raw of body.comprobantes || []) {
        const c = { ...raw, id: `cp-${Math.random().toString(36).slice(2)}`, cargadoPor: session.user, cargadoEl: new Date().toISOString() };
        if (!/^\d{4}-\d{2}-\d{2}$/.test(c.fecha || '') || !(Number(c.g10) || Number(c.g5) || Number(c.ex))) { invalidos++; continue; }
        const k = `${ruc}|${c.fecha.slice(0, 7)}`;
        const lista = comprobantes.get(k) || [];
        if (lista.some((x) => clave(x) === clave(c))) { repetidos++; continue; }
        lista.push(c); comprobantes.set(k, lista); agregados++;
        meses[c.fecha.slice(0, 7)] = (meses[c.fecha.slice(0, 7)] || 0) + 1;
        cpMeta.set(k, { cliente: String(body.cliente || ''), modificadoPor: session.user, modificadoEl: new Date().toISOString() });
      }
      return { ok: true, agregados, repetidos, invalidos, meses: Object.entries(meses).map(([periodo, n]) => ({ periodo, agregados: n })) };
    }
    case 'comprobantesEliminar': {
      const ruc = String(body.ruc || '').replace(/\D/g, '');
      const k = `${ruc}|${body.periodo}`;
      const lista = comprobantes.get(k) || [];
      const resto = lista.filter((x) => x.id !== body.id);
      if (resto.length === lista.length) return { ok: false, code: 'COMPROBANTE_NO_EXISTE', error: 'No se encontró ese comprobante' };
      if (resto.length) comprobantes.set(k, resto); else comprobantes.delete(k);
      return { ok: true, cantidad: resto.length };
    }
    case 'librosListar': {
      const ruc = String(body.ruc || '').replace(/\D/g, '');
      return { ok: true, libros: libros.filter((l) => !ruc || l.ruc === ruc).map(({ datos: _datos, ...l }) => l) };
    }
    case 'librosLeer': {
      const l = libros.find((x) => x.id === body.id);
      return l ? { ok: true, libro: JSON.parse(JSON.stringify(l)) } : { ok: false, code: 'LIBRO_NO_EXISTE', error: 'No se encontró ese libro' };
    }
    case 'librosGuardar': {
      const tipo = String(body.tipo || '');
      if (!['compras', 'ventas'].includes(tipo)) return { ok: false, code: 'LIBRO_TIPO', error: 'Tipo de libro no válido' };
      const ruc = String(body.ruc || '').replace(/\D/g, '');
      if (!ruc) return { ok: false, code: 'LIBRO_CLIENTE', error: 'Elegí el cliente del libro' };
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(body.periodo || ''))) return { ok: false, code: 'LIBRO_PERIODO', error: 'Mes o año no válido' };
      if (!body.datos || !Array.isArray(body.datos.filas)) return { ok: false, code: 'LIBRO_VACIO', error: 'El libro no tiene comprobantes' };
      const i = libros.findIndex((l) => l.tipo === tipo && l.ruc === ruc && l.periodo === body.periodo);
      if (i >= 0 && body.reemplazar !== true) {
        const { datos: _datos, ...existente } = libros[i];
        return { ok: false, code: 'LIBRO_EXISTE', error: 'Ya hay un libro cargado para ese cliente y mes', existente };
      }
      const libro = {
        id: i >= 0 ? libros[i].id : `lb-${Math.random().toString(36).slice(2)}`,
        tipo, ruc, cliente: String(body.cliente || ''), periodo: body.periodo, archivo: String(body.archivo || ''),
        cantidad: body.datos.filas.length, totales: body.totales || {}, importadoPor: session.user,
        importadoEl: new Date().toISOString(), datos: { columnas: body.datos.columnas, filas: body.datos.filas, resumen: [] },
      };
      if (i >= 0) libros[i] = libro; else libros.push(libro);
      return { ok: true, id: libro.id, reemplazado: i >= 0 };
    }
    case 'librosEliminar': {
      if (!(session.role === 'ADMINISTRADOR' || session.role === 'SUPERUSUARIO')) return { ok: false, code: 'FORBIDDEN', error: 'Sólo un administrador puede eliminar libros' };
      const i = libros.findIndex((l) => l.id === body.id);
      if (i < 0) return { ok: false, code: 'LIBRO_NO_EXISTE', error: 'No se encontró ese libro' };
      libros.splice(i, 1);
      return { ok: true };
    }
    case 'sugerenciasCrear': {
      const tipo = String(body.tipo || '').toLowerCase();
      if (!['recomendacion', 'fallo', 'consejo', 'otro'].includes(tipo)) {
        return { ok: false, code: 'SUGERENCIA_TIPO', error: 'Elegí el tipo de sugerencia' };
      }
      const texto = String(body.texto || '').trim();
      if (texto.length < 3) return { ok: false, code: 'SUGERENCIA_VACIA', error: 'Escribí tu sugerencia' };
      if (texto.length > 1500) return { ok: false, code: 'SUGERENCIA_LARGA', error: 'La sugerencia es muy larga (máximo 1500 caracteres)' };
      const id = `sg-${Math.random().toString(36).slice(2)}`;
      sugerencias.push({
        id, creada: new Date().toISOString(), usuario: session.user, rol: session.role, tipo,
        seccion: String(body.seccion || '').slice(0, 60), texto, estado: 'nueva', revisadaPor: '', revisadaEl: '',
      });
      return { ok: true, id };
    }
    case 'sugerenciasListar': {
      const admin = session.role === 'ADMINISTRADOR' || session.role === 'SUPERUSUARIO';
      const lista = sugerencias.filter((x) => admin || sameName(x.usuario, session.user)).slice().reverse();
      return { ok: true, admin, sugerencias: lista, nuevas: admin ? lista.filter((x) => x.estado === 'nueva').length : 0 };
    }
    case 'sugerenciasEstado': {
      if (!(session.role === 'ADMINISTRADOR' || session.role === 'SUPERUSUARIO')) {
        return { ok: false, code: 'FORBIDDEN', error: 'Sólo un administrador puede cambiar el estado' };
      }
      if (!['nueva', 'vista', 'resuelta'].includes(body.estado)) return { ok: false, code: 'SUGERENCIA_ESTADO', error: 'Estado no válido' };
      const ids = new Set(Array.isArray(body.ids) ? body.ids : []);
      let cambiadas = 0;
      sugerencias.forEach((x) => {
        if (!ids.has(x.id) || x.estado === body.estado) return;
        if (body.estado === 'vista' && x.estado === 'resuelta') return;
        x.estado = body.estado;
        x.revisadaPor = body.estado === 'nueva' ? '' : session.user;
        x.revisadaEl = body.estado === 'nueva' ? '' : new Date().toISOString();
        cambiadas++;
      });
      return { ok: true, cambiadas };
    }
    case 'smokePinturas':
      return { ok: true, pinturas };
    case 'agenteEstado':
      return {
        ok: true,
        agente: { activo: process.env.AGENTE_ACTIVO !== '0', modelo: 'simulado', limiteDiario: 200, usadasHoy: agentePedidos.length },
        whaticket: { activo: process.env.WHATICKET_ACTIVO !== '0', grupo: process.env.WHATICKET_GRUPO !== '0' },
      };
    case 'agenteMensaje': {
      agentePedidos.push({ system: body.system, tools: body.tools, messages: body.messages });
      // Igual que la API real: si se devuelve un resultado de herramienta, el
      // pensamiento del turno anterior tiene que venir intacto.
      const penultimo = body.messages?.[body.messages.length - 2];
      if (penultimo?.role === 'assistant' && Array.isArray(penultimo.content) && penultimo.content.some((b) => b.type === 'tool_use') &&
          !penultimo.content.some((b) => b.type === 'thinking' && b.signature === 'firma-simulada')) {
        return { ok: false, code: 'AGENTE_API_ERROR', error: 'No se pudo consultar a la IA (thinking blocks must be passed back).' };
      }
      if (!Array.isArray(body.messages) || !body.messages.length) {
        return { ok: false, code: 'AGENTE_ERROR', error: 'Conversación inválida' };
      }
      const r = agenteSimulado(body.messages);
      return { ok: true, ...r, usage: { input_tokens: 100, output_tokens: 20 } };
    }
    case 'whaticketEnviar': {
      const destino = body.destino === 'grupo' ? 'grupo' : 'cliente';
      const numero = String(body.numero || '').replace(/\D/g, '');
      if (destino === 'cliente' && numero.length < 10) return { ok: false, code: 'WHATICKET_NUMERO', error: 'El número de WhatsApp del cliente no es válido.' };
      const clave = destino + (numero || 'grupo');
      const reciente = whaticketEnvios.find((e) => e.clave === clave && e.periodo === body.periodo && e.ruc === body.ruc && Date.now() - e.t < 90_000);
      if (reciente && !body.forzar) {
        return { ok: false, code: 'WHATICKET_DUPLICADO', error: 'Esta ficha se acaba de enviar a ese ' + (destino === 'grupo' ? 'grupo.' : 'número.') };
      }
      whaticketEnvios.push({ t: Date.now(), clave, destino, numero, periodo: body.periodo, ruc: body.ruc, texto: body.texto, imagenBytes: String(body.imagen || '').length, user: session.user });
      if (destino === 'cliente') {
        const chat = whaticketChats.get(numero) || { mensajes: [], ultimoRecibido: '' };
        chat.mensajes.push({ id: 'm' + Date.now(), texto: body.texto, deMi: true, tipo: 'image', mediaUrl: 'data:image/png;base64,' + String(body.imagen || ''), ack: 1, fecha: new Date().toISOString() });
        whaticketChats.set(numero, chat);
      }
      return { ok: true, enviado: true, destino, via: destino === 'grupo' ? 'grupo' : (whaticketChats.get(numero)?.ultimoRecibido ? 'chat' : 'nuevo') };
    }
    case 'whaticketChat': {
      const numero = String(body.numero || '').replace(/\D/g, '');
      const chat = whaticketChats.get(numero);
      if (!chat) return { ok: true, ticket: null, mensajes: [], hayMasAntes: false };
      const abierta = Boolean(chat.ultimoRecibido) && Date.now() - new Date(chat.ultimoRecibido).getTime() < 7 * 86400000;
      return { ok: true, ticket: { id: 't-' + numero, estado: 'open', nombre: chat.nombre || '', numero, foto: '', ventanaAbierta: abierta, ultimoRecibido: chat.ultimoRecibido }, mensajes: chat.mensajes.slice(-20), hayMasAntes: false, cursor: null };
    }
    case 'whaticketResponder': {
      const numero = String(body.numero || '').replace(/\D/g, '');
      const chat = whaticketChats.get(numero);
      if (!chat) return { ok: false, code: 'WHATICKET_SIN_CHAT', error: 'Este cliente todavía no tiene chat en Whaticket.' };
      chat.mensajes.push({ id: 'r' + Date.now(), texto: '*' + session.user + ':*\n' + body.texto, deMi: true, tipo: '', mediaUrl: '', ack: 1, fecha: new Date().toISOString() });
      return { ok: true };
    }
    // Sólo para pruebas: lo que recibió el asistente y lo que se envió por Whaticket.
    case 'smokeAgente':
      return { ok: true, pedidos: agentePedidos, envios: whaticketEnvios };
    // Sólo para pruebas: deja un aviso para un usuario sin pasar por la ficha.
    case 'smokeSembrarAviso': {
      const id = `av-${Math.random().toString(36).slice(2)}`;
      avisos.push({ leido: false, documentos: [], nota: '', vencimiento: '', ruc: '', de: session.user, ...body.aviso, id });
      return { ok: true, id };
    }
    default:
      return { ok: false, code: 'UNKNOWN_ACTION', error: `Acción desconocida: ${action}` };
  }
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) {
  http
    .createServer(async (req, res) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      if (req.method === 'OPTIONS') return res.end();
      let raw = '';
      for await (const chunk of req) raw += chunk;
      let body = {};
      try { body = JSON.parse(raw || '{}'); } catch { /* vacío */ }
      const out = await handle(body);
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(out));
    })
    .listen(PORT, '0.0.0.0', () => console.log(`Backend simulado en http://0.0.0.0:${PORT} (${ROWS} filas)`));
}
