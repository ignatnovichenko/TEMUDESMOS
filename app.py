"""Запуск: python app.py"""

import logging
import os
import threading
import webbrowser
from contextlib import asynccontextmanager
from multiprocessing import get_context
from pathlib import Path

import uvicorn
from fastapi import FastAPI, HTTPException, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field

STATIC = Path(__file__).resolve().parent / "static"


class Model(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False, extra="forbid")


class ViewInput(Model):
    width: float = Field(default=1000, gt=0, le=20000)
    height: float = Field(default=700, gt=0, le=20000)
    x: float = Field(default=0, ge=-1e9, le=1e9)
    y: float = Field(default=0, ge=-1e9, le=1e9)
    scale: float = Field(default=60, ge=0.001, le=1e6)


class RowInput(Model):
    text: str
    visible: bool = True
    start: str = "0"
    end: str = "2*pi"
    shade: bool = True


class SliderInput(Model):
    value: float = Field(default=1, ge=-1e9, le=1e9)
    min: float = Field(default=-5, ge=-1e9, le=1e9)
    max: float = Field(default=5, ge=-1e9, le=1e9)
    step: float = Field(default=0.1, ge=1e-10, le=2e9)
    elapsed: float = Field(default=0, ge=0, le=1e9)


class Request(Model):
    rows: list[RowInput]
    view: ViewInput = Field(default_factory=ViewInput)
    parameters: dict[str, SliderInput] = Field(default_factory=dict)
    show_points: bool = True


def calculate_loop(pipe):
    """Отдельный процесс позволяет прервать слишком долгий символьный расчёт."""
    from core.calculator import Calculator, Parameter, Row, View

    while True:
        try:
            request = pipe.recv()
        except EOFError:
            break
        try:
            calc = Calculator(
                View(**request["view"]),
                {k: Parameter(**v) for k, v in request["parameters"].items()},
                request["show_points"],
            )
            result = calc.compute([Row(**row) for row in request["rows"]])
            pipe.send(JSONResponse(result).body)
        except Exception:
            logging.getLogger(__name__).exception("Ошибка вычислительного процесса")
            pipe.send(None)


class Worker:
    def __init__(self):
        self.lock = threading.Lock()
        self.process = None

    def start(self):
        context = get_context("spawn")
        self.pipe, child = context.Pipe()
        self.process = context.Process(target=calculate_loop, args=(child,), daemon=True)
        self.process.start()
        child.close()

    def close(self):
        if self.process:
            self.pipe.close()
            self.process.kill()
            self.process.join()
            self.process = None

    def run(self, request):
        with self.lock:
            try:
                if self.process is None:
                    self.start()
                self.pipe.send(request.model_dump())
                if self.pipe.poll(8):
                    data = self.pipe.recv()
                    if data is not None:
                        return data
            except (EOFError, OSError):
                pass
            self.close()
            raise HTTPException(422, "Расчёт прерван. Попробуйте упростить выражение.")


worker = Worker()


@asynccontextmanager
async def lifespan(app):
    worker.start()
    if __name__ == "__main__" and os.getenv("OPEN_BROWSER", "1") != "0":
        threading.Timer(0.8, webbrowser.open, [f"http://127.0.0.1:{port}"]).start()
    try:
        yield
    finally:
        worker.close()


app = FastAPI(title="Графика", lifespan=lifespan)


@app.exception_handler(RequestValidationError)
async def invalid_request(request, exc):
    return JSONResponse({"detail": "Проверьте числа и параметры запроса"}, status_code=422)


@app.post("/api/calculate")
def calculate(request: Request):
    return Response(content=worker.run(request), media_type="application/json")


@app.get("/")
def index():
    page = STATIC / "index.html"
    return FileResponse(page) if page.is_file() else RedirectResponse("/docs")


app.mount("/static", StaticFiles(directory=STATIC), name="static")

if __name__ == "__main__":
    port = int(os.getenv("PORT", "8000"))
    uvicorn.run(app, host="127.0.0.1", port=port)
