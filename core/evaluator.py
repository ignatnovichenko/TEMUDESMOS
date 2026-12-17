"""Вещественные вычисления, полилинии с разрывами и точки пересечения."""

from dataclasses import dataclass
from functools import reduce
from itertools import pairwise

import numpy as np
import sympy as sp

from .parser import parse

UNARY = {
    sp.sin: np.sin,
    sp.cos: np.cos,
    sp.asin: np.arcsin,
    sp.acos: np.arccos,
    sp.atan: np.arctan,
    sp.sinh: np.sinh,
    sp.cosh: np.cosh,
    sp.tanh: np.tanh,
    sp.log: np.log,
    sp.exp: np.exp,
    sp.Abs: np.abs,
    sp.sign: np.sign,
}


def evaluate(expr, values, cuts=None):
    """Обход разрешённых узлов SymPy, без преобразования формулы в Python-код."""

    def visit(node):
        if node.is_Symbol:
            if node.name not in values:
                raise ValueError("Не задана переменная " + node.name)
            return np.asarray(values[node.name], dtype=float)
        if node.is_Number or node in (sp.pi, sp.E):
            return np.float64(node)
        args = [visit(arg) for arg in node.args]
        if node.is_Add:
            return reduce(np.add, args)
        if node.is_Mul:
            return reduce(np.multiply, args)
        if node.is_Pow:
            base, power = args
            if np.any(power < 0):
                watch(base)
            return np.where(np.isfinite(base) & np.isfinite(power), np.power(base, power), np.nan)
        if node.func in (sp.tan, sp.cot):
            numerator, denominator = np.sin(args[0]), np.cos(args[0])
            if node.func == sp.cot:
                numerator, denominator = denominator, numerator
            watch(denominator)
            return np.where(np.abs(denominator) < 1e-15, np.nan, numerator / denominator)
        if node.func in UNARY:
            if node.func == sp.sign:
                watch(args[0])
                return np.where((args[0] == 0) | ~np.isfinite(args[0]), np.nan, np.sign(args[0]))
            return np.where(np.isfinite(args[0]), UNARY[node.func](args[0]), np.nan)
        raise ValueError("Эту функцию нельзя вычислить в вещественных числах")

    def watch(denominator):
        if cuts is not None and np.ndim(denominator):
            cuts[:] |= np.signbit(denominator[:-1]) != np.signbit(denominator[1:])

    with np.errstate(all="ignore"):
        return visit(expr)


def number(expr, params):
    result = float(evaluate(expr, params))
    if not np.isfinite(result):
        raise ValueError("Вещественное значение не определено")
    return result


def bound(text, params):
    formula = parse(text)
    if formula.kind != "number":
        raise ValueError("Граница t должна быть числом")
    return number(formula.parts[0], params)


def values_on(formula, grid, params):
    """cuts[i] запрещает соединять i и i+1, даже если обе точки конечны."""
    cuts = np.zeros(len(grid) - 1, dtype=bool)
    parametric = formula.kind == "parametric"
    values = {**params, "t" if parametric else "x": grid}

    def vector(expr):
        return np.broadcast_to(evaluate(expr, values, cuts), grid.shape)

    x = vector(formula.parts[0]) if parametric else grid
    y = vector(formula.parts[1 if parametric else 0])
    valid = np.isfinite(x) & np.isfinite(y)
    for guard in formula.guards:
        valid &= np.isfinite(vector(guard))
    cuts |= ~(valid[:-1] & valid[1:])
    return x, y, valid, cuts


def integral(formula, params):
    _, left, right = formula.parts
    a, b = number(left, params), number(right, params)
    if max(abs(a), abs(b)) > 1e12:
        raise ValueError("Слишком большие пределы интегрирования")
    grid = np.linspace(a, b, 16385)
    _, y, valid, cuts = values_on(formula, grid, params)
    if not valid.all() or cuts.any():
        raise ValueError("Проверьте область определения на отрезке")
    # Вложенные сетки и поправка Ричардсона к формуле трапеций.
    fine = np.trapezoid(y, grid)
    coarse = np.trapezoid(y[::2], grid[::2])
    result = fine + (fine - coarse) / 3
    if not np.isfinite(result) or abs(fine - coarse) > 1e-5 * (1 + abs(result)):
        raise ValueError("Интеграл не сходится с нужной точностью")
    return float(result), min(a, b), max(a, b)


@dataclass
class Curve:
    x: np.ndarray
    y: np.ndarray
    valid: np.ndarray
    cuts: np.ndarray

    def paths(self):
        """Каждая часть рисуется отдельно, включая края области определения."""
        limits = np.r_[0, np.flatnonzero(self.cuts) + 1, self.x.size]
        points = np.column_stack((self.x, self.y))
        isolated = self.valid.sum() == 1
        return [
            points[i:j].tolist()
            for i, j in pairwise(limits)
            if self.valid[i] and (j > i + 1 or isolated)
        ]


def sample_curve(formula, grid, params, scale=50):
    x, y, valid, cuts = values_on(formula, grid, params)
    # У полюса чётного порядка знаменатель может не менять знак.
    # Проверяем кривизну на длинных отрезках, сохраняя крутые прямые.
    with np.errstate(all="ignore"):
        long = (np.maximum(np.abs(np.diff(x)), np.abs(np.diff(y))) * scale > 25) & ~cuts
        if long.any():
            middle = (grid[1:][long] + grid[:-1][long]) / 2
            mx, my, ok, _ = values_on(formula, middle, params)
            error = np.maximum(
                abs(mx - (x[1:][long] + x[:-1][long]) / 2),
                abs(my - (y[1:][long] + y[:-1][long]) / 2),
            )
            length = np.hypot(np.diff(x)[long], np.diff(y)[long])
            cuts[long] |= ~ok | (error > length * 0.45)
    return Curve(x, y, valid, cuts)


def crossings(x, y, difference, cuts):
    """Нули с линейной интерполяцией и приближённые изолированные касания."""
    good = ~cuts & np.isfinite(difference[:-1]) & np.isfinite(difference[1:])
    a, b = difference[:-1], difference[1:]
    hits = ((a == 0) ^ (b == 0)) | (np.signbit(a) != np.signbit(b))
    idx = np.flatnonzero(good & hits & (a != b))
    q = a[idx] / (a[idx] - b[idx])
    px = x[idx] + q * (x[idx + 1] - x[idx])
    py = y[idx] + q * (y[idx + 1] - y[idx])
    yield from zip(px, py)

    # В окрестности локального минимума |d| ищем вершину параболы по трём точкам.
    u, v, w = difference[:-2], difference[1:-1], difference[2:]
    i = np.flatnonzero(
        good[:-1] & good[1:] & (abs(v) <= abs(u)) & (abs(v) < abs(w)) & (u * v > 0) & (v * w > 0)
    )
    curvature = u[i] - 2 * v[i] + w[i]
    offset = (u[i] - w[i]) / (2 * curvature)
    close = abs(v[i] - 0.5 * curvature * offset**2) <= abs(curvature) * 1e-3
    for j, t in zip(i[close] + 1, offset[close]):
        yield (x[j] + t * (x[j + 1] - x[j - 1]) / 2, y[j] + t * (y[j + 1] - y[j - 1]) / 2)


def segment_intersections(first, second):
    """Пересечения полилиний на разных сетках, в том числе параметрических."""

    def segments(curve):
        p = np.column_stack((curve.x, curve.y))
        return p[:-1][~curve.cuts], p[1:][~curve.cuts]

    def cross(a, b):
        return a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]

    a, b = segments(first)
    c, d = segments(second)
    low, high = np.minimum(c, d), np.maximum(c, d)
    # Группируем соседние отрезки и отбрасываем непересекающиеся прямоугольники.
    for start in range(0, len(a), 48):
        p, q = a[start : start + 48], b[start : start + 48]
        lo, hi = np.minimum(p, q), np.maximum(p, q)
        mask = ((low <= hi.max(axis=0)) & (high >= lo.min(axis=0))).all(axis=1)
        if not np.any(mask):
            continue
        i, j = np.nonzero(((lo[:, None] <= high[mask]) & (hi[:, None] >= low[mask])).all(axis=2))
        origin, other = p[i], c[mask][j]
        r, s = q[i] - origin, d[mask][j] - other
        det = cross(r, s)
        t = cross(other - origin, s) / det
        u = cross(other - origin, r) / det
        good = (t >= 0) & (t <= 1) & (u >= 0) & (u <= 1)
        yield from origin[good] + t[good, None] * r[good]


def intersections(curves, bounds, scale):
    left, right, bottom, top = bounds
    found = {}

    def collect(points):
        for x, y in points:
            if left <= x <= right and bottom <= y <= top:
                key = (round(x * scale / 3), round(y * scale / 3))
                found[key] = [float(x), float(y)]
                if len(found) >= 500:
                    return

    with np.errstate(all="ignore"):
        for i, curve in enumerate(curves):
            for axis in (curve.x, curve.y):
                hits = crossings(curve.x, curve.y, axis, curve.cuts)
                if axis is curve.x:
                    collect((0.0, y) for _, y in hits)
                else:
                    collect((x, 0.0) for x, _ in hits)
                if len(found) >= 500:
                    return list(found.values())
            for other in curves[:i]:
                if curve.x is other.x:
                    collect(crossings(curve.x, curve.y, curve.y - other.y, curve.cuts | other.cuts))
                else:
                    collect(segment_intersections(curve, other))
                if len(found) >= 500:
                    return list(found.values())
    return list(found.values())
