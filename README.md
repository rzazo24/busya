# <img src="favicon.svg" width="30" height="30" align="absmiddle" alt=""> BusYa

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat&logo=vercel&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat)

Tiempos de paso en tiempo real de los buses urbanos de EMT Madrid y los interurbanos de la
Comunidad de Madrid (CRTM) para una parada dada, con favoritos y funcionando como PWA
instalable en el móvil.

Segundo proyecto de una serie de apps con APIs públicas para portfolio, junto a
[Disaster Watch](https://github.com/rzazo24/disaster-watch) con GDACS (un intento previo de
tracker de vuelos vía OpenSky se descartó por restricciones de la API antes de llegar a nada
publicable).

![Captura de BusYa: tiempos de paso de la EMT en la parada 72 (Cibeles-Casa de América), con la distancia de cada autobús y el botón de paradas cercanas](screenshot.png)

## Stack

- Vanilla HTML/CSS/JS, sin frameworks ni build step.
- Desplegado en Vercel como sitio estático + Vercel Functions mínimas que actúan de proxy
  hacia cada API de transporte.
- Los paneles de ayuda y favoritos son accesibles por teclado: `role="dialog"`, el foco se
  mueve al abrirlos y se devuelve a quien los abrió al cerrarlos, y Tab/Shift+Tab queda
  atrapado dentro mientras están abiertos.

### EMT Madrid

La API de EMT ([openapi.emtmadrid.es](https://openapi.emtmadrid.es)) requiere login para
obtener un `accessToken`, así que no se puede consumir 100% desde el frontend estático sin
exponer credenciales — de ahí el proxy. BusYa usa el login "Protected" (`X-ClientId` +
`passKey` de una app registrada en [MobilityLabs](https://mobilitylabs.emtmadrid.es)) en vez
del login básico con email/password de una cuenta personal: 250k peticiones/día en vez de
25k, sesión de hasta 24h en vez de ~1h, y sin depender de la contraseña de ninguna cuenta
personal.

Cuando una línea no tiene tiempo real fiable (frecuente en líneas nocturnas sin GPS), el
frontend cae a `/api/emt-stop-detail` y muestra la frecuencia de servicio de esa línea
("cada 8-12 min · hasta 23:30") en vez de dejar el hueco vacío. La API de tiempo real de EMT
no da la hora programada de paso por una parada concreta (eso solo está en su feed GTFS
estático); usar el horario/frecuencia por línea evita depender de ese feed.

### Interurbanos (CRTM)

La API de CRTM ([crtm.es/widgets/api](https://www.crtm.es/widgets/api)) es pública y no
requiere credenciales, pero no manda cabeceras CORS — el proxy (`api/crtm-arrives.js`) existe
solo para saltar esa restricción del navegador, no para esconder ningún secreto. Los números
de parada son propios de CRTM (formato `8_{código}`, donde `8` = autobuses interurbanos) y no
tienen relación con la numeración de EMT: un mismo número puede ser una parada distinta en
cada red, por eso el buscador tiene un selector de red. CRTM da la hora absoluta de paso en
vez de segundos restantes (se calcula en el proxy) y no distingue tiempo real de programado
con un sentinel como EMT, así que puede dar esperas de varias horas de madrugada sin que sea
un error. En las dos redes, a partir de 45 min de espera el tiempo se muestra como la hora de
paso (HH:MM) en vez de una cuenta atrás larga.

Las líneas de EMT se muestran en azul y las de Interurbano en verde — el mismo color que
llevan esos autobuses en la calle. Interurbano no muestra distancia del bus (a diferencia de
EMT, que la da directa en su propia API como `DistanceBus`): se intentó aproximarla en línea
recta a partir de la posición en vivo de `GetLineLocation.php`, pero CRTM no da ninguna forma
fiable de saber qué vehículo concreto corresponde a qué hora programada cuando hay varios
circulando en la misma línea+sentido, así que salía mal la mayoría de las veces y se quitó.

## Paradas cercanas

"Buscar paradas cerca de mí" pide permiso de ubicación al navegador y muestra las paradas
de las dos redes a menos de 300 m, ordenadas por distancia, con sus líneas — toca una para ver
sus tiempos. El backend (`api/nearby-stops.js`) reutiliza el propio agregador de CRTM
(`GetNearestStopsByLocation.php`), que también indexa las paradas de EMT: no hace falta un
endpoint de geolocalización propio de EMT, que no lo expone en su API pública.

## Enlace directo a una parada

La URL siempre refleja la parada que se está viendo (`?stop=72&network=emt`), así que se
puede compartir o guardar como marcador y abrirla directamente en esa parada. Un enlace con
`?stop=` manda por delante de todo lo demás al abrir la app (ver "Favorita más cercana al
abrir").

El botón de compartir junto al ♡ (icono de caja con flecha hacia arriba) abre el diálogo nativo para
compartir (WhatsApp, Mensajes…) en los navegadores con Web Share API; en el resto, copia el
enlace al portapapeles y lo confirma un
momento en el propio botón.

## Favoritos

Se guardan solo en `localStorage`, sin cuentas ni servidor — no se sincronizan entre
dispositivos ni sobreviven a borrar los datos del sitio (se explica en el panel de ayuda de
la propia app). Cada favorito recuerda su red (EMT o Interurbano), así que un mismo número de
parada en las dos redes no se confunde. Desde el botón ♥ de la cabecera se abre un panel con
una tarjeta por parada favorita, donde se puede renombrar (input editable), reordenar (↑/↓) y
saltar directamente a sus tiempos de paso. Cada tarjeta muestra además, sin tener que entrar,
las 2 llegadas más próximas de esa parada — un vistazo rápido, no sustituye a "Ver tiempos →"
(que sigue llevando a la vista completa con refresco cada 30 s). Quitar un favorito (✕) pide un
segundo toque de confirmación: el primero convierte el botón en "¿Quitar?" durante 3 s.

También se pueden marcar líneas como favoritas tocando su número en la lista de tiempos de
paso: se resaltan con un anillo dorado y suben al principio de la lista de esa parada (como
mucho las 3 próximas llegadas de cada línea, para no tapar el próximo bus real de otra línea
con una llegada lejana de la favorita).

Los botones "Exportar"/"Importar" del panel de favoritos guardan paradas y líneas favoritas
en un único archivo JSON, la única forma de llevárselas a otro navegador o dispositivo dado
que no hay cuentas ni servidor propio. Importar fusiona en vez de reemplazar: un favorito que
ya existiera (mismo `stopId`+red, o misma línea+red) se deja tal cual, solo se añaden los que
falten — así que reimportar el mismo archivo o uno de otro dispositivo nunca borra nada.

## PWA

Instalable desde el navegador ("Añadir a pantalla de inicio" / el aviso de instalación de
Chrome) y funciona sin conexión gracias a un service worker (`sw.js`) que cachea el shell
estático (HTML/CSS/JS/manifest/iconos) con una estrategia stale-while-revalidate — nunca los
tiempos de paso en sí, que siempre se piden en vivo. Revisa si hay actualización cada vez que
la app vuelve a primer plano, no solo con la frecuencia por defecto del navegador (~24h); al
detectar una versión nueva, avisa con un mensaje y un botón "Recargar" en vez de recargar la
pestaña sola, para no cortar una búsqueda a medias.

Si un refresco de los tiempos de paso falla (sin conexión, la API caída un momento…) y ya
había datos de esa misma parada en pantalla, se mantienen tal cual con el aviso "Sin conexión
— datos de hace X min" en vez de borrarlos con un error — sigue siendo útil aunque esté algo
desactualizado. Se limpia solo en el siguiente refresco que funcione. Si en cambio se busca
una parada distinta y esa falla, sí se avisa como error de verdad: dejar puestos los datos de
otra parada distinta sin más contexto sería confuso, no útil.

## Estado de las APIs

El botón ⓘ de la cabecera abre un panel que mide en directo cuánto tarda en responder cada
API (EMT, Interurbano/CRTM y paradas cercanas) — útil para distinguir si un tiempo raro es
cosa de la app o de la propia API en ese momento. Solo comprueba al abrir el panel o al pulsar
"Comprobar de nuevo", nunca en segundo plano. CRTM a veces responde bien pero sin tiempos en
plena hora de servicio (fallo suyo): por eso su comprobación usa Moncloa, que tiene buses a casi
cualquier hora, y una respuesta vacía sale en naranja ("sin datos") en vez de en verde. Por lo
mismo, una parada de Interurbano sin tiempos no dice "no hay buses", sino que CRTM no los da.

## Tema

Oscuro por defecto — la identidad visual de BusYa desde el principio — con un tema claro
opcional que reutiliza la misma paleta semántica (verde de acento, azul EMT, dorado de línea
favorita, rojo/naranja de aviso) reoscurecida para seguir siendo legible sobre fondo claro. El
selector "Tema" del panel de ayuda (Oscuro / Claro / Automático según el sistema, guardado en
`localStorage`) decide cuál se ve; quien no lo toque sigue viendo el oscuro de siempre, no
cambia solo porque el sistema esté en modo claro.

## Animaciones

Las 3 animaciones infinitas de la app (punto del logo, "Llegando" parpadeando en rojo, puntos
de carga) respetan `prefers-reduced-motion` del sistema por defecto. El panel de ayuda tiene
además un selector propio (Automático / Activadas / Desactivadas, guardado en `localStorage`)
para forzarlas en cualquiera de los dos sentidos sin depender de los ajustes del sistema.

## Ajuste de CRTM

Los tiempos de Interurbano son una predicción de CRTM, no una medición directa del bus, y
pueden adelantarse un poco a la llegada real (la información tarda en llegar de cada empresa a
CRTM y de ahí a la app). El panel de ayuda tiene un selector (0 a +5 min en tramos de 30 s,
guardado en `localStorage`, apagado por defecto) para sumar un margen fijo a los tiempos de
Interurbano; no afecta a EMT, que da su propio tiempo en directo. Solo cambia lo que se
muestra (`displayEta` en `js/app.js`), tanto en la vista principal como en la vista previa de
cada favorito; el cronómetro siempre mide contra la predicción original de CRTM.

También puedes tocar el tiempo de una llegada de Interurbano para cronometrarla: la app guarda
la hora exacta que predijo CRTM y, cuando confirmas "Ya llegó", calcula el desfase real. Con 3
o más confirmaciones de los últimos 7 días (las más antiguas caducan, porque el desfase de CRTM
varía bastante con el tiempo), aparece una sugerencia junto al selector con la media medida —
nunca se aplica sola, hay que pulsar "Aplicar".

## Analíticas

Vercel Web Analytics (visitas y Core Web Vitals, sin cookies ni datos personales) mediante
la integración por `<script>` para sitios sin framework — no necesita instalar ningún
paquete. Hace falta activarlo también en el dashboard del proyecto en Vercel (Analytics →
Enable) para que empiece a recoger datos.

## Favorita más cercana al abrir

Al abrir la app sin un enlace a una parada, si hay favoritos, se carga el que esté más cerca
de la ubicación actual. Las coordenadas de cada favorito se piden una sola vez a
`/api/stop-location` (el `GetStops.php` de CRTM, que también indexa EMT con el prefijo `6_`) y
se guardan en el propio favorito, así que las siguientes aperturas solo esperan a la
ubicación (se acepta una de hace hasta 5 minutos). Si no hay permiso de ubicación, tarda más de
8 s o ningún favorito tiene coordenadas, se abre la última parada consultada, como antes. Si el
usuario busca otra parada, cambia de red o empieza a escribir mientras tanto, gana lo suyo.

## Estructura

```
busya/
├── api/
│   ├── emt-arrives.js       # GET /api/emt-arrives?stopId= — tiempos de paso EMT en tiempo real
│   ├── emt-stop-detail.js   # GET /api/emt-stop-detail?stopId= — horario/frecuencia por línea (EMT)
│   ├── crtm-arrives.js      # GET /api/crtm-arrives?stopId= — tiempos de paso interurbanos (CRTM)
│   ├── nearby-stops.js      # GET /api/nearby-stops?lat=&lon= — paradas EMT+CRTM cercanas a una coordenada
│   └── stop-location.js     # GET /api/stop-location?stopId=&network= — coordenadas de una parada
├── lib/
│   ├── emt-client.js        # Login + caché de accessToken, compartido por las dos funciones de EMT
│   └── geo.js                # Distancia entre coordenadas GPS, usada por nearby-stops.js
├── css/
│   └── style.css
├── js/
│   ├── app.js                # Entrada (<script type="module">): estado, búsqueda, refresco, cronómetro CRTM
│   ├── api.js                # Peticiones a /api/* y normalización, sin DOM
│   ├── favorites.js          # Paradas y líneas favoritas en localStorage, importar/exportar
│   ├── ui.js                 # Iconos, formato, overlays, tema/animaciones, pintado de listas
│   ├── pwa.js                # Registro del service worker y aviso de versión nueva
│   └── analytics.js          # Cola de Vercel Web Analytics (fuera de línea por la CSP)
├── scripts/
│   ├── smoke-test.mjs        # npm test — smoke test de extremo a extremo con Playwright
│   └── generate-icons.mjs    # Regenera favicon.svg e icons/ desde un mismo dibujo
├── icons/                    # Iconos de la PWA (192/512/512-maskable/apple-touch-icon)
├── index.html
├── favicon.svg
├── manifest.webmanifest
├── sw.js                     # Service worker: cachea el shell estático, nunca los tiempos de paso
├── screenshot.png
├── .env.example
├── vercel.json               # maxDuration de las funciones y cabeceras de seguridad (CSP)
├── LICENSE
├── CHANGELOG.md
├── package.json
└── package-lock.json
```

## Desarrollo local

1. Copia `.env.example` a `.env.local` y rellena el `X-ClientId`/`passKey` de tu app
   registrada en [MobilityLabs](https://mobilitylabs.emtmadrid.es):

   ```
   EMT_CLIENT_ID=tu_x-client-id
   EMT_PASSKEY=tu_passkey
   ```

2. Instala el CLI de Vercel si no lo tienes y levanta el entorno local (sirve el estático
   y las funciones de `api/` juntos, tal como en producción):

   ```bash
   npx vercel dev
   ```

3. Abre `http://localhost:3000`, elige la red (EMT o Interurbano) e introduce un número de
   parada para consultar los tiempos de paso.

## Tests

```bash
npm install
npm test
```

Smoke test de extremo a extremo con Playwright (`scripts/smoke-test.mjs`): levanta un
servidor local propio (sin el CLI de Vercel) que monta el sitio estático y los handlers
reales de `api/*.js`, y comprueba los caminos principales de la app — buscar una parada real
de CRTM y de EMT, favoritos de parada y de línea, enlace directo, paradas cercanas por
geolocalización, el aviso de "sin conexión" y el registro del service worker. CRTM se prueba
contra la API real (pública, sin credenciales); sin `EMT_CLIENT_ID`/`EMT_PASSKEY` en
`.env.local`, las comprobaciones de EMT se omiten en vez de simularse.

## Despliegue en Vercel

1. `npx vercel link` (o importa el repo desde el dashboard de Vercel).
2. Configura las variables de entorno en el proyecto de Vercel (Settings → Environment Variables):
   - `EMT_CLIENT_ID`
   - `EMT_PASSKEY`
3. `npx vercel --prod`.

No hace falta ningún paso de build: Vercel sirve `index.html`/`css`/`js` como estático y
despliega cada archivo de `api/` como Function automáticamente.

## Changelog

Historial de versiones en [CHANGELOG.md](CHANGELOG.md), con enlace al commit real de cada una.

## Licencia

Código bajo licencia MIT (ver [LICENSE](LICENSE)). Los datos de EMT Madrid y de CRTM se rigen
por los términos de uso de sus respectivas APIs, enlazadas más arriba.
