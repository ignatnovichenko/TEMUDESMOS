const examples = [
  {
    title: 'Амплитуда и частота', category: 'Функции',
    description: 'Параметр a меняет амплитуду, b задаёт частоту, а c сдвигает график вверх или вниз.',
    expressions: ['y = a*sin(b*x)+c'],
    parameters: {a: {value: 2}, c: {value: 0}},
  },
  {
    title: 'Парабола и прямая', category: 'Функции',
    description: 'При каких x парабола пересекает прямую?',
    expressions: ['y=x^2-2', 'y=x'],
  },
  {
    title: 'Между графиками', category: 'Функции',
    description: 'В общей части закраски выполняются оба неравенства. Пунктирная граница в неё не входит.',
    expressions: ['y>=x^2-3', 'y<2-x'],
  },
  {
    title: 'Асимптота', category: 'Функции',
    description: 'При x = a знаменатель равен нулю. Передвиньте a и проследите за разрывом.',
    expressions: ['y=1/(x-a)'],
  },
  {
    title: 'Эллипс', category: 'Функции',
    description: 'Поменяйте верхнюю границу t с 2*pi на pi. Останется верхняя половина эллипса.',
    expressions: ['(3*cos(t),2*sin(t))'],
  },
  {
    title: 'Фигура Лиссажу', category: 'Функции',
    description: 'Пока t меняется от 0 до 2π, точка делает три колебания по горизонтали и два по вертикали.',
    expressions: ['(3*sin(3*t),2*sin(2*t))'],
  },
  {
    title: 'Производная и экстремумы', category: 'Анализ',
    description: 'В точках максимума и минимума этой функции производная равна нулю.',
    expressions: ['f(x)=x^3-3*x', 'diff(f(x),x)'],
  },
  {
    title: 'Площадь под синусом', category: 'Анализ',
    description: 'Площадь под графиком от 0 до π равна 2.',
    expressions: ['f(x)=sin(x)', 'integral(f(x),0,pi)'],
  },
  {
    title: 'Распределение', category: 'Данные',
    description: 'Замените 6 на 9 и сравните, как изменились среднее и медиана.',
    expressions: ['L=[1,2,2,3,4,5,6]', 'mean(L)', 'median(L)', 'histogram(L,5)'],
  },
  {
    title: 'Линейная регрессия', category: 'Данные',
    description: 'Для этих точек получается прямая y = 0.6x + 1.5. Попробуйте изменить последнее значение Y.',
    expressions: ['X=[1,2,3,4]', 'Y=[2,3,3,4]', 'scatter(X,Y)'],
  },
];

export function initExamples(loadDocument) {
  const dialog = document.querySelector('#examplesDialog');
  const confirm = document.querySelector('#confirmDialog');
  const cards = dialog.querySelector('.cards');
  const chips = dialog.querySelectorAll('.chip');
  const template = document.querySelector('#exampleTemplate');

  function choose(item) {
    function open() {
      dialog.close();
      loadDocument(item.expressions, item.parameters, item.title);
    }

    const rows = document.querySelectorAll('#rows .source');
    if (![...rows].some(input => input.value.trim())) return open();

    document.querySelector('#confirmName').textContent = item.title;
    document.querySelector('#confirmOpen').onclick = () => {
      confirm.close();
      open();
    };
    confirm.showModal();
  }

  function showCategory(chip) {
    for (const button of chips) button.setAttribute('aria-pressed', button === chip);
    cards.replaceChildren();
    for (const item of examples) {
      if (chip !== chips[0] && item.category !== chip.textContent) continue;
      const card = template.content.firstElementChild.cloneNode(true);
      card.querySelector('.category').textContent = item.category;
      card.querySelector('h3').textContent = item.title;
      card.querySelector('.goal').textContent = item.description;
      const list = card.querySelector('ul');
      for (const formula of item.expressions) {
        const li = document.createElement('li');
        li.textContent = formula;
        list.append(li);
      }
      const button = card.querySelector('button');
      button.setAttribute('aria-label', 'Открыть пример «' + item.title + '»');
      button.onclick = () => choose(item);
      cards.append(card);
    }
  }

  for (const chip of chips) chip.onclick = () => showCategory(chip);
  showCategory(chips[0]);
  document.querySelector('#confirmCancel').onclick = () => confirm.close();
  document.querySelector('#examplesButton').onclick = () => dialog.showModal();
}
