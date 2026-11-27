import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { gs } from '../iva/ivaCore.js';
import FechaInput from '../comun/FechaInput';
import { manejarEnter, moverFoco } from '../comun/navegacionEnter';
import MoneyInput from '../iva/MoneyInput';
import {
  CONDICIONES, EMISORES, FORMAS_PAGO, IMPUESTOS, MONEDAS, OPERACIONES, TIPOS,
  DEDUCIBLES, calcular, formatearNumero, mascaraNumero, numeroValido, montoEnLetras, periodoDe, reciboEmitido, repartirTotal, revisar,
} from './comprobantesCore.js';
import { baseRuc, consultarRuc, recordarContribuyente } from './padronRuc.js';
import NombrePadron from './NombrePadron';
import { CLASES_IE, RUBROS_EGRESO, RUBROS_INGRESO, RUBRO_EGRESO_DEFECTO, RUBRO_INGRESO_DEFECTO, clasesPara } from '../irp/irpCore.js';
import { cotizacionDolar, tasaPara } from './cotizacionDnit.js';

const fechaTexto = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const gsDec = (n) => Number(n || 0).toLocaleString('es-PY', { maximumFractionDigits: 2 });

const perTexto = (p) => {
  const [a, m] = String(p || '').split('-').map(Number);
  if (!a || !m) return p;
  const n = new Date(a, m - 1, 1).toLocaleDateString('es-PY', { month: 'long' });
  return n[0].toUpperCase() + n.slice(1) + ' ' + a;
};

// Alta y edición de un comprobante. `contrapartes` = [{ ruc, nombre }] ya
// usados por el cliente, para completar el nombre al escribir el RUC.
// `cliente` = { nombre, ruc, dv } del registro; `estudio` = { nombre, ruc, ... }
// (para los recibos de honorarios). onGuardar(comprobante, otro, conPdf).
// soloRevisar: se usa para corregir algo leído antes de guardarlo (no guarda).
export default function FormComprobante({ inicial, periodoActual, lista, contrapartes, cliente, estudio, guardando, error, onGuardar, onCerrar, soloRevisar = false }) {
  const [c, setC] = useState(inicial);
  const [intentado, setIntentado] = useState(false);
  const primero = useRef(null);
  const editando = !!inicial.id;

  useEffect(() => { if (primero.current) primero.current.focus(); }, []);
  // El padre cambia la `key` para cada comprobante nuevo (se monta de cero).

  const set = (cambio) => setC((x) => ({ ...x, ...cambio }));
  const k = useMemo(() => calcular(c), [c]);
  const recibo = c.tipo === 'recibo';
  const ie = c.tipo === 'ie';
  const claseIe = CLASES_IE[Number(c.clase)] || null;
  const { errores, avisos } = useMemo(() => revisar({ ...c, numero: recibo ? c.numero : formatearNumero(c.numero) }, lista, { sinDv: true }), [c, lista, recibo]);
  const otroMes = c.fecha && periodoDe(c.fecha) !== periodoActual;
  const venta = c.op === 'venta';
  const quien = venta ? 'Cliente' : 'Proveedor';
  const agroVisible = Number(c.g5) > 0 && (venta ? c.tipo === 'factura' || c.tipo === 'nc' : c.tipo === 'nc');

  // --- Crédito fiscal deducible (compras) ----------------------------------
  // Se recuerda por proveedor: si el súper se cargó al 30%, la próxima
  // factura de ese RUC viene al 30%. Elegirlo a mano manda.
  const deducibleManualRef = useRef(editando);
  const deducibleRecordado = (base) => {
    const x = (contrapartes || []).find((p) => baseRuc(p.ruc) === base && p.deducible);
    return x ? Number(x.deducible) || 100 : 100;
  };
  const conDeducible = (x, base) => (deducibleManualRef.current || x.op !== 'compra' || x.tipo === 'recibo'
    ? x
    : { ...x, deducible: deducibleRecordado(base) });
  // Al 30% o 50% el comprobante cuenta sólo para el IVA: se imputa sólo a
  // IVA (estos clientes no tienen IRE ni IRP). Se puede cambiar a mano.
  const elegirDeducible = (n) => {
    deducibleManualRef.current = true;
    set(n < 100 ? { deducible: n, imputa: { iva: true, ire: false, irp: false } } : { deducible: n });
  };

  // El RUC (con DV) y el nombre salen sólo del padrón de TuRuc: la app no
  // calcula nada por su cuenta.
  const alRuc = (v) => set({ ruc: v.toUpperCase().replace(/\s+/g, '') });

  // --- Padrón de RUC (TuRuc) ---------------------------------------------
  // Cada vez que cambia el RUC: se borra el nombre que se había completado
  // con el RUC anterior, se consulta TuRuc y se ponen el RUC con su DV y la
  // razón social que devuelve. Al abrir un comprobante guardado no se
  // consulta (no se pisa lo guardado) hasta que se cambie el RUC.
  const [padron, setPadron] = useState(null); // { base, estado: 'buscando'|'ok'|'no'|'error', dato }
  const aplicadoRef = useRef(baseRuc(inicial.ruc));
  const autoNombreRef = useRef('');
  const sinPadron = recibo && c.emisor === 'estudio'; // es el propio cliente
  const baseActual = sinPadron ? '' : baseRuc(c.ruc);

  useEffect(() => {
    const base = baseActual;
    if (base === aplicadoRef.current) return undefined;
    aplicadoRef.current = base;
    // Nombre del RUC anterior (completado solo): afuera ya.
    const previo = autoNombreRef.current;
    autoNombreRef.current = '';
    if (previo) setC((x) => (x.nombre === previo ? { ...x, nombre: '' } : x));
    if (!base) { setPadron(null); return undefined; }
    setPadron({ base, estado: 'buscando' });
    let vivo = true;
    const t = setTimeout(async () => {
      setC((x) => (baseRuc(x.ruc) !== base ? x : conDeducible(x, base)));
      const dato = await consultarRuc(base);
      if (!vivo) return;
      if (dato === undefined) { setPadron({ base, estado: 'error' }); return; }
      if (dato === null) { setPadron({ base, estado: 'no' }); return; }
      setPadron({ base, estado: 'ok', dato });
      autoNombreRef.current = dato.razonSocial;
      setC((x) => (baseRuc(x.ruc) !== base ? x : { ...x, ruc: dato.ruc || x.ruc, nombre: dato.razonSocial || x.nombre }));
    }, 300);
    return () => {
      vivo = false;
      clearTimeout(t);
      // Se cortó antes de responder (se siguió escribiendo): se vuelve a pedir.
      if (aplicadoRef.current === base) aplicadoRef.current = '__pendiente__';
    };
  }, [baseActual]); // eslint-disable-line react-hooks/exhaustive-deps

  // Nombre elegido en la lista de TuRuc: actualiza también el RUC (con DV).
  const alElegirNombre = (dato) => {
    const base = baseRuc(dato.ruc);
    recordarContribuyente(dato);
    aplicadoRef.current = base; // ya está consultado: no se vuelve a pedir
    autoNombreRef.current = dato.razonSocial;
    setPadron({ base, estado: 'ok', dato });
    setC((x) => conDeducible({ ...x, nombre: dato.razonSocial, ruc: dato.ruc }, base));
  };

  const estadoPadron = padron && padron.base === baseActual ? (
    <small className={`cp-padron is-${padron.estado}`} role="status">
      {padron.estado === 'buscando' && 'Buscando en el padrón…'}
      {padron.estado === 'ok' && (
        <>✓ {padron.dato.razonSocial}{padron.dato.estado && padron.dato.estado !== 'ACTIVO' ? <b> · {padron.dato.estado}</b> : ''}</>
      )}
      {padron.estado === 'no' && 'No figura en el padrón de TuRuc: revisá el número o cargá el nombre a mano.'}
      {padron.estado === 'error' && 'No se pudo consultar TuRuc (sin conexión o lento): cargá el nombre a mano.'}
    </small>
  ) : null;


  // --- Cotización del dólar (DNIT) ----------------------------------------
  // En dólares, con la fecha cargada, se pone sola la cotización publicada
  // por la DNIT para el día anterior: compras al tipo de cambio vendedor,
  // ventas al comprador. Se puede corregir a mano; si el tipo de cambio ya
  // estaba cargado (comprobante guardado o leído) no se pisa: se ofrece.
  const claveDe = (x) => (x.moneda === 'USD' && /^\d{4}-\d{2}-\d{2}$/.test(x.fecha || '') ? `${x.fecha}|${x.op === 'venta' ? 'venta' : 'compra'}` : '');
  const claveCotiz = claveDe(c);
  const [cotiz, setCotiz] = useState(null); // { clave, estado: 'buscando'|'ok'|'no'|'error', dato, tasa }
  const cotizAplicadaRef = useRef(Number(inicial.cambio) > 0 ? claveDe(inicial) : '');
  const autoCambioRef = useRef(0);

  useEffect(() => {
    const clave = claveCotiz;
    if (!clave) return undefined;
    const [fecha, op] = clave.split('|');
    let vivo = true;
    const t = setTimeout(async () => {
      const dato = await cotizacionDolar(fecha);
      if (!vivo) return;
      if (dato === undefined) { setCotiz({ clave, estado: 'error' }); return; }
      if (dato === null) { setCotiz({ clave, estado: 'no' }); return; }
      const tasa = tasaPara(dato, op);
      setCotiz({ clave, estado: 'ok', dato, tasa });
      if (cotizAplicadaRef.current === clave) return; // lo cargado no se pisa
      cotizAplicadaRef.current = clave;
      const previo = autoCambioRef.current; // (el actualizador tiene que ser puro)
      autoCambioRef.current = tasa;
      setC((x) => {
        if (claveDe(x) !== clave) return x;
        const actual = Number(x.cambio) || 0;
        if (actual > 0 && actual !== previo) return x; // escrito a mano
        return { ...x, cambio: tasa };
      });
    }, 250);
    return () => { vivo = false; clearTimeout(t); };
  }, [claveCotiz]);

  const usarCotizacion = () => {
    if (!cotiz || cotiz.clave !== claveCotiz || !cotiz.tasa) return;
    autoCambioRef.current = cotiz.tasa;
    set({ cambio: cotiz.tasa });
  };

  // Casilla del Formulario 515 a la que va (sólo si se imputa a IRP-RSP).
  const rubros = venta ? RUBROS_INGRESO : RUBROS_EGRESO;
  const rubroDefecto = venta ? RUBRO_INGRESO_DEFECTO : RUBRO_EGRESO_DEFECTO;
  const rubroIrpCampo = !recibo && c.imputa && c.imputa.irp ? (
    <div className="lb-campo cp-rubro-irp">
      <label htmlFor="cp-rubro-irp">{venta ? 'Ingreso del IRP (casilla del 515)' : 'Egreso del IRP (casilla del 515)'}</label>
      <select id="cp-rubro-irp" value={rubros[Number(c.rubroIrp)] ? Number(c.rubroIrp) : rubroDefecto} onChange={(e) => set({ rubroIrp: Number(e.target.value) })}>
        {Object.entries(rubros).filter(([v]) => !(ie && venta) || v === '12' || v === '13').map(([v, t]) => <option key={v} value={v}>{v} · {t}</option>)}
      </select>
      {!ie && <small>{venta ? 'Va sin IVA.' : c.imputa.iva ? 'Va sin el IVA usado como crédito fiscal.' : 'Va con el IVA incluido (no se usó como crédito).'}</small>}
    </div>
  ) : null;

  const cotizVista = !claveCotiz ? null : cotiz && cotiz.clave === claveCotiz ? cotiz : { clave: claveCotiz, estado: 'buscando' };
  const estadoCotiz = cotizVista ? (
    <small className={`cp-padron cp-cotiz is-${cotizVista.estado}`} role="status">
      {cotizVista.estado === 'buscando' && 'Buscando la cotización de la DNIT…'}
      {cotizVista.estado === 'ok' && (
        <>
          DNIT {fechaTexto(cotizVista.dato.fecha)} · {venta ? 'comprador' : 'vendedor'}: Gs. {gsDec(cotizVista.tasa)}
          {Number(c.cambio) !== cotizVista.tasa && (
            <> · <button type="button" className="cp-usar-cotiz" tabIndex={-1} onClick={usarCotizacion}>Usar</button></>
          )}
        </>
      )}
      {cotizVista.estado === 'no' && 'La DNIT todavía no publicó la cotización de esos días: cargala a mano.'}
      {cotizVista.estado === 'error' && 'No se pudo consultar la DNIT: cargá el tipo de cambio a mano.'}
    </small>
  ) : null;

  // --- Total de la factura y su reparto -----------------------------------
  // Se carga el total y se reparte entre gravado 10%, 5% y exento. En el
  // súper o la farmacia un mismo ticket mezcla tasas (canasta básica y
  // remedios al 5%, el resto al 10%): con el IVA que figura en el ticket el
  // reparto sale exacto. El total no se guarda: es la suma de las columnas.
  const sumaInicial = (Number(inicial.g10) || 0) + (Number(inicial.g5) || 0) + (Number(inicial.ex) || 0);
  const [totalFac, setTotalFac] = useState(sumaInicial || '');
  const [reparto, setReparto] = useState(sumaInicial ? 'mano' : '10'); // '10' | '5' | 'ex' | 'iva' | 'mano'
  const [ivaTicket, setIvaTicket] = useState({ iva10: '', iva5: '' });
  const usd = c.moneda === 'USD';
  const aplicarReparto = (total, modo, ivas = ivaTicket, actual = c) => {
    if (modo === 'mano') {
      if (Number(total) > 0) {
        const r = repartirTotal(total, 'resto', { g5: actual.g5, ex: actual.ex }, usd);
        set({ g10: r.g10 || '' });
      }
      return;
    }
    const r = repartirTotal(total, modo, ivas, usd);
    set({ g10: r.g10 || '', g5: r.g5 || '', ex: r.ex || '' });
  };
  const alTotal = (n) => { setTotalFac(n); aplicarReparto(n, reparto); };
  const elegirReparto = (modo) => { setReparto(modo); aplicarReparto(totalFac, modo); };
  const alIvaTicket = (campo, n) => {
    const ivas = { ...ivaTicket, [campo]: n };
    setIvaTicket(ivas);
    aplicarReparto(totalFac, 'iva', ivas);
  };
  // Escribir una columna a mano pasa a «A mano»; si hay total, lo que falta
  // va al 10% (al tocar el 5% o el exento).
  const alColumna = (campo, n) => {
    const nuevo = { ...c, [campo]: n };
    if (reparto !== 'mano') setReparto('mano');
    if (campo !== 'g10' && Number(totalFac) > 0) {
      const r = repartirTotal(totalFac, 'resto', { g5: nuevo.g5, ex: nuevo.ex }, usd);
      set({ [campo]: n, g10: r.g10 || '' });
    } else set({ [campo]: n });
  };
  const sumaCols = (Number(c.g10) || 0) + (Number(c.g5) || 0) + (Number(c.ex) || 0);
  const difReparto = Number(totalFac) > 0 ? Math.round(((Number(totalFac) || 0) - sumaCols) * 100) / 100 : 0;
  const errorReparto = !recibo && difReparto !== 0
    ? (difReparto > 0
      ? `Faltan ${usd ? 'USD' : 'Gs.'} ${gs(difReparto)} para llegar al total de la factura: repartilos en gravado 10%, 5% o exento.`
      : `Las columnas suman ${usd ? 'USD' : 'Gs.'} ${gs(-difReparto)} más que el total de la factura: revisá los montos o el total.`)
    : '';

  const enviar = (otro, conPdf = false) => {
    setIntentado(true);
    if (errores.length || errorReparto || guardando) return;
    onGuardar({ ...c, numero: recibo ? String(c.numero || '').trim() : formatearNumero(c.numero) }, otro, conPdf);
  };

  // Cambiar de tipo: el recibo tiene su propio «emisor»; en honorarios del
  // estudio el que paga es el propio cliente.
  const cambiarTipo = (tipo) => {
    if (tipo === c.tipo) return;
    if (tipo === 'recibo') set({ tipo, emisor: 'cliente', numero: '' });
    // Otro ingreso / egreso: es del IRP (se imputa a IRP-RSP).
    else if (tipo === 'ie') set({ tipo, op: c.op || 'venta', clase: c.op === 'compra' ? 209 : 210, imputa: { iva: false, ire: false, irp: true } });
    else set({ tipo, op: c.op || 'venta', ...(c.tipo === 'ie' ? { imputa: { iva: true, ire: false, irp: false } } : {}) });
  };
  const cambiarEmisor = (emisor) => {
    const cambio = { emisor };
    if (emisor === 'estudio' && cliente && !editando) {
      cambio.nombre = cliente.nombre;
      cambio.ruc = cliente.ruc + (cliente.dv ? '-' + cliente.dv : '');
    } else if (c.emisor === 'estudio' && !editando) {
      cambio.nombre = '';
      cambio.ruc = '';
    }
    if (emisor === 'tercero' || c.emisor === 'tercero') cambio.numero = '';
    set(cambio);
  };
  const emitido = recibo && reciboEmitido(c);
  // Número completo (001-001-0000001): pasa solo a la casilla siguiente.
  const avanzarSiCompleto = (el, valor) => {
    if (!numeroValido(valor)) return;
    setTimeout(() => moverFoco(el, el.form || document.body, 1), 0);
  };

  return (
    <div className="lb-modal-fondo" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !guardando) onCerrar(); }}>
      <form
        className="lb-modal cp-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cp-form-titulo"
        onSubmit={(e) => { e.preventDefault(); enviar(false); }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && !guardando) { onCerrar(); return; }
          // Enter pasa a la casilla siguiente (Shift+Enter, a la anterior); en
          // la última guarda y, si es nuevo, deja listo para cargar otro.
          manejarEnter(e, { alFinal: () => enviar(!editando && !soloRevisar) });
        }}
      >
        <div className="lb-modal-head">
          <h2 id="cp-form-titulo">{soloRevisar ? 'Revisar lo leído' : editando ? `Editar ${recibo ? 'recibo' : 'comprobante'}` : recibo ? 'Nuevo recibo de dinero' : 'Nuevo comprobante'}</h2>
          <button type="button" className="lb-icono" onClick={onCerrar} aria-label="Cerrar" disabled={guardando}><X size={18} /></button>
        </div>

        <div className="lb-modal-body cp-form">
          <div className="cp-seg cp-seg-3 cp-seg-4" role="radiogroup" aria-label="Tipo de documento">
            {Object.entries(TIPOS).map(([v, t]) => (
              <button key={v} type="button" role="radio" aria-checked={c.tipo === v} className={c.tipo === v ? 'is-on' : ''} onClick={() => cambiarTipo(v)}
                disabled={editando && ((v === 'recibo') !== recibo || (v === 'ie') !== ie)}>
                {t}
              </button>
            ))}
          </div>

          {recibo ? (
            <div className="cp-seg cp-seg-3 cp-seg-sub" role="radiogroup" aria-label="Quién emite el recibo">
              {Object.entries(EMISORES).map(([v, t]) => (
                <button key={v} type="button" role="radio" aria-checked={c.emisor === v} className={c.emisor === v ? 'is-on' : ''} onClick={() => cambiarEmisor(v)}>
                  {t}
                </button>
              ))}
            </div>
          ) : (
          <div className="cp-seg cp-seg-sub" role="radiogroup" aria-label="Operación">
            {Object.entries(OPERACIONES).map(([v, t]) => (
              <button key={v} type="button" role="radio" aria-checked={c.op === v} className={c.op === v ? 'is-on' : ''}
                onClick={() => set(ie ? { op: v, clase: v === 'compra' ? 209 : 210, rubroIrp: '' } : { op: v, agro: false, rubroIrp: '' })}>
                {ie ? (v === 'venta' ? 'Ingreso (lo cobró el cliente)' : 'Egreso (lo pagó el cliente)') : v === 'venta' ? 'Venta (emitido por el cliente)' : 'Compra (recibido por el cliente)'}
                <span className="cp-seg-corto">{t}</span>
              </button>
            ))}
          </div>
          )}

          {ie ? (
            <>
              <div className="cp-grid">
                <div className="lb-campo cp-span-2">
                  <label htmlFor="cp-clase">Qué comprobante es</label>
                  <select id="cp-clase" value={c.clase || ''} onChange={(e) => set({ clase: Number(e.target.value) })}>
                    {clasesPara(venta ? 'ingreso' : 'egreso').map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                  </select>
                </div>
                <div className="lb-campo">
                  <label htmlFor="cp-fecha">{claseIe && claseIe.periodo ? 'Fecha (del mes que corresponde)' : 'Fecha'}</label>
                  <FechaInput id="cp-fecha" inputRef={primero} value={c.fecha} periodo={periodoActual} onChange={(fecha) => set({ fecha })} />
                </div>
                {!(claseIe && claseIe.sinNumero) && (
                  <div className="lb-campo">
                    <label htmlFor="cp-numero">N° de comprobante o transacción</label>
                    <input id="cp-numero" value={c.numero} maxLength={40} autoComplete="off" onChange={(e) => set({ numero: e.target.value })} />
                  </div>
                )}
                {claseIe && claseIe.especificar && (
                  <div className="lb-campo">
                    <label htmlFor="cp-especificar">Qué documento es</label>
                    <input id="cp-especificar" value={c.especificar || ''} maxLength={80} placeholder={venta ? 'Ej.: contrato, constancia' : 'Ej.: boleta de colegio'} onChange={(e) => set({ especificar: e.target.value })} />
                  </div>
                )}
                {!(claseIe && claseIe.sinId) && (
                  <>
                    <div className="lb-campo">
                      <label htmlFor="cp-ruc">{venta ? 'RUC o CI de quien pagó' : Number(c.clase) === 202 ? 'Identificación (del exterior)' : 'RUC o CI de quien cobró'}</label>
                      <input id="cp-ruc" value={c.ruc} maxLength={20} autoComplete="off" onChange={(e) => set({ ruc: e.target.value.toUpperCase().replace(/\s+/g, '') })} />
                    </div>
                    <div className="lb-campo cp-span-2">
                      <label htmlFor="cp-nombre">{venta ? 'Quién pagó (nombre o razón social)' : 'A quién se pagó (nombre o descripción)'}</label>
                      <input id="cp-nombre" value={c.nombre} maxLength={120} autoComplete="off" onChange={(e) => set({ nombre: e.target.value })} />
                    </div>
                  </>
                )}
                {claseIe && claseIe.cuenta && (
                  <>
                    <div className="lb-campo">
                      <label htmlFor="cp-cuenta">N° de cuenta o tarjeta</label>
                      <input id="cp-cuenta" value={c.cuenta || ''} maxLength={40} autoComplete="off" onChange={(e) => set({ cuenta: e.target.value })} />
                    </div>
                    <div className="lb-campo">
                      <label htmlFor="cp-banco">Banco, financiera o cooperativa</label>
                      <input id="cp-banco" value={c.banco || ''} maxLength={80} onChange={(e) => set({ banco: e.target.value })} />
                    </div>
                  </>
                )}
                {claseIe && claseIe.ips && (
                  <div className="lb-campo">
                    <label htmlFor="cp-ips">N° de empleador (IPS)</label>
                    <input id="cp-ips" value={c.empleadorIps || ''} maxLength={20} inputMode="numeric" onChange={(e) => set({ empleadorIps: e.target.value })} />
                  </div>
                )}
                {claseIe && claseIe.asociado && (
                  <>
                    <div className="lb-campo">
                      <label htmlFor="cp-asociado">Factura a crédito que {venta ? 'se cobra' : 'se paga'}</label>
                      <input id="cp-asociado" value={c.asociado} placeholder="001-001-0000001" maxLength={40} inputMode="numeric"
                        onChange={(e) => set({ asociado: mascaraNumero(e.target.value) })} onBlur={() => set({ asociado: formatearNumero(c.asociado) })} />
                    </div>
                    <div className="lb-campo">
                      <label htmlFor="cp-timbrado-asoc">Timbrado de esa factura</label>
                      <input id="cp-timbrado-asoc" value={c.timbradoAsociado || ''} placeholder="12345678" inputMode="numeric"
                        onChange={(e) => set({ timbradoAsociado: e.target.value.replace(/\D/g, '').slice(0, 8) })} />
                    </div>
                  </>
                )}
                <div className="lb-campo">
                  <label htmlFor="cp-moneda">Moneda</label>
                  <select id="cp-moneda" value={c.moneda} onChange={(e) => set({ moneda: e.target.value })}>
                    {Object.entries(MONEDAS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                  </select>
                </div>
                {c.moneda === 'USD' && (
                  <div className="lb-campo">
                    <label htmlFor="cp-cambio">Tipo de cambio</label>
                    <MoneyInput id="cp-cambio" className="cp-monto" decimales value={c.cambio} onValue={(n) => set({ cambio: n })} />
                    {estadoCotiz}
                  </div>
                )}
                <div className="lb-campo">
                  <label htmlFor="cp-monto">Monto total</label>
                  <MoneyInput id="cp-monto" className="cp-monto" decimales={c.moneda === 'USD'} value={c.monto} onValue={(n) => set({ monto: n })} placeholder="0" />
                </div>
                {venta && (
                  <div className="lb-campo">
                    <label htmlFor="cp-gravado">De eso, gravado por el IRP</label>
                    <MoneyInput id="cp-gravado" className="cp-monto" decimales={c.moneda === 'USD'} value={c.gravado} onValue={(n) => set({ gravado: n })} placeholder="0" />
                    <small>Lo demás va como exonerado (aguinaldo, aportes, etc.).</small>
                  </div>
                )}
              </div>
              <div className="cp-imputa" role="group" aria-label="Imputar a">
                <span>Imputar a</span>
                {Object.entries(IMPUESTOS).filter(([v]) => v !== 'iva' || (claseIe && claseIe.ivaPosible)).map(([v, t]) => (
                  <label key={v} className={`cp-chip ${c.imputa[v] ? 'is-on' : ''}`}>
                    <input type="checkbox" checked={!!c.imputa[v]} onChange={(e) => set({ imputa: { ...c.imputa, [v]: e.target.checked } })} />
                    {t}
                  </label>
                ))}
              </div>
              {rubroIrpCampo}
            </>
          ) : recibo ? (
            <>
              <div className="cp-grid">
                <div className="lb-campo">
                  <label htmlFor="cp-fecha">Fecha</label>
                  <FechaInput id="cp-fecha" inputRef={primero} value={c.fecha} periodo={periodoActual} onChange={(fecha) => set({ fecha })} />
                </div>
                <div className="lb-campo">
                  <label htmlFor="cp-numero">N° de recibo</label>
                  <input id="cp-numero" value={c.numero} maxLength={40} placeholder={emitido ? 'Automático' : '0000123'}
                    onChange={(e) => set({ numero: e.target.value })} />
                  {emitido && !c.numero && <small>Se numera solo al guardar.</small>}
                </div>
                <div className="lb-campo">
                  <label htmlFor="cp-moneda">Moneda</label>
                  <select id="cp-moneda" value={c.moneda} onChange={(e) => set({ moneda: e.target.value })}>
                    {Object.entries(MONEDAS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                  </select>
                </div>
                <div className="lb-campo">
                  <label htmlFor="cp-ruc">{c.emisor === 'tercero' ? 'RUC de quien lo emitió' : 'RUC de quien paga'}</label>
                  <input id="cp-ruc" value={c.ruc} placeholder="80012345-6" list="cp-contrapartes" maxLength={20} autoComplete="off"
                    onChange={(e) => alRuc(e.target.value)} />
                  <datalist id="cp-contrapartes">
                    {contrapartes.slice(0, 300).map((x) => <option key={x.ruc} value={x.ruc}>{x.nombre}</option>)}
                  </datalist>
                  {estadoPadron}
                </div>
                <div className="lb-campo cp-span2">
                  <label htmlFor="cp-nombre">{c.emisor === 'tercero' ? 'Emitido por (nombre o razón social)' : 'Recibí de (nombre o razón social)'}</label>
                  <NombrePadron
                    id="cp-nombre"
                    value={c.nombre}
                    onEscribir={(nombre) => set({ nombre })}
                    onElegir={alElegirNombre}
                    razonSocialRuc={padron && padron.estado === 'ok' && padron.base === baseActual ? padron.dato.razonSocial : ''}
                    sinPadron={sinPadron}
                  />
                </div>
                <div className="lb-campo">
                  <label htmlFor="cp-monto">Monto{c.moneda === 'USD' ? ' (USD)' : ' (Gs.)'}</label>
                  <MoneyInput id="cp-monto" className="cp-monto" decimales={c.moneda === 'USD'} value={c.monto} onValue={(n) => set({ monto: n })} placeholder="0" />
                </div>
                {c.moneda === 'USD' && (
                  <div className="lb-campo">
                    <label htmlFor="cp-cambio">Tipo de cambio (Gs. por USD)</label>
                    <MoneyInput id="cp-cambio" className="cp-monto" decimales value={c.cambio} onValue={(n) => set({ cambio: n })} />
                    {estadoCotiz}
                  </div>
                )}
                <div className={`cp-letras ${c.moneda === 'USD' ? '' : 'cp-span2'}`}>
                  {Number(c.monto) > 0 ? <>Son: <b>{montoEnLetras(c.monto, c.moneda)}</b>{c.moneda === 'USD' && k.total ? ` · Gs. ${gs(k.total)}` : ''}</> : 'El monto en letras aparece acá.'}
                </div>
                <div className="lb-campo cp-span-all">
                  <label htmlFor="cp-concepto">En concepto de</label>
                  <input id="cp-concepto" value={c.concepto} maxLength={300} placeholder={c.emisor === 'estudio' ? 'Honorarios profesionales de noviembre 2026' : 'Pago de factura / anticipo / …'}
                    onChange={(e) => set({ concepto: e.target.value })} />
                </div>
                <div className="lb-campo">
                  <label htmlFor="cp-facturas">Factura(s) que cancela</label>
                  <input id="cp-facturas" value={c.facturas} maxLength={200} placeholder="001-001-0000123"
                    onChange={(e) => set({ facturas: e.target.value })} />
                </div>
                <div className="lb-campo">
                  <label htmlFor="cp-forma">Forma de pago</label>
                  <select id="cp-forma" value={c.formaPago} onChange={(e) => set({ formaPago: e.target.value })}>
                    {Object.entries(FORMAS_PAGO).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                  </select>
                </div>
                <div className="lb-campo">
                  <label htmlFor="cp-detalle">{c.formaPago === 'cheque' ? 'Banco y N° de cheque' : c.formaPago === 'transferencia' ? 'Banco / referencia' : 'Detalle del pago'}</label>
                  <input id="cp-detalle" value={c.detallePago} maxLength={120} onChange={(e) => set({ detallePago: e.target.value })} />
                </div>
              </div>

              {c.emisor === 'cliente' && (
                <fieldset className="cp-montos cp-emisor">
                  <legend>Datos de {cliente ? cliente.nombre : 'el cliente'} en el recibo (opcionales)</legend>
                  {[['direccion', 'Dirección'], ['telefono', 'Teléfono'], ['ciudad', 'Ciudad']].map(([k2, l]) => (
                    <div className="lb-campo" key={k2}>
                      <label htmlFor={`cp-em-${k2}`}>{l}</label>
                      <input id={`cp-em-${k2}`} value={(c.emisorDatos && c.emisorDatos[k2]) || ''} maxLength={120}
                        onChange={(e) => set({ emisorDatos: { ...(c.emisorDatos || {}), [k2]: e.target.value } })} />
                    </div>
                  ))}
                </fieldset>
              )}
              {c.emisor === 'estudio' && (
                <p className="cp-nota-emisor">
                  Lo emite <b>{estudio ? estudio.nombre : 'el estudio'}</b>{estudio && estudio.ruc ? ` (RUC ${estudio.ruc})` : ''}.
                  {(!estudio || !estudio.ruc) && ' Cargá el RUC, la dirección y el teléfono del estudio en Vencimientos IVA → Colores y feriados → Datos del estudio para los recibos.'}
                </p>
              )}
            </>
          ) : (
            <>
          <div className="cp-grid">
            <div className="lb-campo">
              <label htmlFor="cp-fecha">Fecha</label>
              <FechaInput id="cp-fecha" inputRef={primero} value={c.fecha} periodo={periodoActual} onChange={(fecha) => set({ fecha })} />
            </div>
            <div className="lb-campo">
              <label htmlFor="cp-condicion">Condición</label>
              <select id="cp-condicion" value={c.condicion} onChange={(e) => set({ condicion: e.target.value })}>
                {Object.entries(CONDICIONES).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </div>
            <div className="lb-campo">
              <label htmlFor="cp-numero">N° de comprobante</label>
              <input id="cp-numero" value={c.numero} placeholder="001-001-0000001" maxLength={40} inputMode="numeric" autoComplete="off"
                onChange={(e) => { const numero = mascaraNumero(e.target.value); set({ numero }); avanzarSiCompleto(e.target, numero); }}
                onBlur={() => set({ numero: formatearNumero(c.numero) })} />
            </div>
            <div className="lb-campo">
              <label htmlFor="cp-timbrado">Timbrado</label>
              <input id="cp-timbrado" value={c.timbrado} placeholder="12345678" inputMode="numeric"
                onChange={(e) => set({ timbrado: e.target.value.replace(/\D/g, '').slice(0, 8) })} />
            </div>
            {c.tipo === 'nc' && (
              <div className="lb-campo">
                <label htmlFor="cp-asociado">Factura que corrige</label>
                <input id="cp-asociado" value={c.asociado} placeholder="001-001-0000001" maxLength={40} inputMode="numeric" autoComplete="off"
                  onChange={(e) => { const asociado = mascaraNumero(e.target.value); set({ asociado }); avanzarSiCompleto(e.target, asociado); }}
                  onBlur={() => set({ asociado: formatearNumero(c.asociado) })} />
              </div>
            )}
            {c.tipo === 'nc' && (
              <div className="lb-campo">
                <label htmlFor="cp-timbrado-asoc">Timbrado de esa factura</label>
                <input id="cp-timbrado-asoc" value={c.timbradoAsociado || ''} placeholder="12345678" inputMode="numeric" autoComplete="off"
                  onChange={(e) => set({ timbradoAsociado: e.target.value.replace(/\D/g, '').slice(0, 8) })} />
              </div>
            )}
            <div className="lb-campo">
              <label htmlFor="cp-ruc">RUC del {quien.toLowerCase()}</label>
              <input id="cp-ruc" value={c.ruc} placeholder="80012345-6" list="cp-contrapartes" maxLength={20} autoComplete="off"
                onChange={(e) => alRuc(e.target.value)} />
              <datalist id="cp-contrapartes">
                {contrapartes.slice(0, 300).map((x) => <option key={x.ruc} value={x.ruc}>{x.nombre}</option>)}
              </datalist>
              {estadoPadron}
            </div>
            <div className="lb-campo cp-span2">
              <label htmlFor="cp-nombre">{quien} (nombre o razón social)</label>
              <NombrePadron
                id="cp-nombre"
                value={c.nombre}
                onEscribir={(nombre) => set({ nombre })}
                onElegir={alElegirNombre}
                razonSocialRuc={padron && padron.estado === 'ok' && padron.base === baseActual ? padron.dato.razonSocial : ''}
                sinPadron={sinPadron}
              />
            </div>
            <div className="lb-campo">
              <label htmlFor="cp-moneda">Moneda</label>
              <select id="cp-moneda" value={c.moneda} onChange={(e) => set({ moneda: e.target.value })}>
                {Object.entries(MONEDAS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </div>
            {c.moneda === 'USD' && (
              <div className="lb-campo">
                <label htmlFor="cp-cambio">Tipo de cambio (Gs. por USD)</label>
                <MoneyInput id="cp-cambio" className="cp-monto" decimales value={c.cambio} onValue={(n) => set({ cambio: n })} />
                    {estadoCotiz}
              </div>
            )}
          </div>

          <fieldset className="cp-montos">
            <legend>Montos {usd ? 'en dólares' : 'en guaraníes'}, con IVA incluido</legend>
            <div className="cp-reparto cp-span-all">
              <div className="lb-campo">
                <label htmlFor="cp-totalfac">Total de la factura</label>
                <MoneyInput id="cp-totalfac" className="cp-monto" decimales={usd} value={totalFac} onValue={alTotal} placeholder="0" />
              </div>
              <div className="cp-reparto-modo">
                <span id="cp-reparto-lbl">Repartir</span>
                <div className="cp-seg cp-seg-5" role="radiogroup" aria-labelledby="cp-reparto-lbl">
                  {[['10', 'Todo 10%'], ['5', 'Todo 5%'], ['ex', 'Exento'], ['iva', 'Con el IVA del ticket'], ['mano', 'A mano']].map(([v, t]) => (
                    <button key={v} type="button" role="radio" aria-checked={reparto === v} className={reparto === v ? 'is-on' : ''} onClick={() => elegirReparto(v)}>{t}</button>
                  ))}
                </div>
              </div>
            </div>
            {reparto === 'iva' && (
              <div className="cp-reparto-iva cp-span-all">
                <div className="lb-campo">
                  <label htmlFor="cp-iva10t">IVA 10% del ticket</label>
                  <MoneyInput id="cp-iva10t" className="cp-monto" decimales={usd} value={ivaTicket.iva10} onValue={(n) => alIvaTicket('iva10', n)} placeholder="0" />
                </div>
                <div className="lb-campo">
                  <label htmlFor="cp-iva5t">IVA 5% del ticket</label>
                  <MoneyInput id="cp-iva5t" className="cp-monto" decimales={usd} value={ivaTicket.iva5} onValue={(n) => alIvaTicket('iva5', n)} placeholder="0" />
                </div>
                <p className="cp-reparto-ayuda">Copiá la «liquidación del IVA» del ticket: gravado 10% = IVA × 11, gravado 5% = IVA × 21 y lo que sobra del total es exento.</p>
              </div>
            )}
            <div className="lb-campo">
              <label htmlFor="cp-g10">Gravado 10%</label>
              <MoneyInput id="cp-g10" className="cp-monto" decimales={usd} value={c.g10} onValue={(n) => alColumna('g10', n)} placeholder="0" />
              <small>IVA {gs(k.iva10)}</small>
            </div>
            <div className="lb-campo">
              <label htmlFor="cp-g5">Gravado 5%</label>
              <MoneyInput id="cp-g5" className="cp-monto" decimales={usd} value={c.g5} onValue={(n) => alColumna('g5', n)} placeholder="0" />
              <small>IVA {gs(k.iva5)}</small>
            </div>
            <div className="lb-campo">
              <label htmlFor="cp-ex">Exento</label>
              <MoneyInput id="cp-ex" className="cp-monto" decimales={usd} value={c.ex} onValue={(n) => alColumna('ex', n)} placeholder="0" />
            </div>
            <div className="cp-total">
              <span>Total{c.moneda === 'USD' ? ' en guaraníes' : ''}</span>
              <strong>Gs. {gs(k.total)}</strong>
              <small>IVA Gs. {gs(k.iva)}</small>
            </div>
            {errorReparto && (
              <div className={`cp-reparto-dif cp-span-all ${intentado ? 'is-error' : ''}`} role="status">
                <AlertTriangle size={14} aria-hidden="true" /> {errorReparto}
              </div>
            )}
            {agroVisible && (
              <label className="cp-check cp-span-all">
                <input type="checkbox" checked={!!c.agro} onChange={(e) => set({ agro: e.target.checked })} />
                <span>El 5% es de productos agrícolas naturales (casillas 150/154 del 120)</span>
              </label>
            )}
          </fieldset>

          {c.op === 'compra' && !recibo && c.imputa && c.imputa.iva && (
            <div className="cp-deducible">
              <div className="cp-deducible-fila">
                <span id="cp-ded-lbl">Crédito fiscal deducible</span>
                <div className="cp-seg cp-seg-ded" role="radiogroup" aria-labelledby="cp-ded-lbl">
                  {DEDUCIBLES.map((n) => (
                    <button key={n} type="button" role="radio" aria-checked={k.pct === n} className={k.pct === n ? 'is-on' : ''} onClick={() => elegirDeducible(n)}>{n}%</button>
                  ))}
                </div>
                {k.pct < 100 && (
                  <strong className="cp-ded-calc">
                    {k.g10 > 0 && <>Gravado 10% Gs. {gs(k.g10)} → <u>{gs(k.g10Ded)}</u></>}
                    {k.g10 > 0 && k.g5 > 0 && ' · '}
                    {k.g5 > 0 && <>Gravado 5% Gs. {gs(k.g5)} → <u>{gs(k.g5Ded)}</u></>}
                    {(k.g10 > 0 || k.g5 > 0) && <> · IVA deducible Gs. {gs(k.ivaDeducible)}</>}
                  </strong>
                )}
              </div>
              <small className="cp-ded-ayuda">
                Sólo para quien presta <b>únicamente</b> servicios personales y tiene sólo IVA (<b>sin IRE ni IRP</b>). <b>30%</b>: alimentos del súper o compra de vehículo.
                {' '}<b>50%</b>: alquiler compartido con la vivienda, luz, agua o teléfono. Un local usado sólo para trabajar va al 100%.
                Cuenta sólo para el IVA: se imputa sólo a IVA y la factura se registra completa; el porcentaje se aplica a la <b>gravada</b> del 10% y del 5% que pasa al cuadro del IVA.
              </small>
            </div>
          )}

          <div className="cp-imputa" role="group" aria-label="Imputar a">
            <span>Imputar a</span>
            {Object.entries(IMPUESTOS).map(([v, t]) => (
              <label key={v} className={`cp-chip ${c.imputa[v] ? 'is-on' : ''}`}>
                <input type="checkbox" checked={!!c.imputa[v]} onChange={(e) => set({ imputa: { ...c.imputa, [v]: e.target.checked } })} />
                {t}
              </label>
            ))}
          </div>
          {rubroIrpCampo}

            </>
          )}

          <div className="lb-campo">
            <label htmlFor="cp-nota">Nota (opcional)</label>
            <input id="cp-nota" value={c.nota} maxLength={200} onChange={(e) => set({ nota: e.target.value })} />
          </div>

          {otroMes && (
            <div className="lb-aviso"><AlertTriangle size={16} aria-hidden="true" /> La fecha es de {perTexto(periodoDe(c.fecha))}: se va a guardar en ese mes.</div>
          )}
          {intentado && errores.length > 0 && (
            <div className="lb-error" role="alert"><AlertTriangle size={16} aria-hidden="true" /> {errores.join(' ')}</div>
          )}
          {avisos.length > 0 && (
            <ul className="cp-avisos">{avisos.map((a) => <li key={a}>{a}</li>)}</ul>
          )}
          {error && <div className="lb-error" role="alert"><AlertTriangle size={16} aria-hidden="true" /> {error}</div>}
        </div>

        <div className="lb-modal-pie">
          <button type="button" className="rx-btn rx-btn-outline" onClick={onCerrar} disabled={guardando}>Cancelar</button>
          {soloRevisar ? (
            <button type="submit" className="rx-btn rx-btn-primary">Listo</button>
          ) : (
            <>
          {!editando && (
            <button type="button" className="rx-btn rx-btn-outline" onClick={() => enviar(true)} disabled={guardando}>Guardar y cargar otro</button>
          )}
          {emitido ? (
            <>
              <button type="submit" className="rx-btn rx-btn-outline" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
              <button type="button" className="rx-btn rx-btn-primary" onClick={() => enviar(false, true)} disabled={guardando}>Guardar y descargar PDF</button>
            </>
          ) : (
            <button type="submit" className="rx-btn rx-btn-primary" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
          )}
            </>
          )}
        </div>
      </form>
    </div>
  );
}
