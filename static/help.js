const sections = [
  {
    title: 'Ввод и операции',
    items: [
      {title: 'Умножение и деление', text: 'Умножайте через * и делите через /. Знак умножения можно пропускать в 2x, 3sin(x) и 2(x+1).', formula: '2*x + 1/2, 2x', insert: '2*x + 1/2'},
      {title: 'Степень', text: 'Степень записывается через ^. Скобки позволяют возвести в степень всю сумму.', formula: 'x^2, (x+1)^3', insert: 'x^2'},
      {title: 'Константы π и e', text: 'Для числа π подойдёт и запись pi. Буква e обозначает основание натурального логарифма.', formula: 'pi, e', insert: 'pi'},
      {title: 'Десятичная точка', text: 'Для дробной части используйте точку. Запятые разделяют аргументы функций и числа в списке.', formula: '0.5*x'},
      {title: 'Радианы', text: 'Калькулятор считает углы в радианах. Например, sin(pi/2) = 1.'},
      {title: 'Модуль', text: 'abs возвращает расстояние от числа до нуля.', insert: 'y = abs(x)'},
      {title: 'Неравенства', text: 'Знаки < и > дают пунктирную границу, <= и >= включают границу в закрашенную область.', insert: 'y <= x^2 - 1'},
    ],
  },
  {
    title: 'Элементарные функции',
    items: [
      {title: 'Логарифмы', text: 'Для натурального логарифма используйте ln(x), для десятичного — log(x). Для другого основания укажите его после запятой.', formula: 'ln(x), log(x), log(x, 2)', insert: 'log(x, 2)'},
      {title: 'Корень', text: 'Квадратный корень sqrt(x) определён при x ≥ 0.', insert: 'y = sqrt(x)'},
      {title: 'Обратный синус', text: 'Для x от −1 до 1 функция arcsin возвращает угол от −π/2 до π/2.', insert: 'y = arcsin(x)'},
      {title: 'Тригонометрия', text: 'Можно использовать sin, cos, tan, cot, arcsin, arccos и arctan.', insert: 'y = tan(x)'},
      {title: 'Гиперболические функции и экспонента', text: 'Для гиперболических функций есть sinh, cosh и tanh. Запись exp(x) означает e^x.', insert: 'y = exp(-x^2)'},
      {title: 'Именованные функции', text: 'Задайте f(x), g(x) или h(x) в отдельной строке. Затем её можно вызвать в другой формуле, например diff(f(x), x).', insert: 'f(x) = x^2 - 1'},
    ],
  },
  {
    title: 'Вид и редактирование',
    items: [
      {title: 'Масштаб и перемещение', text: 'Перетащите график мышью или пальцем. Масштаб меняется колёсиком мыши или двумя пальцами.'},
      {title: 'Home и клавиши', text: 'Нажмите на график. Стрелки сдвигают плоскость, + и − меняют масштаб. Home и кнопка с домиком возвращают исходный вид.'},
      {title: 'Пересечения и координаты', text: 'Серые точки отмечают пересечения графиков друг с другом и с осями. Наведите курсор на кривую, чтобы увидеть координаты.'},
      {title: 'Видимость', text: 'Цветной кружок скрывает и показывает график. Крестик удаляет строку.'},
      {title: 'Enter и новая строка', text: 'Enter переходит на следующую строку или добавляет новую в конце. Backspace удаляет пустую строку после первой.'},
      {title: 'Отмена и повтор', text: 'Ctrl+Z отменяет последнее изменение. Ctrl+Shift+Z или Ctrl+Y возвращает его.'},
      {title: 'Сохранение', text: 'Формулы сохраняются в этом браузере. Чтобы скачать график в PNG, нажмите на стрелку вниз.'},
    ],
  },
  {
    title: 'Параметры и кривые',
    items: [
      {title: 'Ползунки', text: 'Введите формулу с параметрами a, b или c. Под ней появятся ползунки. Можно взять любую строчную латинскую букву, кроме x, y, t и e.', insert: 'y = a*sin(b*x) + c'},
      {title: 'Границы и шаг', text: 'Справа от значения параметра можно настроить минимум, максимум и шаг. Для точного значения введите число вручную.'},
      {title: 'Play и Pause', text: 'Нажмите ▶ для запуска анимации. При повторном нажатии ползунок остановится.'},
      {title: 'Параметрическая кривая', text: 'Введите координаты x и y как функции от t. Границы t задаются под формулой, например от 0 до 2*pi.', insert: '(cos(t), sin(t))'},
    ],
  },
  {
    title: 'Производная и интеграл',
    items: [
      {title: 'Производная', text: 'diff строит график производной по x. В формуле можно использовать diff дважды.', insert: 'diff(x^3, x)'},
      {title: 'Определённый интеграл', text: 'После функции укажите нижний и верхний пределы. Участки ниже оси x дают отрицательный вклад. Заливку можно отключить.', insert: 'integral(sin(x), 0, pi)'},
      {title: 'Ограничения интеграла', text: 'Нужны конечные пределы и отрезок без полюсов. Например, у 1/x на отрезке от −1 до 1 есть разрыв в нуле.'},
    ],
  },
  {
    title: 'Списки и регрессия',
    items: [
      {title: 'Имена списков', text: 'Имя списка состоит из одной заглавной латинской буквы. Числа в квадратных скобках разделяйте запятыми.', insert: 'L = [1, 2, 2, 4, 7, 9]'},
      {title: 'Статистики', text: 'mean и median вычисляют среднее и медиану. var и stdev считают дисперсию и стандартное отклонение по всей совокупности. min и max дают крайние значения.', formula: 'mean(L), stdev(L)', insert: 'mean(L)'},
      {title: 'Гистограмма', text: 'Второй аргумент задаёт число интервалов от 1 до 200. Если его опустить, калькулятор выберет число интервалов сам.', insert: 'histogram(L, 5)'},
      {title: 'Регрессия', text: 'В списках X и Y должно быть поровну чисел. Каждая пара задаёт точку. R² показывает, какую долю разброса Y объясняет прямая.', insert: 'scatter(X, Y)'},
    ],
  },
];

const normalize = text => text.toLowerCase().replaceAll('ё', 'е');

export function initHelp(insertText) {
  const dialog = document.querySelector('#helpDialog');
  const search = document.querySelector('#helpSearch');
  const list = dialog.querySelector('.help-list');
  const empty = dialog.querySelector('.help-empty');
  const sectionTemplate = document.querySelector('#helpSection');
  const itemTemplate = document.querySelector('#helpItem');

  function makeItem(item) {
    const row = itemTemplate.content.firstElementChild.cloneNode(true);
    row.querySelector('h4').textContent = item.title;
    const p = row.querySelector('p');
    p.textContent = item.text;
    if (item.formula || item.insert) {
      const code = document.createElement('code');
      code.textContent = item.formula || item.insert;
      p.append(' ', code);
    }

    const button = row.querySelector('button');
    if (item.insert) {
      button.setAttribute('aria-label', 'Вставить ' + item.insert);
      button.onclick = () => {
        dialog.close();
        insertText(item.insert);
      };
    } else {
      button.remove();
    }
    return row;
  }

  function render() {
    const query = normalize(search.value.trim());
    list.replaceChildren();
    for (const section of sections) {
      const group = sectionTemplate.content.firstElementChild.cloneNode(true);
      group.querySelector('summary').textContent = section.title;
      const items = group.querySelector('.help-items');
      for (const item of section.items) {
        const text = [section.title, item.title, item.text, item.formula, item.insert].join(' ');
        if (normalize(text).includes(query)) items.append(makeItem(item));
      }
      if (items.childElementCount) list.append(group);
    }
    empty.hidden = list.childElementCount > 0;
  }

  search.oninput = render;
  empty.querySelector('button').onclick = () => {
    search.value = '';
    render();
    search.focus();
  };
  document.querySelector('#helpButton').onclick = () => {
    search.value = '';
    render();
    dialog.showModal();
  };
}
