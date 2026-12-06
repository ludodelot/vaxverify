---
type: ux-flow
status: draft
last_updated: 2026-12-04
tags: [hackathon, ux, booklet-reader, flujo]
---

# 02 · Recorrido UX, estados y adaptación

Índice: `README` · Auditoría: `01_product_audit`

## Recorrido

```mermaid
flowchart LR
  A["1 Foto<br/>cargar / capturar / ejemplo / manual"] --> B["Lectura local<br/>segundos, sin %"]
  B -->|entradas| C["2 Prüfen<br/>foto ↔ entrada"]
  B -->|502 / 503| E["Error<br/>reintentar · otra foto · manual"]
  E --> A
  C -->|todo confirmado o excluido| D["3 Angaben<br/>persona + mapa de cantón"]
  D --> F["4 Ergebnis<br/>estado · siguiente paso · cálculo · fuentes"]
  F -->|«Zeile n»| C
  F -->|cambiar un dato| G["Veraltet<br/>Neu berechnen"]
  G --> F
  F -.-> H["Asistente<br/>preguntas · hechos que faltan · texto para la persona"]
  D -.-> H
```

## Tareas → diseño

| Tarea | Solución en el prototipo (concepto A) |
|---|---|
| Cargar o capturar; saber qué foto sirve; reintentar | Zona de arrastre con «Bild wählen», «Foto aufnehmen» (`capture=environment`), «Fiktives Beispiel» y «Manuell erfassen». Tres consejos ilustrados. Barra sobre la foto con «Anderes Foto» y «Ausweis lesen». |
| Lectura en curso sin progreso falso | Velo sobre la foto con contador de segundos y «Abbrechen». Texto: el modelo no informa del progreso. |
| Comparar cada entrada con la imagen | Visor oscuro (mesa de luz) con zoom y paneo. La selección en la lista centra la fila en la foto y viceversa (clic en la región). Recorte contextual dentro de la tarjeta. **Regiones simuladas**, con la etiqueta «Simulation». |
| Corregir vacuna, fecha o datos ilegibles | Campos con el valor «tal como está escrito» al lado. La precisión (Tag, Monat, Jahr, unbekannt) se conserva. Fecha inválida → error en línea y confirmación bloqueada. «Gelesenen Wert wiederherstellen». |
| Pendiente frente a corregido frente a confirmado | Icono de forma distinta (anillo discontinuo, anillo con lápiz, anillo con check), carril lateral y texto. Nada se confirma solo. «n unauffällige bestätigen» exige un gesto explícito y lleva la nota «solo tras control visual». |
| Completar solo los hechos necesarios; lo desconocido sigue desconocido | Cada pregunta muestra a qué vacunas afecta. «Unbekannt» es una opción de primera clase. El asistente lista solo los hechos que cambian un resultado y deja responder en línea. |
| Resultados, siguiente acción, cálculo y fuentes | Lista ordenada por acción y detalle con tres ejes (el clínico, y cantonal y cobertura como «Nicht im aktuellen Backend»), siguiente paso, línea de tiempo de dosis, «Berechnung zeigen» y «Quellen», con divulgación progresiva. |
| Volver a una corrección y saber qué recalcular | Chips «Zeile n» que llevan a la entrada. Cada resultado guarda la firma de sus entradas y hechos: si cambian, aparece «Veraltet» y «Neu berechnen». |
| Cambiar de idioma sin perder trabajo | DE · FR · IT · EN en la barra. El estado vive en memoria y solo cambian los textos (comprobado en la prueba de teclado). |

## Estados

| Estado | Cómo se ve | Salida |
|---|---|---|
| Vacío | Zona de arrastre + mapa del cantón de la farmacia | Cargar, capturar, ejemplo, manual |
| Foto cargada | Foto + barra de vidrio | Leer, otra foto |
| Lectura en curso | Velo + segundos | Cancelar |
| Lectura parcial | Nota del modelo («Zeile 4 unleserlich») sobre la lista | Revisar o añadir entrada |
| Fecha ilegible | Fila «kein Datum», flag «Datum unlesbar» | Escribir fecha, «unbekannt» o «Nicht berücksichtigen» |
| Respuesta inválida (502) | Alerta: «nada se ha copiado» | Releer, otra foto, manual |
| Servicio no disponible (503) | Estado en rojo en la barra + alerta | Reintentar, entrada manual |
| Sin coordenadas | Sin regiones; chip de vidrio «Abschnitt X, Zeile n» | Zoom manual |
| Corregido, sin confirmar | Morado + «Korrektur bestätigen» | Confirmar o restaurar |
| Resultado obsoleto | Banner y etiqueta «Veraltet» | «Neu berechnen» |

Los estados raros se recorren desde «Prototyp-Steuerung», que lleva el estilo de simulación.

## Adaptación

| Ancho | Revisión | Resultados |
|---|---|---|
| ≥ 1360 px (mostrador) | Visor 56 % y lista 44 %, a pantalla completa. Atajos de teclado | Lista y detalle lado a lado. Asistente como panel lateral que empuja el contenido (≥ 1280 px) |
| 1100–1360 px | Igual; el estado del servicio queda como punto con etiqueta accesible | Igual |
| 721–1099 px (tableta) | Visor fijo arriba (40 vh) y lista debajo; barra de acciones fija abajo | Lista y detalle en línea, bajo el elemento elegido |
| ≤ 720 px (teléfono) | **Reorganiza la tarea:** una entrada cada vez, con el recorte dentro de la tarjeta. Navegación ‹ › y «n von 9». «Liste» para ver todas. «Ganzes Foto» abre el visor a pantalla completa | Tarjetas apiladas, detalle en línea, asistente a pantalla completa |
| 200 % de zoom | Equivale a ≤ 720 px: diseño de teléfono, sin desplazamiento horizontal (comprobado a 1440 y 1280 px) | Igual |

Captura en móvil y revisión en mostrador son modos distintos. En el teléfono la prioridad es encuadrar y fotografiar (cámara trasera, consejos). La revisión cómoda ocurre en el mostrador, con ratón y teclado.

## Accesibilidad de interacción

- Controles HTML semánticos: `button`, `radio`, `select` y `dialog`. Los diálogos gestionan el foco y lo devuelven al cerrar.
- Región `aria-live="polite"` para «Zeile 3 bestätigt. Noch 4 offen.», sin anunciar cada pulsación.
- Atajos solo cuando el foco no está en un campo: ↑ ↓ / J K, Enter, E, + −, 0, ?.
- Transparencia reducida: interruptor propio, `prefers-reduced-transparency` y respaldo sin `backdrop-filter`. Movimiento reducido: sin animaciones de zoom ni escaneo.
- No depende del hover: toda la información está en texto visible. Objetivos táctiles de ≥ 44 px con puntero grueso.
