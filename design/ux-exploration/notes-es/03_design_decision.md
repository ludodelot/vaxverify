---
type: decision
status: provisional
last_updated: 2026-12-04
tags: [hackathon, ux, booklet-reader, decision]
---

# 03 · Comparación de conceptos y recomendación provisional

Índice: `README` · Conceptos: `concepts/README`

**Estado:** recomendación provisional del diseñador. **No aprobada por Ludovic.** El prototipo implementa A para poder evaluarlo; eso no equivale a una aprobación.

## Los dos conceptos

| | **A · Leuchttisch (mesa de luz)** | **B · Fokus** |
|---|---|---|
| Idea | Instrumento de precisión: foto y registro lado a lado, todo a la vista | Espacial y cercano: la foto es la sala y se revisa una entrada cada vez |
| Composición | Dos paneles fijos (visor oscuro y lista clara); maestro-detalle en resultados | Foto a pantalla completa con una tarjeta grande anclada y una tira de entradas abajo; resultados como «hoja de consulta» con panel para la persona |
| Jerarquía | Lista por secciones del carnet; fecha y nombre en primer plano | Una pregunta por pantalla («Stimmt das Datum?») con dos respuestas grandes |
| Densidad | Alta (9 entradas visibles y detalle en línea) | Baja (1 entrada; resultados en tarjetas de 23 px de título) |
| Tipografía | Inter (OFL, empaquetada) + IBM Plex Mono para fechas, lotes y lo escrito | Tipografía del sistema (SF en Apple, sin empaquetar), 17 px de base y 30–40 px en titulares |
| Material | Vidrio solo en barra, herramientas del visor y chips; superficies opacas para todo lo clínico | Vidrio en las cápsulas del HUD, la tira y la barra de preguntas; tarjetas opacas muy redondeadas (28 px) |
| Asistente | Panel lateral bajo demanda («Fragen») | Barra de preguntas siempre visible abajo |

## Comparación

Escala: ●●● fuerte · ●● medio · ● débil. Juicio de diseño, sin pruebas con farmacéuticos.

| Criterio | A | B | Por qué |
|---|---|---|---|
| Rapidez de revisión (9 entradas) | ●●● | ●● | A: teclado (↓, Enter), confirmación en bloque explícita y vista de conjunto. B: un clic grande por entrada, pero sin panorámica; navegar exige la tira |
| Claridad de la incertidumbre | ●● | ●●● | B formula la duda como pregunta y pone «Gelesen» frente a «Im Ausweis» en grande. A la muestra por flags, bandas y carril |
| Evidencia y trazabilidad | ●●● | ●● | A: línea de tiempo, cálculo, fuentes, «Zeile n», tres ejes visibles. B: «Warum?» y ejes como pie |
| Funciona sin coordenadas (backend actual) | ●●● | ● | A cae con dignidad a «Abschnitt + Zeile» y zoom manual. **B depende del encuadre por región:** sin coordenadas pierde su gesto central |
| Adaptación | ●●● | ●● | A tiene tres disposiciones probadas y en móvil adopta el patrón de foco de B. B en móvil funciona, pero la tarjeta tapa la foto |
| Accesibilidad | ●●● | ●● | A: 0 violaciones axe en 11 estados, recorrido de teclado completo, objetivos ≥ 44 px. B: 0 violaciones axe en 2 pantallas estáticas, sin recorrido de teclado |
| Personalidad | ●● | ●●● | B es más memorable para un pitch. A gana identidad con la barra roja, la cruz, el mapa en puntos y el escudo |
| Esfuerzo de integración | ●●● | ● | A reutiliza el flujo y los contratos actuales (`/api/extract`, `/api/evaluate`) y vive en un `index.html` sin framework. B requiere coordenadas, otro modelo de navegación y más estados |

## Recomendación provisional: A, con tres préstamos de B

1. **Modo foco de B en el teléfono** (ya está en A, ≤ 720 px): una entrada, recorte arriba, botones grandes.
2. **Formular la duda como pregunta** dentro de la tarjeta de A: «Stimmt das Datum?» encima de los campos cuando hay `low_confidence` en la fecha. Pendiente de implementar; es un cambio pequeño.
3. **Panel «Für die Person»** de B como vista secundaria de resultados, cuando existan plantillas revisadas.

### Limitaciones de A

- Densidad: en el mostrador funciona; con una persona mirando la pantalla, B es más legible.
- El resaltado en la foto es simulado. Sin coordenadas del backend, A pierde su mejor momento («ver dónde está»), aunque sigue siendo usable.
- Resultados con estados y fechas **de demostración**: el diseño no se ha probado aún con salidas reales de `rules.py`.

## Lo que Ludovic debe decidir

1. ¿A como base (recomendado), B, o A con los préstamos de B?
2. ¿Se elimina la autoconfirmación de entradas sin flags (F1 de la auditoría)? Recomendado: sí, con «n unauffällige bestätigen».
3. ¿Se muestra la confianza como bandas en lugar de %? Recomendado: sí.
4. Identidad suiza: barra roja, cruz, escudos y mapa (ver riesgos legales en `assets/LICENSES`).
5. Alcance del asistente para el hackathon: ¿endpoint real o solo preguntas sugeridas?
