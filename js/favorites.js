// Paradas y líneas favoritas: solo en localStorage de este navegador (sin cuentas ni
// sincronización). Ambas se identifican por número + red, porque EMT y CRTM no comparten
// numeración. Sin DOM.

import { normalizeNetwork } from './api.js';

const FAVORITES_KEY = 'busya:favorites';
const FAVORITE_LINES_KEY = 'busya:favoriteLines';

function readList(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn(`No se pudo leer ${key} de localStorage; se usa una lista vacía.`, err);
    return [];
  }
}

function writeList(key, list) {
  localStorage.setItem(key, JSON.stringify(list));
}

export function isSameStop(fav, stopId, network) {
  return fav.stopId === stopId && normalizeNetwork(fav.network) === network;
}

function isSameLine(fav, line, network) {
  return fav.line === String(line) && normalizeNetwork(fav.network) === network;
}

// --- Paradas ---

export function getFavorites() {
  return readList(FAVORITES_KEY);
}

export function saveFavorites(list) {
  writeList(FAVORITES_KEY, list);
}

export function isFavorite(stopId, network) {
  return getFavorites().some((fav) => isSameStop(fav, stopId, network));
}

export function toggleFavorite(stopId, network, stopName) {
  const favorites = getFavorites();
  const index = favorites.findIndex((fav) => isSameStop(fav, stopId, network));
  if (index >= 0) favorites.splice(index, 1);
  else favorites.push({ stopId, network, name: stopName || null });
  saveFavorites(favorites);
}

export function removeFavorite(stopId, network) {
  saveFavorites(getFavorites().filter((fav) => !isSameStop(fav, stopId, network)));
}

export function updateFavoriteName(stopId, network, name) {
  const favorites = getFavorites();
  const fav = favorites.find((f) => isSameStop(f, stopId, network));
  if (!fav) return;
  fav.name = name || null;
  saveFavorites(favorites);
}

// Completa el nombre de un favorito guardado sin él, la próxima vez que se consulta.
export function fillFavoriteNameIfMissing(stopId, network, name) {
  if (!name) return;
  const favorites = getFavorites();
  const fav = favorites.find((f) => isSameStop(f, stopId, network));
  if (!fav || fav.name) return;
  fav.name = name;
  saveFavorites(favorites);
}

// Coordenadas de la parada, para elegir la favorita más cercana al abrir la app. Se piden
// una sola vez por favorito: una parada no se mueve.
export function setFavoriteCoords(stopId, network, coords) {
  const favorites = getFavorites();
  const fav = favorites.find((f) => isSameStop(f, stopId, network));
  if (!fav) return;
  fav.coords = coords;
  saveFavorites(favorites);
}

export function hasValidCoords(fav) {
  return Number.isFinite(fav?.coords?.latitude) && Number.isFinite(fav?.coords?.longitude);
}

export function moveFavorite(index, direction) {
  const favorites = getFavorites();
  const target = index + direction;
  if (target < 0 || target >= favorites.length) return false;
  [favorites[index], favorites[target]] = [favorites[target], favorites[index]];
  saveFavorites(favorites);
  return true;
}

// --- Líneas ---

export function getFavoriteLines() {
  return readList(FAVORITE_LINES_KEY);
}

export function saveFavoriteLines(list) {
  writeList(FAVORITE_LINES_KEY, list);
}

export function isFavoriteLine(line, network) {
  return getFavoriteLines().some((fav) => isSameLine(fav, line, network));
}

export function toggleFavoriteLine(line, network) {
  const favorites = getFavoriteLines();
  const index = favorites.findIndex((fav) => isSameLine(fav, line, network));
  if (index >= 0) favorites.splice(index, 1);
  else favorites.push({ line: String(line), network });
  saveFavoriteLines(favorites);
}

// --- Exportar / importar ---

export function buildExportData() {
  return {
    app: 'busya',
    version: 1,
    exportedAt: new Date().toISOString(),
    favorites: getFavorites(),
    favoriteLines: getFavoriteLines(),
  };
}

// Añade a `existing` las entradas válidas de `incoming` que aún no estén. Nunca sobrescribe
// ni borra lo que ya había, así que importar el mismo archivo dos veces no cambia nada.
function mergeUnique(existing, incoming, sanitize, isSame) {
  let added = 0;
  for (const raw of incoming) {
    const entry = sanitize(raw);
    if (!entry || existing.some((item) => isSame(item, entry))) continue;
    existing.push(entry);
    added++;
  }
  return added;
}

function sanitizeFavorite(raw) {
  if (!raw || typeof raw.stopId !== 'string') return null;
  const fav = { stopId: raw.stopId, network: normalizeNetwork(raw.network), name: typeof raw.name === 'string' ? raw.name : null };
  if (hasValidCoords(raw)) fav.coords = { latitude: raw.coords.latitude, longitude: raw.coords.longitude };
  return fav;
}

function sanitizeFavoriteLine(raw) {
  if (!raw || (typeof raw.line !== 'string' && typeof raw.line !== 'number')) return null;
  return { line: String(raw.line), network: normalizeNetwork(raw.network) };
}

// Fusiona un archivo exportado con lo que ya hay. Devuelve cuántas entradas se han añadido;
// lanza un Error si el archivo no trae nada importable.
export function importFavoritesData(data) {
  const incomingFavorites = Array.isArray(data?.favorites) ? data.favorites : [];
  const incomingLines = Array.isArray(data?.favoriteLines) ? data.favoriteLines : [];
  if (incomingFavorites.length === 0 && incomingLines.length === 0) {
    throw new Error('El archivo no contiene favoritos');
  }

  const favorites = getFavorites();
  const addedFavorites = mergeUnique(favorites, incomingFavorites, sanitizeFavorite, (a, b) =>
    isSameStop(a, b.stopId, b.network)
  );
  saveFavorites(favorites);

  const lines = getFavoriteLines();
  const addedLines = mergeUnique(lines, incomingLines, sanitizeFavoriteLine, (a, b) =>
    isSameLine(a, b.line, b.network)
  );
  saveFavoriteLines(lines);

  return addedFavorites + addedLines;
}
