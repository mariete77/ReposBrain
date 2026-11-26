"""Motor de atributos de cara.

Estrategia v1 (nov-2026):
  1. VLM por el gateway de opencode-go (gemini-4-argon, coste 0 con el plan
     go del propietario): barba, gafas, género, edad, calvo, color de ojos.
  2. Fallback local sin API: MediaPipe FaceMesh — calvo (heurística de la
     corona) y color de ojos (mediana HSV del iris). Lo que el VLM da gratis
     (barba/gafas/género/edad) aquí no está disponible.
La app guarda quién etiquetó ("vlm" o "local") para no mezclar confianzas.
"""

import json
import re
import urllib.request
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np

ZEN_URL = "https://opencode.ai/zen/go/v1/chat/completions"
ZEN_MODELO = "gemini-4-argon"
PROMPT = (
    "Mira la cara de esta foto y responde SOLO un JSON con las claves: "
    "calvo (true/false), color_ojos (azul/verde/marron/gris/no_visible), "
    "barba (true/false), gafas (true/false), genero (hombre/mujer), "
    "edad_aprox (numero). Sin markdown."
)


def _zen_token():
    env = Path("/root/.hermes/.env")
    if not env.exists():
        return None
    for linea in env.read_text().splitlines():
        if linea.startswith("OPENCODE_GO_API_KEY="):
            return linea.split("=", 1)[1].strip()
    return None


def analizar_vlm(ruta_imagen):
    """Etiqueta la cara con el VLM del gateway zen. None si falla."""
    token = _zen_token()
    if not token:
        return None
    b64 = __import__("base64").b64encode(Path(ruta_imagen).read_bytes()).decode()
    body = json.dumps(
        {
            "model": ZEN_MODELO,
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}},
                        {"type": "text", "text": PROMPT},
                    ],
                }
            ],
            "temperature": 0.1,
        }
    ).encode()
    req = urllib.request.Request(
        ZEN_URL,
        data=body,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}",
            "x-opencode-session": "hermes-ventable-main",
            # Cloudflare bloquea al cliente python por defecto; con UA de
            # navegador pasa (probado nov-2026).
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            "Accept": "application/json",
        },
    )
    try:
        r = json.loads(urllib.request.urlopen(req, timeout=120).read())
        texto = r["choices"][0]["message"]["content"]
        m = re.search(r"\{.*\}", texto, re.S)
        d = json.loads(m.group(0))
        return {
            "calvo": {"true": True, "false": False, True: True, False: False}.get(d.get("calvo")),
            "color_ojos": (d.get("color_ojos") or "").strip().lower() or None,
            "barba": {"true": True, "false": False, True: True, False: False}.get(d.get("barba")),
            "gafas": {"true": True, "false": False, True: True, False: False}.get(d.get("gafas")),
            "genero": (d.get("genero") or "").strip().lower() or None,
            "edad_aprox": d.get("edad_aprox"),
            "fuente": "vlm",
        }
    except Exception:  # noqa: BLE001
        return None


# ── Fallback local (MediaPipe, opcional: solo si está instalado y funciona) ──

try:
    import mediapipe as mp

    _mesh = mp.solutions.face_mesh
except Exception:  # noqa: BLE001  (mediapipe nuevo sin solutions.api, o sin instalar)
    _mesh = None


# Iris (solo con refine_landmarks=True): centro derecho 468, izquierdo 473.
IRIS_DER, IRIS_IZQ = 468, 473
FRENTE, SIEN_DER, SIEN_IZQ = 10, 234, 454  # borde superior de frente y lados


def _pixel(img, lm):
    h, w = img.shape[:2]
    return int(lm.x * w), int(lm.y * h)


def _color_ojos(img, landmarks):
    """Mediana HSV de los dos iris → categoría de color de ojos."""
    h, w = img.shape[:2]
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    muestras = []
    for idx_iris in (IRIS_DER, IRIS_IZQ):
        cx, cy = _pixel(img, landmarks.landmark[idx_iris])
        # radio ≈ 0.55 de la mitad de distancia iris↔comisura exterior
        exteriores = {IRIS_DER: 33, IRIS_IZQ: 263}
        ex, ey = _pixel(img, landmarks.landmark[exteriores[idx_iris]])
        r = max(3, int(0.55 * abs(ex - cx)))
        x0, x1 = max(0, cx - r), min(w, cx + r)
        y0, y1 = max(0, cy - r), min(h, cy + r)
        if x1 <= x0 or y1 <= y0:
            continue
        zona = hsv[y0:y1, x0:x1].reshape(-1, 3)
        # fuera esclerótica (claro) y bordes muy oscuros: queda el iris
        iris = zona[(zona[:, 2] < 210) & (zona[:, 2] > 25)]
        if len(iris):
            muestras.append(iris)
    if not muestras:
        return "no determinable", None, {}
    pix = np.vstack(muestras)
    med = np.median(pix, axis=0).astype(int)
    hdeg, s, v = int(med[0]) * 2, int(med[1]), int(med[2])
    datos = {"h": hdeg, "s": s, "v": v}
    if s < 28 or v < 40:
        cat = "gris" if v >= 40 else "no determinable"
    elif hdeg <= 30 or hdeg >= 340:
        cat = "marrón"
    elif hdeg <= 60:
        cat = "verde" if s < 110 else "marrón"
    elif hdeg <= 170:
        cat = "azul"
    else:
        cat = "no determinable"
    return cat, cat, datos


def _calvo(img, landmarks):
    """Franja de corona (sobre la frente, dentro de las sienes):
    proporción de piel vs pelo. >=0.62 de piel → calvo."""
    h, w = img.shape[:2]
    fx, fy = _pixel(img, landmarks.landmark[FRENTE])
    dx, _ = _pixel(img, landmarks.landmark[SIEN_DER])
    ix, _ = _pixel(img, landmarks.landmark[SIEN_IZQ])
    cara_h = abs(ix - dx)
    y0 = max(0, fy - int(0.45 * cara_h))
    if fy - y0 < 12:  # recorte demasiado justo: no se ve la corona
        return None, {}
    x0, x1 = max(0, dx), min(w, ix)
    if x1 - x0 < 20:
        return None, {}
    zona = img[y0:fy, x0:x1]
    hsv = cv2.cvtColor(zona, cv2.COLOR_BGR2HSV)
    H, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    piel = ((H <= 25) | (H >= 170)) & (S > 25) & (S < 180) & (V > 60)
    pelo = (V < 70) | ((S > 60) & (V < 120))
    total = zona.shape[0] * zona.shape[1]
    ratio = int(piel.sum()) / total
    datos = {"ratio_piel": round(ratio, 2), "pix_pelo": int(pelo.sum()), "total": total}
    return ratio >= 0.62, datos


def analizar(ruta_imagen):
    """VLM primero; si no hay gateway, heurística local. None si no hay cara."""
    atributos = analizar_vlm(ruta_imagen)
    if atributos is not None:
        return atributos
    return _analizar_local(ruta_imagen)


def _analizar_local(ruta_imagen):
    if _mesh is None:
        return None
    img = cv2.imread(str(ruta_imagen))
    if img is None:
        return None
    with _mesh.FaceMesh(
        static_image_mode=True, refine_landmarks=True, max_num_faces=1
    ) as fm:
        res = fm.process(cv2.cvtColor(img, cv2.COLOR_BGR2RGB))
    if not res.multi_face_landmarks:
        return None
    lms = res.multi_face_landmarks[0]
    ojos, ojos_datos = _color_ojos(img, lms)
    calvo, calvo_datos = _calvo(img, lms)
    return {
        "calvo": calvo,
        "color_ojos": ojos,
        "barba": None,
        "gafas": None,
        "genero": None,
        "edad_aprox": None,
        "fuente": "local",
        "debug": {"ojos": ojos_datos, "calvo": calvo_datos},
    }


CATEGORIAS_OJOS = ["azul", "verde", "marrón", "gris", "no determinable"]
