// api/nearby-stops.js
// Función serverless de Vercel (Node.js runtime).
// Uso desde el frontend: GET /api/nearby-stops?lat=<lat>&lon=<lon>
//
// Paradas de EMT e Interurbano más cercanas a una coordenada, usando el agregador de CRTM
// (GetNearestStopsByLocation.php), que también indexa EMT (codStop "6_"). EMT no expone
// búsqueda por ubicación en su API pública.
//
// Ese endpoint mezcla todas las redes y repite cada parada una vez por línea: aquí se filtra
// a EMT/Interurbano por el prefijo de codStop (el campo codMode no es fiable) y se deduplica.
// La distancia al usuario se calcula aquí (lib/geo.js).

import { haversineMeters } from '../lib/geo.js';

const CRTM_BASE = 'https://www.crtm.es/widgets/api';

// Latencia muy irregular (de 1,7 s a 8,6 s a radio corto). Más margen que crtm-arrives.js
// por ser una búsqueda puntual, pero aún bajo el maxDuration: 10 de vercel.json.
const FETCH_TIMEOUT_MS = 8500;

// Radio en metros: de sobra en zonas densas (27 paradas en Plaza de Castilla) y el mayor
// con latencia baja de forma consistente.
const SEARCH_RADIUS_METERS = 300;

const MAX_RESULTS = 8;

// Prefijo numérico de codStop ("6_28" → "6"). Solo las dos redes que soporta la app.
const NETWORK_BY_CODSTOP_PREFIX = { 6: 'emt', 8: 'crtm' };

function fetchWithTimeout(url) {
  return fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
}

export default async function handler(req, res) {
  const { lat: rawLat, lon: rawLon } = req.query;
  // Number(null) da 0 (una coordenada válida), así que se rechaza antes el valor que falta.
  const lat = Number(rawLat);
  const lon = Number(rawLon);

  if (!rawLat || !rawLon || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return res.status(400).json({ error: 'Faltan o son inválidos los parámetros lat/lon' });
  }

  try {
    const url =
      `${CRTM_BASE}/GetNearestStopsByLocation.php?latitude=${lat}&longitude=${lon}` +
      `&mode=&method=1&precision=${SEARCH_RADIUS_METERS}`;
    const crtmRes = await fetchWithTimeout(url);

    if (!crtmRes.ok) {
      throw new Error(`CRTM respondió con status ${crtmRes.status}`);
    }

    const data = await crtmRes.json();
    if (data.error) {
      throw new Error(data.message || 'La API de CRTM devolvió un error');
    }

    // Con un solo resultado, CRTM manda un objeto suelto en vez de un array.
    const rawStops = data.stops?.Stop;
    const stopsList = Array.isArray(rawStops) ? rawStops : rawStops ? [rawStops] : [];

    const byStopId = new Map();
    for (const stop of stopsList) {
      const network = NETWORK_BY_CODSTOP_PREFIX[stop.codStop?.split('_')[0]];
      if (!network || !stop.coordinates || byStopId.has(stop.codStop)) continue;

      const rawLines = stop.lines?.Line;
      const linesList = Array.isArray(rawLines) ? rawLines : rawLines ? [rawLines] : [];

      byStopId.set(stop.codStop, {
        stopId: stop.shortCodStop,
        network,
        name: stop.name || null,
        distanceMeters: haversineMeters({ latitude: lat, longitude: lon }, stop.coordinates),
        lines: [...new Set(linesList.map((line) => line.shortDescription).filter(Boolean))],
      });
    }

    const stops = [...byStopId.values()]
      .sort((a, b) => a.distanceMeters - b.distanceMeters)
      .slice(0, MAX_RESULTS);

    res.setHeader('Cache-Control', 's-maxage=20, stale-while-revalidate=40');
    return res.status(200).json({ stops });
  } catch (err) {
    console.error('Error en nearby-stops:', err.message);
    return res.status(502).json({ error: 'No se pudieron buscar paradas cercanas', detail: err.message });
  }
}
