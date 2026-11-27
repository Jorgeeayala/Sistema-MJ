// PDF del IRP de un cliente y año: el 515 casilla por casilla y, si hay
// operaciones, el 516. Para mandar al cliente o archivar (no se presenta).
import { loadJsPDF, pdfSafe } from '../iva/ivaCore.js';
import { OPERACIONES_516, RUBROS_516 } from './irpCore.js';

const gs = (n) => Math.round(Number(n) || 0).toLocaleString('es-PY');

const FILAS_515 = [
  ['t', 'Rubro 1 - Ingresos por la prestación de servicios personales'],
  [10, 'Ingresos exonerados por servicios personales'],
  [11, 'Ingresos exonerados de hijos o personas a cargo'],
  [12, 'Ingresos gravados por servicios personales'],
  [13, 'Ingresos gravados de hijos o personas a cargo'],
  [14, 'TOTAL INGRESOS BRUTOS GRAVADOS', true],
  ['t', 'Rubro 2 - Egresos deducibles'],
  [15, 'Relacionados con la actividad gravada'],
  [16, 'Personales y de familiares a cargo, en el país'],
  [17, 'Salud o educación en el exterior'],
  [18, 'Autovehículo (uno cada 3 años)'],
  [19, 'Aporte patronal a IPS'],
  [20, 'Aporte a seguridad social privada'],
  [21, 'Cuotas, aportes, diezmos y donaciones (hasta el 5%)'],
  [22, 'EGRESOS DEDUCIDOS (15 a 21)', true],
  [23, 'Inmueble para la vivienda, al contado (uno cada 5 años)'],
  [24, 'TOTAL DE EGRESOS DEDUCIBLES (22 + 23)', true],
  ['t', 'Rubro 3 - Resultado luego de las deducciones'],
  [25, 'Ingresos brutos gravados'],
  [26, 'Menos: egresos deducidos (hasta los ingresos)'],
  [27, 'Resultado después de los egresos'],
  [28, 'Menos: inmueble para la vivienda'],
  [29, 'SUBTOTAL RENTA NETA', true],
  [30, 'Préstamos o remanentes usados para el inmueble'],
  [31, 'Saldo del inmueble no arrastrable'],
  [32, 'Pérdida por inmueble arrastrable al año siguiente'],
  ['t', 'Rubro 4 - Pérdida arrastrable por inmueble'],
  [33, 'Pérdida del ejercicio'],
  [34, 'Pérdida arrastrable del ejercicio anterior'],
  [35, 'Acumulado'],
  [36, 'Menos: pérdida que supera los 5 años'],
  [37, 'Saldo compensable'],
  [38, 'Se compensa este año (hasta el 20% de la renta neta)'],
  [39, 'Saldo que pasa al año siguiente'],
  ['t', 'Rubro 5 - Determinación del impuesto'],
  [45, 'RENTA NETA IMPONIBLE', true],
  [46, 'Impuesto al 8% (hasta Gs. 50.000.000)'],
  [47, 'Impuesto al 9% (de 50.000.001 a 150.000.000)'],
  [48, 'Impuesto al 10% (más de 150.000.000)'],
  [40, 'Saldo a favor del ejercicio anterior'],
  [41, 'Retenciones computables'],
  [42, 'Percepciones computables'],
  [49, 'Multa por presentar fuera de plazo'],
  [43, 'Subtotal a favor del contribuyente (40 a 42)'],
  [50, 'Subtotal a favor del fisco (46 a 49)'],
  [44, 'SALDO A FAVOR DEL CONTRIBUYENTE', true],
  [51, 'SALDO A INGRESAR A FAVOR DEL FISCO', true],
];

export async function descargarPdfIrp({ cliente, anio, l515, l516, doc: datos, venc }) {
  const JsPDF = await loadJsPDF();
  const doc = new JsPDF({ unit: 'mm', format: 'a4' });
  const W = 210;
  const M = 14;
  let y = 16;
  const salto = (alto = 6) => { if (y + alto > 285) { doc.addPage(); y = 16; } };
  const cabecera = (titulo) => {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(20, 33, 58);
    doc.text(pdfSafe(titulo), M, y); y += 6;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(70, 84, 100);
    doc.text(pdfSafe(`${cliente.nombre} · RUC ${cliente.ruc}${cliente.dv ? '-' + cliente.dv : ''} · Ejercicio fiscal ${anio}`), M, y); y += 5;
    if (venc) { doc.text(pdfSafe(`Vencimiento: ${venc.fecha.toLocaleDateString('es-PY')} · Estado: ${{ pend: 'Pendiente', revision: 'En revisión', pres: 'Presentado' }[datos.estado] || 'Pendiente'}`), M, y); y += 5; }
    y += 2;
  };
  const fila = (cas, texto, monto, fuerte) => {
    salto();
    doc.setFont('helvetica', fuerte ? 'bold' : 'normal'); doc.setFontSize(9); doc.setTextColor(20, 33, 58);
    doc.text(String(cas), M + 2, y);
    doc.text(doc.splitTextToSize(pdfSafe(texto), 130)[0], M + 14, y);
    doc.text(gs(monto), W - M - 2, y, { align: 'right' });
    y += 1.8; doc.setDrawColor(230, 234, 238); doc.line(M, y, W - M, y); y += 4;
  };
  const titulo = (t) => {
    salto(10); y += 1;
    doc.setFillColor(238, 242, 246); doc.rect(M, y - 4, W - 2 * M, 6, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(60, 72, 88);
    doc.text(pdfSafe(t.toUpperCase()), M + 2, y); y += 6;
  };

  cabecera('Formulario 515 - IRP Servicios personales');
  FILAS_515.forEach(([cas, texto, fuerte]) => (cas === 't' ? titulo(texto) : fila(cas, texto, l515[cas], fuerte)));
  y += 4; salto(14);
  const pagar = l515[51];
  doc.setFillColor(...(pagar ? [253, 236, 234] : [230, 244, 238])); doc.rect(M, y, W - 2 * M, 12, 'F');
  doc.setTextColor(...(pagar ? [180, 35, 24] : [14, 107, 79])); doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  doc.text(pagar ? 'Saldo a pagar (casilla 51)' : 'Saldo a favor (casilla 44)', M + 4, y + 7.5);
  doc.text('Gs. ' + gs(pagar || l515[44]), W - M - 4, y + 7.5, { align: 'right' });
  y += 18;

  if (l516 && l516.filas.length) {
    doc.addPage(); y = 16;
    cabecera('Formulario 516 - IRP Rentas y ganancias de capital');
    titulo('Operaciones');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(90, 104, 120);
    doc.text('Operación', M + 2, y); doc.text('Precio', 120, y, { align: 'right' }); doc.text('Costo', 145, y, { align: 'right' });
    doc.text('Imponible', W - M - 14, y, { align: 'right' }); doc.text('Cas.', W - M - 2, y, { align: 'right' }); y += 5;
    l516.filas.forEach((f) => {
      salto();
      const def = OPERACIONES_516[f.op.tipo] || OPERACIONES_516.otros;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(20, 33, 58);
      doc.text(doc.splitTextToSize(pdfSafe(def.t + (f.op.detalle ? ' - ' + f.op.detalle : '')), 88)[0], M + 2, y);
      doc.text(gs(f.precio), 120, y, { align: 'right' }); doc.text(gs(f.costo), 145, y, { align: 'right' });
      doc.text(gs(f.imponible), W - M - 14, y, { align: 'right' }); doc.text(String(f.casilla), W - M - 2, y, { align: 'right' });
      y += 1.8; doc.setDrawColor(230, 234, 238); doc.line(M, y, W - M, y); y += 4;
    });
    titulo('Liquidación');
    Object.values(RUBROS_516).forEach((r) => fila(r.total, 'Total renta neta imponible - ' + r.t, l516.c[r.total]));
    fila(129, 'TOTAL RENTA NETA IMPONIBLE', l516.c[129], true);
    fila(130, 'Impuesto al 8%', l516.c[130]);
    fila(131, 'Multa por presentar fuera de plazo', l516.c[131]);
    fila(132, 'SALDO A INGRESAR A FAVOR DEL FISCO', l516.c[132], true);
  }

  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(120, 130, 140);
    doc.text(pdfSafe(`Liquidación de control preparada por el estudio. No reemplaza la declaración presentada en Marangatu. Página ${i} de ${paginas}.`), M, 292);
  }
  doc.save(pdfSafe(`IRP_${anio}_${cliente.nombre}`).replace(/[^\w-]+/g, '_') + '.pdf');
}
