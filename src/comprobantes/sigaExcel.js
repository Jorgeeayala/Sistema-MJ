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
