// lib/emt-client.js
// Login y caché del accessToken de EMT, compartidos por api/emt-arrives.js y
// api/emt-stop-detail.js. La caché vive en memoria de cada instancia de función.
//
// Login "Protected" (X-ClientId + passKey de una app registrada en MobilityLabs): 250k
// peticiones/día y token de hasta 24 h, frente a las 25k y la sesión corta del login con
// email/contraseña.
const LOGIN_URL = 'https://openapi.emtmadrid.es/v1/mobilitylabs/user/login/';

// Tope por cada petición a EMT (login, arrives, detail). Sin él, un cuelgue de EMT llegaba al
// maxDuration de Vercel, que responde con una página HTML en vez de un error propio.
export const EMT_FETCH_TIMEOUT_MS = 5000;

export function emtFetch(url, options = {}) {
  return fetch(url, { ...options, signal: AbortSignal.timeout(EMT_FETCH_TIMEOUT_MS) });
}

// AbortSignal.timeout rechaza con un DOMException llamado "TimeoutError".
export function isTimeoutError(err) {
  return err?.name === 'TimeoutError';
}

export const EMT_TIMEOUT_MESSAGE = 'EMT está tardando demasiado en responder. Inténtalo de nuevo en unos segundos.';

let cachedToken = null;
let tokenExpiresAt = 0; // timestamp en ms
let loginPromise = null; // login() en vuelo, para no duplicar peticiones concurrentes

export async function login() {
  const clientId = process.env.EMT_CLIENT_ID;
  const passKey = process.env.EMT_PASSKEY;

  if (!clientId || !passKey) {
    throw new Error('Faltan las variables de entorno EMT_CLIENT_ID o EMT_PASSKEY');
  }

  const res = await emtFetch(LOGIN_URL, {
    method: 'GET',
    headers: {
      'X-ClientId': clientId,
      passKey,
    },
  });

  if (!res.ok) {
    throw new Error(`Login EMT falló con status ${res.status}`);
  }

  const data = await res.json();

  // La respuesta de EMT anida el token dentro de "data[0].accessToken"
  const accessData = data?.data?.[0];
  if (!accessData?.accessToken) {
    throw new Error('Respuesta de login inesperada de EMT');
  }

  cachedToken = accessData.accessToken;

  // tokenSecExpiration son segundos de validez desde ahora. Si no es un número válido se
  // asumen 55 min: con NaN, getValidToken() haría login en cada petición.
  const parsedSeconds = Number(accessData.tokenSecExpiration);
  const secondsValid = Number.isFinite(parsedSeconds) && parsedSeconds > 0 ? parsedSeconds : 55 * 60;

  tokenExpiresAt = Date.now() + secondsValid * 1000;

  return cachedToken;
}

export async function getValidToken() {
  const bufferMs = 60 * 1000; // renovamos 1 minuto antes de que caduque
  if (cachedToken && Date.now() < tokenExpiresAt - bufferMs) {
    return cachedToken;
  }
  // Las peticiones concurrentes comparten un único login() en vuelo. Se limpia también si
  // falla: si no, una promesa rechazada quedaría cacheada y no se reintentaría nunca.
  if (!loginPromise) {
    loginPromise = login().finally(() => {
      loginPromise = null;
    });
  }
  return loginPromise;
}
