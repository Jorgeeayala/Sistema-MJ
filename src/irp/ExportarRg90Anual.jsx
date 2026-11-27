import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, X } from 'lucide-react';
import { CLASES_IE } from './irpCore.js';
import { MAX_FILAS, aTexto, armarRg90Anual, nombreArchivoAnual, siguienteId, tieneIva, zipUnArchivo } from '../comprobantes/rg90.js';

const fechaCorta = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
function bajar(blob, nombre) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// Registro anual de comprobantes del IRP-RSP (obligación 956): ingresos y
// egresos del año y, si el cliente no tiene IVA, sus facturas imputadas a IRP.
export default function ExportarRg90Anual({ comprobantes, cliente, anio, onCerrar }) {
  const conIva = useMemo(() => tieneIva(comprobantes), [comprobantes]);
  const [incluirFacturas, setIncluirFacturas] = useState(!conIva);
  const r = useMemo(() => armarRg90Anual(comprobantes, { ruc: cliente.ruc, anio, incluirFacturas }), [comprobantes, cliente.ruc, anio, incluirFacturas]);
  const [bajados, setBajados] = useState([]);

  const descargar = () => {
    const nombres = [];
    for (let i = 0; i < r.ok.length; i += MAX_FILAS) {
      const nombre = nombreArchivoAnual(r.base, anio, siguienteId(r.base, String(anio)));
      bajar(zipUnArchivo(nombre + '.txt', aTexto(r.ok.slice(i, i + MAX_FILAS))), nombre + '.zip');
      nombres.push(nombre + '.zip');
    }
    setBajados(nombres);
  };

  return (
    <div className="lb-modal-fondo" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="lb-modal cp-modal cp-rg90" role="dialog" aria-modal="true" aria-labelledby="rg90a-titulo" onKeyDown={(e) => { if (e.key === 'Escape') onCerrar(); }}>
        <div className="lb-modal-head">
          <h2 id="rg90a-titulo">Registro anual para Marangatu · {anio}</h2>
          <button type="button" className="lb-icono" onClick={onCerrar} aria-label="Cerrar"><X size={18} /></button>
        </div>
        <div className="lb-modal-body">
          <p className="cp-rg90-intro">
            Registro anual de comprobantes del IRP-RSP (obligación 956) de <b>{cliente.nombre}</b>. En Marangatu: <b>Registro de comprobantes → Importar</b>, y elegí el .zip.
          </p>
          <label className="irp-check">
            <input type="checkbox" checked={incluirFacturas} onChange={(e) => setIncluirFacturas(e.target.checked)} />
            Incluir las facturas de venta y compra imputadas a IRP
          </label>
          <p className="cp-rg90-nota">
            {conIva
              ? 'Este cliente registra IVA: sus facturas ya van cada mes (con «IRP-RSP» marcado), así que normalmente no se incluyen de nuevo.'
              : 'Este cliente no registra IVA en el año: sus facturas imputadas a IRP van en este registro anual.'}
          </p>
          <div className="lb-resumen cp-rg90-resumen irp-rg90-resumen">
            <div className="lb-tarjeta"><span>Ingresos</span><strong>{r.ingresos}</strong><small>salarios y otros</small></div>
            <div className="lb-tarjeta"><span>Egresos</span><strong>{r.egresos}</strong><small>IPS, tarjetas, transferencias…</small></div>
            <div className="lb-tarjeta"><span>Facturas</span><strong>{r.ventas + r.compras}</strong><small>{incluirFacturas ? `${r.ventas} ventas · ${r.compras} compras` : `${r.facturasOmitidas} sin incluir`}</small></div>
            <div className={`lb-tarjeta ${r.conErrores.length ? 'is-alerta' : ''}`}><span>Para corregir</span><strong>{r.conErrores.length}</strong><small>quedan fuera</small></div>
          </div>

          {r.conErrores.length > 0 && (
            <div className="cp-rg90-errores">
              <h3><AlertTriangle size={16} aria-hidden="true" /> Corregí estos en Comprobantes antes de importar</h3>
              <ul>
                {r.conErrores.map(({ c, errores }) => (
                  <li key={c.id}>
                    <div>
                      <strong>{c.tipo === 'ie' ? (CLASES_IE[c.clase] || {}).t || 'Otro' : c.numero || 'Factura'}</strong> · {fechaCorta(c.fecha)} · {c.nombre || c.ruc || 'sin nombre'}
                      <ul>{errores.map((e) => <li key={e}>{e}</li>)}</ul>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {bajados.length > 0 && (
            <div className="cp-rg90-ok" role="status"><CheckCircle2 size={16} aria-hidden="true" /> Descargado: {bajados.join(', ')}.</div>
          )}
        </div>
        <div className="lb-modal-pie">
          <button type="button" className="rx-btn rx-btn-outline" onClick={onCerrar}>Cerrar</button>
          <button type="button" className="rx-btn rx-btn-primary cp-rg90-bajar" onClick={descargar} disabled={!r.ok.length || !r.base}>
            <Download size={15} aria-hidden="true" /> Descargar .zip ({r.ok.length})
          </button>
        </div>
      </div>
    </div>
  );
}
