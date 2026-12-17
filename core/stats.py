"""Статистика конечных одномерных выборок."""

import numpy as np

OPERATIONS = {
    "mean": np.mean,
    "median": np.median,
    "var": np.var,
    "stdev": np.std,
    "min": np.min,
    "max": np.max,
}


def sample(values):
    data = np.asarray(values, dtype=float)
    if data.ndim != 1 or not data.size or not np.isfinite(data).all():
        raise ValueError("Нужен непустой список конечных чисел")
    return data


def statistic(name, values):
    if name not in OPERATIONS:
        raise ValueError("Неизвестная статистическая функция")
    with np.errstate(all="ignore"):
        result = float(OPERATIONS[name](sample(values)))
    if not np.isfinite(result):
        raise ValueError("Слишком большие значения")
    return result


def histogram(values, bins=None):
    data = sample(values)
    if bins is not None and (not 1 <= bins <= 200 or int(bins) != bins):
        raise ValueError("Число интервалов должно быть целым от 1 до 200")
    # Правило Стерджеса ограничивает расход памяти и при наличии выбросов.
    counts, edges = np.histogram(data, bins=int(bins) if bins else "sturges")
    if not np.isfinite(edges).all() or np.any(np.diff(edges) <= 0):
        raise ValueError("Проверьте диапазон данных")
    return [[float(left), float(right), int(n)] for left, right, n in zip(edges, edges[1:], counts)]


def regression(xs, ys):
    x, y = sample(xs), sample(ys)
    if x.size != y.size:
        raise ValueError("Списки X и Y должны быть одинаковой длины")
    if x.size < 2 or np.all(x == x[0]):
        raise ValueError("Для регрессии нужны разные значения X")
    with np.errstate(all="ignore"):
        dx, dy = x - x.mean(), y - y.mean()
        k = (dx @ dy) / (dx @ dx)
        b = y.mean() - k * x.mean()
        residual = dy - k * dx
        r2 = None if np.all(y == y[0]) else 1 - (residual @ residual) / (dy @ dy)
    if not np.isfinite([k, b, r2 if r2 is not None else 0]).all():
        raise ValueError("Проверьте диапазон данных")
    return {
        "slope": float(k),
        "intercept": float(b),
        "r2": None if r2 is None else float(np.clip(r2, 0, 1)),
    }
