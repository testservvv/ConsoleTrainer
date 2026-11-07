'use strict';
/* =====================================================================
   Start der Anwendung: Skalierung, globale Ereignisse, Takt.
   ===================================================================== */
(function main() {
  const app = document.getElementById('app');
  App.root = app;
  App.layer = document.getElementById('layer');
  function fit() {
    const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    App.scale = s;
    const x = (window.innerWidth - 1920 * s) / 2, y = (window.innerHeight - 1080 * s) / 2;
    app.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    document.body.classList.toggle('narrow', window.innerWidth < 700 && window.innerHeight > window.innerWidth);
    UI.changed(true);
  }
  window.addEventListener('resize', fit);
  fit();
  App.loadData();
  UI.initTips();
  window.addEventListener('keydown', (e) => Shell.onKey(e));
  window.addEventListener('beforeunload', () => App.save());
  document.addEventListener('visibilitychange', () => { if (document.hidden) App.save(); });
  app.addEventListener('contextmenu', (e) => { if (!e.target.closest('input')) e.preventDefault(); });
  Engine.start();
  // Anzeige-Takt; Engine-Änderungen (Tally, Loudness) regelmäßig auffrischen
  requestAnimationFrame(Shell.frame);
  setInterval(() => { if (App.sys && App.online()) UI.changed(true); }, 250);
  Startup.productSelection();
})();
