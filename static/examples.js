// Галерея учебных примеров. Набор открывается одним вызовом loadDocument.
import { loadDocument } from './app.js';

export const examples = [
  {
    title: 'Амплитуда и частота', category: 'Функции',
    description: 'Двигайте ползунки a, b и c: a меняет амплитуду, b — частоту, c — сдвиг по вертикали.',
    expressions: ['y = a*sin(b*x)+c'],
    parameters: {a: {value: 2, min: -5, max: 5, step: 0.1}, b: {value: 1, min: -5, max: 5, step: 0.1}, c: {value: 0, min: -5, max: 5, step: 0.1}},
  },
  {
    title: 'Парабола и прямая', category: 'Функции',
    description: 'Найдите две точки пересечения параболы и прямой, они отмечены на графике.',
    expressions: ['y=x^2-2', 'y=x'],
    parameters: {},
  },
  {
    title: 'Между графиками', category: 'Функции',
    description: 'Сравните нестрогую границу y ≥ x² − 3 (сплошная линия) и строгую y < 2 − x (пунктир).',
    expressions: ['y>=x^2-3', 'y<2-x'],
    parameters: {},
  },
  {
    title: 'Асимптота', category: 'Функции',
    description: 'Вертикальная асимптота x = a. Сдвиньте ползунок a, чтобы переместить полюс.',
    expressions: ['y=1/(x-a)'],
    parameters: {a: {value: 1, min: -5, max: 5, step: 0.1}},
  },
  {
    title: 'Эллипс', category: 'Функции',
    description: 'Параметрическая кривая. Замените верхнюю границу t на pi, чтобы получить половину эллипса.',
    expressions: ['(3*cos(t),2*sin(t))'],
    parameters: {},
  },
  {
    title: 'Фигура Лиссажу', category: 'Функции',
    description: 'Параметрическая траектория, у которой частоты по x и y относятся как 3 : 2.',
    expressions: ['(3*sin(3*t),2*sin(2*t))'],
    parameters: {},
  },
  {
    title: 'Касательные и экстремумы', category: 'Анализ',
    description: 'Нули производной соответствуют точкам экстремума функции f(x) = x³ − 3x.',
    expressions: ['f(x)=x^3-3*x', 'diff(f(x),x)'],
    parameters: {},
  },
  {
    title: 'Площадь под синусом', category: 'Анализ',
    description: 'Определённый интеграл синуса от 0 до π равен 2, площадь под кривой закрашена.',
    expressions: ['f(x)=sin(x)', 'integral(f(x),0,pi)'],
    parameters: {},
  },
  {
    title: 'Распределение', category: 'Данные',
    description: 'Сравните среднее и медиану списка и посмотрите его распределение на гистограмме.',
    expressions: ['L=[1,2,2,3,4,5,6]', 'mean(L)', 'median(L)', 'histogram(L,5)'],
    parameters: {},
  },
  {
    title: 'Линейная регрессия', category: 'Данные',
    description: 'Облако точек и прямая регрессии y = 0.6x + 1.5 с коэффициентом R² = 0.9.',
    expressions: ['X=[1,2,3,4]', 'Y=[2,3,3,4]', 'scatter(X,Y)'],
    parameters: {},
  },
];

const categories = ['Все', 'Функции', 'Анализ', 'Данные'];

const closeIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18L18 6"/></svg>';

function hasContent() {
  return [...document.querySelectorAll('#rows .source')].some(input => input.value.trim());
}

export function initExamples() {
  const dialog = document.querySelector('#examplesDialog');
  const confirm = document.querySelector('#confirmDialog');
  const opener = document.querySelector('#examplesButton');
  let category = 'Все';
  let pending = null;
  let returnFocus = opener;

  const head = document.createElement('div');
  head.className = 'dialog-head';
  const title = document.createElement('h2');
  title.id = 'examplesTitle';
  title.textContent = 'Примеры';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'dialog-close';
  close.title = 'Закрыть';
  close.setAttribute('aria-label', 'Закрыть примеры');
  close.innerHTML = closeIcon;
  head.append(title, close);

  const body = document.createElement('div');
  body.className = 'dialog-body';
  const chips = document.createElement('div');
  chips.className = 'chips';
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', 'Категории примеров');
  const chipButtons = categories.map(name => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.textContent = name;
    chip.addEventListener('click', () => { category = name; render(); });
    chips.append(chip);
    return chip;
  });
  const cards = document.createElement('div');
  cards.className = 'cards';
  body.append(chips, cards);
  dialog.append(head, body);

  function render() {
    chipButtons.forEach((chip, i) => chip.setAttribute('aria-pressed', String(categories[i] === category)));
    cards.replaceChildren();
    for (const item of examples) {
      if (category !== 'Все' && item.category !== category) continue;
      const card = document.createElement('article');
      card.className = 'card';
      const tag = document.createElement('span');
      tag.className = 'category';
      tag.textContent = item.category;
      const name = document.createElement('h3');
      name.textContent = item.title;
      const goal = document.createElement('p');
      goal.className = 'goal';
      goal.textContent = item.description;
      const list = document.createElement('ul');
      list.className = 'formulas';
      for (const text of item.expressions) {
        const li = document.createElement('li');
        li.textContent = text;
        list.append(li);
      }
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'button primary';
      open.textContent = 'Открыть';
      open.setAttribute('aria-label', 'Открыть пример «' + item.title + '»');
      open.addEventListener('click', () => choose(item));
      card.append(tag, name, goal, list, open);
      cards.append(card);
    }
  }

  function openExample(item) {
    dialog.close();
    loadDocument(item.expressions, item.parameters, item.title);
  }

  function choose(item) {
    if (!hasContent()) { openExample(item); return; }
    pending = item;
    document.querySelector('#confirmName').textContent = item.title;
    confirm.showModal();
    document.querySelector('#confirmCancel').focus();
  }

  document.querySelector('#confirmCancel').addEventListener('click', () => confirm.close());
  document.querySelector('#confirmOpen').addEventListener('click', () => {
    const item = pending;
    pending = null;
    confirm.close();
    if (item) openExample(item);
  });
  confirm.addEventListener('close', () => { pending = null; });
  // Клик по затемнению закрывает подтверждение без замены документа.
  confirm.addEventListener('click', e => { if (e.target === confirm) confirm.close(); });

  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    if (confirm.open) return;
    returnFocus?.focus?.();
  });

  opener.addEventListener('click', () => {
    returnFocus = opener;
    render();
    dialog.showModal();
    chipButtons[0].focus();
  });
  render();
}
