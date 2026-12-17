import json
import math

import numpy as np
import pytest

from core.calculator import Calculator, Parameter, Row, View
from core.evaluator import evaluate, integral, intersections, sample_curve
from core.parser import parse

GRID = np.linspace(-5, 5, 1001)


@pytest.mark.parametrize(
    ("source", "expected"),
    [
        ("sin(pi/2)", 1),
        ("cos(pi)", -1),
        ("tan(pi/4)", 1),
        ("cot(pi/4)", 1),
        ("arccos(0)", math.pi / 2),
        ("arcsin(1)", math.pi / 2),
        ("arctan(1)", math.pi / 4),
        ("sinh(1)", math.sinh(1)),
        ("cosh(1)", math.cosh(1)),
        ("tanh(-1)", math.tanh(-1)),
        ("log(100)", 2),
        ("ln(e)", 1),
        ("log(8,2)", 3),
        ("exp(1)", math.e),
        ("abs(-4)", 4),
        ("sqrt(4)", 2),
        ("-2^2", -4),
        ("2^3^2", 512),
        ("(x+1)(x-1)", 3),
        ("diff(x^3,x)", 12),
        ("diff(sin(x),x)", math.cos(2)),
    ],
)
def test_functions(source, expected):
    assert evaluate(parse(source).parts[0], {"x": 2}) == pytest.approx(expected)


@pytest.mark.parametrize(
    "source",
    ["1/0", "arctan(1/0)", "exp(9999)", "tan(pi/2)", "cot(pi)", "log(-1)", "sqrt(-3)", "ln(0)"],
)
def test_non_finite(source):
    response = Calculator(View()).compute([Row(source), Row("y=x")])
    assert "error" in response["rows"][0]
    assert response["rows"][1]["paths"]
    json.dumps(response, allow_nan=False)


@pytest.mark.parametrize(
    ("source", "pole"),
    [
        ("1/x", 0),
        ("1/(x-0.003)", 0.003),
        ("1/(x-0.003)^2", 0.003),
        ("tan(x)", math.pi / 2),
        ("cot(x)", math.pi),
        ("x/x", 0),
        ("diff(1/(x-0.003),x)", 0.003),
    ],
)
def test_pole_between_samples(source, pole):
    paths = sample_curve(parse(source), GRID, {}).paths()
    assert len(paths) >= 2
    assert all(not (path[0][0] < pole < path[-1][0]) for path in paths)


def test_domain_and_steep_lines():
    for expr in ("ln(x)", "diff(ln(x),x)", "0*ln(x)"):
        assert sample_curve(parse(expr), GRID, {}).paths()[0][0][0] > 0
    assert len(sample_curve(parse("10000x"), GRID, {}).paths()) == 1


@pytest.mark.parametrize(
    ("source", "expected"),
    [
        ("integral(x^2,0,3)", 9),
        ("integral(sin(x),x,0,pi)", 2),
        ("integral(x,(x,2,0))", -2),
        ("integral(exp(x),0,1)", math.e - 1),
    ],
)
def test_quadrature(source, expected):
    assert integral(parse(source), {})[0] == pytest.approx(expected, abs=1e-8)


@pytest.mark.parametrize(
    "source", ["integral(1/x,-1,1)", "integral(1/(x-0.3),0,1)", "integral(sqrt(x),-2,2)"]
)
def test_bad_integral(source):
    with pytest.raises(ValueError):
        integral(parse(source), {})


def test_parametric_circle_and_intersections():
    circle = sample_curve(parse("(cos(t),sin(t))"), np.linspace(0, 2 * math.pi, 1501), {})
    assert np.allclose(circle.x**2 + circle.y**2, 1)
    line = sample_curve(parse("y=x"), GRID, {})
    points = intersections([circle, line], (-5, 5, -5, 5), 50)
    for target in ([0, 1], [1, 0], [-1, 0], [0, -1], [0, 0], [2**-0.5, 2**-0.5]):
        assert any(np.allclose(point, target, atol=1e-4) for point in points)


def test_parameters_and_animation():
    assert Parameter(min=-2, max=2, value=0, step=0.5, elapsed=2).current() == 2
    assert Parameter(min=-2, max=2, value=0, step=0.5, elapsed=4).current() == 0
    assert Parameter(value=7).current() == 5
    with pytest.raises(ValueError):
        Parameter(step=0).current()


def test_shared_parameter_and_independent_rows():
    calc = Calculator(View(), {"a": Parameter(value=2)})
    result = calc.compute(
        [
            Row("f(x)=a*x", visible=False),
            Row("diff(f(x),x)"),
            Row("integral(f(x),0,2)", shade=False),
            Row("y <= a*x"),
            Row("(t,t^2)", start="-pi", end="pi"),
            Row("(t,t)", start="3", end="0"),
        ]
    )
    assert result["parameters"] == {"a": 2}
    hidden, derivative, area, inequality, pair, error = result["rows"]
    assert "paths" not in hidden and derivative["paths"][0][0][1] == 2
    assert area["value"] == pytest.approx(4) and "area" not in area
    assert inequality["op"] == "<="
    assert pair["paths"][0][0][0] == pytest.approx(-math.pi)
    assert "error" in error
