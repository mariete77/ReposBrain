"""Caras — MVP: el cliente sube fotos, el motor extrae rasgos y la búsqueda
filtra (calvo, color de ojos…). FastAPI + SQLite + MediaPipe, todo local."""

import json
import sqlite3
import time
import uuid
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

import engine

RAIZ = Path(__file__).parent
SUBIDAS = RAIZ / "uploads"
SUBIDAS.mkdir(exist_ok=True)
DB = RAIZ / "caras.db"

app = FastAPI(title="Caras")
app.mount("/fotos", StaticFiles(directory=SUBIDAS), name="fotos")


def db():
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    return con


def init_db():
    with db() as con:
        con.execute(
            """CREATE TABLE IF NOT EXISTS caras (
                id TEXT PRIMARY KEY,
                archivo TEXT NOT NULL,
                calvo INTEGER,
                color_ojos TEXT,
                barba INTEGER,
                gafas INTEGER,
                genero TEXT,
                edad_aprox INTEGER,
                fuente TEXT,
                cara_detectada INTEGER NOT NULL DEFAULT 0,
                debug TEXT,
                creado REAL NOT NULL
            )"""
        )


@app.on_event("startup")
def _startup():
    init_db()


@app.get("/", response_class=HTMLResponse)
def index():
    return (RAIZ / "templates" / "index.html").read_text(encoding="utf-8")


@app.post("/api/subir")
async def subir(archivo: UploadFile = File(...)):
    permitidas = {".jpg", ".jpeg", ".png", ".webp"}
    ext = Path(archivo.filename or "").suffix.lower()
    if ext not in permitidas:
        raise HTTPException(400, f"Formato no permitido ({ext}). Usa jpg/png/webp.")
    datos = await archivo.read()
    if len(datos) > 12 * 1024 * 1024:
        raise HTTPException(400, "Máximo 12 MB por foto.")
    cid = uuid.uuid4().hex[:12]
    nombre = f"{cid}{ext}"
    ruta = SUBIDAS / nombre
    ruta.write_bytes(datos)
    try:
        atributos = engine.analizar(ruta)
    except Exception as e:  # noqa: BLE001
        atributos = None
        print("error analizando", nombre, e)
    cara = atributos is not None
    with db() as con:
        con.execute(
            "INSERT INTO caras (id, archivo, calvo, color_ojos, barba, gafas, genero, edad_aprox, fuente, cara_detectada, debug, creado) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (
                cid,
                nombre,
                None if not cara or atributos["calvo"] is None else int(atributos["calvo"]),
                None if not cara else atributos["color_ojos"],
                None if not cara or atributos.get("barba") is None else int(atributos["barba"]),
                None if not cara or atributos.get("gafas") is None else int(atributos["gafas"]),
                None if not cara else atributos.get("genero"),
                None if not cara or atributos.get("edad_aprox") is None else int(atributos["edad_aprox"]),
                None if not cara else atributos.get("fuente"),
                int(cara),
                (None if not cara or "debug" not in atributos else json.dumps(atributos["debug"], ensure_ascii=False)),
                time.time(),
            ),
        )
    return {
        "id": cid,
        "archivo": nombre,
        "cara_detectada": cara,
        "calvo": (None if not cara else atributos["calvo"]),
        "color_ojos": (None if not cara else atributos["color_ojos"]),
        "barba": (None if not cara else atributos.get("barba")),
        "gafas": (None if not cara else atributos.get("gafas")),
        "genero": (None if not cara else atributos.get("genero")),
        "edad_aprox": (None if not cara else atributos.get("edad_aprox")),
        "fuente": (None if not cara else atributos.get("fuente")),
    }


@app.get("/api/caras")
def listar(calvo: str = "", ojos: str = "", gafas: str = "", barba: str = "", genero: str = "", limite: int = 200):
    conds, args = ["1=1"], []
    if calvo in ("si", "no"):
        conds.append("calvo = ?")
        args.append(1 if calvo == "si" else 0)
    if ojos and ojos != "todos":
        conds.append("color_ojos = ?")
        args.append(ojos)
    if gafas in ("si", "no"):
        conds.append("gafas = ?")
        args.append(1 if gafas == "si" else 0)
    if barba in ("si", "no"):
        conds.append("barba = ?")
        args.append(1 if barba == "si" else 0)
    if genero in ("hombre", "mujer"):
        conds.append("genero = ?")
        args.append(genero)
    with db() as con:
        filas = con.execute(
            f"SELECT id, archivo, calvo, color_ojos, barba, gafas, genero, edad_aprox, fuente, cara_detectada, creado FROM caras WHERE {' AND '.join(conds)} ORDER BY creado DESC LIMIT ?",
            (*args, limite),
        ).fetchall()
    return [dict(f) for f in filas]


@app.get("/api/stats")
def stats():
    with db() as con:
        total = con.execute("SELECT count(*) c FROM caras").fetchone()["c"]
        con_calvo = con.execute("SELECT count(*) c FROM caras WHERE calvo = 1").fetchone()["c"]
        con_gafas = con.execute("SELECT count(*) c FROM caras WHERE gafas = 1").fetchone()["c"]
        por_ojos = {
            r["color_ojos"]: r["c"]
            for r in con.execute("SELECT color_ojos, count(*) c FROM caras WHERE color_ojos IS NOT NULL GROUP BY color_ojos")
        }
    return {"total": total, "calvos": con_calvo, "gafas": con_gafas, "por_ojos": por_ojos}
