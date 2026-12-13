// api/stop-location.js
// Función serverless de Vercel (Node.js runtime).
// Uso desde el frontend: GET /api/stop-location?stopId=<número>&network=emt|crtm
//
// Coordenadas de una parada, para elegir al abrir la app la favorita más cercana. Usa el
// agregador de CRTM (GetStops.php), que también indexa EMT (codStop "6_"), así que una sola
// llamada sirve para las dos redes. Las coordenadas de una parada no cambian: se cachea mucho
// y el frontend las guarda en el propio favorito.

const CRTM_BASE = 'https://www.crtm.es/widgets/api';

// Medido en vivo entre 1,4 s y 4,7 s; por debajo del maxDuration: 10 de vercel.json.
const FETCH_TIMEOUT_MS = 8000;

const CODSTOP_PREFIX_BY_NETWORK = { emt: '6', crtm: '8' };

export default async function handler(req, res) {
  const { stopId, network } = req.query;
  const prefix = CODSTOP_PREFIX_BY_NETWORK[network];

  // Los ceros a la izquierda importan en CRTM ("06002" ≠ "6002"): se usa tal cual.
  if (!prefix || !stopId || !/^\d+$/.test(stopId)) {
    return res.status(400).json({ error: 'Faltan o son inválidos los parámetros stopId/network' });
  }

  try {
    const crtmRes = await fetch(`${CRTM_BASE}/GetStops.php?codStop=${prefix}_${stopId}`, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!crtmRes.ok) throw new Error(`CRTM GetStops falló con status ${crtmRes.status}`);

    const data = await crtmRes.json();
    const coords = data?.stops?.Stop?.coordinates;
    const latitude = Number(coords?.latitude);
    const longitude = Number(coords?.longitude);

    // Una parada inexistente llega como {"stops":{}} con status 200.
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return res.status(404).json({ error: 'Parada no encontrada' });
    }

    res.setHeader('Cache-Control', 's-maxage=2592000, stale-while-revalidate=2592000');
    return res.status(200).json({ latitude, longitude });
  } catch (err) {
    console.error('Error en stop-location:', err.message);
    return res.status(502).json({ error: 'No se pudo obtener la ubicación de la parada', detail: err.message });
  }
}
