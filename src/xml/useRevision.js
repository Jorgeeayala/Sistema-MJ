import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';

// Revisión de las facturas en XML / KuDE: cada CDC queda sin revisar (''),
// 'queda' o 'descartada'. Las que quedan son las que después se marcan para
// imputar en Marangatu.
//
// Si las facturas vienen de un lote del sistema, la revisión se guarda en el
// lote (columna Revision de «CDC Items») unos segundos después de cada cambio:
// al volver a traer el lote se retoma donde quedó, aun en otra PC. Con
// archivos sueltos vale mientras la pestaña está abierta.
const ESPERA_GUARDADO_MS = 1200;

export default function useRevision() {
  const [loteId, setLoteId] = useState('');
  const [estados, setEstados] = useState({});
  const [puedeDeshacer, setPuedeDeshacer] = useState(false);
  const [guardado, setGuardado] = useState({ estado: 'ok', error: '' }); // ok | guardando | error
  const estadosRef = useRef({});
  const loteRef = useRef('');
  const historialRef = useRef([]); // [{ cdc, antes }]
  const pendientesRef = useRef({}); // cambios sin guardar del lote actual
  const timerRef = useRef(null);
  const guardandoRef = useRef(false);
  const guardarRef = useRef(null);

  const guardar = useCallback(async () => {
    clearTimeout(timerRef.current);
    timerRef.current = null;
    const lote = loteRef.current;
    const cambios = pendientesRef.current;
    if (!lote || !Object.keys(cambios).length) return;
    if (guardandoRef.current) {
      // Hay un guardado en curso: se reintenta en un momento.
      timerRef.current = setTimeout(() => { void guardarRef.current?.(); }, ESPERA_GUARDADO_MS);
      return;
    }
    pendientesRef.current = {};
    guardandoRef.current = true;
    setGuardado({ estado: 'guardando', error: '' });
    try {
      await api.cdc.guardarRevision(lote, cambios);
      setGuardado({ estado: 'ok', error: '' });
    } catch (err) {
      // Lo que no se guardó vuelve a la cola (si no se cambió de nuevo).
      if (loteRef.current === lote) pendientesRef.current = { ...cambios, ...pendientesRef.current };
      const msg = String(err?.message || '');
      setGuardado({
        estado: 'error',
        error: /desconocida|unknown/i.test(msg)
          ? 'El Apps Script todavía no tiene la revisión: pegá el CdcLotes nuevo y publicá una versión.'
          : msg || 'No se pudo guardar la revisión.',
      });
    } finally {
      guardandoRef.current = false;
    }
  }, []);

  useEffect(() => { guardarRef.current = guardar; }, [guardar]);

  const programar = useCallback(() => {
    if (!loteRef.current) return;
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => { void guardar(); }, ESPERA_GUARDADO_MS);
  }, [guardar]);

  const aplicar = useCallback((cdc, estado) => {
    const siguiente = { ...estadosRef.current };
    if (estado) siguiente[cdc] = estado; else delete siguiente[cdc];
    estadosRef.current = siguiente;
    setEstados(siguiente);
    if (loteRef.current) {
      pendientesRef.current = { ...pendientesRef.current, [cdc]: estado };
      programar();
    }
  }, [programar]);

  // Nuevo lote (o archivos sueltos con lote = ''): guarda lo pendiente del
  // anterior y arranca con la revisión que traen los ítems del backend.
  const cargar = useCallback((nuevoLote, items = []) => {
    void guardar();
    const inicial = {};
    for (const it of items) {
      if (it && /^\d{44}$/.test(String(it.cdc)) && (it.revision === 'queda' || it.revision === 'descartada')) {
        inicial[it.cdc] = it.revision;
      }
    }
    loteRef.current = nuevoLote || '';
    estadosRef.current = inicial;
    historialRef.current = [];
    pendientesRef.current = {};
    setLoteId(nuevoLote || '');
    setEstados(inicial);
    setPuedeDeshacer(false);
    setGuardado({ estado: 'ok', error: '' });
  }, [guardar]);

  const marcar = useCallback((cdc, estado) => {
    const antes = estadosRef.current[cdc] || '';
    if (antes === estado) return;
    historialRef.current = [...historialRef.current.slice(-199), { cdc, antes }];
    setPuedeDeshacer(true);
    aplicar(cdc, estado);
  }, [aplicar]);

  // Devuelve el CDC que se restauró, para volver a mostrarlo.
  const deshacer = useCallback(() => {
    const ultimo = historialRef.current[historialRef.current.length - 1];
    if (!ultimo) return null;
    historialRef.current = historialRef.current.slice(0, -1);
    setPuedeDeshacer(historialRef.current.length > 0);
    aplicar(ultimo.cdc, ultimo.antes);
    return ultimo.cdc;
  }, [aplicar]);

  // Al ocultar la pestaña o salir de la sección se guarda lo pendiente ya.
  useEffect(() => {
    const alOcultar = () => { if (document.visibilityState === 'hidden') void guardar(); };
    document.addEventListener('visibilitychange', alOcultar);
    return () => {
      document.removeEventListener('visibilitychange', alOcultar);
      void guardar();
    };
  }, [guardar]);

  return { loteId, estados, marcar, deshacer, puedeDeshacer, cargar, guardado, reintentar: guardar };
}
