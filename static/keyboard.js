const functions = [
  'sin', 'cos', 'tan', 'cot', 'arcsin', 'arccos', 'arctan',
  'sinh', 'cosh', 'tanh', 'exp', 'ln', 'log'
];
const stats = ['mean', 'median', 'var', 'stdev', 'min', 'max', 'histogram'];
const editing = ['←', '→', '⌫'];

const keys = {
  main: [
    'x', 'y', 'a', '7', '8', '9', '÷', '(', ')', ...editing,
    'b', 'c', 't', '4', '5', '6', '×', '<', '>', '=', '≤', '≥',
    'x²', 'xⁿ', '√', '1', '2', '3', '−', '+', 'π', ',', '.',
    '|x|', 'e', '0', 'Новая строка'
  ],
  funcs: [...functions, '√', '|x|', 'x²', 'π', 'e', ...editing],
  analysis: ['diff', 'integral', '[ ]', 'L', 'X', 'Y', ',', ...stats, 'scatter', ...editing]
};

const symbols = {'÷': '/', '×': '*', '≤': '<=', '≥': '>=', '−': '-', 'π': 'pi'};
const titles = {
  '÷': 'Деление', '×': 'Умножение', '−': 'Минус', '.': 'Десятичная точка',
  '←': 'Курсор влево', '→': 'Курсор вправо', '⌫': 'Удалить символ слева',
  'x²': 'Квадрат', 'xⁿ': 'Степень', '√': 'Квадратный корень', '|x|': 'Модуль',
  'π': 'Число пи', e: 'Основание натурального логарифма', '[ ]': 'Список',
  diff: 'Производная diff(f(x), x)', integral: 'Интеграл integral(f(x), a, b)',
  histogram: 'Гистограмма histogram(L)', scatter: 'Линейная регрессия scatter(X, Y)',
  'Новая строка': 'Добавить выражение'
};

function keyClass(key) {
  if (key === 'Новая строка') return 'key cmd accent wide';
  if (editing.includes(key)) return 'key cmd';
  if (/^[0-9.]$/.test(key)) return 'key digit';
  if (key === '[ ]' || '÷()×<>=≤≥−+,'.includes(key)) return 'key op';
  return functions.includes(key) ? 'key' : 'key fn';
}

export function initKeyboard(expressionInput, insertText) {
  const panel = document.querySelector('#keyboard');
  const toggle = document.querySelector('#keyboardToggle');
  const tabs = [...panel.querySelectorAll('.kb-tab')];
  const mobile = window.matchMedia('(max-width: 790px), (pointer: coarse)');

  function press(key) {
    if (key === 'Новая строка') {
      document.querySelector('#add').click();
      return;
    }
    const input = expressionInput();
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const text = input.value.slice(start, end);

    if (key === '←' || key === '→') {
      const step = text ? 0 : 1;
      const pos = key === '←' ? Math.max(0, start - step) : Math.min(input.value.length, end + step);
      input.setSelectionRange(pos, pos);
    } else if (key === '⌫') {
      if (!text && start === 0) return;
      if (!text) input.setSelectionRange(start - 1, start);
      insertText('');
    } else if (key === 'x²' || key === 'xⁿ') {
      const base = text ? '(' + text + ')' : '';
      if (key === 'x²') insertText(base + '^2');
      else insertText(base + '^()', 1);
    } else if (functions.includes(key) || key === '√' || key === '|x|') {
      const name = key === '√' ? 'sqrt' : key === '|x|' ? 'abs' : key;
      insertText(name + '(' + text + ')', text ? 0 : 1);
    } else if (key === '[ ]') {
      insertText('[' + text + ']', text ? 0 : 1);
    } else if (key === 'diff') {
      insertText('diff(' + (text || 'x^2') + ', x)');
    } else if (key === 'integral') {
      insertText('integral(' + (text || 'sin(x)') + ', 0, pi)');
    } else if (key === 'scatter') {
      insertText('scatter(' + (text || 'X') + ', Y)');
    } else if (stats.includes(key)) {
      insertText(key + '(' + (text || 'L') + ')');
    } else {
      insertText(symbols[key] || key);
    }
    input.scrollIntoView({block: 'nearest'});
  }

  for (const [name, labels] of Object.entries(keys)) {
    const grid = document.querySelector('#kbGrid-' + name);
    for (const key of labels) {
      const button = document.createElement('button');
      button.className = keyClass(key);
      button.textContent = key;
      if (titles[key]) button.title = titles[key];
      button.onclick = () => press(key);
      grid.append(button);
    }
  }

  function selectTab(active) {
    for (const tab of tabs) {
      const selected = tab === active;
      tab.setAttribute('aria-selected', selected);
      tab.tabIndex = selected ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
    }
  }

  for (const tab of tabs) {
    tab.onclick = () => selectTab(tab);
    tab.onkeydown = event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const step = event.key === 'ArrowRight' ? 1 : -1;
      const next = tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length];
      selectTab(next);
      next.focus();
    };
  }
  selectTab(tabs[0]);
  panel.onpointerdown = event => {
    if (event.target.closest('.key, .kb-tab')) event.preventDefault();
  };

  function inputMode() {
    for (const input of document.querySelectorAll('.source')) {
      if (panel.hidden || !mobile.matches) input.removeAttribute('inputmode');
      else input.setAttribute('inputmode', 'none');
    }
  }

  const rows = document.querySelector('#rows');
  new MutationObserver(inputMode).observe(rows, {childList: true});
  mobile.addEventListener('change', inputMode);
  new ResizeObserver(() => {
    rows.querySelector('.source:focus')?.scrollIntoView({block: 'nearest'});
  }).observe(rows);

  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', open);
    inputMode();
    if (open) expressionInput();
  }

  toggle.onclick = () => setOpen(panel.hidden);
  panel.querySelector('.kb-close').onclick = () => {
    setOpen(false);
    toggle.focus();
  };
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || panel.hidden || document.querySelector('dialog[open]')) return;
    setOpen(false);
  });
}
