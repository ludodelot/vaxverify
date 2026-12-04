---
type: design-system
status: draft
last_updated: 2026-12-04
tags: [hackathon, design-system, tokens, liquid-glass]
---

# Sistema visual · Booklet Reader (concepto A)

Archivos: `tokens.json` (fuente) → `tokens.css` (generado con `node _tools/build-tokens.mjs`; no editar a mano) · `contrast-report` (generado) · iconos en `../assets/icons/` ([catálogo](../assets/icons/catalog.html)).

## Materiales (Liquid Glass aplicado a la web)

Referencias de Apple leídas el 2026-12-04 (lista). Tres reglas que se adoptan:
- «Don't use Liquid Glass in the content layer», usarlo con moderación y solo en los elementos funcionales más importantes (HIG Materials).
- Variante *clear* sobre fondos visualmente ricos (fotos), con una capa de atenuación (~35 %) si el contenido es claro (HIG Materials).
- Probar con transparencia y movimiento reducidos y contraste aumentado; evitar apilar vidrio sobre vidrio (Adopting Liquid Glass).

| Token | Uso | Respaldo |
|---|---|---|
| `--br-material-glass-dark` (0,64) | Herramientas del visor, chip de página, barra sobre la foto | `--br-material-opaque-dark` |
| `--br-material-glass-dark-elevated` (0,76) | Tarjeta de lectura en curso (flota sobre la foto) | ídem |
| `--br-material-glass-brand` (rojo 0,94) | Barra superior; el contenido se desplaza por debajo | `--br-color-brand` sólido |
| `--br-material-glass-light` (0,74) | Reservado para barras claras sobre contenido desplazable | `--br-material-opaque-light` |

**Nunca vidrio detrás de:** fechas, tabla o lista de entradas, resultados, citas, preguntas, asistente. Son superficies estables (`--br-color-surface`).

El respaldo se activa por tres vías: interruptor «Transparenz reduzieren» (`html[data-transparency=reduced]`), `prefers-reduced-transparency: reduce` y `@supports not (backdrop-filter)`. Con `prefers-contrast: more` el vidrio se vuelve opaco y el borde se refuerza.

Por qué 0,64: blanco sobre vidrio oscuro compuesto encima de papel **blanco** da 5,48:1 (con 0,56 daba 4,18:1 y suspendía).

## Color

- **Marca:** `brand #D52B1E` (rojo suizo; blanco encima 5,01:1), solo en el cromo (barra, marca, cantón seleccionado y línea «Stichtag»). Nunca indica un estado.
- **Estados de revisión:** pending (ámbar, anillo discontinuo), corrected (violeta, anillo con lápiz), confirmed (verde, anillo con check), unknown (gris, borde discontinuo), error (rojo oscuro, distinto del rojo de marca y siempre con icono y texto).
- **Estados de resultado:** `action` (terracota) para `booster_due` y `catch_up` (piden acción, no son errores); `confirmed` para `up_to_date`; `unknown` para `info_missing`; neutro para `not_indicated`.
- **Simulación:** `sim` (verde azulado, borde discontinuo y rayado) marca todo lo ilustrativo: cinta, regiones, valores de ejemplo, fuentes de ejemplo y asistente.

## Tipografía

- UI: **Inter Var** (OFL, empaquetada en woff2); números con `tabular-nums`.
- Datos «tal como están escritos», fechas y lotes: **IBM Plex Mono** (OFL), para distinguir lo leído de la interpretación.
- Escala: 12 (solo metadatos) · 13 · 15 (cuerpo) · 17 · 20 · 26. En teléfono el cuerpo sube a 16. Interlineado 1,5.
- SF Pro no se empaqueta (licencia Apple). El concepto B usa la fuente del sistema sin redistribuirla.

## Espacio, radios y sombras

Base de 4 px (`space-1…12`). Radios de 6, 10, 14 y 20 px y píldora; concéntricos (tarjeta de 20 > control de 10). Tres sombras: reposo, elevado y flotante sobre la foto.

## Componentes (en `prototype/app.css`)

| Componente | Clases | Estados |
|---|---|---|
| Botón | `.btn`, `.btn-primary`, `.btn-confirm`, `.btn-ghost`, `.btn-danger`, `.btn-sim` | hover, active, `aria-disabled` (con motivo en texto), focus-visible |
| Selector segmentado | `.seg`, `.tri`, `.prec-seg` (radios reales) | checked; «Unbekannt» con borde discontinuo |
| Chip de estado | `.chip.st-*`, `.chip.s-*` | Icono + texto, siempre |
| Entrada de revisión | `.entry.is-{pending,plain,corrected,confirmed,excluded}.is-sel` | Carril lateral, inspector, recorte |
| Recorte | `.crop` / `.crop-none` | Simulado frente a sin coordenadas |
| Herramientas sobre la foto | `.stage-tools.glass-dark` | `aria-pressed` en «Fundstellen» |
| Alerta | `.alert-error`, `.alert-pending`, `.alert-sim` | `role=alert` / `status` / `note` |
| Eje de resultado | `.axis`, `.axis.missing` | «Nicht im aktuellen Backend» |
| Línea de tiempo | `.timeline` (SVG con `aria-label` descriptivo) | Punto relleno = día exacto; hueco = mes o año; rombo = ejemplo |
| Escudo de cantón | `.canton`, `.canton.big` | La imagen es decorativa; el nombre va en texto |
| Mapa en puntos | `.swiss-map.map-{bg,picker,mini}` | Decorativo; en el selector el `select` es el control accesible |
| Asistente | `.assistant`, `.msg.user/.bot`, `.as-sugg` | Panel en escritorio y pantalla completa en teléfono |
| Diálogo | `dialog.sheet` | `showModal`, foco devuelto al cerrar |

## Iconos

46 SVG con nombres estables: 42 de Lucide 0.468.0 (ISC) y 4 propios. Inventario y tarea de cada uno en `../assets/icons/icons.json`. Uso: `<svg class="ic" aria-hidden="true"><use href="#i-confirm"/></svg>` + texto visible o `.sr-only`.
