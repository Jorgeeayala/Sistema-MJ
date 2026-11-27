// Excel para importar en Starsoft SIGA: el mismo «Detalle de comprobantes
// registrados» que se descarga de Marangatu (hoja «Datos», 28 columnas), que
// SIGA ya acepta en «Importar Compras/Ventas (Planilla Marangatú Doc.
// Electrónicos)». Así los comprobantes cargados en la app pasan a SIGA sin
// esperar a que estén registrados en Marangatu.
//
// Parte de lo que ya armó la RG 90 (armarRg90): las mismas validaciones y los
// mismos montos. Una diferencia con Marangatu: el RUC del informado va CON
// DV («80163033-9»). SIGA reconoce sin DV sólo los RUC de su padrón interno;
// los proveedores dados de alta a mano los busca por el RUC completo (probado
// en SIGA). Igual que en el archivo de Marangatu:
//  · RUC, timbrado, número y fechas van como texto; los montos, como números.
//  · Los gravados llevan el IVA incluido; el IVA es gravado/11 y gravado/21.
//  · Compras y ventas van en archivos separados, porque en SIGA se importan
//    por separado.

import { dvRuc } from './comprobantesCore.js';

export const COLUMNAS_SIGA = [
  'RUC del Informante',
  'Nombre o Razon Social del Informante',
  'RUC / Nº de Identificacion del Informado',
  'Tipo de Identificación del Informado',
  'Nombre o Razón Social del Informado',
  'Tipo de Registro',
  'Tipo de Comprobante',
  'Fecha de Emisión',
  'Periodo de Emisión',
  'Condicion de la Operacion',
  'Operación en Moneda Extranjera',
  'Timbrado del Comprobante',
  'Numero de Comprobante',
  'CDC',
  'Monto Gravado 10%',
  'IVA 10%',
  'Monto Gravado 5%',
  'IVA 5%',
  'Monto No Gravado / Exento ', // con el espacio final, como en Marangatu
  'Total Comprobante',
  'Imputa IVA',
  'Imputa IRE',
  'Imputa IRP',
  'No Imputar',
  'Numero de Comprobante Asociado',
  'Timbrado del Comprobante Asociado',
  'Fecha de Registro',
  'Origen de la Información',
];

// Tabla 3 (identificación) y Tabla 4 (comprobante) de la RG 90, con el texto
// que usa Marangatu en la descarga.
const TIPO_ID = {
  11: 'RUC',
  12: 'CEDULA DE IDENTIDAD',
  13: 'PASAPORTE',
  14: 'CEDULA DE EXTRANJERO',
  15: 'SIN NOMBRE',
  16: 'DIPLOMATICO',
  17: 'IDENTIFICACION TRIBUTARIA',
};
const TIPO_COMPROBANTE = {
  101: 'AUTOFACTURA',
  102: 'BOLETA DE TRANSPORTE',
  103: 'BOLETA DE VENTA',
  104: 'BOLETA RESIMPLE',
  105: 'BOLETOS DE LOTERIAS, JUEGOS DE AZAR',
  106: 'BOLETO O TICKET DE TRANSPORTE AEREO',
  107: 'DESPACHO DE IMPORTACION',
  108: 'ENTRADA A ESPECTACULOS PUBLICOS',
  109: 'FACTURA',
  110: 'NOTA DE CREDITO',
  111: 'NOTA DE DEBITO',
  112: 'TICKET MAQUINA REGISTRADORA',
};

const siNo = (v) => (v === 'S' ? 'SI' : 'NO');

// RUC con DV (tipo 11). Se toma el DV cargado; si no viene, se calcula.
function rucConDv(idTipo, idNumero, ruc) {
  if (idTipo !== 11) return String(idNumero);
  const m = String(ruc || '').trim().match(/-(\d)$/);
  return `${idNumero}-${m ? m[1] : dvRuc(idNumero)}`;
}

// «2026-11-03T…» o «2026-11-03» → «03/11/2026»; si no se entiende, hoy.
function fechaRegistro(cargadoEl, hoy) {
  const m = String(cargadoEl || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return [hoy.getDate(), hoy.getMonth() + 1].map((n) => String(n).padStart(2, '0')).join('/') + '/' + hoy.getFullYear();
}

function cdcDe(c) {
  const directo = String(c.cdc || '').replace(/\D/g, '');
  if (directo.length === 44) return directo;
  const m = String(c.nota || '').match(/CDC\s*(\d{44})/i);
  return m ? m[1] : '';
}

// Una fila de armarRg90 (ok[i] = { c, registro, campos }) → fila del Excel.
export function filaSiga({ c, registro, campos }, informante, hoy = new Date()) {
  const compra = registro === 2;
  const [, idTipo, idNumero, nombre, tipo, fecha, timbrado, numero, g10, g5, ex, total, cond, moneda, iva, ire, irp] = campos;
  const noImputa = compra ? campos[17] : 'N';
  const [asocNumero, asocTimbrado] = campos.slice(compra ? 18 : 17);
  const cdc = cdcDe(c);
  return [
    informante.ruc,
    informante.nombre,
    rucConDv(idTipo, idNumero, c.ruc),
    TIPO_ID[idTipo] || 'RUC',
    nombre,
    compra ? 'COMPRAS' : 'VENTAS',
    TIPO_COMPROBANTE[tipo] || 'FACTURA',
    fecha,
    fecha.slice(3), // dd/mm/aaaa → mm/aaaa
    cond === 2 ? 'CREDITO' : 'CONTADO',
    siNo(moneda),
    timbrado ? String(timbrado) : '',
    numero,
    cdc,
    g10,
    Math.round(g10 / 11),
    g5,
    Math.round(g5 / 21),
    ex,
    total,
    siNo(iva),
    siNo(ire),
    siNo(irp),
    siNo(noImputa),
    asocNumero || '',
    asocTimbrado ? String(asocTimbrado) : '',
    fechaRegistro(c.cargadoEl, hoy),
    cdc ? 'ELECTRONICO' : 'MANUAL',
  ];
}

// r = resultado de armarRg90; lado = 'compras' | 'ventas'.
export function filasSiga(r, lado, informante, hoy = new Date()) {
  const registro = lado === 'compras' ? 2 : 1;
  return r.ok.filter((x) => x.registro === registro).map((x) => filaSiga(x, informante, hoy));
}

const COLS_MONTO = [14, 15, 16, 17, 18, 19];

// Arma y descarga el .xlsx (hoja «Datos», como el de Marangatu).
export async function descargarExcelSiga(r, lado, { ruc, nombre, periodo }) {
  const XLSX = await import('xlsx');
  const informante = { ruc: String(ruc || '').replace(/-\d$/, '').replace(/\D/g, ''), nombre: String(nombre || '').trim().toUpperCase() };
  const filas = filasSiga(r, lado, informante);
  const ws = XLSX.utils.aoa_to_sheet([COLUMNAS_SIGA, ...filas]);
  for (let i = 0; i < filas.length; i += 1) {
    for (const col of COLS_MONTO) {
      const celda = ws[XLSX.utils.encode_cell({ r: i + 1, c: col })];
      if (celda) celda.z = '#,##0';
    }
  }
  ws['!cols'] = COLUMNAS_SIGA.map((t) => ({ wch: Math.max(10, Math.min(40, t.length)) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Datos');
  const [a, m] = String(periodo).split('-');
  const nombreArchivo = `DetalleComprobantesRegistrados_SIGA_${lado === 'compras' ? 'Compras' : 'Ventas'}_${informante.ruc}_${m}${a}.xlsx`;
  XLSX.writeFile(wb, nombreArchivo);
  return { nombreArchivo, filas: filas.length };
}

// ── Proveedores / clientes para dar de alta en SIGA ──────────────────────
// SIGA saca las cuentas contables de la ficha del proveedor (compras) o del
// cliente (ventas). Sin la cuenta del monto que trae la factura, la migración
// avisa «Existe Monto Gravadas 10% pero no existe Cuenta Contable» (y lo
// mismo con 5% y exenta). Esta lista dice, por RUC, qué cuentas necesita.

const informanteDe = (ruc, nombre) => ({
  ruc: String(ruc || '').replace(/-\d$/, '').replace(/\D/g, ''),
  nombre: String(nombre || '').trim().toUpperCase(),
});

// Una fila por RUC, con lo que suman sus comprobantes del archivo.
export function contrapartesSiga(r, lado) {
  const porRuc = new Map();
  for (const f of filasSiga(r, lado, { ruc: '', nombre: '' })) {
    const ruc = f[2];
    const p = porRuc.get(ruc) || {
      ruc, tipoId: f[3], nombre: f[4], cantidad: 0, g10: 0, g5: 0, ex: 0, credito: false, extranjera: false,
    };
    if (!p.nombre && f[4]) p.nombre = f[4];
    p.cantidad += 1;
    p.g10 += f[14];
    p.g5 += f[16];
    p.ex += f[18];
    if (f[9] === 'CREDITO') p.credito = true;
    if (f[10] === 'SI') p.extranjera = true;
    porRuc.set(ruc, p);
  }
  return [...porRuc.values()].sort((a, b) => b.cantidad - a.cantidad || a.nombre.localeCompare(b.nombre));
}

const SN = (b) => (b ? 'SI' : 'NO');

export const COLUMNAS_LISTA = [
  'RUC con DV', 'Razón social', 'Tipo de identificación', 'Comprobantes del mes',
  'Gravado 10%', 'Gravado 5%', 'Exento',
  'Necesita cuenta 10%', 'Necesita cuenta 5%', 'Necesita cuenta exento',
  'Tiene compras/ventas a crédito', 'Tiene moneda extranjera',
];

export const filaLista = (p) => [
  p.ruc, p.nombre, p.tipoId, p.cantidad, p.g10, p.g5, p.ex,
  SN(p.g10 > 0), SN(p.g5 > 0), SN(p.ex > 0), SN(p.credito), SN(p.extranjera),
];

export async function descargarListaSiga(r, lado, { ruc, nombre, periodo }) {
  const XLSX = await import('xlsx');
  const inf = informanteDe(ruc, nombre);
  const lista = contrapartesSiga(r, lado);
  const quien = lado === 'compras' ? 'Proveedores' : 'Clientes';
  const titulo = `${quien} para dar de alta en SIGA · ${inf.nombre} · ${String(periodo).split('-').reverse().join('/')}`;
  const ws = XLSX.utils.aoa_to_sheet([[titulo], [], COLUMNAS_LISTA, ...lista.map(filaLista)]);
  for (let i = 0; i < lista.length; i += 1) {
    for (const col of [4, 5, 6]) {
      const celda = ws[XLSX.utils.encode_cell({ r: i + 3, c: col })];
      if (celda) celda.z = '#,##0';
    }
  }
  ws['!cols'] = COLUMNAS_LISTA.map((t, i) => ({ wch: i === 1 ? 40 : Math.max(12, Math.min(24, t.length + 2)) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, quien);
  const [a, m] = String(periodo).split('-');
  const nombreArchivo = `${quien}_SIGA_${inf.ruc}_${m}${a}.xlsx`;
  XLSX.writeFile(wb, nombreArchivo);
  return { nombreArchivo, filas: lista.length };
}

// Código de empresa de SIGA (PrvEmp / CliEmp, hasta 8 caracteres).
export const empresaValida = (v) => /^[A-Z0-9_-]{1,8}$/.test(String(v || ''));
const sqlTexto = (v) => `N'${String(v ?? '').replace(/'/g, "''")}'`;

// Consulta de SÓLO LECTURA para SQL Server (SSMS, base SIGA): para cada RUC
// de la lista dice si existe en SIGA y qué cuentas le faltan. Busca el RUC
// con DV (como lo reconoce la migración) y también sin DV, para avisar si
// quedó cargado sin el dígito.
export function consultaSiga(r, lado, { empresa, nombre, periodo }) {
  if (!empresaValida(empresa)) throw new Error('El código de empresa de SIGA tiene que tener hasta 8 letras o números.');
  const lista = contrapartesSiga(r, lado);
  if (!lista.length) throw new Error('No hay comprobantes para revisar.');
  const compras = lado === 'compras';
  const t = compras
    ? { tabla: 'PROVEEDOR', id: 'PrvId', emp: 'PrvEmp', ruc: 'PrvRuc', nom: 'PrvNom', c10: 'PrvCtaGra10', c05: 'PrvCtaGra05', cex: 'PrvCtaExe', cml: 'PrvCtaMl', cme: 'PrvCtaMe', quien: 'proveedor', quienes: 'proveedores' }
    : { tabla: 'CLIENTE', id: 'CliId', emp: 'CliEmp', ruc: 'CliRuc', nom: 'CliNom', c10: 'CliCtaGra', c05: 'CliCtaGra05', cex: 'CliCtaExe', cml: 'CliCtaml', cme: 'CliCtaME', quien: 'cliente', quienes: 'clientes' };
  const vacia = (col) => `NULLIF(NULLIF(LTRIM(RTRIM(CAST(x.${col} AS varchar(60)))), ''), '0') IS NULL`;
  const valores = lista.map((p) => {
    const base = p.ruc.replace(/-\d$/, '');
    return `  (${sqlTexto(p.ruc)}, ${sqlTexto(base)}, ${sqlTexto(p.nombre)}, ${p.cantidad}, '${SN(p.g10 > 0)}', '${SN(p.g5 > 0)}', '${SN(p.ex > 0)}', '${SN(p.credito)}', '${SN(p.extranjera)}')`;
  }).join(',\n');
  const falta = (cond, col, texto) => `CASE WHEN ${cond} AND ${vacia(col)} THEN ' · falta cuenta ${texto}' ELSE '' END`;
  return `-- Control de ${t.quienes} para SIGA · empresa ${empresa} · ${String(nombre || '').replace(/[\r\n]+/g, ' ')} · ${periodo}
-- SÓLO LEE: no modifica nada. Ejecutar en SSMS sobre la base SIGA (F5).
USE SIGA;

SELECT l.ruc AS [RUC con DV], l.nombre AS [Razón social], l.comprobantes AS [Comprobantes],
  CASE
    WHEN x.${t.id} IS NULL THEN 'NO EXISTE: dar de alta (RUC con DV)'
    WHEN REPLACE(LTRIM(RTRIM(x.${t.ruc})), ' ', '') <> l.ruc THEN 'CARGADO SIN DV o distinto: corregir el RUC a ' + l.ruc
    ELSE 'OK'
  END
  + CASE WHEN x.${t.id} IS NULL THEN '' ELSE
      ${falta("l.n10 = 'SI'", t.c10, '10%')}
    + ${falta("l.n05 = 'SI'", t.c05, '5%')}
    + ${falta("l.nex = 'SI'", t.cex, 'exento')}
    + ${falta("l.cred = 'SI'", t.cml, `del ${t.quien} (crédito)`)}
    + ${falta("l.me = 'SI'", t.cme, 'en moneda extranjera')}
    END AS [Qué hacer en SIGA],
  x.${t.nom} AS [Nombre en SIGA], x.${t.c10} AS [Cuenta 10%], x.${t.c05} AS [Cuenta 5%], x.${t.cex} AS [Cuenta exento]
FROM (VALUES
${valores}
) AS l(ruc, base, nombre, comprobantes, n10, n05, nex, cred, me)
OUTER APPLY (
  SELECT TOP 1 * FROM ${t.tabla} p
  WHERE p.${t.emp} = '${empresa}'
    AND REPLACE(LTRIM(RTRIM(p.${t.ruc})), ' ', '') IN (l.ruc, l.base)
  ORDER BY CASE WHEN REPLACE(LTRIM(RTRIM(p.${t.ruc})), ' ', '') = l.ruc THEN 0 ELSE 1 END
) AS x
ORDER BY CASE WHEN x.${t.id} IS NULL THEN 0 ELSE 1 END, l.comprobantes DESC;
`;
}
