# Caras — búsqueda de caras por rasgos

Sube fotos de caras → el motor extrae los rasgos automáticamente → filtra
(calvo, ojos azules, barba, gafas, género, edad…) y aparecen los resultados.

## Cómo funciona

- **Motor principal: VLM por el gateway de opencode (Zen)** — modelo
  `gemini-4-argon`, coste 0 con el plan `go`. Cada foto se analiza con un
  prompt que devuelve un JSON:
  `calvo, color_ojos, barba, gafas, genero, edad_aprox`.
- **Fallback local: MediaPipe FaceMesh** (calvo por heurística de la corona,
  color de ojos por mediana HSV del iris). Solo se usa si no hay gateway.
  La app guarda quién etiquetó cada cara (`fuente`: `vlm` o `local`).

## Ejecutar

```bash
python -m venv caras-venv && caras-venv/bin/pip install -r requirements.txt
export OPENCODE_GO_API_KEY=<tu clave del gateway zen>  # opcional: activa el VLM
caras-venv/bin/python -m uvicorn app:app --port 8123
# → http://127.0.0.1:8123
```

El token del gateway se lee de `/root/.hermes/.env` (línea
`OPENCODE_GO_API_KEY=…`) — ajusta `_zen_token()` en `engine.py` si tu
entorno es distinto. **Nunca va hardcodeado en el código.**

## Ficheros

- `engine.py` — análisis (VLM + fallback local).
- `app.py` — API FastAPI + SQLite (`caras.db`):
  - `POST /api/subir` (multipart, campo `archivo`) → analiza y guarda.
  - `GET /api/caras?calvo=si&ojos=azul&barba=si&gafas=no&genero=hombre` → resultados.
  - `GET /api/stats` → totales.
- `templates/index.html` — UI: subida múltiple, chips de filtro, tarjetas con
  los rasgos detectados.

## Notas

- Sin BD ni fotos en el repo: `caras.db` y `uploads/` se crean al arrancar.
- Demo probada (nov-2026) con retratos de dominio público (NASA/Wikimedia):
  género, edad, barba y color de ojos correctos en los 5 casos.
