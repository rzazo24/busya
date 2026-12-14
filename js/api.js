// Acceso a las funciones /api/* y normalización de sus respuestas. Sin DOM.

// EMT y CRTM tienen numeraciones de parada y de línea independientes: el mismo número es una
// parada distinta en cada red. Todo lo que no sea 'crtm' (incluidos datos antiguos sin red)
// se trata como EMT, la única red que existía al principio.
export function normalizeNetwork(value) {
  return value === 'crtm' ? 'crtm' : 'emt';
}

// Si la función serverless agota el maxDuration de Vercel, la respuesta es una página HTML;
// se trata como cuerpo vacío para mostrar un error legible en vez de un SyntaxError.
function readJson(res) {
  return res.json().catch(() => ({}));
}

function arrivalsUrl(stopId, network) {
  const endpoint = network === 'crtm' ? '/api/crtm-arrives' : '/api/emt-arrives';
  return `${endpoint}?stopId=${encodeURIComponent(stopId)}`;
}

// Las dos APIs devuelven ya la misma forma desde el servidor:
//   { stopName, arrivals: [{ line, destination, estimateArrive, distanceMeters? }] }
// estimateArrive es siempre la predicción original (null si no es fiable).
export function normalizeArrivals(payload) {
  return {
    stopName: payload.stopName || null,
    arrivals: Array.isArray(payload.arrivals) ? payload.arrivals : [],
    realtimeUnavailable: Boolean(payload.realtimeUnavailable),
  };
}

export async function requestArrivals(stopId, network, { signal } = {}) {
  const res = await fetch(arrivalsUrl(stopId, network), { signal });
  const payload = await readJson(res);
  if (!res.ok) throw new Error(payload.error || `Error ${res.status}`);
  return normalizeArrivals(payload);
}

// Orden cronológico con las llegadas sin estimación (null) siempre al final.
export function compareByEta(a, b) {
  const aOk = Number.isFinite(a.estimateArrive);
  const bOk = Number.isFinite(b.estimateArrive);
  if (aOk && bOk) return a.estimateArrive - b.estimateArrive;
  return aOk ? -1 : bOk ? 1 : 0;
}

// Aproximación LA/SA/FE sin calendario de festivos: el domingo cuenta como festivo.
function dayTypeForToday() {
  const day = new Date().getDay(); // 0 = domingo
  if (day === 0) return 'FE';
  if (day === 6) return 'SA';
  return 'LA';
}

// Horario y frecuencia por línea de una parada de EMT, más su nombre real (que /detail/ da
// aunque /arrives/ no lo traiga). Devuelve null si no hay datos de esa parada.
export async function requestStopSchedule(stopId) {
  const res = await fetch(`/api/emt-stop-detail?stopId=${encodeURIComponent(stopId)}`);
  const payload = await readJson(res);
  if (!res.ok || (payload.code && payload.code !== '00')) return null;

  const stop = payload.data?.[0]?.stops?.[0];
  if (!stop) return null;

  const today = dayTypeForToday();
  const byLine = new Map();
  for (const line of stop.dataLine ?? []) {
    const key = String(line.label ?? line.line);
    // Con varias entradas por tipo de día, gana la de hoy; si no hay, la primera.
    if (!byLine.has(key) || line.dayType === today) byLine.set(key, line);
  }
  return { name: stop.name || null, byLine };
}

export async function requestNearbyStops(latitude, longitude) {
  const res = await fetch(`/api/nearby-stops?lat=${latitude}&lon=${longitude}`);
  const payload = await readJson(res);
  if (!res.ok) throw new Error(payload.error || `Error ${res.status}`);
  return payload.stops ?? [];
}

export async function requestStopLocation(stopId, network) {
  const res = await fetch(`/api/stop-location?stopId=${encodeURIComponent(stopId)}&network=${network}`);
  const payload = await readJson(res);
  if (!res.ok) throw new Error(payload.error || `Error ${res.status}`);
  return { latitude: payload.latitude, longitude: payload.longitude };
}

// Peticiones reales para medir latencia. `items` (opcional) saca la lista de la respuesta: si
// viene vacía se avisa, porque son sitios que siempre tienen datos (Moncloa tiene buses a
// casi cualquier hora; Plaza de Castilla, paradas cercanas). CRTM a veces responde bien pero
// sin tiempos. EMT no lo lleva: su parada puede no tener buses de verdad.
export const API_STATUS_CHECKS = [
  { name: 'EMT · tiempos de paso', url: '/api/emt-arrives?stopId=3351' },
  { name: 'Interurbano (CRTM) · tiempos de paso', url: '/api/crtm-arrives?stopId=06002', items: (p) => p.arrivals },
  { name: 'Paradas cercanas', url: '/api/nearby-stops?lat=40.4657&lon=-3.6892', items: (p) => p.stops },
];

// Mide si la API responde y cuánto tarda; con `items`, también si trae datos.
export async function measureApiLatency({ name, url, items }) {
  const start = performance.now();
  try {
    const res = await fetch(url);
    const elapsedMs = Math.round(performance.now() - start);
    if (!res.ok) {
      const payload = await readJson(res);
      return { name, elapsedMs, ok: false, message: payload.error || `Error ${res.status}` };
    }
    if (!items) return { name, elapsedMs, ok: true };
    const list = items(await readJson(res));
    return { name, elapsedMs, ok: true, empty: !Array.isArray(list) || list.length === 0 };
  } catch (err) {
    return { name, elapsedMs: Math.round(performance.now() - start), ok: false, message: err.message };
  }
}
