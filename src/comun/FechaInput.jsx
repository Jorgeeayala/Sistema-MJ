import { useRef, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { moverFoco } from './navegacionEnter';
import './fechaInput.css';

// Fecha para cargar rápido con el teclado: se escribe «dd/mm/aaaa» (las
// barras se ponen solas) y, al completar los 8 dígitos, pasa sola a la
// casilla siguiente. Atajos: «5» + Enter = día 5 del período; «0510» + Enter =
// 05/10 del año del período. El botón del calendario abre el selector común.
//
// value / onChange en formato AAAA-MM-DD ('' si está incompleta o no existe).
// periodo «AAAA-MM» para completar mes y año.

const dos = (n) => String(n).padStart(2, '0');
const isoATexto = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? iso.split('-').reverse().join('/') : '');

function formatear(digitos) {
  const d = digitos.slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

function aIso(dia, mes, anio) {
  const fecha = new Date(anio, mes - 1, dia);
  if (fecha.getFullYear() !== anio || fecha.getMonth() !== mes - 1 || fecha.getDate() !== dia) return '';
  return `${anio}-${dos(mes)}-${dos(dia)}`;
}

// Interpreta lo escrito; con `completar`, usa el período para lo que falte.
function interpretarFecha(texto, periodo, completar = false) {
  const d = String(texto || '').replace(/\D/g, '');
  const [pa, pm] = String(periodo || '').split('-').map(Number);
  if (d.length === 8) return aIso(Number(d.slice(0, 2)), Number(d.slice(2, 4)), Number(d.slice(4)));
  if (!completar) return '';
  if (d.length === 6) return aIso(Number(d.slice(0, 2)), Number(d.slice(2, 4)), 2000 + Number(d.slice(4))); // dd/mm/aa
  if (d.length === 4 && pa) return aIso(Number(d.slice(0, 2)), Number(d.slice(2)), pa);
  if ((d.length === 1 || d.length === 2) && pa && pm) return aIso(Number(d), pm, pa);
  return '';
}

export default function FechaInput({ id, value, onChange, periodo = '', className = '', inputRef, ...rest }) {
  const propio = useRef(null);
  const ref = inputRef || propio;
  const picker = useRef(null);
  const [texto, setTexto] = useState(null); // mientras se edita

  const mostrado = texto !== null ? texto : isoATexto(value);

  const confirmar = (completar) => {
    if (texto === null) return;
    const iso = interpretarFecha(texto, periodo, completar);
    if (iso) {
      onChange(iso);
      setTexto(null);
    } else if (!texto.replace(/\D/g, '')) {
      onChange('');
      setTexto(null);
    } else {
      onChange('');
    }
  };

  return (
    <span className="fecha-input">
      <input
        id={id}
        ref={ref}
        className={className}
        inputMode="numeric"
        placeholder="dd/mm/aaaa"
        autoComplete="off"
        value={mostrado}
        onChange={(e) => {
          const digitos = e.target.value.replace(/\D/g, '').slice(0, 8);
          const t = formatear(digitos);
          setTexto(t);
          if (digitos.length === 8) {
            const iso = interpretarFecha(digitos, periodo);
            onChange(iso);
            if (iso) {
              setTexto(null);
              // Completa: pasa sola a la casilla siguiente.
              const el = e.target;
              const form = el.form || el.closest('form') || document.body;
              setTimeout(() => moverFoco(el, form, 1), 0);
            }
          } else {
            onChange('');
          }
        }}
        onKeyDown={(e) => {
          // Enter con la fecha a medias: se completa con el período y el
          // formulario sigue a la casilla siguiente (no se corta el Enter).
          if (e.key === 'Enter' && !e.shiftKey) confirmar(true);
        }}
        onBlur={() => confirmar(true)}
        onFocus={(e) => e.target.select()}
        {...rest}
      />
      <button
        type="button"
        className="fecha-input-cal"
        tabIndex={-1}
        aria-label="Elegir en el calendario"
        title="Elegir en el calendario"
        onClick={() => {
          const p = picker.current;
          if (!p) return;
          try { p.showPicker(); } catch { p.focus(); }
        }}
      >
        <CalendarDays size={16} aria-hidden="true" />
      </button>
      <input
        ref={picker}
        type="date"
        className="fecha-input-picker"
        tabIndex={-1}
        aria-hidden="true"
        value={/^\d{4}-\d{2}-\d{2}$/.test(value || '') ? value : ''}
        onChange={(e) => { setTexto(null); onChange(e.target.value); if (ref.current) ref.current.focus(); }}
      />
    </span>
  );
}
