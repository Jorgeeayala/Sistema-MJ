import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2, ChevronDown, FileDown, Landmark, Plus, RefreshCw, Save, Trash2, Upload } from 'lucide-react';
import { api } from '../api';
import { useClientsData, useClientsMeta } from '../context/ClientsContext';
import { ClienteSelect } from '../comun/ClienteSelect';
import { clientesDeFilas, sinAcentos } from '../comun/clientes';
import MoneyInput from '../iva/MoneyInput';
import { fechaLarga } from '../iva/ivaCore.js';
import { getIvaConfig } from '../iva/ivaConfigCache';
import ExportarRg90Anual from './ExportarRg90Anual';
import { descargarPdfIrp } from './irpPdf.js';
import { CLASES_IE, MANUALES_515, vencimientoIrp, OPERACIONES_516, RUBROS_516, RUBROS_EGRESO, RUBROS_INGRESO, liquidar515, liquidar516, sumarAnio } from './irpCore.js';
import '../libros/libros.css';
import '../comprobantes/comprobantes.css';
import './irp.css';

const gs = (n) => Math.round(Number(n) || 0).toLocaleString('es-PY');
const ESTADOS = { pend: 'Pendiente', revision: 'En revisión', pres: 'Presentado' };
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const fechaCorta = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const docVacio = () => ({ estado: 'pend', rsp: {}, rgc: { ops: [], multa: 0 }, notas: '' });
let seq = 0;
const nuevoIdOp = () => 'op-' + Date.now().toString(36) + '-' + (++seq);

// Resultado corto para la lista: a pagar / a favor del 515 y del 516.
function resumenDe(l515, l516) {
  return {
    ingresos: l515[14] || 0,
    egresos: l515[26] || 0,
    rsp: { impuesto: l515.impuesto || 0, pagar: l515[51] || 0, favor: l515[44] || 0 },
    rgc: { impuesto: l516.c[130] || 0, pagar: l516.aPagar || 0 },
  };
}
const ahora = () => Date.now();
const diasHasta = (fecha) => {
  const hoy = new Date();
  const a = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return Math.round((fecha - a) / 86400000);
};

const textoResultado = (r) => {
  if (!r || (!r.rsp && !r.rgc)) return '';
  const partes = [];
  if (r.rsp && (r.rsp.pagar || r.rsp.favor || r.ingresos)) partes.push(r.rsp.pagar ? `515 a pagar ${gs(r.rsp.pagar)}` : r.rsp.favor ? `515 a favor ${gs(r.rsp.favor)}` : '515 sin saldo');
  if (r.rgc && r.rgc.pagar) partes.push(`516 a pagar ${gs(r.rgc.pagar)}`);
  return partes.join(' · ');
};

export default function IrpModule({ withDesktopSidebar = false }) {
  const { year, headers, nameKey, rucKey } = useClientsMeta();
  const { assignedRows } = useClientsData();
  const [anio, setAnio] = useState(() => Number(year) || new Date().getFullYear());
  const [lista, setLista] = useState({ cargado: false, error: '', docs: [], conIrp: {} });
  const [ruc, setRuc] = useState('');
  const [datos, setDatos] = useState({ clave: '', doc: null, comprobantes: [], error: '' });
  const [doc, setDoc] = useState(docVacio());
  const [sucio, setSucio] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [pestana, setPestana] = useState('515');
  const [verMeses, setVerMeses] = useState(false);
  const [buscar, setBuscar] = useState('');
  const [exportar, setExportar] = useState(false);
  const [config, setConfig] = useState(null);
  const [previo, setPrevio] = useState({ clave: '', l515: null, doc: null }); // IRP del año anterior
  useEffect(() => { let v = true; getIvaConfig().then((c) => { if (v) setConfig(c); }).catch(() => {}); return () => { v = false; }; }, []);

  const clientesMap = useMemo(() => clientesDeFilas(assignedRows, headers, nameKey, rucKey), [assignedRows, headers, nameKey, rucKey]);
  const clientes = useMemo(() => [...clientesMap.values()].sort((a, b) => a.nombre.localeCompare(b.nombre)), [clientesMap]);
  const cliente = ruc ? clientesMap.get(ruc) || { ruc, dv: '', nombre: (lista.docs.find((d) => d.ruc === ruc) || {}).cliente || ruc } : null;

  const cargarLista = useCallback(() => {
    api.irp.listar(anio)
      .then((r) => setLista({ cargado: true, error: '', ...r }))
      .catch((e) => setLista((s) => ({ ...s, cargado: true, error: e.message || 'No se pudo cargar el IRP.' })));
  }, [anio]);
  useEffect(() => { cargarLista(); }, [cargarLista]);

  const clave = ruc ? `${ruc}|${anio}` : '';
  const cargarCliente = useCallback(() => {
    if (!ruc) return;
    const k = `${ruc}|${anio}`;
    api.irp.leer(ruc, anio)
      .then((r) => {
        setDatos({ clave: k, doc: r.doc, comprobantes: r.comprobantes, error: '' });
        setDoc({ ...docVacio(), ...(r.doc || {}), rsp: { ...((r.doc && r.doc.rsp) || {}) }, rgc: { ops: [], multa: 0, ...((r.doc && r.doc.rgc) || {}) } });
        setSucio(false);
      })
      .catch((e) => setDatos({ clave: k, doc: null, comprobantes: [], error: e.message || 'No se pudo leer el IRP del cliente.' }));
  }, [ruc, anio]);
  useEffect(() => { cargarCliente(); }, [cargarCliente]);

  // IRP del año anterior: para ofrecer traer el saldo a favor (44 → 40) y la
  // pérdida arrastrable por inmueble (39 → 34).
  useEffect(() => {
    if (!ruc) return undefined;
    let vivo = true;
    const k = `${ruc}|${anio}`;
    api.irp.leer(ruc, anio - 1)
      .then((r) => {
        if (!vivo) return;
        const ant = r.doc ? liquidar515(sumarAnio(r.comprobantes).casillas, r.doc.rsp || {}) : null;
        setPrevio({ clave: k, l515: ant, doc: r.doc });
      })
      .catch(() => { if (vivo) setPrevio({ clave: k, l515: null, doc: null }); });
    return () => { vivo = false; };
  }, [ruc, anio]);

  const listo = datos.clave === clave && !!clave;
  const suma = useMemo(() => sumarAnio(listo ? datos.comprobantes : []), [listo, datos.comprobantes]);
  const l515 = useMemo(() => liquidar515(suma.casillas, doc.rsp), [suma, doc.rsp]);
  const l516 = useMemo(() => liquidar516(doc.rgc.ops, doc.rgc), [doc.rgc]);

  const venc = cliente ? vencimientoIrp(config, cliente.ruc, anio) : null;
  // Traspaso del año anterior: sólo si hay algo para traer y difiere.
  const ant = previo.clave === clave ? previo.l515 : null;
  const traer = ant && listo ? {
    c40: ant[44] || 0,
    c34: ant[39] || 0,
  } : null;
  const hayTraspaso = traer && ((traer.c40 && Number(doc.rsp.c40 || 0) !== traer.c40) || (traer.c34 && Number(doc.rsp.c34 || 0) !== traer.c34));
  const aplicarTraspaso = () => {
    setDoc((d) => ({ ...d, rsp: { ...d.rsp, ...(traer.c40 ? { c40: traer.c40 } : {}), ...(traer.c34 ? { c34: traer.c34 } : {}) } }));
    setSucio(true);
  };

  const mostrar = (t) => { setAviso(t); setTimeout(() => setAviso(''), 3500); };
  const setRsp = (campo, valor) => { setDoc((d) => ({ ...d, rsp: { ...d.rsp, [campo]: valor } })); setSucio(true); };
  const setRgc = (cambio) => { setDoc((d) => ({ ...d, rgc: { ...d.rgc, ...cambio } })); setSucio(true); };
  const setOp = (id, cambio) => setRgc({ ops: doc.rgc.ops.map((o) => (o.id === id ? { ...o, ...cambio } : o)) });

  const guardar = async () => {
    if (!cliente) return;
    setGuardando(true);
    try {
      const limpio = { ...doc, rgc: { ...doc.rgc, ops: doc.rgc.ops.filter((o) => Number(o.precio) > 0) }, actualizado: ahora() };
      await api.irp.guardar(cliente.ruc, anio, cliente.nombre, limpio, resumenDe(l515, l516));
      setSucio(false);
      mostrar('IRP guardado');
      cargarLista();
    } catch (e) {
      mostrar(e.message || 'No se pudo guardar.');
    } finally {
      setGuardando(false);
    }
  };

  // Lista del año: con IRP guardado o con comprobantes imputados a IRP.
  const filas = useMemo(() => {
    const m = new Map();
    lista.docs.forEach((d) => m.set(d.ruc, { ruc: d.ruc, nombre: (clientesMap.get(d.ruc) || {}).nombre || d.cliente || d.ruc, estado: d.estado, resumen: d.resumen, n: 0 }));
    Object.entries(lista.conIrp || {}).forEach(([r, n]) => {
      const x = m.get(r) || { ruc: r, nombre: (clientesMap.get(r) || {}).nombre || r, estado: '', resumen: null, n: 0 };
      x.n = n;
      m.set(r, x);
    });
    const q = sinAcentos(buscar.trim());
    return [...m.values()].filter((x) => !q || sinAcentos(x.nombre).includes(q) || x.ruc.includes(q)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [lista, clientesMap, buscar]);

  const anios = [anio - 1, anio, anio + 1].filter((v, i, a) => a.indexOf(v) === i);
  const casillaAuto = (k) => Math.round(suma.casillas[k] || 0);

  const fila = (letra, texto, cas, valor, extra) => (
    <tr key={cas}>
      <td className="irp-inc">{letra}</td>
      <td className="irp-txt">{texto}{extra}</td>
      <td className="irp-cas">{cas}</td>
      <td className="irp-val num">{gs(valor)}</td>
    </tr>
  );
  // Fila con lo del registro + un ajuste a mano.
  const filaAjuste = (letra, texto, cas, campo) => (
    <tr key={cas} className="irp-ajustable">
      <td className="irp-inc">{letra}</td>
      <td className="irp-txt">
        {texto}
        <span className="irp-detalle">Registro: Gs. {gs(casillaAuto(cas))} · Ajuste a mano:{' '}
          <MoneyInput id={`irp-${campo}`} className="irp-mini" value={doc.rsp[campo] || ''} onValue={(n) => setRsp(campo, n)} placeholder="0" />
        </span>
      </td>
      <td className="irp-cas">{cas}</td>
      <td className="irp-val num">{gs(l515[cas])}</td>
    </tr>
  );
  const filaManual = (letra, texto, cas, campo) => (
    <tr key={cas} className="irp-manual">
      <td className="irp-inc">{letra}</td>
      <td className="irp-txt">{texto}</td>
      <td className="irp-cas">{cas}</td>
      <td className="irp-val"><MoneyInput id={`irp-${campo}`} className="cp-monto" value={doc.rsp[campo] || ''} onValue={(n) => setRsp(campo, n)} placeholder="0" /></td>
    </tr>
  );

  return (
    <main className={`real-exec-screen lb-screen irp-screen ${withDesktopSidebar ? 'has-desktop-sidebar' : ''}`}>
      <header className="lb-head">
        <div>
          <span className="lb-eyebrow"><Landmark size={14} aria-hidden="true" /> IRP</span>
          <h1>Impuesto a la Renta Personal</h1>
          <p className="lb-sub">Liquidación anual por cliente: 515 (servicios personales) y 516 (ganancias de capital). Se arma con lo imputado a IRP-RSP en Comprobantes.</p>
        </div>
        <div className="irp-anio" role="radiogroup" aria-label="Ejercicio fiscal">
          {anios.map((a) => (
            <button key={a} type="button" role="radio" aria-checked={anio === a} className={anio === a ? 'is-on' : ''}
              onClick={() => { if (!sucio || window.confirm('Hay cambios sin guardar. ¿Cambiar de año igual?')) { setAnio(a); setSucio(false); } }}>{a}</button>
          ))}
        </div>
      </header>

      <section className="lb-panel irp-elegir">
        <div className="lb-campo">
          <label htmlFor="irp-cliente">Cliente</label>
          <ClienteSelect id="irp-cliente" clientes={clientes} valor={ruc}
            onChange={(r) => { if (!sucio || window.confirm('Hay cambios sin guardar. ¿Cambiar de cliente igual?')) { setRuc(r); setPestana('515'); setSucio(false); } }} />
        </div>
        <div className="irp-lista-cab">
          <strong>Con IRP en {anio}</strong>
          <input type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar…" aria-label="Buscar en la lista del IRP" />
          <button type="button" className="lb-icono" onClick={cargarLista} aria-label="Actualizar la lista"><RefreshCw size={16} /></button>
        </div>
        {!lista.cargado && <div className="lb-cargando"><RefreshCw size={16} className="animate-spin" aria-hidden="true" /> Cargando…</div>}
        {lista.error && <div className="lb-error" role="alert"><AlertTriangle size={16} aria-hidden="true" /> {lista.error}</div>}
        {lista.cargado && !lista.error && !filas.length && (
          <p className="lb-ayuda">Todavía no hay clientes con IRP en {anio}. Aparecen cuando se imputa algún comprobante a IRP-RSP o se guarda su IRP.</p>
        )}
        <ul className="irp-lista">
          {filas.map((x) => (
            <li key={x.ruc}>
              <button type="button" className={x.ruc === ruc ? 'is-on' : ''} onClick={() => { if (!sucio || window.confirm('Hay cambios sin guardar. ¿Cambiar de cliente igual?')) { setRuc(x.ruc); setSucio(false); } }}>
                <span className="irp-l-nom">{x.nombre}</span>
                <span className="irp-l-det">{x.n ? `${x.n} comprobante${x.n === 1 ? '' : 's'}` : 'Sin comprobantes'}{x.resumen ? ` · ${textoResultado(x.resumen)}` : ''}</span>
                {(() => { const v = vencimientoIrp(config, x.ruc, anio); return v ? <span className="irp-l-det">Vence {v.fecha.toLocaleDateString('es-PY', { day: '2-digit', month: '2-digit', year: 'numeric' })}</span> : null; })()}
                {x.estado && <span className={`irp-estado is-${x.estado}`}>{ESTADOS[x.estado] || x.estado}</span>}
              </button>
            </li>
          ))}
        </ul>
      </section>

      {cliente && (
        <section className="lb-panel irp-detalle-card">
          <div className="irp-cab">
            <div>
              <h2>{cliente.nombre}</h2>
              <span className="irp-ruc">RUC {cliente.ruc}{cliente.dv ? '-' + cliente.dv : ''} · Ejercicio {anio}</span>
              {venc && (
                <span className={`irp-venc ${doc.estado !== 'pres' && diasHasta(venc.fecha) < 0 ? 'is-vencido' : ''}`}>
                  <CalendarClock size={14} aria-hidden="true" /> Vence el {fechaLarga(venc.fecha)}{venc.inhabil ? ' (cae en día inhábil: pasa al siguiente hábil)' : ''}
                  {doc.estado !== 'pres' && (() => { const n = diasHasta(venc.fecha); return n < 0 ? ` · vencido hace ${-n} día${n === -1 ? '' : 's'}` : n <= 30 ? ` · faltan ${n} día${n === 1 ? '' : 's'}` : ''; })()}
                </span>
              )}
            </div>
            <div className="irp-acciones">
              <label className="irp-est-lbl" htmlFor="irp-estado">Estado</label>
              <select id="irp-estado" value={doc.estado} onChange={(e) => { setDoc((d) => ({ ...d, estado: e.target.value })); setSucio(true); }}>
                {Object.entries(ESTADOS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
              <button type="button" className="rx-btn rx-btn-outline" onClick={() => setExportar(true)} disabled={!listo} title="Registro anual de comprobantes (956) para importar en Marangatu">
                <Upload size={15} aria-hidden="true" /> Marangatu
              </button>
              <button type="button" className="rx-btn rx-btn-outline" onClick={() => descargarPdfIrp({ cliente, anio, l515, l516, doc, venc })} disabled={!listo} title="PDF del 515 y del 516">
                <FileDown size={15} aria-hidden="true" /> PDF
              </button>
              <button type="button" className="rx-btn rx-btn-primary irp-guardar" onClick={guardar} disabled={guardando || !listo || !sucio}>
                <Save size={15} aria-hidden="true" /> {guardando ? 'Guardando…' : sucio ? 'Guardar' : 'Guardado'}
              </button>
            </div>
          </div>
          {datos.error && <div className="lb-error" role="alert"><AlertTriangle size={16} aria-hidden="true" /> {datos.error}</div>}
          {!listo && !datos.error && <div className="lb-cargando"><RefreshCw size={16} className="animate-spin" aria-hidden="true" /> Leyendo los comprobantes del año…</div>}

          {listo && hayTraspaso && (
            <div className="irp-traspaso" role="status">
              <span>
                En el IRP {anio - 1} quedó {traer.c40 ? <>un <b>saldo a favor de Gs. {gs(traer.c40)}</b> (casilla 44)</> : null}
                {traer.c40 && traer.c34 ? ' y ' : ''}
                {traer.c34 ? <>una <b>pérdida arrastrable de Gs. {gs(traer.c34)}</b> (casilla 39)</> : null}.
                {' '}¿Pasarlo a este año (casillas {[traer.c40 ? '40' : '', traer.c34 ? '34' : ''].filter(Boolean).join(' y ')})?
              </span>
              <button type="button" className="rx-btn rx-btn-primary" onClick={aplicarTraspaso}>Traer</button>
            </div>
          )}
          {listo && (
            <>
              <div className="irp-resumen">
                <div className="lb-tarjeta"><span>Ingresos gravados</span><strong>{gs(l515[14])}</strong><small>casilla 14</small></div>
                <div className="lb-tarjeta"><span>Egresos deducidos</span><strong>{gs(l515[26])}</strong><small>casilla 26</small></div>
                <div className="lb-tarjeta"><span>Renta neta imponible</span><strong>{gs(l515[45])}</strong><small>casilla 45</small></div>
                <div className={`lb-tarjeta ${l515[51] ? 'is-alerta' : ''}`}>
                  <span>515 · {l515[51] ? 'A pagar' : l515[44] ? 'A favor' : 'Resultado'}</span>
                  <strong>{gs(l515[51] || l515[44])}</strong><small>{l515[51] ? 'casilla 51' : 'casilla 44'}</small>
                </div>
                <div className={`lb-tarjeta ${l516.aPagar ? 'is-alerta' : ''}`}><span>516 · A pagar</span><strong>{gs(l516.aPagar)}</strong><small>casilla 132</small></div>
              </div>

              <div className="cp-seg irp-tabs" role="tablist" aria-label="Formularios">
                {[['515', '515 · Servicios personales'], ['516', '516 · Ganancias de capital'], ['comp', `Comprobantes (${suma.usados.length})`]].map(([v, t]) => (
                  <button key={v} type="button" role="tab" aria-selected={pestana === v} className={pestana === v ? 'is-on' : ''} onClick={() => setPestana(v)}>{t}</button>
                ))}
              </div>

              {pestana === '515' && (
                <div className="irp-form" role="tabpanel">
                  <button type="button" className="irp-meses-btn" onClick={() => setVerMeses((v) => !v)} aria-expanded={verMeses}>
                    <ChevronDown size={15} aria-hidden="true" className={verMeses ? 'is-abierto' : ''} /> Mes a mes desde el registro
                  </button>
                  {verMeses && (
                    <div className="irp-meses">
                      <table>
                        <thead><tr><th>Mes</th><th className="num">Ingresos gravados</th><th className="num">Exonerados</th><th className="num">Egresos</th></tr></thead>
                        <tbody>
                          {MESES.map((m, i) => {
                            const x = suma.porMes[`${anio}-${String(i + 1).padStart(2, '0')}`] || {};
                            const ing = (x[12] || 0) + (x[13] || 0);
                            const exo = (x[10] || 0) + (x[11] || 0);
                            const egr = [15, 16, 17, 18, 19, 20, 21, 23].reduce((s, k) => s + (x[k] || 0), 0);
                            return <tr key={m}><td>{m}</td><td className="num">{ing ? gs(ing) : ''}</td><td className="num">{exo ? gs(exo) : ''}</td><td className="num">{egr ? gs(egr) : ''}</td></tr>;
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <table className="irp-tabla">
                    <tbody>
                      <tr className="irp-rubro"><td colSpan={4}>Rubro 1 · Ingresos por la prestación de servicios personales</td></tr>
                      {filaAjuste('a', 'Ingresos exonerados por servicios personales (I)', 10, 'ajuste10')}
                      {fila('a', 'Ingresos exonerados de hijos / tutela (I)', 11, l515[11])}
                      {filaAjuste('a', 'Ingresos gravados por servicios personales (II)', 12, 'ajuste12')}
                      {filaAjuste('b', 'Ingresos gravados de hijos o personas a cargo (II)', 13, 'ajuste13')}
                      {fila('c', 'TOTAL INGRESOS BRUTOS GRAVADOS', 14, l515[14])}

                      <tr className="irp-rubro"><td colSpan={4}>Rubro 2 · Egresos deducibles</td></tr>
                      {[15, 16, 17, 18, 19, 20, 21].map((k, i) => filaAjuste('abcdefg'[i], RUBROS_EGRESO[k], k, 'e' + k))}
                      {l515.excedente21 > 0 && (
                        <tr className="irp-nota"><td /><td colSpan={3}><AlertTriangle size={14} aria-hidden="true" /> Las donaciones superan el 5% de la renta bruta: se toman Gs. {gs(l515.tope21)} y quedan afuera Gs. {gs(l515.excedente21)}.</td></tr>
                      )}
                      {fila('h', 'EGRESOS DEDUCIDOS (suma de 15 a 21)', 22, l515[22])}
                      {filaAjuste('i', RUBROS_EGRESO[23], 23, 'e23')}
                      {fila('j', 'TOTAL DE EGRESOS DEDUCIBLES (22 + 23)', 24, l515[24])}

                      <tr className="irp-rubro"><td colSpan={4}>Rubro 3 · Resultado luego de las deducciones</td></tr>
                      {fila('a', 'Ingresos brutos gravados (casilla 14)', 25, l515[25])}
                      {fila('b', 'Menos: egresos deducidos (hasta los ingresos)', 26, l515[26])}
                      {fila('c', 'Resultado después de los egresos', 27, l515[27])}
                      {fila('d', 'Menos: inmueble para la vivienda (hasta la casilla 27)', 28, l515[28])}
                      {fila('e', 'SUBTOTAL RENTA NETA', 29, l515[29])}
                      {l515[23] > l515[27] && filaManual('', MANUALES_515.c102, 102, 'c102')}
                      {fila('f', 'Préstamos o remanentes usados para el inmueble', 30, l515[30])}
                      {fila('g', 'Saldo del inmueble no arrastrable', 31, l515[31])}
                      {fila('h', 'Pérdida por inmueble arrastrable al año siguiente', 32, l515[32])}

                      <tr className="irp-rubro"><td colSpan={4}>Rubro 4 · Pérdida arrastrable por inmueble</td></tr>
                      {fila('a', 'Pérdida del ejercicio (casilla 32)', 33, l515[33])}
                      {filaManual('b', MANUALES_515.c34, 34, 'c34')}
                      {fila('c', 'Acumulado', 35, l515[35])}
                      {filaManual('d', MANUALES_515.c36, 36, 'c36')}
                      {fila('e', 'Saldo compensable', 37, l515[37])}
                      {fila('f', 'Se compensa este año (hasta el 20% de la renta neta)', 38, l515[38])}
                      {fila('g', 'Saldo que pasa al año siguiente (casilla 34)', 39, l515[39])}

                      <tr className="irp-rubro"><td colSpan={4}>Rubro 5 · Determinación del impuesto</td></tr>
                      {fila('a', 'RENTA NETA IMPONIBLE (29 − 38)', 45, l515[45])}
                      {fila('b', 'Impuesto al 8% (hasta Gs. 50.000.000)', 46, l515[46])}
                      {fila('c', 'Impuesto al 9% (de 50.000.001 a 150.000.000)', 47, l515[47])}
                      {fila('d', 'Impuesto al 10% (más de 150.000.000)', 48, l515[48])}
                      {filaManual('e', MANUALES_515.c40, 40, 'c40')}
                      {filaManual('f', MANUALES_515.c41, 41, 'c41')}
                      {filaManual('g', MANUALES_515.c42, 42, 'c42')}
                      {filaManual('h', MANUALES_515.c49, 49, 'c49')}
                      {fila('i', 'Subtotal a favor del contribuyente (40 a 42)', 43, l515[43])}
                      {fila('i', 'Subtotal a favor del fisco (46 a 49)', 50, l515[50])}
                      <tr className={`irp-final ${l515[44] ? 'is-favor' : ''}`}><td className="irp-inc">j</td><td className="irp-txt">SALDO A FAVOR DEL CONTRIBUYENTE</td><td className="irp-cas">44</td><td className="irp-val num">{gs(l515[44])}</td></tr>
                      <tr className={`irp-final ${l515[51] ? 'is-pagar' : ''}`}><td className="irp-inc">k</td><td className="irp-txt">SALDO A INGRESAR A FAVOR DEL FISCO</td><td className="irp-cas">51</td><td className="irp-val num">{gs(l515[51])}</td></tr>
                    </tbody>
                  </table>
                </div>
              )}

              {pestana === '516' && (
                <div className="irp-form" role="tabpanel">
                  <p className="lb-ayuda">
                    Cargá cada operación con su precio <b>sin IVA</b> y, si hay comprobantes, el costo y los gastos. En ventas y alquileres se toma
                    {' '}<b>la menor</b> entre la renta real y la presunta (30% en ventas, 50% en alquileres). El impuesto es el 8%.
                  </p>
                  <div className="irp-ops">
                    {doc.rgc.ops.map((o) => {
                      const r = l516.filas.find((f) => f.op.id === o.id);
                      const def = OPERACIONES_516[o.tipo] || OPERACIONES_516.otros;
                      return (
                        <div key={o.id} className="irp-op">
                          <div className="lb-campo irp-op-tipo">
                            <label htmlFor={`op-t-${o.id}`}>Operación</label>
                            <select id={`op-t-${o.id}`} value={o.tipo} onChange={(e) => setOp(o.id, { tipo: e.target.value })}>
                              {Object.entries(OPERACIONES_516).map(([v, d]) => <option key={v} value={v}>{d.t}</option>)}
                            </select>
                          </div>
                          <div className="lb-campo irp-op-det">
                            <label htmlFor={`op-d-${o.id}`}>Detalle</label>
                            <input id={`op-d-${o.id}`} value={o.detalle || ''} maxLength={120} placeholder="Ej.: alquiler de casa en Lambaré" onChange={(e) => setOp(o.id, { detalle: e.target.value })} />
                          </div>
                          <div className="lb-campo">
                            <label htmlFor={`op-p-${o.id}`}>{def.rubro === 3 ? 'Importe del rescate' : def.rubro === 4 ? 'Monto percibido' : def.rubro === 2 ? 'Precio del alquiler (sin IVA)' : 'Precio de venta (sin IVA)'}</label>
                            <MoneyInput id={`op-p-${o.id}`} className="cp-monto" value={o.precio || ''} onValue={(n) => setOp(o.id, { precio: n })} placeholder="0" />
                          </div>
                          {def.rubro !== 4 && (
                            <div className="lb-campo">
                              <label htmlFor={`op-c-${o.id}`}>{def.rubro === 2 ? 'Gastos documentados' : def.rubro === 3 ? 'Costo de las acciones o cuotas' : 'Costo de compra y gastos'}</label>
                              <MoneyInput id={`op-c-${o.id}`} className="cp-monto" value={o.costo || ''} onValue={(n) => setOp(o.id, { costo: n })} placeholder="0" />
                            </div>
                          )}
                          <div className="irp-op-res">
                            {r ? (
                              <>
                                {r.presunta !== null && <small>Real {gs(r.real)} · Presunta {gs(r.presunta)}</small>}
                                <strong>Renta imponible {gs(r.imponible)}</strong>
                                <small>casilla {r.casilla}</small>
                              </>
                            ) : <small>Cargá el monto</small>}
                          </div>
                          <button type="button" className="lb-icono irp-op-borrar" onClick={() => setRgc({ ops: doc.rgc.ops.filter((x) => x.id !== o.id) })} aria-label="Quitar la operación"><Trash2 size={16} /></button>
                        </div>
                      );
                    })}
                  </div>
                  <button type="button" className="rx-btn rx-btn-outline irp-agregar" onClick={() => setRgc({ ops: [...doc.rgc.ops, { id: nuevoIdOp(), tipo: 'alquiler', detalle: '', precio: '', costo: '' }] })}>
                    <Plus size={15} aria-hidden="true" /> Agregar operación
                  </button>
                  <table className="irp-tabla">
                    <tbody>
                      {Object.entries(RUBROS_516).map(([k, d]) => (
                        <tr key={k}><td className="irp-inc">{k}</td><td className="irp-txt">Total renta neta imponible · {d.t}</td><td className="irp-cas">{d.total}</td><td className="irp-val num">{gs(l516.c[d.total])}</td></tr>
                      ))}
                      <tr className="irp-rubro"><td colSpan={4}>Rubro 5 · Determinación del impuesto</td></tr>
                      <tr><td className="irp-inc">a</td><td className="irp-txt">Total renta neta imponible (76 + 107 + 120 + 128)</td><td className="irp-cas">129</td><td className="irp-val num">{gs(l516.c[129])}</td></tr>
                      <tr><td className="irp-inc">b</td><td className="irp-txt">Impuesto al 8%</td><td className="irp-cas">130</td><td className="irp-val num">{gs(l516.c[130])}</td></tr>
                      <tr className="irp-manual"><td className="irp-inc">c</td><td className="irp-txt">Multa por presentar fuera de plazo</td><td className="irp-cas">131</td>
                        <td className="irp-val"><MoneyInput id="irp-multa516" className="cp-monto" value={doc.rgc.multa || ''} onValue={(n) => setRgc({ multa: n })} placeholder="0" /></td></tr>
                      <tr className={`irp-final ${l516.aPagar ? 'is-pagar' : ''}`}><td className="irp-inc">d</td><td className="irp-txt">SALDO A INGRESAR A FAVOR DEL FISCO</td><td className="irp-cas">132</td><td className="irp-val num">{gs(l516.c[132])}</td></tr>
                    </tbody>
                  </table>
                </div>
              )}

              {pestana === 'comp' && (
                <div className="irp-form" role="tabpanel">
                  {!suma.usados.length ? (
                    <p className="lb-ayuda">No hay comprobantes imputados a IRP-RSP en {anio}. En Comprobantes, marcá «IRP-RSP» y elegí la casilla del 515; para salarios, IPS, tarjetas o transferencias usá «Otro ingreso / egreso».</p>
                  ) : (
                    <div className="lb-tabla-wrap">
                      <table className="lb-tabla irp-comp">
                        <thead><tr><th>Fecha</th><th>Comprobante</th><th>Quién</th><th className="num">Total</th><th>Casilla</th><th className="num">Al IRP</th></tr></thead>
                        <tbody>
                          {suma.usados.map(({ c, aportes }) => (
                            <tr key={c.id}>
                              <td>{fechaCorta(c.fecha)}</td>
                              <td>{c.tipo === 'ie' ? (CLASES_IE[c.clase] || {}).t || 'Otro' : `${c.op === 'compra' ? 'Compra' : 'Venta'} · ${c.tipo === 'nc' ? 'NC' : 'Factura'}`}<small className="cp-mono"> {c.numero}</small></td>
                              <td>{c.nombre || c.ruc || '—'}</td>
                              <td className="num">{gs(c.tipo === 'ie' ? Number(c.monto) * (c.moneda === 'USD' ? Number(c.cambio) || 0 : 1) : (Number(c.g10) || 0) + (Number(c.g5) || 0) + (Number(c.ex) || 0))}</td>
                              <td>{aportes.map((a) => <span key={a.casilla} className="cp-tag is-irp" title={RUBROS_INGRESO[a.casilla] || RUBROS_EGRESO[a.casilla] || ''}>{a.casilla}</span>)}</td>
                              <td className="num">{aportes.map((a) => gs(a.monto)).join(' + ')}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {sucio && <div className="irp-sucio" role="status"><AlertTriangle size={14} aria-hidden="true" /> Hay cambios sin guardar.</div>}
              {!sucio && datos.doc && <div className="irp-ok" role="status"><CheckCircle2 size={14} aria-hidden="true" /> Guardado.</div>}
            </>
          )}
        </section>
      )}
      {exportar && cliente && listo && (
        <ExportarRg90Anual comprobantes={datos.comprobantes} cliente={cliente} anio={anio} onCerrar={() => setExportar(false)} />
      )}
      {aviso && <div className="lb-toast" role="status">{aviso}</div>}
    </main>
  );
}
