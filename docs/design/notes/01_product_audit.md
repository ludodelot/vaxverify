---
type: audit
status: draft
last_updated: 2026-12-04
tags: [hackathon, ux, booklet-reader, auditoria]
---

# 01 · Auditoría del producto

Proyecto: `PRJ_Hackathon_Zurich` · Brief: `PRJ_Hackathon_Zurich_UX_UI_Brief` · Índice: `README`

Leyenda: **[código]** = comprobado en la copia local · **[contexto]** = notas del proyecto o README · **[hipótesis]** = inferencia de diseño, sin validar con usuarios.

## Qué se inspeccionó

- Copia local: `<checkout local del repo>`, solo lectura.
- Rama activa `feat/ocr-evaluation-foundation`, commit `887c381` («generate paired synthetic OCR stress cases»). Remoto `origin` = `https://github.com/Shanboato/booklet-reader.git`. La referencia local `origin/main` apunta a `6e46f33` (commit inicial).
- **No se accedió a GitHub** en esta sesión, así que no está confirmado que el remoto siga en ese estado. El brief anterior registró un 404. La vigencia de la copia local respecto a `main` remoto **no está verificada**.
- Archivos leídos: `README.md`, `app/main.py`, `app/extract.py`, `app/rules.py`, `app/vaccines.py` (parcial), `app/sources.json` (cabecera), `static/index.html`, `static/app.js`, `static/style.css`, `static/i18n.js`, `samples/sample_3_de_hard.expected.json` y una etiqueta de `.ocr-work/gsk/labels`. Las imágenes del paquete GSK no se abrieron.

## Usuario y tareas

- **Usuario principal [contexto]:** farmacéutico o farmacéutica en el mostrador de una farmacia suiza, con la persona delante y poco tiempo. Objetivo del reto: respuesta en unos 30 s, como máximo 1 min (por medir; no está prometido).
- **Tareas principales [código + contexto]:**
  1. fotografiar o cargar el carnet;
  2. comparar lo leído con el carnet y corregir;
  3. introducir los datos de la persona que cambian el resultado;
  4. ver el estado de cada vacuna con cálculo y fuente;
  5. explicarlo a la persona (no implementado);
  6. en el test en directo, cambiar un dato o pasar a francés y entender el recálculo [contexto, slide 14 del paquete GSK].

## Arquitectura real

| Pieza | Hecho | Fuente |
|---|---|---|
| Backend | FastAPI, un solo módulo; sin base de datos; la imagen solo en memoria | [código] `app/main.py` |
| Lectura | Modelo de visión **local** vía Ollama (`qwen3-vl:8b` por defecto); rechaza hosts no locales y modelos `*-cloud` | [código] `app/extract.py` |
| Normalización | Diccionario neutral de marcas y enfermedades → antígenos, con fuzzy match y deducción por el título de sección | [código] `app/vaccines.py` |
| Reglas | Python determinista, sin LLM. **6 vacunas**: influenza, covid19, tbe, zoster, dt, pneumococcal | [código] `app/rules.py` |
| Ejes | **Solo el eje clínico.** Permiso cantonal y cobertura **no están implementados** («not in this part» en el README) | [código + contexto] |
| Fuentes | `sources.json` con cita DE y FR, versión, URL, `verified_by_human: false` y marcas `*_is_summary` | [código] |
| Frontend | HTML/CSS/JS sin framework, 4 idiomas (DE/FR/IT/EN), una sola página con 4 secciones | [código] `static/` |
| Chat | **No existe** en este repo. El README alude a un «counter-assistant» del equipo | [código + contexto] |

### Contratos de datos (los que el diseño puede usar)

- `GET /api/health` → `{model, mock, ollama, model_installed}`.
- `POST /api/extract` (imagen, `mock`) → `{model, seconds, unreadable_notes, entries[]}`. Cada entrada: `row, page_ref (sección), raw_text, product_name, antigens[], date (ISO|null), date_text (tal cual), date_precision (day|month|year|null), dose, batch, confidence, field_confidence{vaccine,date,dose,batch}, flags[]`.
  - Flags: `vaccine_not_recognised`, `vaccine_from_page_heading`, `date_unreadable`, `date_precision_month`, `date_precision_year`, `low_confidence`.
  - Errores: 400 (privacidad), 404 (demo sin imagen conocida), 502 (JSON inválido del modelo), 503 (Ollama no disponible).
- `GET /api/match?q=&section=` → `{canonical, antigens[], score, from_section?}`.
- `POST /api/evaluate` `{entries, person, ref_date}` → `{ref_date, age, out_of_scope, results[], skipped_entries[]}`. Cada resultado: `vaccine, status (up_to_date|booster_due|catch_up|info_missing|not_indicated), next_due, steps[{code,…}], citations[], follow_up[], notes[], doses_found[]`.
- `person`: `birth_date` (obligatorio) y los hechos de tres valores `pregnant, chronic_condition, close_contact_risk, tick_exposure, covid_infection_6m`, más `canton` (solo se usa para una nota sobre TI en FSME).

> **No hay coordenadas de imagen** en el esquema del modelo ni en la respuesta [código: `SCHEMA` en `extract.py`]. Las etiquetas de `.ocr-work` tienen `entries: []` y `reviewed: false`. Cualquier resaltado preciso sobre la foto es hoy una **propuesta**, no una capacidad.

## Flujo actual (observado en el código)

1. **Foto:** `<input type=file capture=environment>`, botones «Ausweis lesen», «Manuell erfassen» y casilla «Demo-Modus». Mientras lee: spinner y segundos transcurridos (sin porcentaje: correcto).
2. **Revisión:** foto fija a la izquierda y tabla de 9 columnas (escrito, reconocido, fecha escrita, fecha, dosis, lote, fiabilidad %, OK, ✕). Las filas naranjas deben confirmarse.
3. **Persona:** fecha de nacimiento, cantón, fecha de referencia y cinco preguntas Ja/Nein/Unbekannt.
4. **Resultados:** tarjetas por vacuna con chip de estado, «Berechnung zeigen» y «Quellen», con DE y FR siempre juntos y el aviso «no verificado».

## Fricciones observables

| # | Observación | Tipo | Consecuencia |
|---|---|---|---|
| F1 | Las entradas sin flags y con confianza ≥ 0,75 se marcan **confirmadas automáticamente** (`confirmed: !needsReview(e)` en `app.js`) | [código] | Choca con «sin confirmación automática»; un error del modelo con alta confianza pasa sin mirada humana |
| F2 | La fiabilidad se muestra en **porcentaje** (p. ej. «62 %») | [código] | Invita a leerlo como precisión medida; es autoevaluación del modelo [hipótesis sobre la percepción] |
| F3 | Corregir la fecha con `<input type=date>` fuerza `date_precision = "day"` | [código] | Una fecha «3/2019» corregida pierde que solo se conocía el mes |
| F4 | Ningún vínculo fila ↔ lugar en la foto | [código] | Hay que buscar a ojo en el carnet cada vez |
| F5 | Tabla de 9 columnas con `overflow-x`; en ≤ 900 px la foto se apila encima de la misma tabla | [código] | En móvil se encoge la tabla en vez de reorganizar la tarea |
| F6 | Tras cambiar una entrada o un dato, los resultados anteriores siguen visibles sin aviso | [código] | Riesgo de leer un resultado obsoleto en el test «cambiar un dato» |
| F7 | Las preguntas que faltan solo se resaltan **después** de calcular | [código] | Se piden los 5 hechos antes de saber cuáles importan |
| F8 | El botón ✕ de borrar y las casillas de la tabla no tienen nombre accesible; Ja/Nein/Unbekannt son botones sueltos, no un grupo de radio | [código] | Lectores de pantalla: controles sin nombre ni estado |
| F9 | «Alles löschen» borra sin confirmación; los errores de validación se muestran como `JSON.stringify(detail)` | [código] | Pérdida accidental de trabajo; mensajes técnicos |
| F10 | Permiso cantonal y cobertura no existen, pero el reto los pide | [contexto] | La UI debe reservar su lugar sin inventar resultados |

Lo que ya funciona bien: datos solo en memoria, idioma sin perder el estado, citas DE y FR juntas, estado «info_missing» con la pregunta que falta, aviso «Information, keine Diagnose», marca de cita no verificada.

## Estados existentes

| Estado | ¿Existe? | Dónde |
|---|---|---|
| Vacío | Sí, mínimo | Sección 1 sin imagen |
| Lectura en curso | Sí (segundos, sin %) | `#progress` |
| Error del modelo / servicio | Sí, como texto rojo | `#error` (502/503) |
| Lectura parcial | Parcial: `unreadable_notes` en una línea gris | `#modelmeta` |
| Fecha ilegible | Sí (flag + campo vacío) | Tabla |
| Servicio no disponible | Chip de salud «Ollama läuft nicht» | Cabecera |
| Corregido frente a confirmado | **No se distingue** | — |
| Resultado obsoleto | **No existe** | — |

## Observado · propuesto · dependencia

| Capacidad | Hoy | Propuesta (prototipo) | Depende del backend |
|---|---|---|---|
| Comparar foto y entrada | Foto y tabla lado a lado | Visor con zoom; selección sincronizada; recorte contextual | **Sí:** coordenadas por entrada (`bbox`, página). Sin ellas: sección + fila como guía (implementado) |
| Estados de revisión | OK sí/no; autoconfirmación | Pendiente / sin anomalía / corregido / confirmado / no contado, sin autoconfirmación | No |
| Precisión de fecha | Se pierde al corregir | Selector día / mes / año / desconocido | No (el campo ya existe) |
| Confianza | % | Bandas alta / media / baja con «autoevaluación» | No |
| Hechos que faltan | 5 preguntas siempre | Preguntas con «afecta a…»; el asistente pide solo lo que cambia algo | Parcial: hoy `follow_up` llega tras calcular. Ideal: endpoint «required facts» |
| Obsolescencia | No | Firma de entradas + hechos por resultado → «Veraltet / Neu berechnen» | No (en cliente) |
| Permiso cantonal, cobertura | No | Hueco explícito «Nicht im aktuellen Backend» | **Sí:** evaluadores nuevos |
| Asistente / chat | No | Panel que responde **solo** desde el objeto resultado y pide hechos | **Sí:** endpoint de chat sobre `assessment` |
| Explicación al paciente | No | Plantilla neutral desde los mismos resultados | **Sí:** `explanation_templates` revisadas |
| Contexto de farmacia | Cantón como dato de persona | Cantón de farmacia y de persona; mapa | Parcial (`pharmacy_context` propuesto) |
| Varias fotos por sesión | Una imagen | No abordado; una doble página por foto | Sí |
