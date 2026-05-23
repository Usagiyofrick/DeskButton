from fastapi import FastAPI
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
import json
import random
import subprocess
from datetime import datetime
from pathlib import Path
from uuid import uuid4

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
TASKS_FILE = DATA_DIR / "tasks.json"
HISTORY_FILE = DATA_DIR / "history.json"

app = FastAPI(title="DeskButton")
app.mount("/static", StaticFiles(directory=BASE_DIR), name="static")


class CompletePayload(BaseModel):
    id: str
    title: str
    text: str
    kind: str
    result: str


def read_json(path: Path, default):
    if not path.exists():
        return default
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def write_json(path: Path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def run_fixed_command(cmd: list[str]) -> tuple[bool, str]:
    try:
        result = subprocess.run(
            cmd,
            text=True,
            capture_output=True,
            timeout=20,
        )
        out = (result.stdout + "\n" + result.stderr).strip()
        return result.returncode == 0, out or "Команда выполнена."
    except Exception as e:
        return False, str(e)


@app.get("/")
def index():
    return FileResponse(BASE_DIR / "index.html")


@app.get("/api/action/{kind}")
def action(kind: str):
    tasks = read_json(TASKS_FILE, {})
    items = tasks.get(kind)

    if not items:
        return JSONResponse({"error": "unknown action"}, status_code=404)

    item = random.choice(items)

    return {
        "id": str(uuid4()),
        "kind": kind,
        "title": item.get("title", "Задача"),
        "task": item.get("text", ""),
        "time": item.get("time", "не указано"),
        "difficulty": item.get("difficulty", "обычная"),
    }


@app.post("/api/complete")
def complete(payload: CompletePayload):
    history = read_json(HISTORY_FILE, [])

    history.append({
        "ts": datetime.now().isoformat(timespec="seconds"),
        "id": payload.id,
        "kind": payload.kind,
        "title": payload.title,
        "text": payload.text,
        "result": payload.result,
    })

    history = history[-100:]
    write_json(HISTORY_FILE, history)

    return {"ok": True, "saved": history[-1]}


@app.get("/api/history")
def history():
    items = read_json(HISTORY_FILE, [])
    return {"items": list(reversed(items[-20:]))}


@app.post("/api/wol/{device}")
def wol(device: str):
    if device not in {"pc", "notebook"}:
        return JSONResponse({"ok": False, "output": "Unknown device"}, status_code=400)

    ok, output = run_fixed_command(["/usr/local/bin/home-wol", device])
    return {"ok": ok, "device": device, "output": output}


@app.get("/api/status")
def status():
    checks = []

    for cmd in [
        ["hostname"],
        ["uptime", "-p"],
        ["df", "-h", "/"],
        ["systemctl", "is-active", "deskbutton.service"],
    ]:
        ok, output = run_fixed_command(cmd)
        checks.append({"cmd": " ".join(cmd), "ok": ok, "output": output})

    return {"checks": checks}
