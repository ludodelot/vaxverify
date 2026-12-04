---
type: reference
status: draft
last_updated: 2026-12-04
tags: [hackathon, licencias, ux, booklet-reader]
---

# Procedencia y licencias de recursos

Exploración local. Nada se ha publicado ni subido a servicios externos. Antes de cualquier publicación hay que revisar los puntos marcados como **pendiente**.

## Tipografía

| Recurso | Archivo | Licencia | Procedencia |
|---|---|---|---|
| Inter (variable, latin + latin-ext) | `assets/fonts/inter-*.woff2` | SIL OFL 1.1 → `assets/fonts/OFL-Inter.txt` | Paquete npm `@fontsource-variable/inter` 5.3.0, copia local ya instalada |
| IBM Plex Mono 400/500 (latin) | `assets/fonts/ibm-plex-mono-*.woff2` | SIL OFL 1.1 → `assets/fonts/OFL-IBM-Plex-Mono.txt` | Paquete npm `@fontsource/ibm-plex-mono` 5.3.0, copia local |
| SF Pro / tipografía del sistema | **no empaquetada** | Licencia Apple: solo maquetas para plataformas Apple; prohíbe incrustarla o distribuirla como contenido web ([developer.apple.com/fonts](https://developer.apple.com/fonts/), texto EA1370 consultado 2026-12-04) | El concepto B usa `-apple-system, system-ui`: el sistema la dibuja en dispositivos Apple; en otros cae a Segoe UI o Roboto. No se redistribuye. |

## Iconos

| Recurso | Licencia | Notas |
|---|---|---|
| 42 iconos base (`assets/icons/*.svg`, origen `lucide` en `icons.json`) | ISC, Lucide 0.468.0 → `assets/icons/LICENSE-lucide.txt` (incluir el aviso de copyright al distribuir) | Leídos de una copia local de `lucide-react` y convertidos a SVG sueltos con `_tools/build-icons.mjs`. Nombres propios estables (`confirm`, `state-pending`…), no los de Lucide. |
| 4 iconos propios: `booklet`, `locate-entry`, `state-corrected`, `compare` | Trabajo original de esta exploración | Mismo raster de 24 px y trazo de 2 px. |
| Marca `brand-mark.svg` e ilustración `booklet-cover.svg` | Trabajo original | Llevan una **cruz suiza** (brazo = 7/6 del ancho), no el escudo federal. **Pendiente:** el uso de la cruz en un producto está regulado por la Wappenschutzgesetz (WSchG, en vigor desde 2017). Para un prototipo local ilustrativo no hay problema práctico; antes de publicarlo como producto hay que revisarlo. |
| SF Symbols | **No usados** | La licencia no está clara para la web; no se ha usado ninguno. |

## Escudos cantonales (`assets/cantons/*.svg`, copia en `prototype/assets/cantons/`)

Descargados de Wikimedia Commons, versión «matt», el 2026-12-04. Se verificó que no contienen scripts ni referencias externas. Se muestran como `<img>` decorativos y el nombre del cantón siempre aparece en texto.

**Pendiente:** el derecho de autor no es el único límite. La WSchG reserva el uso de los escudos cantonales a cada cantón, con excepciones (por ejemplo, usos ilustrativos o de referencia). En un prototipo local se usan como ilustración; antes de usarlos en un producto o en material público hay que confirmar la base legal o sustituirlos por el código y el nombre.

| Código | Archivo | Licencia (Commons) |
|---|---|---|
| AG | [Wappen_Aargau_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Aargau_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| AI | [Wappen_Appenzell_Innerrhoden_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Appenzell_Innerrhoden_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| AR | [Wappen_Appenzell_Ausserrhoden_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Appenzell_Ausserrhoden_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| BE | [CHE_Bern_COA.svg](https://commons.wikimedia.org/wiki/File:CHE_Bern_COA.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| BL | [Wappen_Basel-Landschaft_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Basel-Landschaft_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| BS | [Wappen_Basel-Stadt_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Basel-Stadt_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| FR | [Wappen_Freiburg_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Freiburg_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| GE | [Wappen_Genf_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Genf_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| GL | [Wappen_Glarus_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Glarus_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| GR | [Wappen_Graub%C3%BCnden_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Graub%C3%BCnden_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| JU | [Wappen_Jura_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Jura_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| LU | [Wappen_Luzern_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Luzern_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| NE | [Wappen_Neuenburg_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Neuenburg_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| NW | [Wappen_Nidwalden_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Nidwalden_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| OW | [Wappen_Obwalden_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Obwalden_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| SG | [Coat_of_arms_of_canton_of_St._Gallen.svg](https://commons.wikimedia.org/wiki/File:Coat_of_arms_of_canton_of_St._Gallen.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| SH | [Wappen_Schaffhausen_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Schaffhausen_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| SO | [Wappen_Solothurn_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Solothurn_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| SZ | [Wappen_Schwyz_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Schwyz_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| TG | [Wappen_Thurgau_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Thurgau_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| TI | [Wappen_Tessin_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Tessin_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| UR | [Wappen_Uri_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Uri_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| VD | [Wappen_Waadt_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Waadt_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| VS | [Wappen_Wallis_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Wallis_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| ZG | [Wappen_Zug_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Zug_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |
| ZH | [Wappen_Z%C3%BCrich_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Z%C3%BCrich_matt.svg) | Dominio público según la página del archivo (consultado 2026-12-04) |

## Mapa de Suiza en puntos (`prototype/assets/swiss-map.js`)

- Geometría: cantones y lagos de la TopoJSON `2024/ch-combined.json` del paquete `swiss-maps` 4.5.0 (Interactive Things), descargada de unpkg el 2026-12-04. El código del paquete es BSD-3-Clause.
- **Atribución obligatoria de los datos:** «Bundesamt für Statistik (BFS), GEOSTAT». El README del paquete describe la licencia de los datos como **no comercial**. **Pendiente:** antes de un uso comercial, comprobar las condiciones vigentes del BFS u obtener los límites de swisstopo con su licencia OGD.
- Puntos y contornos generados en local con `_tools/build-swissmap.mjs` (rejilla hexagonal de 11 px y lagos excluidos). No hay petición de red en tiempo de ejecución.

## Imagen ficticia del carnet (`prototype/assets/booklet-demo.svg` → `.jpg`)

- Trabajo original (`_tools/build-booklet.mjs`). Persona, consulta, sellos y lotes ficticios. Las marcas de vacuna aparecen solo porque el diccionario del repo las reconoce (`app/vaccines.py`); no implica recomendación.
- El SVG usa fuentes del sistema macOS (Bradley Hand, Helvetica Neue, Courier New) **sin incrustarlas**. El JPG es una rasterización de Chromium. **Pendiente menor:** si la imagen se distribuye fuera del equipo, verificar que el uso raster de esas fuentes del sistema está permitido, o volver a renderizarla con fuentes OFL.
- No se ha usado ninguna imagen del paquete GSK (`.ocr-work/gsk`).

## Documentación consultada (Apple, fuente primaria)

Leída como JSON de DocC porque las páginas HTML requieren JavaScript:
- HIG Materials: https://developer.apple.com/design/human-interface-guidelines/materials
- HIG Accessibility: https://developer.apple.com/design/human-interface-guidelines/accessibility
- Adopting Liquid Glass: https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass
- Fonts (licencia de SF): https://developer.apple.com/fonts/

## Herramientas (no se distribuyen)

Se usaron Playwright 1.65.1, Chromium y axe-core desde otro proyecto local, mediante `NODE_PATH`. No se instaló nada en el repositorio de la app ni en esta carpeta.
