---
type: validation
status: draft
last_updated: 2026-12-04
tags: [hackathon, ux, accesibilidad, validacion]
---

# 05 · Validación: qué se midió, qué se corrigió, qué falta

Índice: `README` · Resultados en bruto: `_tools/validation-results.json` · Contraste: `design-system/contrast-report`

Entorno: macOS, Chromium de Playwright 1.65.1 (local), axe-core local. Todo desde `file://`, con la red bloqueada en las pruebas (0 peticiones). **No** se probó en Safari, Firefox ni dispositivos reales.

## Comprobaciones realizadas

| Comprobación | Método | Resultado |
|---|---|---|
| Reglas WCAG 2.0/2.1/2.2 A y AA automatizables | axe-core en 14 estados: 11 del prototipo (vacío, leyendo, error FR, sin servicio, revisión DE/FR/IT/EN, sin coordenadas, datos, resultados + asistente, resultados obsoletos FR), 2 pantallas del concepto B y el catálogo; `<details>` abiertos | **0 violaciones** |
| Recorrido solo con teclado | Script: Tab hasta «Beispiel laden», Enter, lectura, ↓ ↑, E, Enter confirma, foco al siguiente pendiente, región viva, `?` abre ayuda, Escape devuelve el foco, corregir fecha, fecha inválida, cambio a FR | **14/14 pasos** |
| Foco visible | Contorno ≥ 2 px medido en la entrada seleccionada; halo blanco + azul (y blanco + tinta sobre rojo y sobre vidrio) | Pasa |
| Contraste de colores sólidos | Fórmula WCAG sobre `tokens.json` (texto 4,5:1; bordes de control e indicadores 3:1) | 38 pares sólidos + 5 de vidrio compuesto = 43, **0 fallos** |
| Contraste del vidrio sobre fondos variables | Vidrio compuesto sobre el peor fondo (blanco y papel), ya que el desenfoque promedia pero no oscurece | Blanco sobre vidrio oscuro con papel blanco: **5,48:1**. Sobre rojo de marca: 4,64:1 |
| Objetivos táctiles | Medición de todos los controles visibles a 390 px con puntero táctil en revisión, datos y resultados | **0 por debajo de 44 px** |
| Desbordamiento horizontal | 1440, 1100, 768 y 390 px, y zoom de navegador al 200 % (ventana a la mitad con densidad 2×) en revisión FR y resultados FR | 0 px en todos; barra superior sin elementos fuera |
| Textos franceses largos | Capturas FR a 1440 y 1100 px y al 200 % | Sin cortes tras la corrección de la barra |
| Sin hover | Toda la información está en texto visible; nada depende de `title` | Pasa (tras la corrección 7) |
| Movimiento reducido | CSS `prefers-reduced-motion`: sin animación de escaneo ni de zoom | Implementado; no grabado en vídeo |
| Transparencia reducida | Interruptor del menú (`data-transparency`) + `prefers-reduced-transparency` + `@supports not (backdrop-filter)` | Captura `proto_12_*`. La media query del sistema **no** se pudo emular en Chromium |
| Errores de consola y red | Capturas con la red bloqueada | 0 errores y 0 peticiones. axe registró avisos CORS al intentar leer CSS bajo `file://`; vienen de la herramienta, no del prototipo |

## Defectos encontrados y corregidos

1. **El visor no cabía en pantalla:** la fila de la cuadrícula crecía con la lista (1.910 px), así que el zoom a la entrada apuntaba fuera. Solucionado con `grid-template-rows: minmax(0,1fr)`, una página de altura fija y desplazamiento interno.
2. **Móvil:** visor fijo + barra de 3 botones = tarjeta invisible. Rediseñado: recorte en la tarjeta, «Ganzes Foto» a pantalla completa y barra ‹ › compacta.
3. **Objetivos táctiles:** 19 controles < 44 px (pasos, idiomas, chips, precisión). Ahora con regla `pointer: coarse` al final de la hoja; 0 restantes.
4. **Vidrio oscuro al 0,56:** 4,18:1 sobre papel blanco. Subido a 0,64 (5,48:1).
5. **Prueba del 200 % mal hecha:** el `zoom` de CSS no activa las media queries. Se sustituyó por la ventana a la mitad con densidad 2×, que equivale al zoom real.
6. **Barra superior a 1100 px en FR:** el estado del servicio se solapaba con los pasos. Entre 1100 y 1360 px queda como punto con etiqueta accesible.
7. **Nota de confirmación en bloque solo en `title`** (dependía del hover). Ahora es visible y está vinculada con `aria-describedby`.
8. Texto alemán en la UI francesa («Antwort im Prototyp vorbereitet») y «1 Ergebnisse»: corregidos.
9. Aviso de obsoleto duplicado en el detalle: ahora es una línea compacta.
10. Etiquetas de la línea de tiempo superpuestas cuando hay dos dosis cercanas: escalonadas.

## Límites: lo que **no** se ha comprobado

- **Lectores de pantalla reales** (VoiceOver, NVDA): no se ejecutaron. Solo hay semántica revisada por código y axe.
- **Safari / iOS / Firefox:** no probados. `backdrop-filter` y `prefers-reduced-transparency` varían entre navegadores.
- **Modo de alto contraste de Windows** (`forced-colors`): sin pruebas.
- **Concepto B:** solo axe y capturas; los controles son estáticos y no se probó con teclado.
- **Personas usuarias:** sin pruebas con farmacéuticos. Las valoraciones de `03_design_decision` son juicio de diseño.
- **Datos reales:** estados, fechas y fuentes del resultado son de demostración. No se ha conectado a `/api/extract` ni a `/api/evaluate`.
- **Rendimiento:** 3.201 círculos SVG en el mapa y varias capas de vidrio; fluido en Chromium de escritorio, sin medir en móviles modestos.
- **Conformidad:** no se declara conformidad WCAG 2.2 AA. Lo anterior es evidencia parcial.

## Cómo repetir

```bash
cd design/ux-exploration
export NODE_PATH=<node_modules con playwright y axe-core>   # playwright + axe-core
node _tools/build-tokens.mjs            # tokens.css + contrast-report.md
node _tools/validate.mjs                # axe, teclado, objetivos, desbordamiento
node _tools/shoot.mjs _tools/previews-jobs.json   # 34 capturas en previews/
```
