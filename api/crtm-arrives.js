// api/crtm-arrives.js
// Función serverless de Vercel (Node.js runtime).
// Uso desde el frontend: GET /api/crtm-arrives?stopId=06002
//
// Proxy a la API pública de widgets de CRTM (interurbanos de la Comunidad de Madrid). No
// necesita credenciales, pero CRTM no manda cabeceras CORS: el proxy solo existe para eso.
//
// Devuelve la misma forma que api/emt-arrives.js: { stopName, arrivals: [{ line,
// destination, estimateArrive }] }. Sin distancia: CRTM no permite saber qué vehículo
// corresponde a cada llegada, y la aproximación daba valores imposibles.

const CRTM_BASE = 'https://www.crtm.es/widgets/api';

// 8 = "AUTOBUSES INTERURBANOS" en GetModes.php de CRTM (4=Metro, 5=Cercanías, 6=EMT,
// 9=urbanos de otros municipios, 10=Metro Ligero/Tranvía). Verificado contra la API real.
const INTERURBAN_MODE = '8';

// GetStopsTimes suele tardar 0,3–0,9 s pero a veces se cuelga (hasta 21 s). 5 s queda bajo
// el maxDuration: 10 de vercel.json sin cortar el caso normal.
const FETCH_TIMEOUT_MS = 5000;

function fetchWithTimeout(url) {
  return fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
}

function buildCodStop(stopId) {
  // Los ceros a la izquierda forman parte del código (8_6002 falla, 8_06002 funciona): se
  // usa el número tal cual lo escribe el usuario.
  return `${INTERURBAN_MODE}_${stopId}`;
}

export default async function handler(req, res) {
  const { stopId } = req.query;

  if (!stopId || !/^\d+$/.test(stopId)) {
    return res.status(400).json({ error: 'Falta o es inválido el parámetro stopId (debe ser numérico)' });
  }

  try {
    const codStop = buildCodStop(stopId);
    const url = `${CRTM_BASE}/GetStopsTimes.php?codStop=${encodeURIComponent(codStop)}&type=0&orderBy=2&stopTimesByIti=`;
    const crtmRes = await fetchWithTimeout(url);

    if (!crtmRes.ok) {
      throw new Error(`CRTM respondió con status ${crtmRes.status}`);
    }

    const data = await crtmRes.json();
    if (data.error) {
      throw new Error(data.message || 'La API de CRTM devolvió un error');
    }

    const stopTimes = data.stopTimes;
    if (!stopTimes) {
      throw new Error('Respuesta inesperada de CRTM');
    }

    // CRTM da una hora absoluta: los segundos restantes se calculan contra su propia hora
    // (actualDate), no la del navegador. Si actualDate no se puede leer, se usa la del
    // servidor; si no, todas las llegadas quedarían sin estimación.
    const parsedNow = Date.parse(stopTimes.actualDate);
    const now = Number.isFinite(parsedNow) ? parsedNow : Date.now();

    // Con un solo resultado, CRTM manda un objeto suelto en vez de un array.
    const rawTimes = stopTimes.times?.Time;
    const timesList = Array.isArray(rawTimes) ? rawTimes : rawTimes ? [rawTimes] : [];

    const arrivals = timesList.map((t) => {
      const parsedTime = Date.parse(t.time);
      // Una hora ilegible deja esa llegada sin estimación (null) en vez de quitarla.
      const estimateArrive = Number.isFinite(parsedTime) ? Math.max(0, Math.round((parsedTime - now) / 1000)) : null;
      return {
        line: t.line?.shortDescription ?? '',
        destination: t.destination ?? '',
        estimateArrive,
      };
    });

    res.setHeader('Cache-Control', 's-maxage=20, stale-while-revalidate=40');
    return res.status(200).json({
      stopName: stopTimes.stop?.name ?? null,
      arrivals,
    });
  } catch (err) {
    console.error('Error en crtm-arrives:', err.message);
    return res.status(502).json({ error: 'No se pudo obtener información de CRTM', detail: err.message });
  }
}
