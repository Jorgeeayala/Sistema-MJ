import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Pencil, X } from 'lucide-react';
import { MAX_FILAS, aTexto, armarRg90, nombreArchivo, siguienteId, zipUnArchivo } from './rg90.js';
import { descargarExcelSiga } from './sigaExcel.js';

const fechaCorta = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const perTexto = (p) => {
  const [a, m] = String(p).split('-');
  const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  return `${meses[Number(m) - 1] || m} ${a}`;
};

function bajar(blob, nombre) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// Ventana: revisa el mes y descarga el .zip para «Importar» en Marangatu
// (obligación 955 · Registro mensual de comprobantes).
export default function ExportarRg90({ lista, cliente, periodo, onCorregir, onCerrar }) {
  const r = useMemo(() => armarRg90(lista, { ruc: cliente.ruc, periodo }), [lista, cliente.ruc, periodo]);
  const [bajados, setBajados] = useState([]);

  const descargar = () => {
    const nombres = [];
    for (let i = 0; i < r.ok.length; i += MAX_FILAS) {
      const parte = r.ok.slice(i, i + MAX_FILAS);
      const nombre = nombreArchivo(r.base, periodo, siguienteId(r.base, periodo));
      bajar(zipUnArchivo(nombre + '.txt', aTexto(parte)), nombre + '.zip');
      nombres.push(nombre + '.zip');
    }
    setBajados(nombres);
  };

  const [siga, setSiga] = useState([]);
  const [errorSiga, setErrorSiga] = useState('');
  const descargarSiga = async (lado) => {
    setErrorSiga('');
    try {
      const { nombreArchivo: n } = await descargarExcelSiga(r, lado, { ruc: cliente.ruc, nombre: cliente.nombre, periodo });
      setSiga((prev) => [...prev.filter((x) => x !== n), n]);
    } catch (e) {
      setErrorSiga('No se pudo armar el Excel: ' + (e?.message || e));
    }
  };

  return (
    <div className="lb-modal-fondo" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="lb-modal cp-modal cp-rg90" role="dialog" aria-modal="true" aria-labelledby="rg90-titulo"
        onKeyDown={(e) => { if (e.key === 'Escape') onCerrar(); }}>
        <div className="lb-modal-head">
          <h2 id="rg90-titulo">Archivo para Marangatu · {perTexto(periodo)}</h2>
          <button type="button" className="lb-icono" onClick={onCerrar} aria-label="Cerrar"><X size={18} /></button>
        </div>
        <div className="lb-modal-body">
          <p className="cp-rg90-intro">
            Registro mensual de comprobantes (RG 90) de <b>{cliente.nombre}</b>. En Marangatu: <b>Registro de comprobantes → Importar</b>, y elegí el .zip.
          </p>
          <div className="lb-resumen cp-rg90-resumen">
            <div className="lb-tarjeta"><span>En Ventas</span><strong>{r.ventas}</strong><small>facturas emitidas y NC recibidas</small></div>
            <div className="lb-tarjeta"><span>En Compras</span><strong>{r.compras}</strong><small>facturas recibidas y NC emitidas</small></div>
            <div className={`lb-tarjeta ${r.conErrores.length ? 'is-alerta' : ''}`}><span>Para corregir</span><strong>{r.conErrores.length}</strong><small>quedan fuera del archivo</small></div>
          </div>
          {(r.recibos > 0 || r.fueraDeMes.length > 0 || r.ingresosEgresos > 0) && (
            <p className="cp-rg90-nota">
              {r.recibos > 0 && <>No van al archivo {r.recibos} recibo{r.recibos === 1 ? '' : 's'} de dinero (no se registran en la RG 90). </>}
              {r.ingresosEgresos > 0 && <>{r.ingresosEgresos} ingreso{r.ingresosEgresos === 1 ? '' : 's'} / egreso{r.ingresosEgresos === 1 ? '' : 's'} del IRP van en el registro anual, desde el apartado IRP. </>}
              {r.fueraDeMes.length > 0 && <>{r.fueraDeMes.length} comprobante{r.fueraDeMes.length === 1 ? ' tiene' : 's tienen'} fecha de otro mes y no se incluye{r.fueraDeMes.length === 1 ? '' : 'n'}.</>}
            </p>
          )}

          {r.conErrores.length > 0 && (
            <div className="cp-rg90-errores">
              <h3><AlertTriangle size={16} aria-hidden="true" /> Corregí estos antes de importar</h3>
              <ul>
                {r.conErrores.map(({ c, errores }) => (
                  <li key={c.id}>
                    <div>
                      <strong>{c.numero || 'Sin número'}</strong> · {fechaCorta(c.fecha)} · {c.nombre || c.ruc || 'sin nombre'}
                      <ul>{errores.map((e) => <li key={e}>{e}</li>)}</ul>
                    </div>
                    <button type="button" className="rx-btn rx-btn-outline cp-rg90-corregir" onClick={() => onCorregir(c)}>
                      <Pencil size={14} aria-hidden="true" /> Corregir
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {bajados.length > 0 && (
            <div className="cp-rg90-ok" role="status">
              <CheckCircle2 size={16} aria-hidden="true" /> Descargado: {bajados.join(', ')}. Cada descarga lleva un nombre nuevo, como pide Marangatu.
            </div>
          )}
          {r.ok.length > MAX_FILAS && <p className="cp-rg90-nota">Son más de {MAX_FILAS} comprobantes: se descargan {Math.ceil(r.ok.length / MAX_FILAS)} archivos.</p>}

          <div className="cp-rg90-siga">
            <h3>Excel para SIGA (Starsoft)</h3>
            <p className="cp-rg90-nota">
              El mismo formato que el «Detalle de comprobantes registrados» de Marangatu. En SIGA: <b>Importación Automática → Importar Compras (o Ventas) (Planilla Marangatú Doc. Electrónicos)</b>.
            </p>
            <div className="cp-rg90-siga-botones">
              <button type="button" className="rx-btn rx-btn-outline" onClick={() => descargarSiga('compras')} disabled={!r.compras || !r.base}>
                <Download size={15} aria-hidden="true" /> Compras ({r.compras})
              </button>
              <button type="button" className="rx-btn rx-btn-outline" onClick={() => descargarSiga('ventas')} disabled={!r.ventas || !r.base}>
                <Download size={15} aria-hidden="true" /> Ventas ({r.ventas})
              </button>
            </div>
            {siga.length > 0 && (
              <div className="cp-rg90-ok" role="status">
                <CheckCircle2 size={16} aria-hidden="true" /> Descargado: {siga.join(', ')}.
              </div>
            )}
            {errorSiga && <p className="cp-rg90-nota" role="alert">{errorSiga}</p>}
          </div>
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
