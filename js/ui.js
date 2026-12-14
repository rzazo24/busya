// Piezas de interfaz reutilizables: iconos, formato, avisos, overlays, preferencias de
// aspecto y pintado de listas/tarjetas. Lo que depende del estado de la app (ajuste de CRTM,
// horario de la parada, qué hacer al tocar algo) llega por parámetro.

import { compareByEta, normalizeNetwork } from './api.js';
import { isFavoriteLine, moveFavorite, removeFavorite, updateFavoriteName } from './favorites.js';

// --- Iconos (SVG de trazo con currentColor, para heredar el color de cada botón) ---

// Todos con el mismo trazo (1.8, extremos redondeados) para que se vean de la misma familia.
export const ICON_HEART =
  '<svg viewBox="0 0 24 24" fill="none" class="icon-heart" aria-hidden="true"><path d="M12 20s-7.4-4.5-9.3-9.2C1.4 7.6 3.4 4.5 6.6 4.5c2.1 0 3.6 1.2 5.4 3.4 1.8-2.2 3.3-3.4 5.4-3.4 3.2 0 5.2 3.1 3.9 6.3C19.4 15.5 12 20 12 20z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
// Solo el glifo, ampliado: el círculo ya lo dibuja el propio .help-btn.
export const ICON_HELP =
  '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><g transform="translate(12 12) scale(1.35) translate(-12 -12)"><path d="M9.2 9.4a2.9 2.9 0 0 1 5.8.4c0 1.8-1.6 2.3-2.4 3-.6.4-.7.9-.7 1.7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="11.9" cy="17.4" r="1.15" fill="currentColor"/></g></svg>';
export const ICON_INFO =
  '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><g transform="translate(12 12) scale(1.35) translate(-12 -12)"><circle cx="12" cy="7.6" r="1.15" fill="currentColor"/><path d="M12 11v5.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></g></svg>';
export const ICON_CLOSE =
  '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
export const ICON_REFRESH =
  '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M19.2 3.8v3.9h-3.9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const ICON_LOCATION =
  '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 21s-6.8-6.3-6.8-11.6C5.2 5.6 8.2 3 12 3s6.8 2.6 6.8 6.4C18.8 14.7 12 21 12 21z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="9.4" r="2.4" stroke="currentColor" stroke-width="1.8"/></svg>';
export const ICON_ARROW_UP =
  '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 19V5.5M6.5 11 12 5.5l5.5 5.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const ICON_ARROW_DOWN =
  '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 5v13.5M6.5 13l5.5 5.5 5.5-5.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// Caja con flecha hacia arriba: el gesto de compartir que se reconoce en iPhone y en Android.
export const ICON_SHARE =
  '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 14.5V3.5M8 7.3l4-3.8 4 3.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.5 10.5H7a1.8 1.8 0 0 0-1.8 1.8v6.4A1.8 1.8 0 0 0 7 20.5h10a1.8 1.8 0 0 0 1.8-1.8v-6.4a1.8 1.8 0 0 0-1.8-1.8h-1.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// Los botones de icono llegan vacíos en el HTML; se rellenan una sola vez aquí.
export function injectStaticIcons() {
  const icons = {
    'favorites-open': ICON_HEART,
    'api-status-open': ICON_INFO,
    'help-open': ICON_HELP,
    'help-close': ICON_CLOSE,
    'favorites-close': ICON_CLOSE,
    'api-status-close': ICON_CLOSE,
    'nearby-close': ICON_CLOSE,
    'crtm-confirm-cancel-btn': ICON_CLOSE,
    'refresh-btn': ICON_REFRESH,
    'share-btn': ICON_SHARE,
    'nearby-btn-icon': ICON_LOCATION,
  };
  for (const [id, svg] of Object.entries(icons)) document.getElementById(id).innerHTML = svg;
}

// Etiqueta corta de red para tarjetas y listas ("CRTM" ocupa menos que "Interurbano").
export const SHORT_NETWORK_LABELS = { emt: 'EMT', crtm: 'CRTM' };

// --- Formato ---

// El servidor ya deja en null las estimaciones poco fiables; typeof NaN también es 'number'.
export function hasReliableEta(seconds) {
  return Number.isFinite(seconds);
}

// Desde 45 min se muestra la hora de paso en vez de una cuenta atrás larga.
const CLOCK_TIME_THRESHOLD_SECONDS = 45 * 60;

export function formatEta(seconds) {
  if (!hasReliableEta(seconds)) return 'Sin estimación';
  if (seconds < 60) return 'Llegando';
  // Trunca como una cuenta atrás real (1:31 → "1 min"), igual que la app de EMT.
  if (seconds < CLOCK_TIME_THRESHOLD_SECONDS) return `${Math.floor(seconds / 60)} min`;
  const arrivalTime = new Date(Date.now() + seconds * 1000);
  return arrivalTime.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

export function etaClass(seconds) {
  if (!hasReliableEta(seconds)) return 'eta-unknown';
  if (seconds < 60) return 'eta-now';
  if (seconds < 300) return 'eta-soon';
  return '';
}

export function formatDistance(meters) {
  if (meters == null) return '';
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${meters} m`;
}

export function formatTime(date) {
  return date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatBufferLabel(seconds) {
  if (seconds === 0) return 'sin ajuste';
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (minutes === 0) return `+${secs} s`;
  if (secs === 0) return `+${minutes} min`;
  return `+${minutes} min ${secs} s`;
}

function parseTimeToMinutes(hhmmss) {
  const match = /^(\d{1,2}):(\d{2})/.exec(hhmmss);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function formatHHMM(hhmmss) {
  return hhmmss.slice(0, 5);
}

// Las líneas nocturnas cruzan medianoche (p. ej. 23:55–06:00).
function isServiceActive(nowMin, startMin, stopMin) {
  if (startMin <= stopMin) return nowMin >= startMin && nowMin <= stopMin;
  return nowMin >= startMin || nowMin <= stopMin;
}

// Texto de horario/frecuencia de una línea (datos de /api/emt-stop-detail) para cuando no
// hay tiempo real fiable.
export function formatScheduleFallback(info) {
  if (!info?.startTime || !info?.stopTime) return '';

  const startMin = parseTimeToMinutes(info.startTime);
  const stopMin = parseTimeToMinutes(info.stopTime);
  if (startMin == null || stopMin == null) return '';

  const now = new Date();
  if (!isServiceActive(now.getHours() * 60 + now.getMinutes(), startMin, stopMin)) {
    return `Fuera de servicio · reanuda ${formatHHMM(info.startTime)}`;
  }

  const minFreq = Number(info.minFreq) || 0;
  const maxFreq = Number(info.maxFreq) || 0;
  const freqText = minFreq && maxFreq
    ? (minFreq === maxFreq ? `cada ${minFreq} min` : `cada ${minFreq}-${maxFreq} min`)
    : null;

  return freqText
    ? `${freqText} · hasta ${formatHHMM(info.stopTime)}`
    : `Servicio hasta ${formatHHMM(info.stopTime)}`;
}

// --- Avisos ---

const statusEl = document.getElementById('status');

export function showStatus(message, kind) {
  statusEl.textContent = message;
  statusEl.className = `status status--${kind}`;
  statusEl.hidden = false;
}

export function hideStatus() {
  statusEl.hidden = true;
}

export function loadingDotsHtml(label) {
  return `<span class="loading-dots" role="status" aria-label="${label}"><span class="loading-dots__dot"></span><span class="loading-dots__dot"></span><span class="loading-dots__dot"></span></span>`;
}

// Confirmación breve en el propio botón, para acciones locales de un panel.
export function flashButtonText(btn, text, ms = 1800) {
  const original = btn.textContent;
  btn.disabled = true;
  btn.textContent = text;
  setTimeout(() => {
    btn.textContent = original;
    btn.disabled = false;
  }, ms);
}

// --- Overlays (diálogos modales) ---

// En táctil (sobre todo iOS) un overlay fijo no impide que el scroll mueva la página de
// detrás: se fija el body mientras haya alguno abierto y se restaura el scroll al cerrar.
let lockedScrollY = 0;
let openOverlayCount = 0;

function lockBodyScroll() {
  if (openOverlayCount === 0) {
    lockedScrollY = window.scrollY;
    document.body.style.position = 'fixed';
    document.body.style.top = `-${lockedScrollY}px`;
    document.body.style.width = '100%';
  }
  openOverlayCount++;
}

function unlockBodyScroll() {
  openOverlayCount = Math.max(0, openOverlayCount - 1);
  if (openOverlayCount === 0) {
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.width = '';
    window.scrollTo(0, lockedScrollY);
  }
}

const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
const overlays = [];
let lastFocusedBeforeOverlay = null;

// Mantiene el foco de Tab/Shift+Tab dentro del panel abierto.
function trapFocusInPanel(event, panel) {
  const focusable = [...panel.querySelectorAll(FOCUSABLE_SELECTOR)].filter((el) => el.offsetParent !== null);
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];

  // Con el foco en el propio diálogo, Shift+Tab saldría del panel.
  if (document.activeElement === panel || !panel.contains(document.activeElement)) {
    if (event.shiftKey) {
      event.preventDefault();
      last.focus();
    }
    return;
  }
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

// Registra un overlay: abrir guarda el foco anterior, bloquea el scroll y enfoca el propio
// diálogo; cerrar (✕, Escape, clic en el fondo) devuelve el foco a donde estaba.
// Se enfoca el diálogo y no el ✕: en iOS un .focus() por script tras un toque pinta el
// anillo de :focus-visible, y el diálogo no lleva anillo. Con teclado, Tab lleva al ✕.
export function createOverlay({ overlay, panel, closeBtn, onOpen }) {
  panel.tabIndex = -1;
  const entry = {
    panel,
    isOpen: () => !overlay.hidden,
    open() {
      onOpen?.();
      lastFocusedBeforeOverlay = document.activeElement;
      overlay.hidden = false;
      lockBodyScroll();
      panel.focus({ preventScroll: true });
    },
    close() {
      if (overlay.hidden) return;
      overlay.hidden = true;
      unlockBodyScroll();
      if (lastFocusedBeforeOverlay && document.contains(lastFocusedBeforeOverlay)) {
        lastFocusedBeforeOverlay.focus();
      }
      lastFocusedBeforeOverlay = null;
    },
  };
  closeBtn.addEventListener('click', entry.close);
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) entry.close();
  });
  overlays.push(entry);
  return entry;
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    overlays.forEach((o) => o.close());
    return;
  }
  if (event.key === 'Tab') {
    const open = overlays.find((o) => o.isOpen());
    if (open) trapFocusInPanel(event, open.panel);
  }
});

// --- Preferencias de aspecto (tema y animaciones) ---

const THEME_KEY = 'busya:themePreference';
const MOTION_KEY = 'busya:motionPreference';
const THEME_COLORS = { dark: '#0a0f0a', light: '#eef2ea' };
const lightSchemeQuery = window.matchMedia('(prefers-color-scheme: light)');

function applyTheme(pref) {
  document.documentElement.setAttribute('data-theme', pref);
  const effective = pref === 'light' || (pref === 'auto' && lightSchemeQuery.matches) ? 'light' : 'dark';
  // <meta name="theme-color"> no puede leer una variable CSS: se actualiza a mano.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[effective]);
}

// Tema: oscuro por defecto (la identidad de BusYa); claro o automático solo si se elige.
// Animaciones: "auto" por defecto, que sigue prefers-reduced-motion (ver data-motion en CSS).
export function initDisplayPreferences({ themeSelect, motionSelect }) {
  const theme = localStorage.getItem(THEME_KEY) || 'dark';
  themeSelect.value = theme;
  applyTheme(theme);
  themeSelect.addEventListener('change', () => {
    localStorage.setItem(THEME_KEY, themeSelect.value);
    applyTheme(themeSelect.value);
  });
  // El CSS ya reacciona solo al cambio del sistema; el <meta> no.
  lightSchemeQuery.addEventListener('change', () => {
    if ((localStorage.getItem(THEME_KEY) || 'dark') === 'auto') applyTheme('auto');
  });

  const motion = localStorage.getItem(MOTION_KEY) || 'auto';
  motionSelect.value = motion;
  document.documentElement.setAttribute('data-motion', motion);
  motionSelect.addEventListener('change', () => {
    localStorage.setItem(MOTION_KEY, motionSelect.value);
    document.documentElement.setAttribute('data-motion', motionSelect.value);
  });
}

// --- Lista de llegadas ---

// Cuántas llegadas de cada línea favorita suben al principio. Sin tope, una parada que sirve
// los dos sentidos de una línea favorita podía tapar el próximo bus de otra línea.
const FAVORITE_LINE_PROMOTE_LIMIT = 3;

// Una lista vacía de EMT es fiable. La de CRTM no siempre: a veces deja de dar tiempos de
// algunas paradas en plena hora de servicio (fallo suyo, visto en vivo), así que no se
// afirma que no haya buses.
const EMPTY_ARRIVALS_TEXT = {
  emt: 'No hay buses en camino ahora mismo.',
  crtm: 'CRTM no da tiempos para esta parada ahora mismo. Si es hora de servicio, puede ser un fallo de CRTM.',
};
const EMPTY_PREVIEW_TEXT = { emt: 'Sin buses ahora.', crtm: 'CRTM no da tiempos ahora.' };

// ctx: { displayEta(arrival), scheduleText(line), onToggleLine(line), onTime(arrival) }
export function renderArrivalsList(listEl, arrivals, network, ctx) {
  listEl.innerHTML = '';

  if (arrivals.length === 0) {
    const li = document.createElement('li');
    li.className = 'arrivals-list__empty';
    li.textContent = EMPTY_ARRIVALS_TEXT[network] ?? EMPTY_ARRIVALS_TEXT.emt;
    listEl.appendChild(li);
    return;
  }

  const promotedCountByLine = new Map();
  const promoted = [];
  const rest = [];
  for (const arrival of [...arrivals].sort(compareByEta)) {
    const key = String(arrival.line);
    const count = promotedCountByLine.get(key) ?? 0;
    if (count < FAVORITE_LINE_PROMOTE_LIMIT && isFavoriteLine(arrival.line, network)) {
      promotedCountByLine.set(key, count + 1);
      promoted.push(arrival);
    } else {
      rest.push(arrival);
    }
  }

  // Solo la llegada más próxima de cada línea de CRTM se puede cronometrar: las siguientes
  // suelen reordenarse antes de llegar y se mediría la equivocada.
  const nearestByLine = new Map();
  if (network === 'crtm') {
    for (const arrival of arrivals) {
      if (!hasReliableEta(arrival.estimateArrive)) continue;
      const key = String(arrival.line);
      const current = nearestByLine.get(key);
      if (!current || arrival.estimateArrive < current.estimateArrive) nearestByLine.set(key, arrival);
    }
  }

  for (const arrival of [...promoted, ...rest]) {
    const isTimeable = nearestByLine.get(String(arrival.line)) === arrival;
    listEl.appendChild(renderArrivalItem(arrival, network, isTimeable, ctx));
  }
}

function renderArrivalItem(arrival, network, isTimeable, ctx) {
  const li = document.createElement('li');
  li.className = 'arrival-item';

  const lineIsFavorite = isFavoriteLine(arrival.line, network);
  const line = document.createElement('button');
  line.type = 'button';
  // Azul para EMT, verde (el acento por defecto) para interurbanos, como los buses reales.
  line.className = [
    'arrival-item__line',
    network === 'emt' ? 'arrival-item__line--emt' : '',
    lineIsFavorite ? 'arrival-item__line--favorite' : '',
  ].filter(Boolean).join(' ');
  line.textContent = arrival.line;
  line.setAttribute('aria-pressed', String(lineIsFavorite));
  line.title = lineIsFavorite ? 'Quitar la línea de favoritas' : 'Marcar la línea como favorita';
  line.addEventListener('click', () => ctx.onToggleLine(arrival.line));

  const destination = document.createElement('span');
  destination.className = 'arrival-item__destination';
  destination.textContent = arrival.destination;

  const shownSeconds = ctx.displayEta(arrival);
  const eta = document.createElement(isTimeable ? 'button' : 'span');
  eta.className = `arrival-item__eta ${etaClass(shownSeconds)}`;
  eta.textContent = formatEta(shownSeconds);
  if (isTimeable) {
    eta.type = 'button';
    eta.classList.add('arrival-item__eta--timeable');
    eta.title = 'Cronometrar esta llegada';
    eta.addEventListener('click', () => ctx.onTime(arrival));
  }

  // Solo EMT da distancia. Sin estimación fiable se muestra el horario de la línea, si se sabe.
  const distance = document.createElement('span');
  distance.className = 'arrival-item__distance';
  if (arrival.distanceMeters != null) {
    distance.textContent = formatDistance(arrival.distanceMeters);
  } else if (!hasReliableEta(arrival.estimateArrive)) {
    distance.textContent = ctx.scheduleText(arrival.line);
  }

  li.append(line, destination, eta, distance);
  return li;
}

// --- Paradas cercanas ---

export function renderNearbyList(listEl, stops, onSelect) {
  listEl.innerHTML = '';
  for (const stop of stops) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nearby-stop';
    btn.addEventListener('click', () => onSelect(stop));

    const top = document.createElement('span');
    top.className = 'nearby-stop__top';

    const badge = document.createElement('span');
    badge.className = 'nearby-stop__network';
    badge.dataset.network = stop.network;
    badge.textContent = SHORT_NETWORK_LABELS[stop.network] ?? stop.network;

    const name = document.createElement('span');
    name.className = 'nearby-stop__name';
    name.textContent = stop.name || `Parada ${stop.stopId}`;

    const distance = document.createElement('span');
    distance.className = 'nearby-stop__distance';
    distance.textContent = formatDistance(stop.distanceMeters);

    top.append(badge, name, distance);

    const lines = document.createElement('span');
    lines.className = 'nearby-stop__lines';
    lines.textContent = stop.lines.join(' · ');

    btn.append(top, lines);
    li.appendChild(btn);
    listEl.appendChild(li);
  }
}

// --- Estado de las APIs ---

function renderApiStatusRow(name, valueText, valueClass) {
  const li = document.createElement('li');
  li.className = 'api-status-row';

  const nameEl = document.createElement('span');
  nameEl.className = 'api-status-row__name';
  nameEl.textContent = name;

  const valueEl = document.createElement('span');
  valueEl.className = `api-status-row__value ${valueClass}`;
  if (valueClass === 'api-status-row__value--pending') valueEl.innerHTML = loadingDotsHtml('Comprobando');
  else valueEl.textContent = valueText;

  li.append(nameEl, valueEl);
  return li;
}

export function renderApiStatusPending(listEl, checks) {
  listEl.innerHTML = '';
  for (const check of checks) listEl.appendChild(renderApiStatusRow(check.name, '', 'api-status-row__value--pending'));
}

export function renderApiStatusResults(listEl, results) {
  listEl.innerHTML = '';
  for (const result of results) {
    if (!result.ok) {
      listEl.appendChild(renderApiStatusRow(result.name, result.message || 'Error', 'api-status-row__value--error'));
      continue;
    }
    if (result.empty) {
      // Responde, pero sin datos donde siempre los hay: aviso, no verde.
      listEl.appendChild(renderApiStatusRow(result.name, `${result.elapsedMs} ms · sin datos`, 'api-status-row__value--slow'));
      continue;
    }
    const valueClass = result.elapsedMs < 1000 ? 'api-status-row__value--ok' : 'api-status-row__value--slow';
    listEl.appendChild(renderApiStatusRow(result.name, `${result.elapsedMs} ms`, valueClass));
  }
}

// --- Panel de favoritos ---

const CONFIRM_REMOVE_MS = 3000; // cuánto queda armado el ✕ de una tarjeta

function iconButton(svg, label, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'help-btn';
  btn.innerHTML = svg;
  btn.setAttribute('aria-label', label);
  btn.addEventListener('click', onClick);
  return btn;
}

// ctx: { onView(fav, network), onChanged(), loadPreview(fav, network, previewEl) }
export function renderFavoritesList(container, emptyEl, favorites, ctx) {
  emptyEl.hidden = favorites.length > 0;
  container.innerHTML = '';
  favorites.forEach((fav, index) => {
    container.appendChild(renderFavoriteCard(fav, index, favorites.length, ctx));
  });
}

function renderFavoriteCard(fav, index, total, ctx) {
  const network = normalizeNetwork(fav.network);
  const card = document.createElement('div');
  card.className = 'panel favorite-card';

  const header = document.createElement('div');
  header.className = 'favorite-card__header';

  const nameInput = document.createElement('input');
  nameInput.type = 'text';
  nameInput.className = 'favorite-card__name';
  nameInput.value = fav.name || '';
  nameInput.placeholder = `Parada ${fav.stopId}`;
  nameInput.setAttribute('aria-label', `Nombre de la parada ${fav.stopId}`);
  nameInput.addEventListener('change', () => updateFavoriteName(fav.stopId, network, nameInput.value.trim()));
  nameInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') nameInput.blur();
  });

  const actions = document.createElement('div');
  actions.className = 'favorite-card__actions';

  const upBtn = iconButton(ICON_ARROW_UP, 'Subir en la lista', () => {
    if (moveFavorite(index, -1)) ctx.onChanged();
  });
  upBtn.disabled = index === 0;

  const downBtn = iconButton(ICON_ARROW_DOWN, 'Bajar en la lista', () => {
    if (moveFavorite(index, 1)) ctx.onChanged();
  });
  downBtn.disabled = index === total - 1;

  // Quitar no tiene deshacer: el primer toque solo arma el botón ("¿Quitar?", misma altura
  // para no desplazar nada) y hace falta un segundo toque. Sin confirm() nativo.
  const removeLabel = `Quitar ${fav.name || fav.stopId} de favoritos`;
  let confirmRemoveTimer = null;
  const removeBtn = iconButton(ICON_CLOSE, removeLabel, () => {
    if (!removeBtn.classList.contains('favorite-card__remove--confirm')) {
      removeBtn.classList.add('favorite-card__remove--confirm');
      removeBtn.textContent = '¿Quitar?';
      removeBtn.setAttribute('aria-label', `Confirmar: ${removeLabel.toLowerCase()}`);
      confirmRemoveTimer = setTimeout(disarmRemoveBtn, CONFIRM_REMOVE_MS);
      return;
    }
    clearTimeout(confirmRemoveTimer);
    removeFavorite(fav.stopId, network);
    ctx.onChanged();
  });
  function disarmRemoveBtn() {
    clearTimeout(confirmRemoveTimer);
    removeBtn.classList.remove('favorite-card__remove--confirm');
    removeBtn.innerHTML = ICON_CLOSE;
    removeBtn.setAttribute('aria-label', removeLabel);
  }

  actions.append(upBtn, downBtn, removeBtn);
  header.append(nameInput, actions);

  const meta = document.createElement('div');
  meta.className = 'favorite-card__meta';

  const metaLeft = document.createElement('div');
  metaLeft.className = 'favorite-card__meta-left';

  const networkEl = document.createElement('span');
  networkEl.className = 'favorite-card__network';
  networkEl.dataset.network = network;
  networkEl.textContent = SHORT_NETWORK_LABELS[network];

  const stopIdEl = document.createElement('span');
  stopIdEl.textContent = `Parada ${fav.stopId}`;

  metaLeft.append(networkEl, stopIdEl);

  const viewBtn = document.createElement('button');
  viewBtn.type = 'button';
  viewBtn.className = 'favorite-card__view';
  viewBtn.textContent = 'Ver tiempos →';
  viewBtn.addEventListener('click', () => ctx.onView(fav, network));

  meta.append(metaLeft, viewBtn);

  // min-height fijo en CSS para los tres estados: si la vista previa creciera al cargar,
  // desplazaría los botones de las tarjetas siguientes bajo el dedo.
  const preview = document.createElement('div');
  renderFavoritePreview(preview, { state: 'loading' });
  ctx.loadPreview(fav, network, preview);

  card.append(header, meta, preview);
  return card;
}

// state: 'loading' | 'empty' | 'error' | 'items' (con items: [{ line, seconds }], network)
export function renderFavoritePreview(previewEl, { state, items = [], network }) {
  previewEl.className = 'favorite-card__preview favorite-card__preview--empty';
  if (state === 'loading') {
    previewEl.innerHTML = loadingDotsHtml('Cargando');
    return;
  }
  if (state === 'empty') {
    previewEl.textContent = EMPTY_PREVIEW_TEXT[network] ?? EMPTY_PREVIEW_TEXT.emt;
    return;
  }
  if (state === 'error') {
    previewEl.textContent = 'No se pudo cargar.';
    return;
  }

  previewEl.className = 'favorite-card__preview';
  previewEl.innerHTML = '';
  for (const { line: lineText, seconds } of items) {
    const item = document.createElement('span');
    item.className = 'favorite-card__preview-item';

    const line = document.createElement('span');
    line.className = 'favorite-card__preview-line';
    line.dataset.network = network;
    line.textContent = lineText;

    const eta = document.createElement('span');
    eta.className = `favorite-card__preview-eta ${etaClass(seconds)}`;
    eta.textContent = formatEta(seconds);

    item.append(line, eta);
    previewEl.appendChild(item);
  }
}
