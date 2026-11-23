import { useEffect, useRef, useState } from 'react';
import { buscarContribuyentes } from './padronRuc.js';
import { moverFoco } from '../comun/navegacionEnter';

// Casilla del nombre / razón social con búsqueda en el padrón de TuRuc.
// Al escribir (3 letras o más) muestra contribuyentes con su RUC; al elegir
// uno (mouse, o flechas ↑ ↓ + Enter) se actualizan el nombre y el RUC.
// Si el nombre escrito no corresponde al RUC cargado, lo avisa.
//
// razonSocialRuc: nombre que TuRuc devolvió para el RUC cargado (o '').

const normal = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();

export default function NombrePadron({ id, value, onEscribir, onElegir, razonSocialRuc = '', sinPadron = false, maxLength = 120 }) {
  const [resultado, setResultado] = useState({ q: '', lista: [] }); // última búsqueda respondida
  const [abierta, setAbierta] = useState(false);
  const [marcado, setMarcado] = useState(-1);
  const [tecleado, setTecleado] = useState(false);
  const inputRef = useRef(null);

  const q = String(value || '').trim();
  const buscar = tecleado && !sinPadron && q.length >= 3;
  useEffect(() => {
    if (!buscar) return undefined;
    let vivo = true;
    const t = setTimeout(async () => {
      const r = await buscarContribuyentes(q);
      if (!vivo) return;
      setResultado({ q, lista: r.slice(0, 12) });
      setMarcado(r.length ? 0 : -1);
    }, 350);
    return () => { vivo = false; clearTimeout(t); };
  }, [q, buscar]);
  const estado = !buscar ? '' : resultado.q === q ? 'listo' : 'buscando';
  const lista = buscar && resultado.q === q ? resultado.lista : [];

  const elegir = (dato) => {
    setTecleado(false);
    setAbierta(false);
    onElegir(dato);
  };

  const mostrarLista = abierta && buscar;
  const noCoincide = tecleado && !mostrarLista && razonSocialRuc && q && normal(q) !== normal(razonSocialRuc);

  return (
    <div className="cp-nombre-padron">
      <input
        ref={inputRef}
        id={id}
        value={value}
        maxLength={maxLength}
        autoComplete="off"
        data-saltar-si-lleno=""
        role="combobox"
        aria-expanded={mostrarLista}
        aria-controls={`${id}-lista`}
        aria-autocomplete="list"
        onChange={(e) => { setTecleado(true); setAbierta(true); onEscribir(e.target.value); }}
        onFocus={() => { if (tecleado) setAbierta(true); }}
        onBlur={() => setTimeout(() => setAbierta(false), 120)}
        onKeyDown={(e) => {
          if (!mostrarLista || !lista.length) {
            if (e.key === 'Escape' && mostrarLista) { e.stopPropagation(); setAbierta(false); }
            return;
          }
          if (e.key === 'ArrowDown') { e.preventDefault(); setMarcado((m) => Math.min(lista.length - 1, m + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setMarcado((m) => Math.max(0, m - 1)); }
          else if (e.key === 'Escape') { e.stopPropagation(); setAbierta(false); }
          else if (e.key === 'Enter' && !e.shiftKey && marcado >= 0) {
            // Elige y sigue a la casilla siguiente (el formulario no mueve otra vez).
            e.preventDefault();
            const el = e.currentTarget;
            elegir(lista[marcado]);
            setTimeout(() => moverFoco(el, el.form || document.body, 1), 0);
          }
        }}
      />
      {mostrarLista && (
        <ul className="cp-padron-lista" id={`${id}-lista`} role="listbox">
          {estado === 'buscando' && !lista.length && <li className="cp-padron-vacio">Buscando en TuRuc…</li>}
          {estado === 'listo' && !lista.length && <li className="cp-padron-vacio">Sin coincidencias en TuRuc.</li>}
          {lista.map((s, i) => (
            <li
              key={s.ruc}
              role="option"
              aria-selected={i === marcado}
              className={i === marcado ? 'is-marcado' : ''}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setMarcado(i)}
              onClick={() => { elegir(s); if (inputRef.current) inputRef.current.focus(); }}
            >
              <span>{s.razonSocial}</span>
              <small>{s.ruc}{s.estado && s.estado !== 'ACTIVO' ? ` · ${s.estado}` : ''}</small>
            </li>
          ))}
        </ul>
      )}
      {noCoincide && (
        <small className="cp-padron is-no">El nombre no corresponde al RUC cargado ({razonSocialRuc}): elegí de la lista para actualizar el RUC.</small>
      )}
    </div>
  );
}
