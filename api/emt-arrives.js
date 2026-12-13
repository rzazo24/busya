// api/emt-arrives.js
// Función serverless de Vercel (Node.js runtime).
// Uso desde el frontend: GET /api/emt-arrives?stopId=123
//
// Devuelve la misma forma que api/crtm-arrives.js:
//   { stopName, arrivals: [{ line, destination, estimateArrive, distanceMeters }] }
// más `realtimeUnavailable: true` cuando EMT responde con el código 80 (ver más abajo).

import { getValidToken, login, emtFetch, isTimeoutError, EMT_TIMEOUT_MESSAGE } from '../lib/emt-client.js';

const ARRIVES_URL_BASE = 'https://openapi.emtmadrid.es/v2/transport/busemtmad/stops';

// EMT documenta 999999 como "sin estimación", pero sin GPS (p. ej. líneas nocturnas) también
// devuelve valores absurdos. Por encima de 90 min se trata igual: estimateArrive = null.
const MAX_RELIABLE_ETA_SECONDS = 90 * 60;

// Cuerpo esperado por /arrives/: el stopId va en la URL, no en el body.
// Text_EstimationsRequired_YN=Y es imprescindible: sin él la API no calcula estimateArrive.
function buildArrivesBody() {
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return {
    cultureInfo: 'ES',
    Text_StopRequired_YN: 'Y',
    Text_EstimationsRequired_YN: 'Y',
    Text_IncidencesRequired_YN: 'N',
    DateTime_Referenced_Incidencies_YYYYMMDD: today,
  };
}

function fetchArrives(stopId, token) {
  return emtFetch(`${ARRIVES_URL_BASE}/${stopId}/arrives/`, {
    method: 'POST',
    headers: {
      accessToken: token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(buildArrivesBody()),
  });
}

// "description" a veces es un string y otras (código 80) un array [{ES:"..."},{EN:"..."}].
function descriptionText(description) {
  if (typeof description === 'string') return description.trim();
  if (Array.isArray(description)) {
    const es = description.find((d) => d && typeof d === 'object' && 'ES' in d);
    if (es) return es.ES;
    const first = description.find((d) => d && typeof d === 'object');
    if (first) return Object.values(first)[0];
  }
  return null;
}

function normalizeArrival(raw) {
  const seconds = Number(raw.estimateArrive);
  const reliable = Number.isFinite(seconds) && seconds >= 0 && seconds <= MAX_RELIABLE_ETA_SECONDS;
  const distance = Number(raw.DistanceBus);
  return {
    line: String(raw.line ?? ''),
    destination: raw.destination ?? '',
    estimateArrive: reliable ? seconds : null,
    // Sin ETA fiable no hay posición real del bus, así que la distancia tampoco vale.
    distanceMeters: reliable && Number.isFinite(distance) ? distance : null,
  };
}

// Traduce la respuesta cruda de EMT al formato común, o lanza un Error si es un fallo real.
export function normalizeEmtArrives(raw) {
  if (raw?.code && raw.code !== '00') {
    const description = descriptionText(raw.description) || '';
    // Parada real que ahora mismo no tiene tiempos: estado normal, no error.
    if (/no estimations found/i.test(description)) {
      return { stopName: null, arrivals: [] };
    }
    // El código 80 vale tanto para una parada inexistente como para una real sin tiempo real
    // ahora mismo (p. ej. 51159); el frontend lo distingue con /api/emt-stop-detail.
    if (String(raw.code) === '80') {
      return { stopName: null, arrivals: [], realtimeUnavailable: true };
    }
    throw new Error(description || `EMT devolvió el código ${raw.code}`);
  }

  // code '00' con "data" vacío: parada real sin tiempos ahora mismo.
  const stopData = raw?.data?.[0];
  const rawArrivals = Array.isArray(stopData?.Arrive) ? stopData.Arrive : [];
  return {
    stopName: stopData?.StopInfo?.[0]?.stopName || null,
    arrivals: rawArrivals.map(normalizeArrival),
  };
}

export default async function handler(req, res) {
  const { stopId } = req.query;

  if (!stopId || !/^\d+$/.test(stopId)) {
    return res.status(400).json({ error: 'Falta o es inválido el parámetro stopId (debe ser numérico)' });
  }

  try {
    let token = await getValidToken();
    let arrivesRes = await fetchArrives(stopId, token);

    // Si el token ha caducado a mitad de camino, forzamos un login nuevo y reintentamos una vez.
    if (arrivesRes.status === 401) {
      token = await login();
      arrivesRes = await fetchArrives(stopId, token);
    }

    if (!arrivesRes.ok) {
      throw new Error(`EMT arrives falló con status ${arrivesRes.status}`);
    }

    const body = normalizeEmtArrives(await arrivesRes.json());

    res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=30');
    return res.status(200).json(body);
  } catch (err) {
    console.error('Error en emt-arrives:', err.message);
    if (isTimeoutError(err)) return res.status(504).json({ error: EMT_TIMEOUT_MESSAGE });
    return res.status(502).json({ error: 'No se pudo obtener información de EMT', detail: err.message });
  }
}
