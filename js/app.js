// Punto de entrada: estado de la app, búsqueda y refresco de tiempos, cronómetro de CRTM y
// cableado de eventos. Las piezas reutilizables viven en api.js, favorites.js, ui.js y pwa.js.

import {
  API_STATUS_CHECKS,
  compareByEta,
  measureApiLatency,
  normalizeNetwork,
  requestArrivals,
  requestNearbyStops,
  requestStopLocation,
  requestStopSchedule,
} from './api.js';
import {
  buildExportData,
  fillFavoriteNameIfMissing,
  getFavorites,
  hasValidCoords,
  importFavoritesData,
  isFavorite,
  setFavoriteCoords,
  toggleFavorite,
  toggleFavoriteLine,
} from './favorites.js';
import {
  ICON_HEART,
  createOverlay,
  flashButtonText,
  formatBufferLabel,
  formatScheduleFallback,
  formatTime,
  hideStatus,
  initDisplayPreferences,
  injectStaticIcons,
  renderApiStatusPending,
  renderApiStatusResults,
  renderArrivalsList,
  renderFavoritePreview,
  renderFavoritesList,
  renderNearbyList,
  showStatus,
} from './ui.js';
import { registerServiceWorker } from './pwa.js';

const REFRESH_INTERVAL_MS = 30_000;
// Espera entre refrescos tras 0, 1, 2… fallos seguidos (tope en el último valor).
const REFRESH_BACKOFF_MS = [REFRESH_INTERVAL_MS, 60_000, 120_000];
const LAST_STOP_KEY = 'busya:lastStopId';
const LAST_NETWORK_KEY = 'busya:lastNetwork';
const CRTM_BUFFER_KEY = 'busya:crtmDelayBufferSeconds';
const CRTM_DELAY_SAMPLES_KEY = 'busya:crtmDelaySamples';
const CRTM_DELAY_SAMPLES_MAX = 20;
const CRTM_DELAY_MIN_SAMPLES_FOR_SUGGESTION = 3;
// El desfase de CRTM varía mucho de una época a otra: solo cuentan las mediciones recientes.
const CRTM_DELAY_SAMPLE_MAX_AGE_DAYS = 7;
const CRTM_DELAY_SAMPLE_MAX_AGE_MS = CRTM_DELAY_SAMPLE_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
const CRTM_BUFFER_STEP_SECONDS = 30; // mismo paso que las opciones de #crtm-buffer-pref
const CRTM_BUFFER_MAX_SECONDS = 300; // tope del propio selector

const $ = (id) => document.getElementById(id);
const form = $('stop-form');
const stopInput = $('stop-id');
const searchBtn = $('search-btn');
const resultsEl = $('results');
const stopNameEl = $('stop-name');
const lastUpdatedEl = $('last-updated');
const arrivalsListEl = $('arrivals-list');
const refreshBtn = $('refresh-btn');
const favoriteBtn = $('favorite-btn');
const shareBtn = $('share-btn');
const favoritesManageListEl = $('favorites-manage-list');
const favoritesEmptyEl = $('favorites-empty');
const favoritesExportBtn = $('favorites-export');
const favoritesImportBtn = $('favorites-import');
const favoritesImportInput = $('favorites-import-input');
const apiStatusListEl = $('api-status-list');
const networkToggleBtns = document.querySelectorAll('.network-toggle__btn');
const nearbyBtn = $('nearby-btn');
const nearbyResultsEl = $('nearby-results');
const nearbyListEl = $('nearby-list');
const crtmBufferSelect = $('crtm-buffer-pref');
const crtmBufferSuggestionEl = $('crtm-buffer-suggestion');
const crtmBufferSuggestionTextEl = $('crtm-buffer-suggestion-text');
const crtmConfirmBanner = $('crtm-confirm-banner');
const crtmConfirmTextEl = $('crtm-confirm-text');

// --- Estado ---

let currentStopId = null;
let currentStopName = null;
let currentNetwork = 'emt';

// Parada+red realmente pintadas (currentStopId/currentNetwork ya apuntan a la búsqueda en
// curso antes de que responda). Sirve para no borrar datos buenos por un fallo puntual.
let renderedStopId = null;
let renderedNetwork = null;
let lastSuccessAt = null;
let lastArrivals = []; // para repintar (línea favorita, ajuste de CRTM) sin pedir datos

let refreshTimer = null;
let consecutiveFailures = 0;
let lastFetchAt = 0;
let arrivalsController = null; // AbortController de la petición de tiempos en vuelo

// Horario por línea de la última parada de EMT: { stopId, name, byLine: Map }. Casi no
// cambia, así que se pide una vez por parada, no en cada refresco.
let schedule = null;
let schedulePromise = null;
let schedulePromiseStopId = null;

// Invalida lo que dependa de la ubicación y siga en vuelo (paradas cercanas, favorita más
// cercana al abrir): cualquier búsqueda o cambio de red del usuario gana.
let nearbyRequestId = 0;
let pendingCrtmConfirmation = null; // { line, destination, predictedAt } | null

// --- Arranque de la interfaz ---

injectStaticIcons();
initDisplayPreferences({ themeSelect: $('theme-pref'), motionSelect: $('motion-pref') });

const helpOverlay = createOverlay({
  overlay: $('help-overlay'),
  panel: document.querySelector('.help-panel'),
  closeBtn: $('help-close'),
  // Las mediciones caducan: con la app abierta días, la sugerencia puede haber cambiado.
  onOpen: () => updateCrtmBufferSuggestion(),
});
const favoritesOverlay = createOverlay({
  overlay: $('favorites-overlay'),
  panel: document.querySelector('.favorites-modal'),
  closeBtn: $('favorites-close'),
  onOpen: renderFavoritesPanel,
});
const apiStatusOverlay = createOverlay({
  overlay: $('api-status-overlay'),
  panel: document.querySelector('.api-status-panel'),
  closeBtn: $('api-status-close'),
  onOpen: checkApiStatus,
});

$('help-open').addEventListener('click', helpOverlay.open);
$('favorites-open').addEventListener('click', favoritesOverlay.open);
$('api-status-open').addEventListener('click', apiStatusOverlay.open);
$('api-status-recheck').addEventListener('click', checkApiStatus);

// --- Ajuste y cronómetro de CRTM ---
// Las predicciones de CRTM suelen adelantarse un poco a la llegada real. El ajuste lo elige
// el usuario (0 por defecto) y solo cambia lo que se muestra; estimateArrive sigue siendo la
// predicción original.

function getCrtmDelayBufferSeconds() {
  const stored = Number(localStorage.getItem(CRTM_BUFFER_KEY));
  return Number.isFinite(stored) && stored >= 0 ? stored : 0;
}

// Segundos que se muestran. El cronómetro mide contra la predicción original: si midiera
// contra la ajustada, cada sugerencia aplicada desplazaría las muestras siguientes.
function displayEta(arrival, network) {
  const seconds = arrival.estimateArrive;
  if (network !== 'crtm' || !Number.isFinite(seconds)) return seconds;
  return seconds + getCrtmDelayBufferSeconds();
}

// Mediciones de los últimos CRTM_DELAY_SAMPLE_MAX_AGE_DAYS días, como { seconds, at }. Las
// guardadas antes de que llevaran fecha (números sueltos) se descartan: no se sabe su edad.
function getCrtmDelaySamples() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CRTM_DELAY_SAMPLES_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    const oldest = Date.now() - CRTM_DELAY_SAMPLE_MAX_AGE_MS;
    return parsed.filter((s) => Number.isFinite(s?.seconds) && Number.isFinite(s?.at) && s.at >= oldest);
  } catch (err) {
    console.warn('No se pudieron leer las muestras del cronómetro de CRTM:', err);
    return [];
  }
}

// Se guardan sin recortar (incluidos negativos, si el bus llegó antes): el recorte a un
// rango razonable se hace solo al convertir la media en sugerencia. Guardar también purga
// las caducadas.
function addCrtmDelaySample(seconds) {
  const samples = [...getCrtmDelaySamples(), { seconds, at: Date.now() }].slice(-CRTM_DELAY_SAMPLES_MAX);
  localStorage.setItem(CRTM_DELAY_SAMPLES_KEY, JSON.stringify(samples));
}

function computeSuggestedCrtmBufferSeconds(samples) {
  if (samples.length < CRTM_DELAY_MIN_SAMPLES_FOR_SUGGESTION) return null;
  const average = samples.reduce((sum, s) => sum + s.seconds, 0) / samples.length;
  const stepped = Math.round(average / CRTM_BUFFER_STEP_SECONDS) * CRTM_BUFFER_STEP_SECONDS;
  return Math.min(CRTM_BUFFER_MAX_SECONDS, Math.max(0, stepped));
}

// Solo se sugiere si hay bastantes muestras y la media difiere del ajuste actual. Nunca se
// aplica sola: solo con "Aplicar".
function updateCrtmBufferSuggestion() {
  const samples = getCrtmDelaySamples();
  const suggested = computeSuggestedCrtmBufferSeconds(samples);
  if (suggested === null || suggested === getCrtmDelayBufferSeconds()) {
    crtmBufferSuggestionEl.hidden = true;
    return;
  }
  crtmBufferSuggestionTextEl.textContent =
    `Según tus ${samples.length} confirmaciones de los últimos ${CRTM_DELAY_SAMPLE_MAX_AGE_DAYS} días, ` +
    `el desfase medio es ${formatBufferLabel(suggested)}.`;
  crtmBufferSuggestionEl.dataset.suggestedSeconds = String(suggested);
  crtmBufferSuggestionEl.hidden = false;
}

// El ajuste solo cambia lo que se muestra: basta con repintar lo que ya hay.
function rerenderCrtmArrivals() {
  if (!resultsEl.hidden && renderedNetwork === 'crtm') renderCurrentArrivals('crtm');
}

crtmBufferSelect.value = String(getCrtmDelayBufferSeconds());
crtmBufferSelect.addEventListener('change', () => {
  localStorage.setItem(CRTM_BUFFER_KEY, crtmBufferSelect.value);
  rerenderCrtmArrivals();
  updateCrtmBufferSuggestion();
});

$('crtm-buffer-suggestion-apply').addEventListener('click', () => {
  const suggested = Number(crtmBufferSuggestionEl.dataset.suggestedSeconds);
  if (!Number.isFinite(suggested)) return;
  crtmBufferSelect.value = String(suggested);
  localStorage.setItem(CRTM_BUFFER_KEY, String(suggested));
  crtmBufferSuggestionEl.hidden = true;
  rerenderCrtmArrivals();
});

updateCrtmBufferSuggestion();

// El usuario arranca el cronómetro tocando el tiempo de la llegada que espera. Se guarda una
// foto fija de la predicción (la lista puede seguir cambiando) y se confirma en el aviso.
function armCrtmConfirmation(line, destination, estimateArriveSeconds) {
  pendingCrtmConfirmation = { line, destination, predictedAt: Date.now() + estimateArriveSeconds * 1000 };
  const predictedTimeLabel = formatTime(new Date(pendingCrtmConfirmation.predictedAt));
  crtmConfirmTextEl.textContent =
    `Cronometrando ${line}${destination ? ` (${destination})` : ''} — CRTM decía ${predictedTimeLabel}.`;
  crtmConfirmBanner.hidden = false;
}

function cancelCrtmConfirmation() {
  pendingCrtmConfirmation = null;
  crtmConfirmBanner.hidden = true;
}

$('crtm-confirm-cancel-btn').addEventListener('click', cancelCrtmConfirmation);
$('crtm-confirm-arrived-btn').addEventListener('click', () => {
  if (!pendingCrtmConfirmation) return;
  addCrtmDelaySample(Math.round((Date.now() - pendingCrtmConfirmation.predictedAt) / 1000));
  cancelCrtmConfirmation();
  updateCrtmBufferSuggestion();
});

// --- Búsqueda ---

networkToggleBtns.forEach((btn) => {
  btn.addEventListener('click', () => setNetwork(btn.dataset.network, { resetResults: true }));
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const stopId = stopInput.value.trim();
  if (stopId) searchStop(stopId, currentNetwork);
});

refreshBtn.addEventListener('click', () => {
  if (currentStopId) fetchArrivals(currentStopId, currentNetwork, true);
});

// Sin `return` temprano cuando la red no cambia: en el arranque hace falta igualmente para
// poner la clase de color de #search-btn. resetResults (solo desde el selector) limpia la
// parada en pantalla, porque el mismo número es otra parada en la otra red.
function setNetwork(network, { resetResults = false } = {}) {
  const changed = network !== currentNetwork;
  currentNetwork = network;
  networkToggleBtns.forEach((btn) => {
    const active = btn.dataset.network === network;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  stopInput.placeholder = network === 'crtm' ? 'Ej. 06002' : 'Ej. 72';
  searchBtn.classList.toggle('network-emt', network === 'emt');

  if (changed && resetResults) {
    stopAutoRefresh();
    arrivalsController?.abort();
    arrivalsController = null;
    currentStopId = null;
    currentStopName = null;
    renderedStopId = null;
    renderedNetwork = null;
    lastArrivals = [];
    resultsEl.hidden = true;
    nearbyResultsEl.hidden = true;
    nearbyRequestId++;
    hideStatus();
    updateFavoriteBtn();
    cancelCrtmConfirmation();
    const url = new URL(window.location.href);
    url.searchParams.delete('stop');
    url.searchParams.set('network', network);
    history.replaceState(null, '', url);
  }
}

function searchStop(stopId, network = currentNetwork) {
  nearbyResultsEl.hidden = true;
  nearbyRequestId++;
  cancelCrtmConfirmation();
  setNetwork(network);
  currentStopId = stopId;
  consecutiveFailures = 0; // el backoff de la parada anterior no se hereda
  localStorage.setItem(LAST_STOP_KEY, stopId);
  localStorage.setItem(LAST_NETWORK_KEY, network);
  updateUrlForStop(stopId, network);
  fetchArrivals(stopId, network, true);
  // Solo EMT necesita el horario de respaldo: CRTM siempre da una hora de paso.
  if (network === 'emt') ensureStopSchedule(stopId);
}

// La URL lleva siempre la parada actual, para compartirla o guardarla. replaceState para no
// llenar el historial con cada búsqueda.
function updateUrlForStop(stopId, network) {
  const url = new URL(window.location.href);
  url.searchParams.set('stop', stopId);
  url.searchParams.set('network', network);
  history.replaceState(null, '', url);
}

// --- Horario de EMT ---

function ensureStopSchedule(stopId) {
  if (schedule?.stopId === stopId) return Promise.resolve();
  if (schedulePromiseStopId === stopId) return schedulePromise;
  schedulePromiseStopId = stopId;
  schedulePromise = loadStopSchedule(stopId).finally(() => {
    if (schedulePromiseStopId === stopId) schedulePromiseStopId = null;
  });
  return schedulePromise;
}

async function loadStopSchedule(stopId) {
  try {
    const result = await requestStopSchedule(stopId);
    if (!result) return;
    schedule = { stopId, ...result };

    // Si esta parada ya está en pantalla, se repinta con lo que ya hay (nombre y horario
    // de respaldo) sin volver a pedir los tiempos.
    const isShown = !resultsEl.hidden && renderedStopId === stopId && renderedNetwork === 'emt';
    if (isShown && currentStopId === stopId && currentNetwork === 'emt') {
      if (!currentStopName && schedule.name) renderStopName(schedule.name, 'emt');
      renderCurrentArrivals('emt');
    }
  } catch (err) {
    console.warn(`No se pudo cargar el horario de la parada ${stopId}:`, err.message);
  }
}

function scheduleTextFor(line) {
  if (currentNetwork !== 'emt' || schedule?.stopId !== currentStopId) return '';
  return formatScheduleFallback(schedule.byLine.get(String(line)));
}

// Una fila por línea solo con el horario (EMT código 80 con la parada conocida).
function scheduleOnlyArrivals() {
  return [...schedule.byLine.values()].map((info) => ({
    line: info.label ?? info.line,
    destination: info.direction === 'A' ? info.headerA : info.headerB,
    estimateArrive: null,
    distanceMeters: null,
  }));
}

// --- Refresco automático ---

function stopAutoRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = null;
}

function nextRefreshDelay() {
  return REFRESH_BACKOFF_MS[Math.min(consecutiveFailures, REFRESH_BACKOFF_MS.length - 1)];
}

// Con la pestaña oculta no se programa nada: se retoma en visibilitychange.
function scheduleRefresh(delay = nextRefreshDelay()) {
  stopAutoRefresh();
  if (!currentStopId || document.hidden) return;
  refreshTimer = setTimeout(() => {
    if (currentStopId) fetchArrivals(currentStopId, currentNetwork);
  }, delay);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopAutoRefresh();
    return;
  }
  if (!currentStopId || arrivalsController) return;
  const elapsed = Date.now() - lastFetchAt;
  if (elapsed > REFRESH_INTERVAL_MS) fetchArrivals(currentStopId, currentNetwork);
  else scheduleRefresh(Math.max(0, nextRefreshDelay() - elapsed));
});

// --- Tiempos de paso ---

async function fetchArrivals(stopId, network, isExplicitSearch = false) {
  // "Buscando parada…" solo en la primera carga: en cada refresco hacía saltar el panel.
  const isFirstLoad = resultsEl.hidden;
  if (isFirstLoad) showStatus('Buscando parada…', 'loading');

  // Una petición nueva cancela la anterior: una respuesta antigua nunca llega a pintarse.
  arrivalsController?.abort();
  const controller = new AbortController();
  arrivalsController = controller;
  stopAutoRefresh();
  lastFetchAt = Date.now();

  try {
    const data = await requestArrivals(stopId, network, { signal: controller.signal });
    if (controller.signal.aborted) return;

    if (data.realtimeUnavailable) {
      // EMT usa el mismo código para una parada inexistente y para una real sin tiempo real
      // ahora mismo: si /detail/ la conoce, se muestra su horario en vez de un error.
      await ensureStopSchedule(stopId);
      if (controller.signal.aborted) return;
      if (schedule?.stopId !== stopId || schedule.byLine.size === 0) {
        throw new Error('Parada no disponible actualmente o inexistente');
      }
      renderArrivals({ stopName: null, arrivals: scheduleOnlyArrivals() }, network);
    } else {
      renderArrivals(data, network);
    }
    consecutiveFailures = 0;
  } catch (err) {
    if (controller.signal.aborted) return;
    consecutiveFailures++;
    console.error(`Petición de la parada ${stopId} falló:`, err.message);

    // Si en pantalla hay datos buenos de esta misma parada, se conservan con un aviso. Si son
    // de otra parada, no: eso se avisa como error.
    const hasMatchingDataShown = !resultsEl.hidden && renderedStopId === stopId && renderedNetwork === network;
    if (hasMatchingDataShown) {
      showOfflineNotice();
      return;
    }

    // El refresco automático se traga los fallos en silencio; una carga o búsqueda, no.
    if (isFirstLoad || isExplicitSearch) {
      showStatus(`No se pudo obtener la parada ${stopId}: ${err.message}`, 'error');
      resultsEl.hidden = true;
    }
  } finally {
    // Solo la petición vigente programa el siguiente refresco (con backoff si ha fallado).
    if (arrivalsController === controller) {
      arrivalsController = null;
      scheduleRefresh();
    }
  }
}

// Sustituye el "Actualizado HH:MM:SS"; el próximo renderArrivals que funcione lo limpia.
function showOfflineNotice() {
  const minutes = lastSuccessAt ? Math.max(0, Math.round((Date.now() - lastSuccessAt.getTime()) / 60_000)) : null;
  const agoText = minutes == null ? '' : minutes < 1 ? 'de hace un momento' : `de hace ${minutes} min`;
  lastUpdatedEl.textContent = `Sin conexión — datos ${agoText}`.trim();
  lastUpdatedEl.classList.add('last-updated--offline');
}

function renderArrivals({ stopName, arrivals }, network) {
  // /arrives/ a veces no trae nombre; /detail/ sí, así que se usa de respaldo.
  const fallbackName = network === 'emt' && schedule?.stopId === currentStopId ? schedule.name : null;
  renderStopName(stopName || fallbackName, network);

  lastArrivals = arrivals;
  renderCurrentArrivals(network);

  renderedStopId = currentStopId;
  renderedNetwork = network;
  lastSuccessAt = new Date();
  lastUpdatedEl.classList.remove('last-updated--offline');
  lastUpdatedEl.textContent = `Actualizado ${formatTime(lastSuccessAt)}`;
  hideStatus();
  resultsEl.hidden = false;
}

function renderStopName(name, network) {
  currentStopName = name || null;
  stopNameEl.textContent = currentStopName ? `${currentStopName} (parada ${currentStopId})` : `Parada ${currentStopId}`;
  fillFavoriteNameIfMissing(currentStopId, network, currentStopName);
  updateFavoriteBtn();
}

function renderCurrentArrivals(network) {
  renderArrivalsList(arrivalsListEl, lastArrivals, network, {
    displayEta: (arrival) => displayEta(arrival, network),
    scheduleText: scheduleTextFor,
    onToggleLine: (line) => {
      toggleFavoriteLine(line, network);
      renderCurrentArrivals(network);
    },
    onTime: (arrival) => armCrtmConfirmation(arrival.line, arrival.destination, arrival.estimateArrive),
  });
}

// --- Favoritos ---

favoriteBtn.addEventListener('click', () => {
  if (!currentStopId) return;
  toggleFavorite(currentStopId, currentNetwork, currentStopName);
  updateFavoriteBtn();
  // Se piden ya sus coordenadas, para que la próxima apertura no tenga que esperarlas.
  if (isFavorite(currentStopId, currentNetwork)) ensureFavoriteCoords();
});

function updateFavoriteBtn() {
  const active = Boolean(currentStopId) && isFavorite(currentStopId, currentNetwork);
  // Mismo icono en los dos estados: el relleno lo pone .active en CSS.
  if (!favoriteBtn.querySelector('svg')) favoriteBtn.innerHTML = ICON_HEART;
  favoriteBtn.classList.toggle('active', active);
  // aria-label manda sobre title para lectores de pantalla: hay que cambiar los dos.
  const label = active ? 'Quitar de favoritos' : 'Guardar como favorita';
  favoriteBtn.title = label;
  favoriteBtn.setAttribute('aria-label', label);
}

function renderFavoritesPanel() {
  renderFavoritesList(favoritesManageListEl, favoritesEmptyEl, getFavorites(), {
    onView: (fav, network) => {
      favoritesOverlay.close();
      stopInput.value = fav.stopId;
      searchStop(fav.stopId, network);
    },
    onChanged: () => {
      renderFavoritesPanel();
      updateFavoriteBtn();
    },
    loadPreview: loadFavoriteCardPreview,
  });
}

// Vistazo de las 2 próximas llegadas en cada tarjeta, una vez al abrir el panel. Si falla se
// avisa en la propia tarjeta, no con el estado de error de toda la app.
async function loadFavoriteCardPreview(fav, network, previewEl) {
  try {
    const { arrivals } = await requestArrivals(fav.stopId, network);
    if (arrivals.length === 0) {
      renderFavoritePreview(previewEl, { state: 'empty' });
      return;
    }
    const items = [...arrivals]
      .sort(compareByEta)
      .slice(0, 2)
      .map((arrival) => ({ line: arrival.line, seconds: displayEta(arrival, network) }));
    renderFavoritePreview(previewEl, { state: 'items', items, network });
  } catch (err) {
    console.warn(`Vista previa del favorito ${fav.stopId} (${network}) fallida:`, err.message);
    renderFavoritePreview(previewEl, { state: 'error' });
  }
}

// Exportar/importar: la única forma de llevar los favoritos a otro navegador.
favoritesExportBtn.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(buildExportData(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `busya-favoritos-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

favoritesImportBtn.addEventListener('click', () => favoritesImportInput.click());

favoritesImportInput.addEventListener('change', async () => {
  const file = favoritesImportInput.files?.[0];
  // Se limpia ya para que elegir el mismo archivo otra vez vuelva a disparar "change".
  favoritesImportInput.value = '';
  if (!file) return;

  try {
    const added = importFavoritesData(JSON.parse(await file.text()));
    renderFavoritesPanel();
    updateFavoriteBtn();
    if (!resultsEl.hidden && renderedNetwork) renderCurrentArrivals(renderedNetwork);
    flashButtonText(favoritesImportBtn, `✓ ${added} añadidos`);
  } catch (err) {
    console.warn('No se pudo importar el archivo de favoritos:', err);
    flashButtonText(favoritesImportBtn, 'Archivo no válido');
  }
});

// --- Compartir ---

// La URL ya es el enlace a la parada. Web Share API si existe; si no, portapapeles.
shareBtn.addEventListener('click', async () => {
  if (!currentStopId) return;

  const shareData = {
    title: `BusYa · ${currentStopName || `Parada ${currentStopId}`}`,
    text: `Tiempos de paso de ${currentStopName || `la parada ${currentStopId}`} en BusYa`,
    url: window.location.href,
  };

  if (navigator.share) {
    try {
      await navigator.share(shareData);
    } catch (err) {
      // AbortError = se cerró el diálogo sin elegir nada; no es un fallo.
      if (err.name !== 'AbortError') console.warn('No se pudo compartir la parada:', err);
    }
    return;
  }

  try {
    await navigator.clipboard.writeText(shareData.url);
    // innerHTML, no textContent: el botón lleva un SVG que hay que restaurar.
    const originalHTML = shareBtn.innerHTML;
    shareBtn.textContent = '✓';
    setTimeout(() => {
      shareBtn.innerHTML = originalHTML;
    }, 1500);
  } catch (err) {
    console.warn('No se pudo copiar el enlace al portapapeles:', err);
  }
});

// --- Paradas cercanas ---

const GEOLOCATION_ERROR_MESSAGES = {
  1: 'Has denegado el permiso de ubicación — puedes escribir el número de parada a mano.',
  2: 'No se ha podido determinar tu ubicación.',
  3: 'La búsqueda de tu ubicación ha tardado demasiado.',
};

nearbyBtn.addEventListener('click', searchNearbyStops);
$('nearby-close').addEventListener('click', () => {
  nearbyResultsEl.hidden = true;
  nearbyRequestId++; // que una búsqueda aún en vuelo no reabra el panel
});

// Cada paso asíncrono comprueba nearbyRequestId: si el usuario ya buscó otra parada o
// cerró el panel, el resultado se descarta.
function searchNearbyStops() {
  const requestId = ++nearbyRequestId;

  if (!('geolocation' in navigator)) {
    nearbyResultsEl.hidden = true;
    showStatus('Este navegador no admite geolocalización.', 'error');
    return;
  }

  resultsEl.hidden = true;
  nearbyResultsEl.hidden = true;
  showStatus('Buscando tu ubicación…', 'loading');

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      if (requestId !== nearbyRequestId) return;
      showStatus('Buscando paradas cercanas…', 'loading');
      try {
        const stops = await requestNearbyStops(position.coords.latitude, position.coords.longitude);
        if (requestId !== nearbyRequestId) return;
        if (stops.length === 0) {
          showStatus('No se han encontrado paradas a menos de 300 m.', 'error');
          return;
        }
        hideStatus();
        renderNearbyList(nearbyListEl, stops, (stop) => {
          stopInput.value = stop.stopId;
          searchStop(stop.stopId, stop.network);
        });
        nearbyResultsEl.hidden = false;
      } catch (err) {
        if (requestId !== nearbyRequestId) return;
        showStatus(`No se han podido buscar paradas cercanas: ${err.message}`, 'error');
      }
    },
    (err) => {
      if (requestId !== nearbyRequestId) return;
      showStatus(GEOLOCATION_ERROR_MESSAGES[err.code] ?? 'No se ha podido obtener tu ubicación.', 'error');
    },
    { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 }
  );
}

// --- Favorita más cercana al abrir ---

// Una posición de hace unos minutos basta para elegir parada y responde al instante.
const BOOT_GEOLOCATION_OPTIONS = { enableHighAccuracy: false, timeout: 8_000, maximumAge: 5 * 60_000 };

function getCurrentPosition(options) {
  return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, options));
}

// Pide las coordenadas de los favoritos que aún no las tienen (una vez por favorito). Nunca
// falla: un favorito sin coordenadas simplemente no compite por ser el más cercano.
async function ensureFavoriteCoords() {
  const missing = getFavorites().filter((fav) => !hasValidCoords(fav));
  await Promise.all(
    missing.map(async (fav) => {
      const network = normalizeNetwork(fav.network);
      try {
        setFavoriteCoords(fav.stopId, network, await requestStopLocation(fav.stopId, network));
      } catch (err) {
        console.warn(`No se pudo obtener la ubicación de la parada ${fav.stopId} (${network}).`, err);
      }
    })
  );
}

// Solo para ordenar distancias cortas: basta la aproximación equirectangular.
function squaredDistance(a, b) {
  const dLat = a.latitude - b.latitude;
  const dLon = (a.longitude - b.longitude) * Math.cos((a.latitude * Math.PI) / 180);
  return dLat * dLat + dLon * dLon;
}

function nearestFavorite(position) {
  let best = null;
  let bestDistance = Infinity;
  for (const fav of getFavorites()) {
    if (!hasValidCoords(fav)) continue;
    const distance = squaredDistance(position, fav.coords);
    if (distance < bestDistance) [best, bestDistance] = [fav, distance];
  }
  return best;
}

async function isGeolocationDenied() {
  try {
    return (await navigator.permissions?.query({ name: 'geolocation' }))?.state === 'denied';
  } catch {
    return false; // navegadores sin Permissions API para geolocalización: se intenta igual
  }
}

// Al abrir sin enlace a una parada: carga la favorita más cercana. Si no hay ubicación (sin
// permiso, lenta, fallo) o ningún favorito tiene coordenadas, la última parada consultada.
async function openNearestFavorite(fallbackStopId, fallbackNetwork) {
  const requestId = ++nearbyRequestId;
  const isStale = () => requestId !== nearbyRequestId || document.activeElement === stopInput;
  const openStop = (stopId, network) => {
    hideStatus();
    if (!stopId) return;
    stopInput.value = stopId;
    searchStop(stopId, network);
  };

  if (!('geolocation' in navigator) || (await isGeolocationDenied())) {
    if (requestId === nearbyRequestId) openStop(fallbackStopId, fallbackNetwork);
    return;
  }

  showStatus('Buscando tu parada favorita más cercana…', 'loading');
  try {
    const [position] = await Promise.all([getCurrentPosition(BOOT_GEOLOCATION_OPTIONS), ensureFavoriteCoords()]);
    // Si el usuario ya buscó algo o está escribiendo, no se le cambia la parada debajo.
    if (isStale()) {
      if (requestId === nearbyRequestId) hideStatus();
      return;
    }
    const nearest = nearestFavorite(position.coords);
    if (nearest) openStop(nearest.stopId, normalizeNetwork(nearest.network));
    else openStop(fallbackStopId, fallbackNetwork);
  } catch (err) {
    console.warn('No se pudo elegir la favorita más cercana; se abre la última parada.', err);
    if (isStale()) {
      if (requestId === nearbyRequestId) hideStatus();
      return;
    }
    openStop(fallbackStopId, fallbackNetwork);
  }
}

// --- Estado de las APIs ---

// Peticiones reales: solo bajo demanda (al abrir el panel o con "Comprobar de nuevo").
async function checkApiStatus() {
  renderApiStatusPending(apiStatusListEl, API_STATUS_CHECKS);
  renderApiStatusResults(apiStatusListEl, await Promise.all(API_STATUS_CHECKS.map(measureApiLatency)));
}

// --- Diagnóstico temporal (solo app instalada): medidas del panel de favoritos ---

function measureLayout() {
  const probe = (styles) => {
    const el = document.createElement('div');
    Object.assign(el.style, { position: 'fixed', top: '0', left: '0', width: '1px', visibility: 'hidden', pointerEvents: 'none' }, styles);
    document.body.appendChild(el);
    const rect = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const result = { h: Math.round(rect.height), pt: Math.round(parseFloat(cs.paddingTop)), pb: Math.round(parseFloat(cs.paddingBottom)) };
    el.remove(); // después de leer: el estilo calculado de un nodo fuera del DOM viene vacío
    return result;
  };
  const unit = (u) => probe({ height: `100${u}` }).h;
  const safe = probe({ height: '0', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' });
  const box = (sel) => {
    const r = document.querySelector(sel).getBoundingClientRect();
    return `${Math.round(r.top)}-${Math.round(r.bottom)}`;
  };
  const overlayStyle = getComputedStyle($('favorites-overlay'));
  return `pantalla ${screen.height} · innerHeight ${innerHeight} · visual ${Math.round(visualViewport?.height ?? 0)}` +
    ` (desde ${Math.round(visualViewport?.offsetTop ?? 0)}) · html ${document.documentElement.clientHeight}` +
    ` · vh ${unit('vh')} · dvh ${unit('dvh')} · svh ${unit('svh')} · lvh ${unit('lvh')} · inset0 ${probe({ bottom: '0' }).h}` +
    ` · seguras ${safe.pt}/${safe.pb} · overlay ${box('#favorites-overlay')} (relleno ${parseFloat(overlayStyle.paddingTop)}/${parseFloat(overlayStyle.paddingBottom)})` +
    ` · panel ${box('.favorites-modal')} · botones ${box('.favorites-io')} · scrollY ${Math.round(scrollY)}`;
}

if (window.matchMedia('(display-mode: standalone)').matches) {
  const layoutDebugEl = document.createElement('p');
  layoutDebugEl.className = 'api-status-hint layout-debug';
  document.querySelector('.favorites-modal').appendChild(layoutDebugEl);
  $('favorites-open').addEventListener('click', () => {
    // Tras pintar el panel abierto, no antes.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      layoutDebugEl.textContent = `Diagnóstico (temporal): ${measureLayout()}`;
    }));
  });
}

// --- Arranque ---

// Un enlace con ?stop= manda sobre todo; si no, la favorita más cercana; si no se puede
// elegir, la última parada consultada en este navegador.
const urlParams = new URLSearchParams(window.location.search);
const urlStopId = urlParams.get('stop');
const initialNetwork = normalizeNetwork(urlStopId ? urlParams.get('network') : localStorage.getItem(LAST_NETWORK_KEY));
const initialStopId = urlStopId || localStorage.getItem(LAST_STOP_KEY);

setNetwork(initialNetwork);
if (!urlStopId && getFavorites().length > 0) {
  openNearestFavorite(initialStopId, initialNetwork);
} else if (initialStopId) {
  stopInput.value = initialStopId;
  searchStop(initialStopId, initialNetwork);
}

registerServiceWorker({ updateBanner: $('update-banner'), reloadBtn: $('update-reload-btn') });
