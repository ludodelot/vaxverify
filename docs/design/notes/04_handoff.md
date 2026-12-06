---
type: handoff
status: draft
last_updated: 2026-12-04
tags: [hackathon, ux, booklet-reader, handoff]
---

# 04 · Handoff para integrar

Índice: `README` · Decisión: `03_design_decision`

Para quien integre en `static/` del repo **después** de que Ludovic elija una dirección. En esta fase no se ha tocado el repositorio.

## Componentes (prototipo → app)

| Componente | Dónde vive en el prototipo | Sustituye en `static/` | Notas |
|---|---|---|---|
| Barra superior + pasos | `index.html` `.topbar`, `renderChrome()` | `<header>` + secciones `#s1…#s4` | Pasos como `<nav><ol>` con `aria-current="step"`; insignia de pendientes |
| Cinta de simulación | `.sim-ribbon` | — | **Quitar** al conectar datos reales; mantener `.sim-tag` solo donde siga habiendo simulación |
| Captura | `renderPhoto()` | `#s1` | Reutiliza `/api/extract`; el contador ya existe en `app.js` |
| Visor (mesa de luz) | `#stage`, `applyVT/fit/zoomAt/zoomToEntry` | `.photo img` | Zoom, paneo, giro. Las regiones solo se activan si hay `bbox` |
| Lista de revisión + inspector | `renderLedger()`, `entryHtml()` | tabla `#entries` | Estado derivado con `entryState()`; **sin autoconfirmación** |
| Selector de precisión | `.prec-seg` | `input type=date` | Mantiene `date_precision`; corrige F3 |
| Datos de la persona + mapa | `renderFacts()`, `swissMap()` | `#s3` | El `select` es el control accesible; el mapa es una mejora con el ratón |
| Resultados maestro-detalle | `renderResults()`, `detailHtml()`, `timelineHtml()` | `#results` | Mismas claves `steps`/`citations`; ejes cantonal y cobertura como hueco |
| Obsolescencia | `demoResult().sig`, `isStale()` | — | Solo en cliente: firma de entradas y hechos usados por resultado |
| Asistente | `#assistant`, `botHtml()`, `intent()` | — | Plantillas locales; ver contrato propuesto abajo |
| Escudo y nombre de cantón | `cantonBadge()`, `assets/cantons/` | `#canton` | Pendiente legal (WSchG) |
| Tokens | `tokens.css` (generado) | `style.css :root` | Prefijo `--br-` para no colisionar |
| Iconos | `assets/icons.svg` (sprite) / `assets/icons/*.svg` | ✕ y chips de texto | `aria-hidden` y texto en el botón |

## Contratos de UI

Estado de cliente (todo en memoria):

```js
entry = { ...extractEntry,            // tal cual llega de /api/extract
  review: "open" | "confirmed" | "excluded",   // NUEVO: decisión humana
  _dateText?, _dateErr? }              // solo UI
original[row] = clone(extractEntry)   // para «korrigiert» y «restaurar»
state(entry) = excluded | confirmed | corrected (≠ original) | pending (flags) | plain
```

Envío a `/api/evaluate`: solo entradas `review === "confirmed"`; las excluidas no se envían. Las confirmadas sin fecha las salta el backend y las devuelve en `skipped_entries`, y la UI debe mostrarlas como «nicht berücksichtigt».

### Campos que el diseño necesita y aún no existen

| Campo | Para qué | Prioridad |
|---|---|---|
| `entries[].region = {page, x, y, w, h}` (px de la imagen enviada, tras `exif_transpose` y el reescalado a 1600) | Resaltado, recorte, zoom a la entrada | Alta (es el «momento» de la demo) |
| `entries[].page_ref_index` (orden de la fila dentro de su sección) | Fallback «Abschnitt X, Zeile n» exacto | Media |
| `results[].applied_rule_ids`, `knowledge_version` | Trazabilidad en «Berechnung zeigen» | Media |
| `results[].permission`, `results[].coverage` (+ `missing_facts`) | Ejes 2 y 3 | Según alcance del equipo |
| `POST /api/required-facts` `{entries, person}` → `[fact_key]` | Preguntar solo lo que cambia algo **antes** de calcular | Media |
| `POST /api/assist` `{assessment, question, lang}` → `{answer_blocks[], asked_facts[], cited_rows[], citations[]}` | Asistente fundamentado: solo reformula el objeto resultado; si no está, responde «weiss ich nicht» | Si se quiere chat en la demo |
| `explanation_templates[message_key][lang]` | Texto para la persona | Media |

Ninguno de estos campos guarda datos personales: son derivados de la sesión en memoria.

## Integración gradual (propuesta)

1. **Sin backend nuevo (½ día):** tokens, barra y pasos, estados de revisión sin autoconfirmación, bandas de confianza, selector de precisión, obsolescencia, confirmación de «Alles löschen», nombres accesibles. Corrige F1–F3 y F6–F9.
2. **Coordenadas:** añadir `region` al esquema de Ollama (o con un detector de líneas) y activar regiones y recortes. Sin datos reales, el visor queda en modo «Abschnitt + Zeile».
3. **Asistente:** endpoint `assist` con respuestas limitadas a `assessment` + `sources.json`; las preguntas sugeridas del prototipo sirven de prueba de aceptación.
4. **Ejes 2 y 3:** cuando existan los evaluadores cantonal y de cobertura, sustituir los huecos «Nicht im aktuellen Backend».

## Fuera de integración (opcional, marcado)

- **Stock de la farmacia:** viable técnicamente vía ERP, pero no en el MVP. Riesgo de neutralidad (las marcas solo se usan para reconocer; GSK es patrocinador). Si se hace: a nivel de antígeno, después de la decisión, sin influir en el estado, o con una casilla manual.
- Exportar, cuentas, historial persistente: no se proponen.
- Concepto B completo: solo pantallas estáticas.

## Dependencias y pendientes

- Coordenadas por entrada (no existen).
- Evaluadores cantonal y de cobertura (no existen).
- Citas verificadas por personas (`verified_by_human: false` en todas).
- Rendimiento real: la UI no promete tiempos; el smoke registrado fue de 41,2 s por imagen [contexto].
- Revisión legal del uso de la cruz, los escudos y los datos BFS (`assets/LICENSES`).
- Uso del nombre «GSK»: el pie dice «Prototyp für die GSK-Challenge»; confirmar con la organización. **No** usar «powered by GSK».
