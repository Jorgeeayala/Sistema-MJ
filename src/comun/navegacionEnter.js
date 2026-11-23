// Navegación con Enter en formularios de carga: Enter pasa a la casilla
// siguiente (como Tab), Shift+Enter a la anterior. En la última casilla se
// llama a `alFinal` (por ejemplo, guardar y seguir cargando).
//
// Uso: <form onKeyDown={(e) => manejarEnter(e, { alFinal })}>
// Atributos opcionales en cada casilla:
//   data-saltar-si-lleno  se saltea si ya tiene valor (p. ej. el nombre que
//                         se completó solo con el RUC).
//   data-sin-enter        Enter no la toca (la casilla maneja su propio Enter).

const SELECTOR = 'input, select, textarea';

function esCampo(el) {
  if (!el || el.disabled || el.readOnly) return false;
  if (el.tabIndex < 0) return false;
  const tipo = (el.type || '').toLowerCase();
  if (['hidden', 'file', 'button', 'submit', 'reset', 'image'].includes(tipo)) return false;
  // Visible (los ocultos con display:none no tienen cajas).
  return el.getClientRects().length > 0;
}

export function camposDe(contenedor) {
  return [...contenedor.querySelectorAll(SELECTOR)].filter(esCampo);
}

// Lleva el foco a la casilla siguiente (o anterior) dentro de `contenedor`.
// Devuelve false si no hay a dónde ir.
export function moverFoco(desde, contenedor, direccion = 1) {
  const campos = camposDe(contenedor);
  let i = campos.indexOf(desde);
  if (i === -1) return false;
  for (;;) {
    i += direccion;
    const el = campos[i];
    if (!el) return false;
    if (direccion > 0 && el.hasAttribute('data-saltar-si-lleno') && String(el.value || '').trim()) continue;
    el.focus();
    if (typeof el.select === 'function' && el.tagName === 'INPUT' && !['checkbox', 'radio'].includes(el.type)) {
      try { el.select(); } catch { /* algunos tipos no permiten seleccionar */ }
    }
    return true;
  }
}

export function manejarEnter(e, { alFinal } = {}) {
  if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
  const t = e.target;
  if (!t || !t.matches || !t.matches(SELECTOR)) return; // botones: Enter los presiona
  if (t.tagName === 'TEXTAREA' || t.hasAttribute('data-sin-enter')) return;
  e.preventDefault();
  const contenedor = e.currentTarget;
  const dir = e.shiftKey ? -1 : 1;
  if (moverFoco(t, contenedor, dir)) return;
  if (dir > 0 && alFinal) alFinal();
}
