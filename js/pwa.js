// Registro del service worker (sw.js cachea solo el shell estático) y aviso de versión nueva.

export function registerServiceWorker({ updateBanner, reloadBtn }) {
  if (!('serviceWorker' in navigator)) return;

  // En la primera visita clients.claim() también dispara "controllerchange" sin que haya
  // ninguna actualización: solo se avisa si ya había un service worker antes.
  const hadControllerBeforeRegister = Boolean(navigator.serviceWorker.controller);

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((err) => console.error('No se pudo registrar el service worker:', err));
  });

  // Una versión nueva toma el control al momento, pero la página sigue con el código viejo
  // cargado. En vez de recargar sola (podría cortar una búsqueda), se ofrece un botón.
  let updateAvailable = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updateAvailable || !hadControllerBeforeRegister) return;
    updateAvailable = true;
    updateBanner.hidden = false;
  });

  reloadBtn.addEventListener('click', () => window.location.reload());

  // El navegador solo revisa sw.js cada ~24 h o al navegar; una PWA que vuelve de segundo
  // plano no navega, así que se comprueba también al volver a ser visible.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => reg?.update())
      .catch((err) => console.warn('No se pudo comprobar si hay una versión nueva:', err));
  });
}
