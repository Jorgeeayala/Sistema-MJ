import { useEffect, useRef } from 'react';
import { api } from '../api';
import { sincronizarLotesCdc } from '../marangatu';

// Registro automático de los lotes CDC creados en Marangatu.
//
// Antes había que entrar a Configuración → Lotes CDC → «Sincronizar». Ahora,
// al abrir la app y cada vez que su pestaña vuelve a estar visible (la
// extensión la enfoca al crear un lote), se piden a la extensión los lotes
// pendientes y se registran en el backend. Si el recolector pidió abrir el
// lote (abrirEnApp), se avisa con onAbrir(lote) para ir a XML / KuDE y
// descargarlo. Sin extensión instalada no hace nada.
//
// onSincronizado() se llama cada vez que se registró al menos un lote, para
// que la lista de lotes en pantalla se refresque.
export default function useLotesCdcAuto({ activo, onAbrir, onSincronizado }) {
  const corriendoRef = useRef(false);
  const ultimoRef = useRef(0);
  const callbacksRef = useRef({ onAbrir, onSincronizado });
  useEffect(() => { callbacksRef.current = { onAbrir, onSincronizado }; });

  useEffect(() => {
    if (!activo) return undefined;
    let vivo = true;

    async function revisar() {
      if (corriendoRef.current || document.visibilityState !== 'visible') return;
      // focus y visibilitychange llegan juntos: una sola consulta.
      if (Date.now() - ultimoRef.current < 1500) return;
      corriendoRef.current = true;
      ultimoRef.current = Date.now();
      try {
        const r = await sincronizarLotesCdc((lote) => api.cdc.crearLote(lote));
        if (!vivo) return;
        const registrados = r.registrados || [];
        if (registrados.length) {
          try { window.sessionStorage.removeItem('cdcLotesCacheV1'); } catch { /* sin storage */ }
          callbacksRef.current.onSincronizado?.(registrados);
          // Si se crearon varios seguidos, se abre el último.
          const paraAbrir = registrados.filter((l) => l.abrirEnApp).pop();
          if (paraAbrir) callbacksRef.current.onAbrir?.(paraAbrir);
        }
      } catch {
        // Backend caído o sin conexión: queda pendiente en la extensión y
        // se reintenta la próxima vez que la pestaña se active.
      } finally {
        corriendoRef.current = false;
      }
    }

    const alVolver = () => { void revisar(); };
    void revisar();
    window.addEventListener('focus', alVolver);
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      vivo = false;
      window.removeEventListener('focus', alVolver);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [activo]);
}
