// Popup: interruptor del «Modo pestaña única» (pestanaUnicaBg.js lo aplica).
(() => {
  const FLAG = 'ekuPestanaUnicaV1';
  const caja = document.getElementById('puActivo');
  const estado = document.getElementById('puEstado');
  if (!caja || !estado) return;

  function pintar(activo) {
    caja.checked = activo;
    estado.textContent = activo
      ? 'Prendido. Recargá (F5) las pestañas de Marangatu que ya tenías abiertas.'
      : 'Apagado: Marangatu abre sus ventanas como siempre.';
    estado.className = activo ? 'ok' : 'muted';
  }

  chrome.storage.local.get(FLAG).then((d) => pintar(!!d[FLAG])).catch(() => pintar(false));
  caja.addEventListener('change', async () => {
    if (caja.checked) await chrome.storage.local.set({ [FLAG]: true });
    else await chrome.storage.local.remove(FLAG);
    pintar(caja.checked);
  });
})();
