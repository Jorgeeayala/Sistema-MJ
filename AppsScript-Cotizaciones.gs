/**
 * MÓDULO COTIZACIONES - archivo aparte del backend de Control Clientes.
 *
 * Devuelve el tipo de cambio del dólar publicado por la DNIT para el DÍA
 * ANTERIOR a la fecha de un comprobante (compra y venta). Lo usa el
 * formulario de comprobantes cuando la factura es en dólares.
 *
 * De dónde sale: la DNIT publica una página por mes, «Tipos de cambios del
 * mes de <Mes> <Año>», con una fila por día (incluye sábados y domingos) y
 * las columnas Compra / Venta de DÓLAR, REAL, PESO ARG., YEN, EURO y LIBRA.
 * Las direcciones de esas páginas no siguen un patrón fijo (la DNIT reutiliza
 * páginas de otros meses), así que se reconoce cada mes por su TÍTULO.
 *
 * Caché: los meses cerrados se guardan para siempre en Script Properties; el
 * mes en curso, 3 horas en CacheService (la DNIT agrega un día por vez).
 *
 * Instalación en el proyecto de Apps Script:
 *   1. Archivo nuevo (+ > Secuencia de comandos) llamado "Cotizaciones" y
 *      pegar este contenido completo.
 *   2. No hace falta tocar Code.gs: la acción cotizacion* llega por
 *      handleAvisosAction (AppsScript-Avisos.gs, versión actualizada).
 *   3. Implementar > Administrar implementaciones > editar > Nueva versión.
 *   La primera vez pide permiso para «conectarse a un servicio externo»
 *   (UrlFetchApp): hay que aceptarlo.
 *
 * Usa funciones de Code.gs: jsonResponse y errorResponse.
 */

const COTIZ_BASE = 'https://www.dnit.gov.py/web/portal-institucional/softwares-y-sistemas';
const COTIZ_CONTENIDO = COTIZ_BASE + '/-/asset_publisher/aere/content/';
const COTIZ_MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];
const COTIZ_PROP = 'COTIZ_DNIT_';        // + 'AAAA-MM' (meses cerrados)
const COTIZ_SLUGS_PROP = 'COTIZ_DNIT_SLUGS'; // { 'AAAA-MM': slug }
const COTIZ_DIAS_ATRAS = 10;             // si no hay publicación para el día anterior

function handleCotizacionesAction(action, body) {
  if (action !== 'cotizacionDolar') return errorResponse('Acción desconocida: ' + action, 'COTIZ_ACCION');
  try {
    const fecha = String(body.fecha || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return errorResponse('Fecha inválida.', 'COTIZ_FECHA');
    const r = cotizacionDolarDiaAnterior_(fecha);
    if (!r) return jsonResponse({ ok: true, encontrado: false });
    return jsonResponse({ ok: true, encontrado: true, fecha: r.fecha, compra: r.compra, venta: r.venta, fuente: 'DNIT' });
  } catch (err) {
    return errorResponse('No se pudo leer la cotización de la DNIT: ' + (err && err.message ? err.message : err), 'COTIZ_ERROR');
  }
}

// Busca desde el día anterior hacia atrás hasta encontrar una publicación.
function cotizacionDolarDiaAnterior_(fechaIso) {
  const p = fechaIso.split('-').map(Number);
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  const meses = {};
  for (let i = 1; i <= COTIZ_DIAS_ATRAS; i++) {
    const x = new Date(d.getTime() - i * 86400000);
    const clave = x.getUTCFullYear() + '-' + ('0' + (x.getUTCMonth() + 1)).slice(-2);
    // El día justo anterior se pide fresco si la copia guardada no lo tiene
    // (la DNIT lo agrega durante el día).
    if (!(clave in meses)) meses[clave] = cotizMes_(clave, i === 1 ? x.getUTCDate() : 0);
    const tabla = meses[clave];
    const dia = tabla && tabla[String(x.getUTCDate())];
    if (dia && (dia[0] > 0 || dia[1] > 0)) {
      return { fecha: clave + '-' + ('0' + x.getUTCDate()).slice(-2), compra: dia[0], venta: dia[1] };
    }
  }
  return null;
}

// Tabla de un mes: { '1': [compra, venta], ... } o null si no se encontró.
function cotizMes_(clave, diaNecesario) {
  const props = PropertiesService.getScriptProperties();
  const guardado = props.getProperty(COTIZ_PROP + clave);
  if (guardado) return JSON.parse(guardado);
  const cache = CacheService.getScriptCache();
  const enCache = cache.get(COTIZ_PROP + clave);
  if (enCache) {
    const t = enCache === 'null' ? null : JSON.parse(enCache);
    if (t && (!diaNecesario || t[String(diaNecesario)])) return t;
  }

  const hallados = cotizBuscarMes_(clave);
  const tabla = hallados[clave] || null;
  // Todo lo que se leyó de paso también sirve (meses cerrados: para siempre).
  const ahora = new Date();
  const actual = ahora.getFullYear() + '-' + ('0' + (ahora.getMonth() + 1)).slice(-2);
  Object.keys(hallados).forEach(function (k) {
    if (k < actual) props.setProperty(COTIZ_PROP + k, JSON.stringify(hallados[k]));
  });
  if (!(clave < actual) || !tabla) cache.put(COTIZ_PROP + clave, tabla ? JSON.stringify(tabla) : 'null', tabla ? 3 * 3600 : 1800);
  return tabla;
}

// Lee páginas de la DNIT hasta dar con «… mes de <Mes> <Año>».
// Devuelve { 'AAAA-MM': tabla } con todos los meses que leyó.
function cotizBuscarMes_(clave) {
  const props = PropertiesService.getScriptProperties();
  const slugs = JSON.parse(props.getProperty(COTIZ_SLUGS_PROP) || '{}');
  const hallados = {};
  const leer = function (urls) {
    const pedidos = urls.map(function (u) { return { url: u, muteHttpExceptions: true, followRedirects: true }; });
    const resp = UrlFetchApp.fetchAll(pedidos);
    resp.forEach(function (r, i) {
      if (r.getResponseCode() !== 200) return;
      const html = r.getContentText();
      const mes = cotizMesDelTitulo_(html);
      if (!mes) return;
      const tabla = cotizParsearTabla_(html);
      if (!tabla) return;
      hallados[mes] = tabla;
      const slug = urls[i].indexOf(COTIZ_CONTENIDO) === 0 ? urls[i].slice(COTIZ_CONTENIDO.length).split('?')[0] : '';
      if (slug) slugs[mes] = slug;
    });
  };

  // 1) La dirección que ya se conocía para ese mes.
  if (slugs[clave]) leer([COTIZ_CONTENIDO + slugs[clave]]);
  // 2) El enlace del mes en curso que está en la portada de «Softwares y sistemas».
  if (!hallados[clave]) {
    const portada = UrlFetchApp.fetch(COTIZ_BASE, { muteHttpExceptions: true });
    if (portada.getResponseCode() === 200) {
      const enlaces = [];
      const re = /href="([^"]*\/content\/(tipos-de-cambio[^"?]*))[^"]*"/gi;
      let m;
      while ((m = re.exec(portada.getContentText()))) enlaces.push(COTIZ_CONTENIDO + m[2]);
      if (enlaces.length) leer(enlaces.filter(function (u, i, a) { return a.indexOf(u) === i; }));
    }
  }
  // 3) Todas las direcciones posibles de ese año (y del anterior si es a
  //    principio de año), con y sin «-1». Se reconoce el mes por el título.
  if (!hallados[clave]) {
    const anio = Number(clave.slice(0, 4));
    const mesN = Number(clave.slice(5, 7));
    const anios = mesN <= 3 ? [anio, anio - 1] : [anio];
    const urls = [];
    anios.forEach(function (a) {
      COTIZ_MESES.concat(['setiembre']).forEach(function (nm) {
        ['', '-1', '-2'].forEach(function (suf) { urls.push(COTIZ_CONTENIDO + 'tipos-de-cambios-del-mes-de-' + nm + '-' + a + suf); });
      });
    });
    for (let i = 0; i < urls.length && !hallados[clave]; i += 20) leer(urls.slice(i, i + 20));
  }
  props.setProperty(COTIZ_SLUGS_PROP, JSON.stringify(slugs));
  return hallados;
}

function cotizMesDelTitulo_(html) {
  const t = /<title>([^<]*)<\/title>/i.exec(html);
  if (!t) return '';
  const m = /mes de\s+([a-záéíóú]+)\s+(\d{4})/i.exec(t[1]);
  if (!m) return '';
  let nombre = m[1].toLowerCase();
  if (nombre === 'setiembre') nombre = 'septiembre';
  const i = COTIZ_MESES.indexOf(nombre);
  return i < 0 ? '' : m[2] + '-' + ('0' + (i + 1)).slice(-2);
}

// Filas «dd | dólar compra | dólar venta | …» → { 'd': [compra, venta] }.
function cotizParsearTabla_(html) {
  const tabla = /<table[\s\S]*?<\/table>/i.exec(html);
  if (!tabla) return null;
  const out = {};
  let n = 0;
  const filas = tabla[0].match(/<tr[\s\S]*?<\/tr>/gi) || [];
  filas.forEach(function (tr) {
    const celdas = (tr.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/gi) || []).map(function (c) {
      return c.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
    });
    if (celdas.length < 3 || !/^\d{1,2}$/.test(celdas[0])) return;
    const num = function (s) { const v = Number(String(s).replace(/\./g, '').replace(',', '.')); return isFinite(v) ? v : 0; };
    out[String(Number(celdas[0]))] = [num(celdas[1]), num(celdas[2])];
    n++;
  });
  return n ? out : null;
}

// Para probar desde el editor: Ejecutar > probarCotizacion.
function probarCotizacion() {
  const hoy = Utilities.formatDate(new Date(), 'America/Asuncion', 'yyyy-MM-dd');
  Logger.log(JSON.stringify(cotizacionDolarDiaAnterior_(hoy)));
}
