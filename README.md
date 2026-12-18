# TEMUDESMOS

Графический калькулятор на Python 3.11+. Формулы сохраняются в браузере.

## Запуск

Откройте терминал в папке с `app.py`.

**Windows (PowerShell)**

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

**macOS и Linux**

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python app.py
```

Страница откроется по адресу http://127.0.0.1:8000. Для остановки нажмите Ctrl+C в терминале. Чтобы запустить калькулятор снова, повторите последнюю команду.

## Примеры

Каждую формулу вводите с новой строки. Под формулой синусоиды появятся ползунки для `a`, `b` и `c`. Углы задаются в радианах.

```text
y = a*sin(b*x) + c
y <= x^2 - 1
(3*cos(t), 2*sin(t))
1/(x-0.3)
```

Для функции ниже производная равна `2x`, а интеграл от 0 до 3 равен 9.

```text
f(x) = x^2
diff(f(x), x)
integral(f(x), 0, 3)
```

Для гистограммы нужен один список. Для линейной регрессии нужны два списка одинаковой длины.

```text
L = [1, 2, 2, 4, 7, 9]
mean(L)
histogram(L, 4)
X = [1, 2, 3, 4]
Y = [2, 3, 3, 4]
scatter(X, Y)
```

## Как это работает

Редактор в `static/app.js` отправляет формулы и границы видимой области на `POST /api/calculate`. Сервер FastAPI запускается из `app.py`. Проверить запрос можно на [странице API](http://127.0.0.1:8000/docs).

В `core/parser.py` формулы разбираются через Python AST и переводятся в выражения SymPy. Модуль `core/calculator.py` подставляет параметры и связывает строки. За координаты, пересечения и интегралы отвечает `core/evaluator.py`, за статистику и регрессию — `core/stats.py`. Графики рисует `static/plot.js` на Canvas.

Координаты пересечений приближённые. Если две точки сливаются, увеличьте масштаб. Для интеграла нужен конечный отрезок без полюсов.

## Тесты

В Windows выполните `.\.venv\Scripts\python.exe -m pytest -q`, в macOS и Linux — `.venv/bin/python -m pytest -q`.
