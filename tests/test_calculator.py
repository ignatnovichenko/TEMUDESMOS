import numpy as np
import pytest

from core.calculator import Calculator, Parameter, Row, View
from core.evaluator import evaluate, integral, sample_curve
from core.parser import parse
from core.stats import histogram, regression, statistic


def test_parameters():
    formula = parse("y = a*sin(b*x) + c")
    assert formula.parameters == ["a", "b", "c"]
    assert Parameter(min=0, max=4, value=0, step=0.5, elapsed=2).current() == 2


def test_bad_input():
    with pytest.raises(ValueError):
        parse("x.__class__")
    result = Calculator(View()).compute([Row("sin("), Row("1/0"), Row("y=x")])
    bad, undefined, line = result["rows"]
    assert "error" in bad and "error" in undefined
    assert line["paths"]


def test_asymptote():
    grid = np.linspace(-2, 2, 401)
    paths = sample_curve(parse("1/(x-0.003)"), grid, {}).paths()
    assert len(paths) == 2
    assert paths[0][-1][0] < 0.003 < paths[1][0][0]


def test_circle():
    t = np.linspace(0, 2 * np.pi, 501)
    circle = sample_curve(parse("(cos(t),sin(t))"), t, {})
    assert np.allclose(circle.x**2 + circle.y**2, 1)


def test_derivative():
    derivative = parse("diff(x^3, x)")
    assert evaluate(derivative.parts[0], {"x": 2}) == pytest.approx(12)


def test_integral():
    area, _, _ = integral(parse("integral(sin(x), 0, pi)"), {})
    assert area == pytest.approx(2)
    with pytest.raises(ValueError):
        integral(parse("integral(1/x, -1, 1)"), {})


def test_statistics():
    values = [1, 2, 2, 4, 7, 9]
    assert statistic("mean", values) == pytest.approx(25 / 6)
    assert statistic("median", values) == 3
    assert histogram(values, 2) == [[1, 5, 4], [5, 9, 2]]


def test_regression():
    fit = regression([1, 2, 3, 4], [2, 3, 3, 4])
    assert fit == pytest.approx({"slope": 0.6, "intercept": 1.5, "r2": 0.9})
