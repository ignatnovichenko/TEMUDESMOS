import numpy as np
import pytest

from core.evaluator import evaluate
from core.parser import parse, parse_all


@pytest.mark.parametrize(
    "source",
    [
        "",
        "x^2",
        "y=2x+1",
        "f(x) = 3sin(x)",
        "x**2",
        "ln(e)",
        "y ≤ 1 / (x - 1)",
        "(cos(t),sin(t))",
        "diff(x^3,x)",
        "integral(sin(x), (x,0,pi))",
        "L=[1, -2, 1.5e-3]",
    ],
)
def test_valid_forms(source):
    assert parse(source).kind


def test_implicit_multiplication_and_variables():
    expr = parse("y = a*sin(bx) + c(x+2) + π + e")
    assert expr.parameters == ["a", "b", "c"]
    values = {"x": 0, "a": 3, "b": 2, "c": 7}
    assert evaluate(expr.parts[0], values) == pytest.approx(14 + np.pi + np.e)


@pytest.mark.parametrize(
    "source",
    [
        "__import__('os').system('echo hello')",
        "lambda x: x",
        "x.__class__",
        "x[0]",
        "getattr(x,y)",
        "a; b",
        "[x for x in y]",
        "f(x)=f(x)",
        "x // 2",
        "open(x)",
        "sin()",
        "x+y",
        "x++",
        "1.2.3",
        "y=x=t",
        "True",
        "y=sin(t)",
        "(t, x)",
        "L=[]",
        "A=[1,nan]",
        "B=[1e900]",
        "x" * 9000,
        "2+" * 130 + "2",
        "diff(x^(2^80),x)",
        "diff(x^123456789,x)",
    ],
)
def test_invalid_or_unsafe(source):
    with pytest.raises(ValueError):
        parse(source)


def test_independent_rows_and_forward_references():
    items = parse_all(("diff(f(x),x)", "f(x)=a*x^2", "y=foo(x)", "mean(L)", "L=[1,5]"))
    assert items[0].parameters == ["a"]
    assert isinstance(items[2], str)
    assert evaluate(items[3].parts[0], {}) == 3


def test_cycles_do_not_spread():
    a, b, c = parse_all(("f(x)=g(x)+1", "g(x)=f(x)-1", "y=x"))
    assert "Цикл" in a and "Цикл" in b
    assert c.kind == "curve"
