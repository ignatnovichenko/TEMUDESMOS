"""Один запрос описывает всё состояние панели и видимую область."""

import logging
import math
from dataclasses import dataclass, field

import numpy as np

from .evaluator import bound, integral, intersections, number, sample_curve
from .parser import Formula, X, parse_all
from .stats import histogram, regression


@dataclass
class View:
    x: float = 0
    y: float = 0
    width: float = 1000
    height: float = 700
    scale: float = 60

    @property
    def bounds(self):
        dx, dy = self.width / (2 * self.scale), self.height / (2 * self.scale)
        return self.x - dx, self.x + dx, self.y - dy, self.y + dy


@dataclass
class Row:
    text: str
    visible: bool = True
    start: str = "0"
    end: str = "2*pi"
    shade: bool = True


@dataclass
class Parameter:
    value: float = 1
    min: float = -5
    max: float = 5
    step: float = 0.1
    elapsed: float = 0

    def current(self):
        span = self.max - self.min
        if not 0 < self.step <= span or span / self.step > 1e9:
            raise ValueError("Проверьте границы и шаг ползунка")
        steps = math.floor(span / self.step + 1e-9)
        # За четыре секунды ползунок проходит от одного края до другого.
        pos = (self.value - self.min) / self.step
        pos = min(steps, max(0, pos)) + self.elapsed * steps / 4
        pos = steps - abs(pos % (2 * steps) - steps)
        return float(f"{self.min + round(pos) * self.step:.13g}")


@dataclass
class Calculator:
    view: View
    parameters: dict[str, Parameter] = field(default_factory=dict)
    show_points: bool = True

    def __post_init__(self):
        left, right, _, _ = self.view.bounds
        n = min(4096, max(640, int(self.view.width * 1.5)))
        self.grid = np.linspace(left, right, n + 1)
        if left < 0 < right:
            self.grid[np.argmin(abs(self.grid))] = 0
        self.curves = []
        self.values = {}

    def draw(self, form, row, result):
        args = form.parts
        if form.kind == "number":
            result["value"] = number(args[0], self.values)
        elif form.kind == "list":
            result["size"] = len(form.data[0])
        elif form.kind == "histogram":
            bins = number(args[0], self.values) if args else None
            result["bars"] = histogram(form.data[0], bins)
        elif form.kind == "scatter":
            xs, ys = form.data
            if len(xs) != len(ys):
                raise ValueError("Списки X и Y должны быть одинаковой длины")
            result["dots"] = list(zip(xs, ys))
            if len(set(xs)) < 2:
                result["notice"] = "Для прямой нужны разные значения X"
                return
            line = result["line"] = regression(xs, ys)
            self.plot(Formula("curve", (line["slope"] * X + line["intercept"],)), self.grid, result)
        elif form.kind == "parametric":
            a, b = bound(row.start, self.values), bound(row.end, self.values)
            if not a < b or max(abs(a), abs(b)) > 1e12:
                raise ValueError("Проверьте границы t, начало должно быть меньше конца")
            self.plot(form, np.linspace(a, b, max(1501, self.grid.size)), result)
        elif form.kind == "integral":
            result["value"], a, b = integral(form, self.values)
            if row.shade and b > a:
                left, right, _, _ = self.view.bounds
                if min(b, right) > max(a, left):
                    grid = np.linspace(max(a, left), min(b, right), 801)
                    result["area"] = sample_curve(form, grid, self.values, self.view.scale).paths()
        elif form.kind == "curve":
            result["op"] = form.op
            self.plot(form, self.grid, result)

    def plot(self, form, grid, result):
        curve = sample_curve(form, grid, self.values, self.view.scale)
        result["paths"] = curve.paths()
        if not result["paths"]:
            result["notice"] = "В этом окне нет вещественных значений"
        else:
            self.curves.append(curve)

    def compute(self, rows):
        self.curves.clear()
        self.values = {}
        forms = parse_all(tuple(row.text for row in rows))
        results = []
        for form, row in zip(forms, rows):
            if isinstance(form, str):
                results.append({"error": form})
                continue
            result = {"kind": form.kind, "params": form.parameters}
            results.append(result)
            try:
                for name in form.parameters:
                    self.values[name] = self.parameters.get(name, Parameter()).current()
                if row.visible:
                    with np.errstate(all="ignore"):
                        self.draw(form, row, result)
            except ValueError as exc:
                result["error"] = str(exc)
            except Exception:
                logging.getLogger(__name__).exception("Ошибка расчёта строки %d", len(results))
                result["error"] = "Проверьте формулу и область определения"
        points = (
            intersections(self.curves, self.view.bounds, self.view.scale)
            if self.show_points
            else []
        )
        return {"rows": results, "parameters": self.values, "points": points}
