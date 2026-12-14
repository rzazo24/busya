# Changelog

Historial de versiones de BusYa, de la más reciente a la más antigua. Sigue el espíritu de
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/): cada versión agrupada en
Añadido/Corregido. A partir de la v1.0.0 cada versión corresponde a un commit propio de
`package.json` (enlazado por su hash); antes de eso el proyecto no llevaba un número de
versión con significado, así que la v0.1.0 agrupa por tema todo el desarrollo inicial.

## [1.10.6] - 2026-12-14

### Cambiado

- Interurbano: cuando CRTM no da tiempos para una parada, la app ya no dice "No hay buses en
  camino", sino que CRTM no da tiempos ahora mismo y que puede ser un fallo suyo. CRTM deja a
  veces de dar tiempos de algunas paradas en plena hora de servicio. EMT no cambia. ([c58f269])
- Panel de estado de las APIs: si CRTM o la búsqueda de paradas cercanas responden sin datos,
  la fila sale en naranja ("sin datos") en vez de en verde. La comprobación de CRTM usa ahora
  Moncloa, que tiene buses a casi cualquier hora. ([c58f269])

## [1.10.5] - 2026-12-13

### Corregido

- App instalada en iPhone: el título "Favoritos" ya no queda pegado a la barra de estado.
  ([fe367db])

## [1.10.4] - 2026-12-13

### Quitado

- El diagnóstico temporal de medidas del panel de favoritos: el arreglo de la v1.10.3 está
  confirmado en el iPhone. ([dfa8540])

## [1.10.3] - 2026-12-13

### Corregido

- App instalada en iPhone (iOS 26): el panel de favoritos vuelve a llegar al pie de la
  pantalla. iOS recortaba la altura útil en lo que mide la barra de estado cuando la página
  era más baja que la pantalla, y al abrir un panel lo era. ([93c374d])

## [1.10.2] - 2026-12-13

### Añadido

- Diagnóstico temporal de medidas de pantalla bajo Exportar/Importar en el panel de
  favoritos, solo en la app instalada, para ajustar la posición de esos botones en iPhone.
  ([6a38b56])

## [1.10.1] - 2026-12-13

### Corregido

- App instalada en iPhone: los botones Exportar/Importar del panel de favoritos ya no salen
  cortados si se abre el panel justo después de lanzar la app. ([6b48d4b])

## [1.10.0] - 2026-12-13

### Añadido

- Al abrir la app se carga directamente la parada favorita más cercana a tu ubicación. Sin
  permiso de ubicación, o si tarda demasiado, se abre la última parada consultada, como hasta
  ahora. Un enlace a una parada concreta sigue mandando sobre todo. ([b20fd0a])

## [1.9.8] - 2026-12-13

### Cambiado

- Nuevo icono de la app: un autobús de frente, que se reconoce mejor que el vagón anterior.
  En iPhone, la app ya instalada conserva el icono viejo hasta quitarla y volver a añadirla
  a la pantalla de inicio. ([d13f1c6])
- Iconos de la interfaz redibujados con el mismo grosor de trazo: compartir es ahora la caja
  con flecha, refrescar lleva una sola flecha, y el corazón, la ⓘ y la ? se ven más nítidos.
  ([d13f1c6])

## [1.9.7] - 2026-12-13

### Corregido

- App instalada en iPhone: la barra superior (BusYa y sus botones) ya no queda pegada a la
  barra de estado; ahora tiene el mismo margen arriba que abajo. ([3b4707d])

## [1.9.6] - 2026-12-13

### Cambiado

- La sugerencia del cronómetro de Interurbano solo tiene en cuenta las mediciones de los
  últimos 7 días: el desfase de CRTM cambia bastante con el tiempo y las mediciones antiguas
  dejaban una sugerencia desfasada. Las mediciones guardadas antes de esta versión no llevan
  fecha y se descartan. ([8285b77])

## [1.9.5] - 2026-12-13

### Corregido

- App instalada en iPhone: el panel de favoritos ya llega hasta abajo, con Exportar/Importar
  al pie. El ajuste de la v1.9.4 no se aplicaba por un error de orden en el CSS. ([26d37b8])

### Quitado

- El diagnóstico temporal de medidas de pantalla del panel de Ayuda. ([26d37b8])

## [1.9.4] - 2026-12-13

### Corregido

- Segundo intento para la app instalada en iPhone: los paneles usan la altura real de la
  pantalla (`100lvh`) en vez de `100dvh`, que en ese modo se queda corta. ([e1c18a3])

### Añadido

- Temporal: en la app instalada, el panel de Ayuda muestra al final unas medidas de pantalla
  para depurar este problema. Se quitará en cuanto quede resuelto. ([e1c18a3])

## [1.9.3] - 2026-12-13

### Corregido

- En la app instalada en iPhone, los paneles (favoritos, ayuda, estado de las APIs) no llegaban
  hasta el borde inferior de la pantalla: aparecían desplazados hacia arriba, con un hueco grande
  bajo Exportar/Importar. Ahora el fondo del panel ocupa toda la pantalla. ([4a95e5a])

## [1.9.2] - 2026-12-13

### Corregido

- En iPhone, el arreglo de la v1.9.1 no tenía efecto y Exportar/Importar seguían casi a la
  misma altura: la altura máxima del panel de favoritos se calcula ahora con unidades de
  viewport en vez de un porcentaje. ([3cadda5])

## [1.9.1] - 2026-12-13

### Corregido

- El panel de favoritos ahora puede llegar hasta el borde inferior de la pantalla (respetando
  la zona segura del iPhone): con muchas tarjetas, Exportar/Importar quedan al pie en vez de
  dejar un hueco grande debajo. ([95d0d4a])

## [1.9.0] - 2026-12-13

### Añadido

- Con la pestaña o la app en segundo plano ya no se refrescan los tiempos; al volver se
  actualizan enseguida si han pasado más de 30 s. ([bf21ce5])
- Si el refresco falla varias veces seguidas, espera cada vez más (30 s → 1 min → 2 min) en vez
  de insistir cada 30 s; vuelve a 30 s en cuanto funciona. ([bf21ce5])
- Cabeceras de seguridad en todas las respuestas: Content-Security-Policy,
  `X-Content-Type-Options: nosniff` y `Referrer-Policy`. ([6e98bc3])

### Corregido

- El cronómetro de Interurbano medía contra el tiempo ya ajustado, así que con un ajuste puesto
  la sugerencia salía mal (p. ej. con +2 min y un retraso real de 1 min, sugería quitar el
  ajuste). Ahora mide contra la predicción original de CRTM y el ajuste solo cambia lo que se
  muestra. Las confirmaciones guardadas antes de esta versión con un ajuste activo arrastran
  ese error. ([53a38a6])
- Si EMT no responde, la app ya no se queda esperando hasta el límite de la plataforma: a los
  5 s avisa de que EMT está tardando demasiado. ([0ff247d])
- Buscar otra parada (o cambiar de red) cancela la petición anterior en vez de dejarla en vuelo.
  ([bf21ce5])
- Las líneas sin estimación se ordenan siempre al final de la lista. ([4834a21])
- El anillo de foco del teclado usa `:focus-visible`; al abrir un panel el foco va al propio
  panel en vez de al ✕, para que un toque no pinte el anillo. ([6e98bc3])

### Cambiado

- Los tiempos de EMT llegan ya normalizados desde el servidor, con el mismo formato que los de
  CRTM. ([4834a21])
- `js/app.js` se divide en módulos ES nativos (`api.js`, `favorites.js`, `ui.js`, `pwa.js`),
  sin paso de build. ([3f5041e])

## [1.8.0] - 2026-10-08

### Añadido

- Quitar un favorito (✕ en su tarjeta) ahora pide confirmación con un segundo toque: el primero
  convierte el botón en "¿Quitar?" (en rojo, misma altura, durante 3 s) y solo el segundo lo
  quita. Antes era inmediato y sin deshacer. ([47de544])

## [1.7.3] - 2026-10-08

### Corregido

- Favoritos: al terminar de cargar la vista previa de cada tarjeta, esta crecía unos 18 px y
  empujaba hacia abajo los botones de las tarjetas siguientes — se podía tocar el ✕ de otra
  tarjeta (que quita el favorito al instante, sin confirmación) justo cuando uno iba a pulsar
  "Ver tiempos →". Ahora la vista previa reserva su altura desde el principio, y además hay más
  separación entre los botones ↑ ↓ ✕ y "Ver tiempos →" (de ~22 a ~30 px).

([2f7377b])

## [1.7.2] - 2026-09-25

### Corregido

- Solo la llegada más próxima de cada línea de Interurbano es cronometrable, no cualquiera de
  sus llegadas posteriores — esas son las más propensas a reordenarse o sustituirse antes de
  llegar de verdad, así que cronometrarlas medía a menudo la predicción equivocada.
- El botón de cancelar del cronómetro se veía con la forma rectangular del banner en vez del
  círculo pequeño de `.help-btn` (un selector más específico se lo pisaba sin querer). Ahora se
  ve como el círculo que tenía que ser, y en rojo para diferenciarlo de "Ya llegó".

([dce8760])

## [1.7.1] - 2026-09-25

### Añadido

- Aviso en el panel de ayuda: el ajuste de CRTM (manual o sugerido por el cronómetro) es una
  media, no una garantía — algún día el bus puede llegar antes de lo que marca la app con el
  ajuste puesto. ([741a233])

## [1.7.0] - 2026-09-25

### Añadido

- Cronómetro de CRTM: tocando el tiempo de una llegada de Interurbano se guarda la hora exacta
  que predijo CRTM, y al confirmar "Ya llegó" se calcula el desfase real y se guarda como
  muestra. Con 3 o más confirmaciones, aparece una sugerencia junto al selector de ajuste en el
  panel de ayuda con la media medida — nunca se aplica sola, hace falta pulsar "Aplicar".
- El selector de ajuste de CRTM pasa de tramos de 1 min a tramos de 30 s (0 a +5 min), para no
  perder precisión frente a lo que ahora se puede medir con el cronómetro.

([1f472ee])

## [1.6.0] - 2026-09-25

### Añadido

- Ajuste de CRTM: selector en el panel de ayuda (0 a +5 min, apagado por defecto) para
  compensar que los tiempos de Interurbano suelen adelantarse un poco a la llegada real del
  bus — es una predicción de CRTM, no una medición directa, y la información tarda en llegar
  de cada empresa a CRTM y de ahí a la app. No hay forma fiable de saber el desfase exacto ni
  si es constante, así que en vez de un ajuste fijo adivinado se deja en manos de quien usa la
  app. No afecta a EMT. ([5c27158])

## [1.5.6] - 2026-09-19

### Corregido

Seis bugs de una revisión de código externa (handoff auditado con evidencia antes de aplicar
nada — ver `.claude/review-handoff.md`, local, no versionado):

- El selector de red (EMT/Interurbano) desincronizaba lo que se veía en pantalla de lo que la
  app "creía" que estaba viendo al cambiarlo con una parada ya buscada — el ♡, el refresco
  automático y la URL compartida podían quedar apuntando a una parada de la red equivocada
  (EMT y CRTM no comparten numeración). Ahora se limpian resultados/URL/favorito al cambiar de
  red a mano.
- Una búsqueda de paradas cercanas que resolvía tarde podía reabrir su panel encima de una
  parada ya buscada mientras tanto.
- CRTM: una hora de referencia (`actualDate`) ausente o inválida dejaba silenciosamente todas
  las llegadas de una parada sin estimación, dentro de una respuesta 200 normal.
- Mensajes de error crípticos ("Unexpected token '<'...") cuando una llamada a EMT se colgaba
  el tiempo suficiente para chocar con el límite de la plataforma.
- Login de EMT: dos peticiones concurrentes con el token caducado hacían cada una su propio
  login en vez de compartirlo; y un valor no numérico en la duración del token podía forzar un
  login nuevo en cada petición sin avisar.

([630f4d6])

## Sin versionar (solo backend)

Cambios en las funciones serverless (`api/*.js`) que no suben el número de versión ni el
`CACHE_NAME` del service worker — no tocan el shell estático que este cachea (html/css/js),
así que no hay nada que anuncie una "versión nueva"; el fix ya está en producción para todo el
mundo desde el momento del despliegue en Vercel, igual que cualquier otro cambio de backend.

### Corregido

- CRTM: la distancia del bus se repetía igual en todas las llegadas de una misma línea+
  sentido aunque fueran horas después (la posición en vivo de `GetLineLocation.php` es del
  vehículo en servicio ahora, no una por cada hora programada); ahora solo se calcula para la
  llegada más próxima de cada línea+sentido, el resto se queda sin distancia. ([24483a7])
- CRTM: esa distancia podía ser físicamente imposible para la llegada más próxima cuando hay
  varios vehículos circulando en la misma línea+sentido (confirmado en vivo: un bus "llegando"
  en 14s mostrando ~3 km, lo que exigiría 216 m/s). Ahora se elige el vehículo más cercano de
  los que haya, y aun así se descarta la distancia si implica una velocidad media imposible
  para un autobús. ([5d9c4d7])

## [1.5.5] - 2026-09-19

### Quitado

- Distancia del bus en Interurbano (CRTM). Tras tres intentos de arreglarla en la misma sesión
  (distancia repetida entre llegadas, vehículo arbitrario elegido entre varios, valores
  físicamente imposibles — ver la sección "Sin versionar" de arriba), quedó claro que es una
  limitación real de los datos de CRTM y no algo arreglable en el proxy: se quita en vez de
  seguir parcheando. EMT no se toca, su `DistanceBus` viene directo de su propia API y nunca
  ha dado problemas. ([ced5bf3])

## [1.5.4] - 2026-09-16

### Corregido

- Los minutos de llegada se truncan hacia abajo en vez de redondearse, para no mostrar un
  minuto más que otras apps (EMT oficial, Google Maps) durante la segunda mitad de cada
  minuto. ([2bce0f2])

## [1.5.3] - 2026-09-16

### Corregido

- Las paradas EMT reales pero deshabilitadas para el tiempo real (p. ej. la parada 51159)
  muestran su horario/frecuencia programada en vez de un error de "parada no encontrada".
  ([115da70])

## [1.5.2] - 2026-09-15

### Corregido

- Las barras de scroll en escritorio usan los colores del tema de la app en vez del gris por
  defecto del sistema. ([a0ecfcc])

## [1.5.1] - 2026-09-15

### Corregido

- Footer un poco más grande en móvil (7px → 9px). ([2e3cc68])

## [1.5.0] - 2026-09-15

### Añadido

- Tema claro opcional (selector Oscuro/Claro/Automático en la ayuda); el oscuro sigue siendo
  el que se ve por defecto. ([0db12b9])

## [1.4.2] - 2026-09-15

### Corregido

- El anillo de foco azul de los botones ✕ seguía apareciendo tras un toque en iOS; sustituido
  el `:focus-visible` nativo por una detección manual de teclado. ([eac4129])

## [1.4.1] - 2026-09-15

### Añadido

- Exportar/importar favoritos (paradas y líneas) como archivo JSON, con fusión no destructiva
  al importar. ([cb4ff35])

## [1.4.0] - 2026-09-15

### Añadido

- Selector para forzar las animaciones activadas o desactivadas, sin depender de la
  preferencia del sistema. ([6d17daa])

## [1.3.14] - 2026-09-15

### Añadido

- Las 3 animaciones infinitas de la app respetan `prefers-reduced-motion` por defecto.
  ([3d85f62])

## [1.3.13] - 2026-09-15

### Corregido

- Agrandados los glifos "i" y "?" de los iconos de ayuda/estado de las APIs. ([b6d8e81])

## [1.3.12] - 2026-09-15

### Corregido

- Quitado el círculo interior duplicado de los iconos de ayuda y estado de las APIs.
  ([2e5513b])

## [1.3.11] - 2026-09-15

### Corregido

- El aria-label del botón de favorito no se actualizaba al marcar/desmarcar una parada. El
  service worker podía cachear como válida una respuesta de red fallida. ([2e6110d])

## [1.3.10] - 2026-09-15

### Corregido

- Mensaje "[object Object]" al buscar una parada que EMT no reconoce, sustituido por un
  mensaje legible. ([ea73551])

## [1.3.9] - 2026-09-15

### Corregido

- Anillo de foco azul intermitente en los botones ✕ al abrir un panel. ([57dc762])

## [1.3.8] - 2026-09-15

### Corregido

- Botones que se quedaban "iluminados" en móvil por el tap-highlight de WebKit/Android.
  ([2a80143])

## [1.3.7] - 2026-09-15

### Corregido

- Reutilizada la animación de puntos de carga en la vista previa de cada favorito.
  ([22ba618])

## [1.3.6] - 2026-09-15

### Añadido

- Login "Protected" de EMT (X-ClientId/passKey) en vez de email/contraseña — más cuota
  (250k peticiones/día) y sesiones de hasta 24h. ([3966a7d])

### Corregido

- Animación de puntos en vez del texto "Comprobando…" en el panel de Estado de las APIs, que
  se salía del recuadro en móvil. ([7c67bba])

## [1.3.5] - 2026-09-15

### Corregido

- CRTM también se nombra en el título de la página y la meta description. ([d5b7250])

## [1.3.4] - 2026-09-15

### Corregido

- CRTM también se nombra en el pie de página. ([12caf0a])

## [1.3.3] - 2026-09-15

### Añadido

- Sustituidos todos los iconos de texto/emoji por un set propio en SVG. ([1538ea4])

## [1.3.2] - 2026-09-15

### Corregido

- Icono de compartir descentrado en móvil. ([bde3a6d])

## [1.3.1] - 2026-09-14

### Corregido

- Icono de compartir en SVG en vez de una flecha de texto. ([12142a2])

## [1.3.0] - 2026-09-14

### Añadido

- Compartir una parada con el share sheet nativo (o copiar el enlace si el navegador no lo
  tiene). ([df9ad05])

### Corregido

- Más margen de tiempo para la llamada esencial de CRTM (tiempos de paso), que a veces se
  descartaba como fallo pese a responder bien poco después. ([ab939cd])

## [1.2.0] - 2026-09-14

### Añadido

- Vista previa de los próximos tiempos de paso en cada tarjeta de favoritos. ([dd78182])

## [1.1.1] - 2026-09-14

### Corregido

- Cambiado el icono del panel de estado, no pegaba con el diseño. ([497e41d])

## [1.1.0] - 2026-09-14

### Añadido

- Panel de "Estado de las APIs", con los tiempos de respuesta en directo de EMT, CRTM y
  paradas cercanas. ([1a4a4c1])

## [1.0.0] - 2026-09-14

### Añadido

- Primer número de versión real de la app, visible en el pie de página y usado para
  invalidar la caché del service worker cuando hay una actualización. ([ffdca08])

## [0.1.0] - 2026-09-13 a 2026-09-14

Desarrollo inicial del proyecto, antes de llevar un número de versión con significado —
resumido aquí por tema en vez de commit por commit.

### Añadido

- Primera versión funcional: proxy serverless a la API de EMT Madrid, buscador de parada y
  lista de tiempos de paso en vivo.
- Buses interurbanos de la Comunidad de Madrid vía la API de CRTM, con colores reales por red
  (azul EMT / verde interurbano) y distancia aproximada del bus.
- Favoritos de parada (`localStorage`): guardarlas, panel propio con tarjetas editables y
  reordenables, insignia de red.
- Favoritos de línea: marcar una línea concreta para que se resalte y suba al principio de la
  lista, con un tope de 3 llegadas promovidas por línea.
- Enlace directo a una parada (`?stop=&network=`) y búsqueda de paradas cercanas por
  geolocalización.
- Hora de paso (HH:MM) en vez de una cuenta atrás larga a partir de 45 min de espera; horario
  y frecuencia programada cuando no hay tiempo real fiable.
- Estado "sin conexión" que conserva los últimos tiempos en pantalla en vez de borrarlos.
- BusYa instalable como PWA, con aviso manual ("Recargar") cuando hay una versión nueva en vez
  de recargar sola.
- Accesibilidad por teclado en los overlays de ayuda/favoritos; panel de ayuda con enlace al
  repositorio de GitHub.
- Vercel Web Analytics.
- Smoke test de extremo a extremo con Playwright (`npm test`).

### Corregido

- ETAs absurdas en líneas nocturnas sin GPS en tiempo real.
- "Parada no encontrada" en EMT cuando la parada sí existía; nombre real de la parada visible
  aunque falle `/arrives/`; "No estimations found" tratado como "sin buses ahora", no como
  error.
- Una búsqueda antigua que tardaba más ya no podía pisar en pantalla los resultados de una
  búsqueda más reciente.
- Varios ajustes de diseño responsive: tamaño de fuente, footer, topbar, zoom automático de
  iOS/Android al enfocar el buscador, scroll de fondo bloqueado con un overlay abierto, salto
  del panel al refrescar.

[c58f269]: https://github.com/rzazo24/busya/commit/c58f269147812f5fe636c893cbf29d408fc59aef
[fe367db]: https://github.com/rzazo24/busya/commit/fe367db36536fa2fdcad2d56ae87ac60d462b148
[dfa8540]: https://github.com/rzazo24/busya/commit/dfa85402b145cf9a5efa242b61021d76dfee2950
[93c374d]: https://github.com/rzazo24/busya/commit/93c374d8412990bee2ccf80b15b097c572c8388c
[6a38b56]: https://github.com/rzazo24/busya/commit/6a38b560e391356e47c176d2d985f7c80fd0d93d
[6b48d4b]: https://github.com/rzazo24/busya/commit/6b48d4bfe8b71ddb8ff1989a1442ff835c419aec
[b20fd0a]: https://github.com/rzazo24/busya/commit/b20fd0a23689a28775fd2bbac6766743d5367b72
[d13f1c6]: https://github.com/rzazo24/busya/commit/d13f1c604412963e62b0ac456e70e7361281098f
[3b4707d]: https://github.com/rzazo24/busya/commit/3b4707d81a763d217700e0c8f8eefddfab368586
[8285b77]: https://github.com/rzazo24/busya/commit/8285b770991675563019556fdb035f32edfe0429
[26d37b8]: https://github.com/rzazo24/busya/commit/26d37b856023c547611da3740fb14d3f2819552c
[e1c18a3]: https://github.com/rzazo24/busya/commit/e1c18a3d073792838caf5c77bf95947fac8246a4
[4a95e5a]: https://github.com/rzazo24/busya/commit/4a95e5a5773de66628f852cca22a7e28179040a9
[3cadda5]: https://github.com/rzazo24/busya/commit/3cadda5536a605469f790660df49569c5ef55408
[95d0d4a]: https://github.com/rzazo24/busya/commit/95d0d4a647c9e8c44ee140796398ca69eb9947c6
[4834a21]: https://github.com/rzazo24/busya/commit/4834a217de8db85029538a3c08dfd387b7627da4
[0ff247d]: https://github.com/rzazo24/busya/commit/0ff247dbf027d0ab3ddd3ced62e16e28cd848f94
[bf21ce5]: https://github.com/rzazo24/busya/commit/bf21ce5d4a37dcd9a6f458ade46bcdf3a73f0694
[53a38a6]: https://github.com/rzazo24/busya/commit/53a38a601bf932f04cdbf458ec528eccb6192871
[3f5041e]: https://github.com/rzazo24/busya/commit/3f5041e5e581f23f43932405fa77c334b03d9831
[6e98bc3]: https://github.com/rzazo24/busya/commit/6e98bc3822827e360d809b82af8ba0eaff5be03e
[2bce0f2]: https://github.com/rzazo24/busya/commit/2bce0f2719e6d47330b05fbdd55a505ef898ab87
[115da70]: https://github.com/rzazo24/busya/commit/115da7019b710cdb55690af3f93f9da588dbd3d5
[a0ecfcc]: https://github.com/rzazo24/busya/commit/a0ecfccee03b8b2c3fa8acbcec61502bd1d451df
[2e3cc68]: https://github.com/rzazo24/busya/commit/2e3cc6868f46d818615e70162e203b260daf864a
[0db12b9]: https://github.com/rzazo24/busya/commit/0db12b90c3fd0ed880380900159eb90851b663d3
[eac4129]: https://github.com/rzazo24/busya/commit/eac412905a3a4e5abcc0414cae93b0ecd06d3344
[cb4ff35]: https://github.com/rzazo24/busya/commit/cb4ff35aca95d17ba3f535e8e4f3bdf0b5aef071
[6d17daa]: https://github.com/rzazo24/busya/commit/6d17daaad7ebf16c13905c174043bcc9e1bdfaeb
[3d85f62]: https://github.com/rzazo24/busya/commit/3d85f62e7e32ec5eecf4375d707a0c3b2388f90f
[b6d8e81]: https://github.com/rzazo24/busya/commit/b6d8e8137673a56b648ecc1edc204ecc9134699d
[2e5513b]: https://github.com/rzazo24/busya/commit/2e5513bba1aef1e1d185cf70f87e8c5e71666549
[2e6110d]: https://github.com/rzazo24/busya/commit/2e6110d3e72c6788fa79b1cc98543d45d4d830f8
[ea73551]: https://github.com/rzazo24/busya/commit/ea73551ca89d1d3fbe440c67b3c71ec6780a2c70
[57dc762]: https://github.com/rzazo24/busya/commit/57dc76252814da46d89a41ac4107354aca7b8450
[2a80143]: https://github.com/rzazo24/busya/commit/2a80143c874d53b3d58f8609b5add85a57649e17
[22ba618]: https://github.com/rzazo24/busya/commit/22ba618d56b0309c44a49434b20bac85f4c6186d
[3966a7d]: https://github.com/rzazo24/busya/commit/3966a7d2d8a67b62b6e27e0c16a251d44a924ad9
[24483a7]: https://github.com/rzazo24/busya/commit/24483a72023a4a1421cf7af423576e887fe82ab0
[5d9c4d7]: https://github.com/rzazo24/busya/commit/5d9c4d7e6e5d99ee90cf47f03879d04131d941e6
[ced5bf3]: https://github.com/rzazo24/busya/commit/ced5bf3f04bad11bbce731e9c112868177b31ac7
[7c67bba]: https://github.com/rzazo24/busya/commit/7c67bba2116bbfd8ba60187734a3998a032a1fa6
[d5b7250]: https://github.com/rzazo24/busya/commit/d5b7250829131d29023e4ff6dd3efd33e50edd71
[12caf0a]: https://github.com/rzazo24/busya/commit/12caf0ac7e122564490a2d3edc3ec4688af040b2
[1538ea4]: https://github.com/rzazo24/busya/commit/1538ea48859d74aaec0e8cc0893413a7732d10c3
[bde3a6d]: https://github.com/rzazo24/busya/commit/bde3a6d7f7290a5808a11534876a09e621294f4a
[12142a2]: https://github.com/rzazo24/busya/commit/12142a2819b6c7ea8457e489a004a41102c5cf2a
[df9ad05]: https://github.com/rzazo24/busya/commit/df9ad0562a53bf3fadbbdb356a3d62a998d33578
[ab939cd]: https://github.com/rzazo24/busya/commit/ab939cdcd48ba2e07f1bc06ca261ad05efc911c2
[dd78182]: https://github.com/rzazo24/busya/commit/dd781825e6eebb9b71a1b81de5d4c11d0263dede
[497e41d]: https://github.com/rzazo24/busya/commit/497e41db4afa4c02bd780ebb747c5c80d9dae3e4
[1a4a4c1]: https://github.com/rzazo24/busya/commit/1a4a4c1d31b115ace9a386bdc9a3c2d540831f98
[ffdca08]: https://github.com/rzazo24/busya/commit/ffdca08478828f437903e94b78d090c8576093b0
[630f4d6]: https://github.com/rzazo24/busya/commit/630f4d6744d6004b9766a4071850c790d4e0937b
[5c27158]: https://github.com/rzazo24/busya/commit/5c2715814a5c3ea59c59bd60202c77da066de0ab
[1f472ee]: https://github.com/rzazo24/busya/commit/1f472ee80c5352252b721dbb9ccb97bb215e04b9
[741a233]: https://github.com/rzazo24/busya/commit/741a233c2bb1524a4d18dcab91b3b21075bfb501
[dce8760]: https://github.com/rzazo24/busya/commit/dce876003f88b6cd21452ba1a4b3bb750f31b04f
[2f7377b]: https://github.com/rzazo24/busya/commit/2f7377bd19e6ac0ad58da4a9fed264e6c1664738
[47de544]: https://github.com/rzazo24/busya/commit/47de5444bf0af80c550374c090d4d7dad022c587
