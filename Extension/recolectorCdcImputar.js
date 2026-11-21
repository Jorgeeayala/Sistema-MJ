// ============================================================================
// RECOLECTOR CDC — MARCAR PARA IMPUTAR (Imputar Comprobantes)
// ----------------------------------------------------------------------------
// Control Clientes manda la lista revisada en XML / KuDE (cdcLotesBg.js la
// guarda en storage.local como «tarea»). En la página Imputar Comprobantes
// (registroComprobantesVirtuales.do) este módulo recorre todas las páginas y,
// fila por fila según el CDC:
//   - tilda la casilla de Marangatu (data-ng-model="item.elegido") de las que
//     quedaron, si no estaba tildada;
//   - destilda las descartadas, si estaban tildadas.
// Marangatu conserva lo tildado al cambiar de página. El botón de imputar NO
// se toca: lo aprieta la persona cuando revisó.
// ============================================================================
(() => {
  'use strict';
  if (window !== window.top) return;
  const Core = globalThis.EkuCdcCore;
  const Pagina = globalThis.EkuCdcPagina;
  if (!Core || !Pagina || globalThis.EkuCdcImputar) return;
  if (Core.detectarFuente(location.pathname) !== 'FUENTE_REGISTRO_VIRTUAL') return;

  const TAREA_KEY = 'cdcTareaImputarV1';
  const TAREA_VENCE_MS = 6 * 60 * 60 * 1000;
  const PAUSAS = { entreClicsMs: 140, trasCargarPaginaMs: 700, entrePaginasMs: 600 };
  let corriendo = false;
  let ultimaTareaVista = '';

  function ponerEstado(texto) {
    const estado = document.querySelector('[data-cdc-ui="barra"] [data-cdc-ui="estado"]');
    if (estado) estado.textContent = texto || '';
  }

  async function leerTarea() {
    try {
      const d = await chrome.storage.local.get(TAREA_KEY);
      const t = d[TAREA_KEY];
      if (!t || !Array.isArray(t.marcar)) return null;
      if (Date.now() - Date.parse(t.creadoEn || 0) > TAREA_VENCE_MS) {
        await chrome.storage.local.remove(TAREA_KEY);
        return null;
      }
      return t;
    } catch { return null; }
  }

  async function cerrarTarea(id) {
    try {
      const t = await leerTarea();
      if (t && t.id === id) await chrome.storage.local.remove(TAREA_KEY);
    } catch { /* sin storage */ }
  }

  // La casilla propia de Marangatu en la fila (no la columna «XML» de la UI).
  function casillaImputar(tr) {
    const todas = [...tr.querySelectorAll('input[type="checkbox"]')].filter((c) => !c.closest('[data-cdc-ui]'));
    return todas.find((c) => /elegido/i.test(`${c.getAttribute('data-ng-model') || ''} ${c.getAttribute('ng-model') || ''}`)) || todas[0] || null;
  }

  function hayResultados() {
    return Pagina.cdcsPaginaActual().length > 0;
  }

  async function procesarPaginaActual(marcar, desmarcar, cuenta) {
    for (const tabla of Pagina.tablasResultados()) {
      for (const { tr, cdc } of Pagina.filasConCdc(tabla)) {
        const quiere = marcar.has(cdc) ? true : desmarcar.has(cdc) ? false : null;
        if (quiere === null) continue;
        const chk = casillaImputar(tr);
        if (!chk) { cuenta.sinCasilla.add(cdc); continue; }
        cuenta.vistos.add(cdc);
        if (chk.disabled) { cuenta.bloqueados.add(cdc); continue; }
        if (chk.checked === quiere) {
          if (quiere) cuenta.yaEstaban += 1;
          continue;
        }
        chk.click(); // dispara ng-click y actualiza el ng-model
        await Pagina.dormir(PAUSAS.entreClicsMs);
        if (chk.checked !== quiere) { cuenta.bloqueados.add(cdc); continue; }
        if (quiere) cuenta.tildados += 1; else cuenta.destildados += 1;
      }
    }
  }

  async function ejecutar(tarea) {
    if (corriendo) return;
    corriendo = true;
    ultimaTareaVista = tarea.id;
    const marcar = new Set(tarea.marcar);
    const desmarcar = new Set(tarea.desmarcar || []);
    const cuenta = { tildados: 0, yaEstaban: 0, destildados: 0, vistos: new Set(), bloqueados: new Set(), sinCasilla: new Set() };
    const total = Pagina.totalPaginas() || 1;
    const etiqueta = tarea.nombre ? `«${tarea.nombre}»` : 'el lote';
    try {
      if (total > 1 && Pagina.paginaActual() !== 1) await Pagina.irAPagina(1);
      for (let p = 1; p <= total; p += 1) {
        if (p > 1) await Pagina.irAPagina(p);
        await Pagina.dormir(PAUSAS.trasCargarPaginaMs);
        ponerEstado(`Marcando para imputar ${etiqueta}: página ${p}/${total} — tildadas ${cuenta.tildados + cuenta.yaEstaban} de ${marcar.size}`);
        await procesarPaginaActual(marcar, desmarcar, cuenta);
        if (p < total) await Pagina.dormir(PAUSAS.entrePaginasMs);
      }
      if (total > 1) {
        try { await Pagina.irAPagina(1); } catch { /* queda donde está */ }
      }
      await cerrarTarea(tarea.id);
      const noEncontradas = [...marcar].filter((c) => !cuenta.vistos.has(c) && !cuenta.sinCasilla.has(c));
      const lineas = [
        `Listo ${etiqueta}: ${cuenta.tildados + cuenta.yaEstaban} de ${marcar.size} factura(s) quedaron tildadas para imputar${cuenta.yaEstaban ? ` (${cuenta.yaEstaban} ya lo estaban)` : ''}.`,
      ];
      if (cuenta.destildados) lineas.push(`Se destildaron ${cuenta.destildados} descartada(s).`);
      if (noEncontradas.length) lineas.push(`${noEncontradas.length} no aparecen en esta lista (¿otro período o ya imputadas?): …${noEncontradas.slice(0, 5).map((c) => c.slice(-8)).join(', …')}${noEncontradas.length > 5 ? '…' : ''}`);
      if (cuenta.bloqueados.size || cuenta.sinCasilla.size) lineas.push(`${cuenta.bloqueados.size + cuenta.sinCasilla.size} no se pudieron tildar (casilla bloqueada o sin casilla).`);
      lineas.push('Revisá y apretá el botón de imputar de Marangatu cuando quieras.');
      ponerEstado(`Marcadas ${cuenta.tildados + cuenta.yaEstaban} de ${marcar.size} para imputar.`);
      alert(lineas.join('\n'));
    } catch (e) {
      ponerEstado('');
      alert(`Se cortó el marcado para imputar: ${e.message}\nLo ya tildado queda tildado. Podés volver a mandarlo desde Control Clientes.`);
    } finally {
      corriendo = false;
    }
  }

  // Busca la tarea y, si la tabla de comprobantes ya está, la ejecuta. Si
  // todavía no hay resultados (falta buscar el período), avisa y espera.
  async function revisarTarea() {
    if (corriendo) return;
    const tarea = await leerTarea();
    if (!tarea || tarea.id === ultimaTareaVista) return;
    if (!hayResultados()) {
      ponerEstado(`Hay ${tarea.marcar.length} factura(s) para marcar: buscá los comprobantes del período y se tildan solas.`);
      return;
    }
    await ejecutar(tarea);
  }

  // Aviso del service worker cuando la app manda una lista nueva.
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || msg.action !== 'CDC_IMPUTAR_REVISAR' || sender.tab) return false;
    ultimaTareaVista = '';
    void revisarTarea();
    sendResponse({ ok: true, enPagina: true });
    return false;
  });

  setInterval(() => { void revisarTarea(); }, 2000);
  setTimeout(() => { void revisarTarea(); }, 1200);

  globalThis.EkuCdcImputar = { revisarTarea };
})();
