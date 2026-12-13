// api/emt-stop-detail.js
// Función serverless de Vercel (Node.js runtime).
// Uso desde el frontend: GET /api/emt-stop-detail?stopId=123
//
// Horario de servicio y frecuencia de cada línea de la parada, usado en el frontend cuando
// no hay tiempo real fiable (p. ej. nocturnos sin GPS). Casi no cambia: se cachea mucho y
// el frontend lo pide una vez por parada. Se devuelve el JSON de EMT sin transformar.

import { getValidToken, login, emtFetch, isTimeoutError, EMT_TIMEOUT_MESSAGE } from '../lib/emt-client.js';

const STOP_DETAIL_URL_BASE = 'https://openapi.emtmadrid.es/v2/transport/busemtmad/stops';

function fetchStopDetail(stopId, token) {
  return emtFetch(`${STOP_DETAIL_URL_BASE}/${stopId}/detail/`, {
    method: 'GET',
    headers: {
      accessToken: token,
    },
  });
}

export default async function handler(req, res) {
  const { stopId } = req.query;

  if (!stopId || !/^\d+$/.test(stopId)) {
    return res.status(400).json({ error: 'Falta o es inválido el parámetro stopId (debe ser numérico)' });
  }

  try {
    let token = await getValidToken();
    let detailRes = await fetchStopDetail(stopId, token);

    if (detailRes.status === 401) {
      token = await login();
      detailRes = await fetchStopDetail(stopId, token);
    }

    if (!detailRes.ok) {
      throw new Error(`EMT stop detail falló con status ${detailRes.status}`);
    }

    const detailData = await detailRes.json();

    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json(detailData);
  } catch (err) {
    console.error('Error en emt-stop-detail:', err.message);
    if (isTimeoutError(err)) return res.status(504).json({ error: EMT_TIMEOUT_MESSAGE });
    return res.status(502).json({ error: 'No se pudo obtener el detalle de la parada de EMT', detail: err.message });
  }
}
