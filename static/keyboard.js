// Экранная математическая клавиатура. Правки формулы идут только через insertText редактора.
import { expressionInput, insertText } from './app.js';

const $ = (selector, root = document) => root.querySelector(selector);

// kind: insert — вставить text и сдвинуть курсор на back; fn — функция со скобками;
// pow — степень; stat — статистика от списка; diff/integral — анализ; brackets — [ ].
const k = (label, text, extra = {}) => ({label, kind: 'insert', text, back: 0, ...extra});
const fn = (name, label = name) => ({label, kind: 'fn', name});

const tabs = [
  {
    id: 'main', title: 'Основные', grid: 'main',
    keys: [
      k('x', 'x', {cls: 'fn'}), k('y', 'y', {cls: 'fn'}), k('a', 'a', {cls: 'fn'}),
      k('7', '7', {cls: 'digit'}), k('8', '8', {cls: 'digit'}), k('9', '9', {cls: 'digit'}),
      k('÷', '/', {cls: 'op', title: 'Деление'}), k('(', '(', {cls: 'op'}), k(')', ')', {cls: 'op'}),
      {label: '←', kind: 'left', cls: 'cmd', title: 'Курсор влево'},
      {label: '→', kind: 'right', cls: 'cmd', title: 'Курсор вправо'},
      {label: '⌫', kind: 'backspace', cls: 'cmd', title: 'Удалить символ слева'},

      k('b', 'b', {cls: 'fn'}), k('c', 'c', {cls: 'fn'}), k('t', 't', {cls: 'fn'}),
      k('4', '4', {cls: 'digit'}), k('5', '5', {cls: 'digit'}), k('6', '6', {cls: 'digit'}),
      k('×', '*', {cls: 'op', title: 'Умножение'}), k('<', '<', {cls: 'op'}), k('>', '>', {cls: 'op'}),
      k('=', '=', {cls: 'op'}), k('≤', '<=', {cls: 'op'}), k('≥', '>=', {cls: 'op'}),

      {label: 'x²', kind: 'pow', text: '^2', cls: 'fn', title: 'Квадрат'},
      {label: 'xⁿ', kind: 'pow', text: '^()', back: 1, cls: 'fn', title: 'Степень'},
      {label: '√', kind: 'fn', name: 'sqrt', cls: 'fn', title: 'Квадратный корень'},
      k('1', '1', {cls: 'digit'}), k('2', '2', {cls: 'digit'}), k('3', '3', {cls: 'digit'}),
      k('−', '-', {cls: 'op', title: 'Минус'}), k('+', '+', {cls: 'op'}),
      k('π', 'pi', {cls: 'fn', title: 'Число пи'}), k(',', ',', {cls: 'op'}),
      k('.', '.', {cls: 'digit', title: 'Десятичная точка'}),

      {label: '|x|', kind: 'fn', name: 'abs', cls: 'fn', title: 'Модуль'},
      k('e', 'e', {cls: 'fn', title: 'Основание натурального логарифма'}),
      k('0', '0', {cls: 'digit'}),
      {label: 'Новая строка', kind: 'newline', cls: 'cmd accent', title: 'Добавить выражение'},
    ],
  },
  {
    id: 'funcs', title: 'Функции', grid: 'funcs',
    keys: [
      fn('sin'), fn('cos'), fn('tan'), fn('cot'), fn('arcsin'), fn('arccos'), fn('arctan'),
      fn('sinh'), fn('cosh'), fn('tanh'), fn('exp'), fn('ln'), fn('log'),
      {label: '√', kind: 'fn', name: 'sqrt', cls: 'fn', title: 'Квадратный корень'},
      {label: '|x|', kind: 'fn', name: 'abs', cls: 'fn', title: 'Модуль'},
      {label: 'x²', kind: 'pow', text: '^2', cls: 'fn', title: 'Квадрат'},
      k('π', 'pi', {cls: 'fn'}), k('e', 'e', {cls: 'fn'}),
      {label: '←', kind: 'left', cls: 'cmd', title: 'Курсор влево'},
      {label: '→', kind: 'right', cls: 'cmd', title: 'Курсор вправо'},
      {label: '⌫', kind: 'backspace', cls: 'cmd', title: 'Удалить символ слева'},
    ],
  },
  {
    id: 'analysis', title: 'Анализ', grid: 'analysis',
    keys: [
      {label: 'diff', kind: 'diff', cls: 'fn', title: 'Производная diff(f(x), x)'},
      {label: 'integral', kind: 'integral', cls: 'fn', title: 'Интеграл integral(f(x), a, b)'},
      {label: '[ ]', kind: 'brackets', cls: 'op', title: 'Квадратные скобки списка'},
      k('L', 'L', {cls: 'fn'}), k('X', 'X', {cls: 'fn'}), k('Y', 'Y', {cls: 'fn'}),
      k(',', ',', {cls: 'op'}),
      ...['mean', 'median', 'var', 'stdev', 'min', 'max'].map(name => ({label: name, kind: 'stat', name, cls: 'fn'})),
      {label: 'histogram', kind: 'stat', name: 'histogram', list: 'L', cls: 'fn', title: 'Гистограмма histogram(L)'},
      {label: 'scatter', kind: 'scatter', cls: 'fn', title: 'Облако точек и регрессия scatter(X, Y)'},
      {label: '←', kind: 'left', cls: 'cmd', title: 'Курсор влево'},
      {label: '→', kind: 'right', cls: 'cmd', title: 'Курсор вправо'},
      {label: '⌫', kind: 'backspace', cls: 'cmd', title: 'Удалить символ слева'},
    ],
  },
];

function label(button, text) {
  // Верхние индексы в подписях x² и xⁿ.
  const match = text.match(/^(.*)([²³ⁿ])$/);
  if (!match) { button.textContent = text; return; }
  button.append(match[1]);
  const sup = document.createElement('sup');
  sup.textContent = match[2];
  button.append(sup);
}

function selected(input) {
  return input.value.slice(input.selectionStart, input.selectionEnd);
}

function moveCursor(direction) {
  const input = expressionInput();
  const {selectionStart: start, selectionEnd: end, value} = input;
  let position;
  if (start !== end) position = direction < 0 ? start : end;
  else position = direction < 0 ? Math.max(0, start - 1) : Math.min(value.length, end + 1);
  input.setSelectionRange(position, position);
}

function backspace() {
  const input = expressionInput();
  let {selectionStart: start, selectionEnd: end} = input;
  if (start === end) {
    if (start === 0) return;
    start -= 1;
  }
  input.setRangeText('', start, end, 'end');
  input.dispatchEvent(new Event('input', {bubbles: true}));
}

function apply(key) {
  switch (key.kind) {
    case 'insert':
      insertText(key.text, key.back || 0);
      break;
    case 'fn': {
      const text = selected(expressionInput());
      if (text) insertText(key.name + '(' + text + ')');
      else insertText(key.name + '()', 1);
      break;
    }
    case 'pow': {
      const text = selected(expressionInput());
      const base = text ? '(' + text + ')' : '';
      insertText(base + key.text, key.back || 0);
      break;
    }
    case 'diff': {
      const text = selected(expressionInput());
      insertText('diff(' + (text || 'x^2') + ', x)');
      break;
    }
    case 'integral': {
      const text = selected(expressionInput());
      insertText('integral(' + (text || 'sin(x)') + ', 0, pi)');
      break;
    }
    case 'stat': {
      const text = selected(expressionInput());
      insertText(key.name + '(' + (text || key.list || 'L') + ')');
      break;
    }
    case 'scatter': {
      const text = selected(expressionInput());
      insertText('scatter(' + (text ? text + ', Y' : 'X, Y') + ')');
      break;
    }
    case 'brackets': {
      const text = selected(expressionInput());
      if (text) insertText('[' + text + ']');
      else insertText('[]', 1);
      break;
    }
    case 'left': moveCursor(-1); break;
    case 'right': moveCursor(1); break;
    case 'backspace': backspace(); break;
    case 'newline': $('#add').click(); break;
  }
  const input = $('.source:focus') || null;
  input?.closest('.row')?.scrollIntoView({block: 'nearest'});
}

export function initKeyboard() {
  const panel = $('#keyboard');
  const toggle = $('#keyboardToggle');

  const head = document.createElement('div');
  head.className = 'kb-head';
  const tabList = document.createElement('div');
  tabList.className = 'kb-tabs';
  tabList.setAttribute('role', 'tablist');
  tabList.setAttribute('aria-label', 'Разделы клавиатуры');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'kb-close';
  close.title = 'Закрыть клавиатуру';
  close.setAttribute('aria-label', close.title);
  close.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18L18 6"/></svg>';
  head.append(tabList, close);

  const body = document.createElement('div');
  body.className = 'kb-body';
  panel.append(head, body);

  const tabButtons = new Map();
  const grids = new Map();
  for (const tab of tabs) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'kb-tab';
    button.id = 'kbTab-' + tab.id;
    button.textContent = tab.title;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-controls', 'kbGrid-' + tab.id);
    button.setAttribute('aria-selected', 'false');
    button.addEventListener('pointerdown', e => e.preventDefault());
    button.addEventListener('click', () => selectTab(tab.id));
    tabList.append(button);
    tabButtons.set(tab.id, button);

    const grid = document.createElement('div');
    grid.className = 'kb-grid ' + tab.grid;
    grid.id = 'kbGrid-' + tab.id;
    grid.setAttribute('role', 'tabpanel');
    grid.setAttribute('aria-labelledby', button.id);
    grid.hidden = true;
    for (const key of tab.keys) {
      const element = document.createElement('button');
      element.type = 'button';
      element.className = 'key' + (key.cls ? ' ' + key.cls : '');
      label(element, key.label);
      if (key.title) element.title = key.title;
      if (key.kind === 'newline') element.classList.add('wide');
      // Не даём кнопке забрать фокус и выделение у поля формулы.
      element.addEventListener('pointerdown', e => e.preventDefault());
      element.addEventListener('mousedown', e => e.preventDefault());
      element.addEventListener('click', () => apply(key));
      grid.append(element);
    }
    body.append(grid);
    grids.set(tab.id, grid);
  }
  // «Новая строка» на основной вкладке занимает остаток последней строки.
  const wide = $('.key.wide', grids.get('main'));
  // «Новая строка» занимает две ячейки справа в третьем ряду, точка стоит под ⌫.

  function selectTab(id) {
    for (const [key, button] of tabButtons) {
      button.setAttribute('aria-selected', String(key === id));
      button.tabIndex = key === id ? 0 : -1;
      grids.get(key).hidden = key !== id;
    }
  }
  selectTab('main');

  tabList.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const ids = tabs.map(t => t.id);
    const current = ids.findIndex(id => tabButtons.get(id).getAttribute('aria-selected') === 'true');
    const next = ids[(current + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length];
    selectTab(next);
    tabButtons.get(next).focus();
    e.preventDefault();
  });

  const mobile = window.matchMedia('(max-width: 790px)');
  function inputMode() {
    for (const input of document.querySelectorAll('.source')) {
      if (panel.hidden || !mobile.matches) input.removeAttribute('inputmode');
      else input.setAttribute('inputmode', 'none');
    }
  }
  new MutationObserver(inputMode).observe($('#rows'), {childList: true});
  mobile.addEventListener('change', inputMode);

  function scrollActive() {
    requestAnimationFrame(() => {
      const input = document.activeElement?.classList?.contains('source') ? document.activeElement : null;
      (input || $('.row:focus-within'))?.closest('.row')?.scrollIntoView({block: 'nearest'});
    });
  }

  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    inputMode();
    if (open) {
      const input = expressionInput();
      input.focus();
    }
    scrollActive();
  }

  toggle.addEventListener('click', () => setOpen(panel.hidden));
  close.addEventListener('click', () => {
    setOpen(false);
    toggle.focus();
  });
  // Escape закрывает только верхний слой: открытый диалог имеет приоритет.
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || panel.hidden || document.querySelector('dialog[open]')) return;
    setOpen(false);
  });
}
