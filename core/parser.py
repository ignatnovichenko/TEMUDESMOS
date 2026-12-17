"""Текст → проверенное дерево выражения → разрешённые узлы SymPy.

AST используется только как синтаксический анализатор. Никакой код из
входной строки не компилируется для исполнения.
"""

import ast
import logging
import math
import re
from dataclasses import dataclass
from functools import lru_cache

import sympy as sp

from .stats import OPERATIONS, statistic

X, T = sp.symbols("x t", real=True)
CONSTANTS = {"pi": sp.pi, "e": sp.E}
FUNCTIONS = {
    name: getattr(sp, name)
    for name in (
        "sin",
        "cos",
        "tan",
        "cot",
        "asin",
        "acos",
        "atan",
        "sinh",
        "cosh",
        "tanh",
        "exp",
    )
}
FUNCTIONS.update(
    arcsin=sp.asin, arccos=sp.acos, arctan=sp.atan, ln=sp.log, abs=sp.Abs, sqrt=sp.sqrt
)
NUMBER = r"(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?"
TOKEN = re.compile(rf"{NUMBER}|[a-zA-Z]+|\*\*|[-+*/^(),]|\s+")
DATA = re.compile(r"([A-Z])\s*=\s*\[(.*)\]", re.DOTALL)
DEFINITION = re.compile(r"([fgh])\s*\(\s*x\s*\)\s*=\s*(.+)", re.DOTALL)
RELATION = re.compile(r"y\s*(<=|>=|=|<|>)\s*(.+)", re.DOTALL)
TRANSLATE = str.maketrans(
    {"π": "pi", "−": "-", "×": "*", "·": "*", "÷": "/", "≤": "<=", "≥": ">=", "²": "^2", "³": "^3"}
)


@dataclass(frozen=True)
class Formula:
    kind: str
    parts: tuple = ()
    op: str = ""
    data: tuple = ()
    guards: tuple = ()

    @property
    def parameters(self):
        symbols = set().union(*(p.free_symbols for p in self.parts + self.guards))
        return sorted(s.name for s in symbols - {X, T})


def syntax(source):
    """Поддерживаем также 2x, 3sin(x), 2(x+1) и соседние скобки."""
    tokens = []
    pos = 0
    while pos < len(source):
        match = TOKEN.match(source, pos)
        if not match:
            raise ValueError("Недопустимый символ в формуле")
        token = match.group()
        pos = match.end()
        if token.isspace():
            continue
        if len(token) > 36:
            raise ValueError("Слишком длинное имя или число")
        prev = tokens[-1] if tokens else ""
        coefficient = bool(re.fullmatch("[a-ei-z]", prev))
        if (
            ((prev == ")" or re.fullmatch(NUMBER, prev)) and (token == "(" or token.isalpha()))
            or (prev.isalpha() and token.isalpha())
            or ((prev in CONSTANTS or coefficient) and token == "(")
        ):
            tokens.append("*")
        if re.fullmatch("[a-z][xt]", token):
            tokens.extend([token[0], "*", token[1]])
        else:
            tokens.append("**" if token == "^" else token)
        if len(tokens) > 200:
            raise ValueError("Упростите выражение")
    try:
        return ast.parse(" ".join(tokens), mode="eval").body
    except (SyntaxError, RecursionError, ValueError) as exc:
        raise ValueError("Проверьте скобки и знаки операций") from exc


def dataset(source):
    items = source.split(",")
    if any(not re.fullmatch(rf"[+-]?{NUMBER}", item.strip()) for item in items):
        raise ValueError("Укажите числа через запятую")
    values = tuple(map(float, items))
    if not all(math.isfinite(v) and abs(v) <= 1e100 for v in values):
        raise ValueError("Число вне допустимого диапазона")
    return values


class Builder:
    def __init__(self, definitions, lists):
        self.definitions = definitions
        self.lists = lists
        self.stack = set()
        self.guards = []
        self.budget = 180
        self.derivatives = 0

    def lookup(self, node):
        if not isinstance(node, ast.Name) or node.id not in self.lists:
            raise ValueError("Сначала задайте список, например L = [1, 2, 3]")
        return self.lists[node.id]

    def build(self, node, depth=0):
        self.budget -= 1
        if depth > 32 or self.budget < 0:
            raise ValueError("Слишком сложная формула")

        def child(arg):
            return self.build(arg, depth + 1)

        # Не упрощаем x/x и 0·log(x), чтобы сохранить область определения.
        if isinstance(node, ast.Constant) and type(node.value) in (int, float):
            if not math.isfinite(node.value) or abs(node.value) > 1e100:
                raise ValueError("Слишком большое число")
            return sp.Integer(node.value) if type(node.value) is int else sp.Float(node.value)
        if isinstance(node, ast.Name):
            if node.id in CONSTANTS:
                return CONSTANTS[node.id]
            if re.fullmatch("[a-wxz]", node.id):
                return sp.Symbol(node.id, real=True)
            raise ValueError("Неизвестное имя «" + node.id + "»")
        if isinstance(node, ast.UnaryOp):
            value = child(node.operand)
            if isinstance(node.op, ast.USub):
                return sp.Mul(-1, value, evaluate=False)
            if isinstance(node.op, ast.UAdd):
                return value
        if isinstance(node, ast.BinOp):
            a, b = child(node.left), child(node.right)
            if isinstance(node.op, ast.Sub):
                return sp.Add(a, sp.Mul(-1, b, evaluate=False), evaluate=False)
            if isinstance(node.op, ast.Add):
                return sp.Add(a, b, evaluate=False)
            if isinstance(node.op, ast.Div):
                return sp.Mul(a, sp.Pow(b, -1, evaluate=False), evaluate=False)
            if isinstance(node.op, ast.Mult):
                return sp.Mul(a, b, evaluate=False)
            if isinstance(node.op, ast.Pow):
                return sp.Pow(a, b, evaluate=False)
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and not node.keywords:
            name, args = node.func.id, node.args
            if name in OPERATIONS and len(args) == 1:
                return sp.Float(statistic(name, self.lookup(args[0])))
            if name in self.definitions:
                if name in self.stack:
                    raise ValueError("Циклическое определение функции")
                if len(args) != 1 or not isinstance(args[0], ast.Name) or args[0].id != "x":
                    raise ValueError("Используйте " + name + "(x)")
                self.stack.add(name)
                result = child(syntax(self.definitions[name]))
                self.stack.remove(name)
                return result
            if name == "diff" and len(args) == 2 and child(args[1]) == X:
                self.derivatives += 1
                if self.derivatives > 2:
                    raise ValueError("Допускается до двух операций diff")
                value = child(args[0])
                self.guards.append(value)
                # Символьное упрощение огромной целой степени может исчерпать память.
                for power in value.atoms(sp.Pow):
                    exponent = power.exp
                    if exponent.is_Number and abs(exponent) > 10000:
                        raise ValueError("Слишком высокая степень для diff")
                    if exponent.has(sp.Pow) and not exponent.free_symbols:
                        raise ValueError("Упростите показатель степени перед diff")
                result = sp.diff(value, X)
                if sp.count_ops(result) > 450:
                    raise ValueError("Слишком сложная производная")
                return result
            if name == "log" and len(args) in (1, 2):
                base = child(args[1]) if len(args) == 2 else sp.Integer(10)
                return sp.Mul(
                    sp.log(child(args[0]), evaluate=False),
                    sp.Pow(sp.log(base, evaluate=False), -1, evaluate=False),
                    evaluate=False,
                )
            if name in FUNCTIONS and len(args) == 1:
                return FUNCTIONS[name](child(args[0]), evaluate=False)
            raise ValueError("Проверьте функцию «" + name + "» и её аргументы")
        raise ValueError("Недопустимая операция")

    def formula(self, source):
        relation, definition = RELATION.fullmatch(source), DEFINITION.fullmatch(source)
        op = relation[1] if relation else ""
        tree = syntax((relation or definition)[2] if relation or definition else source)
        kind = "curve"
        nodes = [tree]
        if not (relation or definition):
            if isinstance(tree, ast.Tuple) and len(tree.elts) == 2:
                kind, nodes = "parametric", tree.elts
            elif isinstance(tree, ast.Call) and isinstance(tree.func, ast.Name):
                call, args = tree.func.id, tree.args
                if call in ("hist", "histogram") and len(args) in (1, 2):
                    parts = (self.build(args[1]),) if len(args) == 2 else ()
                    return Formula("histogram", parts, data=(self.lookup(args[0]),))
                if call in ("scatter", "regression") and len(args) == 2:
                    return Formula("scatter", data=tuple(map(self.lookup, args)))
                if call in ("integral", "integrate"):
                    if len(args) == 2 and isinstance(args[1], ast.Tuple):
                        args = [args[0], *args[1].elts]
                    if len(args) == 4 and isinstance(args[1], ast.Name) and args[1].id == "x":
                        args = [args[0], *args[2:]]
                    if len(args) != 3:
                        raise ValueError("Формат: integral(f(x), a, b)")
                    kind, nodes = "integral", args
        parts = tuple(map(self.build, nodes))
        forbidden = X if kind == "parametric" else T
        if any(forbidden in p.free_symbols for p in (*parts, *self.guards)):
            raise ValueError("Для кривой используйте t, для функции — x")
        if (
            kind == "curve"
            and not (relation or definition or self.guards)
            and X not in parts[0].free_symbols
        ):
            kind = "number"
        return Formula(kind, parts, op, guards=tuple(self.guards))


@lru_cache(maxsize=32)
def parse_all(sources):
    """Два прохода позволяют ссылаться на функции и списки ниже по панели."""
    texts = [s.strip().translate(TRANSLATE) for s in sources]
    definitions, lists, errors = {}, {}, {}
    for i, text in enumerate(texts):
        try:
            if len(text) > 8192:
                raise ValueError("Слишком длинная строка")
            if match := DATA.fullmatch(text):
                if match[1] in lists:
                    raise ValueError("Такой список уже задан")
                lists[match[1]] = dataset(match[2])
            elif match := DEFINITION.fullmatch(text):
                if match[1] in definitions:
                    raise ValueError("Такая функция уже задана")
                definitions[match[1]] = match[2]
        except ValueError as exc:
            errors[i] = str(exc)
    results = []
    for i, text in enumerate(texts):
        try:
            if i in errors:
                results.append(errors[i])
            elif not text:
                results.append(Formula("empty"))
            elif match := DATA.fullmatch(text):
                results.append(Formula("list", data=(lists[match[1]],)))
            else:
                results.append(Builder(definitions, lists).formula(text))
        except ValueError as exc:
            results.append(str(exc))
        except Exception:
            logging.getLogger(__name__).exception("Ошибка разбора строки %d", i + 1)
            results.append("Не удалось разобрать формулу")
    return tuple(results)


def parse(source):
    result = parse_all((source,))[0]
    if isinstance(result, Formula):
        return result
    raise ValueError(result)
