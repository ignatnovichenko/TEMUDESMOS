import {Plot, format} from './plot.js';
import {initKeyboard} from './keyboard.js';
import {initExamples} from './examples.js';
import {initHelp} from './help.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const paths = {
  plus: 'M5 12h14M12 5v14', minus: 'M5 12h14', close: 'M6 6l12 12M6 18L18 6',
  down: 'M6 9l6 6 6-6', check: 'M4 12l5 5L20 6',
  pencil: 'M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4',
  wave: 'M2 14C6 14 6 6 9 6s3 12 6 12 3-8 7-8',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  undo: 'M9 5l-6 6 6 6M3 11h11q7 0 7 7',
  redo: 'M15 5l6 6-6 6M21 11H10q-7 0-7 7',
  collapse: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M9 3v18m7-12-3 3 3 3',
  expand: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M9 3v18m5-12 3 3-3 3',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  angle: 'M21 19H3L16 4m-4 15q0-4-3-6',
  home: 'M3 10l9-8 9 8v9q0 2-2 2h-4v-7H9v7H5q-2 0-2-2z',
  tune: 'M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m5 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  settings: 'M10 2h4l.7 2.5 2 .9 2.4-1.1 2 3.5-1.9 1.9v4.6l1.9 1.9-2 3.5-2.4-1.1-2 .9L14 22h-4l-.7-2.5-2-.9-2.4 1.1-2-3.5 1.9-1.9V9.7L2.9 7.8l2-3.5 2.4 1.1 2-.9zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  play: 'M7.5 5 19 12 7.5 19z', pause: 'M7 5h3v14H7zm7 0h3v14h-3z',
};

function icon(name) {
  const fill = ['play', 'pause'].includes(name) ? 'currentColor' : 'none';
  return '<svg viewBox="0 0 24 24" fill="' + fill + '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + paths[name] + '"/></svg>';
}

function decorate(root) {
  for (const item of $$('[data-icon]', root)) item.outerHTML = icon(item.dataset.icon);
  for (const button of $$('button[title]', root))
    if (!button.textContent.trim()) button.setAttribute('aria-label', button.title);
}
decorate(document);
for (const template of $$('template')) decorate(template.content);

const palette = ['#3164ed', '#e64651', '#0a9c71', '#9550ce', '#ec8224', '#078ca9', '#ce438d'];
const defaults = {value: 1, min: -5, max: 5, step: .1};
const storageKey = 'graphica.document.v1';
const rowsNode = $('#rows');
const undoStack = [], redoStack = [];
const playing = new Map();
const sliders = new Map();
let active, model, group, statusTimer;
let revision = 0, waiting = false, dirty = false, timer;
const plot = new Plot($('#graph'), () => schedule(12));

function makeRow(text, index) {
  return {text, visible: true, start: '0', end: '2*pi', shade: true,
    color: palette[index] || 'hsl(' + Math.round(index * 137.508 % 360) + ' 68% 44%)'};
}

function newDocument(texts, parameters = {}, title = 'Без названия') {
  const settings = Object.fromEntries(
    Object.entries(parameters).map(([key, param]) => [key, {...defaults, ...param}])
  );
  return {title, rows: texts.map(makeRow), parameters: settings};
}

function status(message) {
  clearTimeout(statusTimer);
  $('#status').textContent = message;
  $('#status').hidden = false;
  statusTimer = setTimeout(() => { $('#status').hidden = true; }, 4200);
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(model));
  } catch {
    $('#saved').hidden = true;
  }
}

function remember(key = null) {
  if (!key || key !== group || performance.now() - group.last > 750) {
    undoStack.push(structuredClone(model));
    if (undoStack.length > 100) undoStack.shift();
  }
  group = key;
  if (group) group.last = performance.now();
  redoStack.length = 0;
  historyButtons();
}

function historyButtons() {
  $('#undo').disabled = !undoStack.length;
  $('#redo').disabled = !redoStack.length;
}

function restore(from, to) {
  if (!from.length) return;
  playing.clear();
  group = null;
  to.push(model);
  model = from.pop();
  renderAll();
  historyButtons();
}

function changed(delay = 0) {
  save();
  schedule(delay);
}

function schedule(delay = 0) {
  revision++;
  dirty = true;
  clearTimeout(timer);
  timer = setTimeout(request, delay);
}

async function request() {
  if (waiting || !dirty || !plot.view.width) return;
  const version = revision;
  waiting = true;
  dirty = false;
  const parameters = structuredClone(model.parameters);
  for (const [name, start] of playing)
    parameters[name] = {...parameters[name], value: start.value, elapsed: (performance.now() - start.time) / 1000};
  let ok = false;
  try {
    const response = await fetch('/api/calculate', {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        rows: model.rows.map(({color, ...row}) => row), view: plot.view,
        parameters, show_points: plot.options.points,
      }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail);
    if (version === revision) {
      updateResults(data);
      if (!playing.size) save();
      plot.rows = data.rows.map((row, i) => ({...row, color: model.rows[i].color}));
      plot.points = data.points;
      plot.hover = null;
      plot.paint();
    }
    ok = true;
  } catch (error) {
    if (version === revision) {
      status(error.message === 'Failed to fetch' ? 'Нет связи с сервером' : error.message);
      playing.clear();
      plot.rows = [];
      plot.points = [];
      plot.paint();
      for (const name of sliders.keys()) refreshSlider(name);
    }
  } finally {
    waiting = false;
    if (dirty) request();
    else if (ok && playing.size) requestAnimationFrame(() => schedule());
  }
}

function pretty(element, text) {
  element.replaceChildren();
  const tokens = text.match(/[A-Za-z]+|\^\d+|<=|>=|\d+(?:\.\d+)?|[^\s]/gu) || [];
  for (const [i, item] of tokens.entries()) {
    const prev = tokens[i - 1], next = tokens[i + 1];
    if (/^\^\d+$/.test(item)) {
      const sup = document.createElement('sup');
      sup.textContent = item.slice(1);
      element.append(sup);
    } else if (/^[a-zA-Z]$/.test(item)) {
      const em = document.createElement('em');
      em.textContent = item;
      element.append(em);
    } else if (item === '*' || item === '·') {
      element.append(/^\d/.test(next) ? ' · ' : /^\d/.test(prev) ? '' : ' ');
    } else if (item === '-' && (i === 0 || ['=', '(', ',', '['].includes(prev))) {
      element.append('−');
    } else {
      const replacements = {'=':' = ', '+':' + ', '-':' − ', '>':' > ', '<':' < ',
        '<=':' ≤ ', '>=':' ≥ ', ',':', ', 'pi':'π'};
      element.append(Object.hasOwn(replacements, item) ? replacements[item] : item);
    }
  }
}

function rowState(el, row, i) {
  const toggle = $('.visibility', el);
  toggle.title = (row.visible ? 'Скрыть' : 'Показать') + ' график ' + (i + 1);
  toggle.setAttribute('aria-label', toggle.title);
  toggle.setAttribute('aria-pressed', row.visible);
  el.classList.toggle('off', !row.visible);
  el.classList.toggle('empty', !row.text.trim());
  pretty($('.pretty', el), row.text);
}

function renderRow(row, i) {
  const el = $('#rowTemplate').content.firstElementChild.cloneNode(true);
  el.style.setProperty('--color', row.color);
  $('.index', el).textContent = i + 1;
  const input = $('.source', el);
  input.value = row.text;
  input.setAttribute('aria-label', 'Выражение ' + (i + 1));
  input.onfocus = () => { active = input; };
  input.oninput = () => {
    remember(input);
    row.text = input.value;
    rowState(el, row, i);
    changed(85);
  };
  input.onkeydown = event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (i === model.rows.length - 1) addRow();
      else focusRow(i + 1);
    }
    if (event.key === 'Backspace' && !input.value && i > 0) {
      event.preventDefault();
      removeRow(i);
      focusRow(i - 1);
    }
  };
  $('.visibility', el).onclick = () => {
    remember();
    row.visible = !row.visible;
    rowState(el, row, i);
    changed();
  };
  $('.remove', el).onclick = () => removeRow(i);
  for (const field of $$('.bounds input', el)) {
    field.value = row[field.dataset.key];
    field.oninput = () => {
      remember(field);
      row[field.dataset.key] = field.value;
      changed(100);
    };
  }
  const shade = $('.shade input', el);
  shade.checked = row.shade;
  shade.onchange = () => { remember(); row.shade = shade.checked; changed(); };
  rowState(el, row, i);
  return el;
}

function renderAll() {
  active = null;
  sliders.clear();
  $('#title').textContent = model.title;
  document.title = model.title + ' — Temu Desmos';
  rowsNode.replaceChildren(...model.rows.map(renderRow));
  changed();
}

function focusRow(index) {
  const input = $('.source', rowsNode.children[index]);
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
  input.scrollIntoView({block: 'nearest'});
}

function addRow(text = '') {
  remember();
  const i = model.rows.length;
  const used = new Set(model.rows.map(row => row.color));
  let index = 0;
  while (index < 360 && used.has(makeRow(text, index).color)) index++;
  const row = makeRow(text, index < 360 ? index : i);
  model.rows.push(row);
  rowsNode.append(renderRow(row, i));
  changed();
  focusRow(i);
}

function removeRow(i) {
  remember();
  model.rows.splice(i, 1);
  if (!model.rows.length) model.rows.push(makeRow('', 0));
  renderAll();
}

function setText(el, text) {
  el.hidden = !text;
  if (el.textContent !== text) el.textContent = text;
}

function updateResults(data) {
  const used = new Set();
  for (const [i, result] of data.rows.entries()) {
    const el = rowsNode.children[i];
    $('.bounds', el).hidden = result.kind !== 'parametric';
    $('.shade', el).hidden = result.kind !== 'integral';
    let value = '';
    if (result.value !== undefined) value = '= ' + format(result.value, 9);
    if (result.size) value = 'n = ' + result.size;
    if (result.line) {
      const {slope, intercept, r2} = result.line;
      const sign = intercept < 0 ? ' − ' : ' + ';
      value = 'y = ' + format(slope) + 'x' + sign + format(Math.abs(intercept)) + '　R² = ' + format(r2);
    }
    setText($('.result', el), value);
    const note = $('.notice', el);
    setText(note, result.error || result.notice || '');
    note.classList.toggle('error', !!result.error);
    for (const name of result.params || []) {
      if (used.has(name)) continue;
      used.add(name);
      model.parameters[name] ??= {...defaults};
      if (name in data.parameters) model.parameters[name].value = data.parameters[name];
      if (!sliders.has(name)) sliders.set(name, createSlider(name));
      const parent = $('.params', el);
      const slider = sliders.get(name);
      if (slider.parentNode !== parent) parent.append(slider);
      refreshSlider(name);
    }
  }
  for (const [name, slider] of sliders) if (!used.has(name)) {
    slider.remove();
    sliders.delete(name);
  }
  for (const name of playing.keys()) if (!used.has(name)) playing.delete(name);
}

function createSlider(name) {
  const el = $('#sliderTemplate').content.firstElementChild.cloneNode(true);
  const config = $('.configure', el), limits = $('.limits', el);
  const range = $('input[type=range]', el), current = $('.current', el);
  $('em', el).textContent = name;
  current.setAttribute('aria-label', 'Значение ' + name);
  range.setAttribute('aria-label', 'Ползунок ' + name);
  config.onclick = () => {
    limits.hidden = !limits.hidden;
    config.setAttribute('aria-expanded', !limits.hidden);
  };
  $('.play', el).onclick = () => {
    if (playing.has(name)) playing.delete(name);
    else {
      remember();
      playing.set(name, {time: performance.now(), value: model.parameters[name].value});
    }
    refreshSlider(name);
    changed();
  };
  function setValue(input) {
    playing.delete(name);
    remember(input);
    model.parameters[name].value = input.valueAsNumber;
    refreshSlider(name);
    changed();
  }
  range.oninput = () => setValue(range);
  current.onchange = () => {
    if (Number.isFinite(current.valueAsNumber) && Math.abs(current.valueAsNumber) <= 1e9) setValue(current);
    else current.value = model.parameters[name].value;
  };
  current.onblur = () => { current.value = model.parameters[name].value; };
  for (const input of $$('input', limits)) {
    input.value = model.parameters[name][input.dataset.key];
    input.onchange = () => {
      const [min, max, step] = $$('input', limits).map(node => node.valueAsNumber);
      const valid = min >= -1e9 && max <= 1e9 && step >= 1e-10 && step <= max - min && (max - min) / step <= 1e9;
      $('small', el).hidden = valid;
      if (!valid) return;
      remember();
      playing.delete(name);
      Object.assign(model.parameters[name], {min, max, step});
      refreshSlider(name);
      changed();
    };
  }
  return el;
}

function refreshSlider(name) {
  const el = sliders.get(name);
  const {min, max, step, value} = model.parameters[name];
  const current = $('.current', el);
  if (current !== document.activeElement) current.value = value;
  const range = $('input[type=range]', el);
  Object.assign(range, {min, max, step, value});
  range.style.setProperty('--fill', ((range.valueAsNumber - min) * 100 / (max - min)) + '%');
  const [left, right] = $$('.track span', el);
  left.textContent = format(min, 7);
  right.textContent = format(max, 7);
  const play = $('.play', el);
  const on = playing.has(name);
  if (play.getAttribute('aria-pressed') !== String(on)) {
    play.innerHTML = icon(on ? 'pause' : 'play');
    play.title = on ? 'Приостановить анимацию' : 'Запустить анимацию';
    play.setAttribute('aria-label', play.title);
    play.setAttribute('aria-pressed', on);
  }
}

function expressionInput() {
  document.body.classList.remove('closed');
  if (!active?.isConnected) {
    const i = model.rows.findIndex(row => !row.text);
    if (i < 0) addRow();
    else focusRow(i);
  }
  active.focus();
  return active;
}

function insertText(text, back = 0) {
  expressionInput();
  active.setRangeText(text, active.selectionStart, active.selectionEnd, 'end');
  const cursor = Math.max(0, active.selectionEnd - back);
  active.setSelectionRange(cursor, cursor);
  active.dispatchEvent(new Event('input', {bubbles: true}));
}

function loadDocument(texts, parameters = {}, title = 'Без названия') {
  remember();
  playing.clear();
  model = newDocument(texts.length ? texts : [''], parameters, title);
  renderAll();
  document.body.classList.remove('closed');
  plot.home();
}

function menu(button, popup) {
  const close = () => {
    popup.hidden = true;
    button.setAttribute('aria-expanded', false);
  };
  button.onclick = () => {
    popup.hidden = !popup.hidden;
    button.setAttribute('aria-expanded', !popup.hidden);
  };
  document.addEventListener('pointerdown', e => {
    if (!button.contains(e.target) && !popup.contains(e.target)) close();
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented || popup.hidden || $('dialog[open]')) return;
    e.preventDefault();
    close();
    button.focus({preventScroll: true});
  });
  return close;
}

const hideMenu = menu($('#templates'), $('#addMenu'));
menu($('#settings'), $('#options'));
for (const [symbol, name, text] of [
  ['ƒ', 'Функция', 'f(x) = '], ['≤', 'Неравенство', 'y <= '],
  ['t', 'Параметрическая кривая', '(cos(t), sin(t))'],
  ['ƒ′', 'Производная', 'diff(x^2, x)'], ['∫', 'Интеграл', 'integral(x^2, 0, 2)'],
  ['[ ]', 'Список', 'L = [1, 2, 2, 4, 7, 9]'], ['▥', 'Гистограмма', 'histogram(L)'],
  ['↗', 'Регрессия', 'scatter(X, Y)'],
]) {
  const button = document.createElement('button');
  const prefix = document.createElement('span');
  prefix.textContent = symbol;
  button.append(prefix, name);
  button.onclick = () => { hideMenu(); addRow(text); };
  $('#addMenu').append(button);
}
$('#add').onclick = () => addRow();
$('#clear').onclick = () => loadDocument(['']);
$('#undo').onclick = () => restore(undoStack, redoStack);
$('#redo').onclick = () => restore(redoStack, undoStack);
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || !['KeyZ', 'KeyY'].includes(e.code)) return;
  if (e.defaultPrevented || e.target === $('#titleEdit') || $('dialog[open]')) return;
  e.preventDefault();
  if (e.shiftKey || e.code === 'KeyY') $('#redo').click();
  else $('#undo').click();
});
$('#collapse').onclick = () => document.body.classList.add('closed');
$('#expand').onclick = () => document.body.classList.remove('closed');
$('#zoomIn').onclick = () => plot.zoom(1.4);
$('#zoomOut').onclick = () => plot.zoom(1 / 1.4);
$('#home').onclick = () => plot.home();
for (const key of Object.keys(plot.options)) {
  const input = $('#' + key);
  input.checked = plot.options[key];
  input.onchange = () => {
    plot.options[key] = input.checked;
    if (key === 'points') schedule();
    plot.paint();
  };
}
const edit = $('#titleEdit');
$('#rename').onclick = () => {
  $('#rename').hidden = true;
  edit.hidden = false;
  edit.value = model.title;
  edit.select();
};
edit.onblur = () => {
  $('#rename').hidden = false;
  edit.hidden = true;
  const title = edit.value.trim() || 'Без названия';
  if (model.title !== title) {
    remember();
    model.title = title;
    $('#title').textContent = title;
    document.title = title + ' — Temu Desmos';
    save();
  }
};
edit.onkeydown = e => {
  if (e.key === 'Escape') edit.value = model.title;
  if (e.key === 'Enter' || e.key === 'Escape') edit.blur();
};
$('#export').onclick = () => {
  plot.hover = null;
  plot.paint();
  const anchor = document.createElement('a');
  anchor.download = model.title + '.png';
  anchor.href = plot.canvas.toDataURL('image/png');
  anchor.click();
};

try { model = JSON.parse(localStorage.getItem(storageKey)); } catch { model = null; }
if (!model?.rows?.length)
  model = newDocument(['y = a * sin(x)', 'y = 0.4x^2 - 2', 'y = 0.5x + 2', ''], {a: {value: 2}});
renderAll();

for (const dialog of $$('dialog')) {
  dialog.onclick = event => {
    if (event.target === dialog || event.target.closest('.dialog-close')) dialog.close();
  };
}

initKeyboard(expressionInput, insertText);
initExamples(loadDocument);
initHelp(insertText);
