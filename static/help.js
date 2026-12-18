// Справка с поиском по названиям, пояснениям и формулам.
import { insertText } from './app.js';

// item: title, text, formula (показывается моноширинно), insert (строка для вставки).
const sections = [
  {
    title: 'Ввод и операции',
    items: [
      {title: 'Умножение и деление', text: 'Умножение записывается знаком *, деление — знаком /. Допускается запись без знака: 2x, 3sin(x), 2(x+1). Дробь строится через деление.', formula: '2*x + 1/2, 2x', insert: '2*x + 1/2'},
      {title: 'Степень', text: 'Возведение в степень записывается знаком ^.', formula: 'x^2, (x+1)^3', insert: 'x^2'},
      {title: 'Константы π и e', text: 'Число π можно набрать как pi или символом π, основание натурального логарифма — e.', formula: 'pi, e', insert: 'pi'},
      {title: 'Десятичная точка', text: 'Дробная часть отделяется точкой, а не запятой. Запятая разделяет аргументы функций и элементы списка.', formula: '0.5*x'},
      {title: 'Радианы', text: 'Все углы в тригонометрических функциях задаются в радианах: sin(pi/2) = 1.'},
      {title: 'Модуль', text: 'Модуль числа записывается функцией abs.', formula: 'y = abs(x)', insert: 'y = abs(x)'},
      {title: 'Неравенства', text: 'Неравенства вида y < f(x), y <= f(x), y > f(x), y >= f(x) закрашивают область. Строгая граница рисуется пунктиром.', formula: 'y <= x^2 - 1', insert: 'y <= x^2 - 1'},
    ],
  },
  {
    title: 'Элементарные функции',
    items: [
      {title: 'Натуральный и десятичный логарифм', text: 'ln(x) — натуральный логарифм по основанию e, log(x) — десятичный логарифм по основанию 10, log(x, 2) — логарифм x по основанию 2.', formula: 'ln(x), log(x), log(x, 2)', insert: 'log(x, 2)'},
      {title: 'Корень', text: 'sqrt(x) определён при x ≥ 0. При отрицательном x вещественного значения нет, и график там не рисуется.', formula: 'y = sqrt(x)', insert: 'y = sqrt(x)'},
      {title: 'Обратный синус', text: 'arcsin(x) определён при −1 ≤ x ≤ 1 и возвращает угол в радианах от −π/2 до π/2.', formula: 'y = arcsin(x)', insert: 'y = arcsin(x)'},
      {title: 'Тригонометрия', text: 'Доступны sin, cos, tan, cot, arcsin, arccos, arctan. Тангенс и котангенс имеют разрывы, кривая в них корректно разрывается.', formula: 'y = tan(x)', insert: 'y = tan(x)'},
      {title: 'Гиперболические функции и экспонента', text: 'sinh, cosh, tanh и exp(x) — показательная функция e^x.', formula: 'y = exp(-x^2)', insert: 'y = exp(-x^2)'},
      {title: 'Именованные функции', text: 'Функцию можно задать как f(x) = ..., g(x) = ... или h(x) = ... и затем использовать, например diff(f(x), x).', formula: 'f(x) = x^2 - 1', insert: 'f(x) = x^2 - 1'},
    ],
  },
  {
    title: 'Вид и редактирование',
    items: [
      {title: 'Масштаб и перемещение', text: 'Колесо мыши приближает и отдаляет вид вокруг курсора, перетаскивание мышью двигает плоскость. На сенсорном экране масштаб меняется двумя пальцами.'},
      {title: 'Home и клавиши', text: 'Кнопка с домиком или клавиша Home сбрасывает вид. Когда плоскость в фокусе, стрелки сдвигают вид, а + и − меняют масштаб.'},
      {title: 'Пересечения и координаты', text: 'Точки пересечения графиков и осей отмечены серыми точками. При наведении на кривую показываются координаты точки.'},
      {title: 'Видимость', text: 'Цветной круг слева от формулы скрывает и снова показывает график, крестик справа удаляет строку.'},
      {title: 'Enter и новая строка', text: 'Enter переходит к следующей строке, а в последней строке создаёт новую. Backspace в пустой строке удаляет её.'},
      {title: 'Отмена и повтор', text: 'Ctrl+Z отменяет изменение, Ctrl+Shift+Z или Ctrl+Y повторяет его. Кнопки отмены и повтора есть на панели.'},
      {title: 'Сохранение', text: 'Документ автоматически сохраняется в браузере и восстанавливается после перезагрузки страницы. Кнопка загрузки сохраняет график в PNG.'},
    ],
  },
  {
    title: 'Параметры и кривые',
    items: [
      {title: 'Параметры-ползунки', text: 'Свободный параметр — одна латинская буква, кроме x, t, e и заглавных имён списков. Например, a, b, c, k. Ползунок появляется автоматически.', formula: 'y = a*sin(b*x) + c', insert: 'y = a*sin(b*x) + c'},
      {title: 'Границы и шаг', text: 'Кнопка с ползунками у параметра открывает поля min, max и шаг. Значение можно ввести и числом рядом с именем параметра.'},
      {title: 'Play и Pause', text: 'Кнопка воспроизведения плавно меняет параметр от одной границы до другой и обратно. Повторное нажатие останавливает анимацию.'},
      {title: 'Параметрическая кривая', text: 'Кривая задаётся парой (x(t), y(t)). Под строкой появляются границы диапазона t, они принимают выражения вроде 2*pi.', formula: '(cos(t), sin(t))', insert: '(cos(t), sin(t))'},
    ],
  },
  {
    title: 'Производная и интеграл',
    items: [
      {title: 'Производная', text: 'diff(f(x), x) строит график производной. Допускается до двух вложенных операций diff.', formula: 'diff(x^3, x)', insert: 'diff(x^3, x)'},
      {title: 'Определённый интеграл', text: 'integral(f(x), a, b) вычисляет определённый интеграл на отрезке от a до b и закрашивает площадь. Если кривая ниже оси, площадь входит со знаком минус, поэтому интеграл может быть отрицательным или нулевым.', formula: 'integral(sin(x), 0, pi)', insert: 'integral(sin(x), 0, pi)'},
      {title: 'Ограничения интеграла', text: 'Пределы должны быть конечными, а функция — без полюсов на отрезке: integral(1/x, -1, 1) не определён.'},
    ],
  },
  {
    title: 'Списки и регрессия',
    items: [
      {title: 'Имена списков', text: 'Список задаётся заглавной латинской буквой: L = [1, 2, 3]. Список можно определить в любой строке панели.', formula: 'L = [1, 2, 2, 4, 7, 9]', insert: 'L = [1, 2, 2, 4, 7, 9]'},
      {title: 'Статистики', text: 'mean, median, var, stdev, min, max принимают один список. Дисперсия и стандартное отклонение считаются по всей совокупности, ddof = 0. Сначала задайте список, например L.', formula: 'mean(L), stdev(L)', insert: 'mean(L)'},
      {title: 'Гистограмма', text: 'histogram(L) строит гистограмму, histogram(L, 5) — гистограмму из 5 интервалов. Нужен заданный список L.', formula: 'histogram(L, 5)', insert: 'histogram(L, 5)'},
      {title: 'Регрессия', text: 'scatter(X, Y) рисует облако точек и прямую линейной регрессии. Списки X и Y должны быть одинаковой длины. R² показывает долю разброса Y, объяснённую прямой: чем ближе к 1, тем лучше соответствие.', formula: 'scatter(X, Y)', insert: 'scatter(X, Y)'},
    ],
  },
];

const closeIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18L18 6"/></svg>';
const searchIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';

const normalize = text => text.toLocaleLowerCase('ru').replaceAll('ё', 'е');

export function initHelp() {
  const dialog = document.querySelector('#helpDialog');
  const opener = document.querySelector('#helpButton');

  const head = document.createElement('div');
  head.className = 'dialog-head';
  const title = document.createElement('h2');
  title.id = 'helpTitle';
  title.textContent = 'Справка';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'dialog-close';
  close.title = 'Закрыть';
  close.setAttribute('aria-label', 'Закрыть справку');
  close.innerHTML = closeIcon;
  head.append(title, close);

  const body = document.createElement('div');
  body.className = 'dialog-body';
  const searchBox = document.createElement('div');
  searchBox.className = 'help-search';
  searchBox.innerHTML = searchIcon;
  const search = document.createElement('input');
  search.type = 'search';
  search.id = 'helpSearch';
  search.placeholder = 'Поиск по справке';
  search.setAttribute('aria-label', 'Поиск по справке');
  search.autocomplete = 'off';
  searchBox.append(search);

  // Ctrl+Z в поле поиска отменяет текст поиска, а не изменение документа.
  search.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && ['KeyZ', 'KeyY'].includes(e.code)) e.stopPropagation();
  });

  const list = document.createElement('div');
  list.className = 'help-list';
  body.append(searchBox, list);
  dialog.append(head, body);

  let inserted = false;

  function insert(text) {
    inserted = true;
    dialog.close();
    insertText(text);
  }

  function render() {
    const query = normalize(search.value.trim());
    list.replaceChildren();
    let found = 0;
    for (const section of sections) {
      const matches = section.items.filter(item => !query ||
        normalize([section.title, item.title, item.text, item.formula || ''].join(' ')).includes(query));
      if (!matches.length) continue;
      found += matches.length;
      const details = document.createElement('details');
      details.className = 'help-section';
      details.open = true;
      const summary = document.createElement('summary');
      summary.textContent = section.title;
      const items = document.createElement('div');
      items.className = 'help-items';
      for (const item of matches) {
        const row = document.createElement('div');
        row.className = 'help-item';
        const text = document.createElement('div');
        text.className = 'text';
        const h = document.createElement('h4');
        h.textContent = item.title;
        const p = document.createElement('p');
        p.textContent = item.text;
        text.append(h, p);
        if (item.formula) {
          const code = document.createElement('code');
          code.textContent = item.formula;
          p.append(' ', code);
        }
        row.append(text);
        if (item.insert) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'button';
          button.textContent = 'Вставить';
          button.setAttribute('aria-label', 'Вставить ' + item.insert);
          button.addEventListener('click', () => insert(item.insert));
          row.append(button);
        }
        items.append(row);
      }
      details.append(summary, items);
      list.append(details);
    }
    if (!found) {
      const empty = document.createElement('div');
      empty.className = 'help-empty';
      const p = document.createElement('p');
      p.textContent = 'Ничего не найдено';
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'button';
      reset.textContent = 'Сбросить поиск';
      reset.addEventListener('click', () => { search.value = ''; render(); search.focus(); });
      empty.append(p, reset);
      list.append(empty);
    }
  }

  search.addEventListener('input', render);
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    if (inserted) inserted = false;
    else opener.focus();
  });
  opener.addEventListener('click', () => {
    search.value = '';
    render();
    dialog.showModal();
    search.focus();
  });
  render();
}
