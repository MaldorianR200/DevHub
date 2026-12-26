<div align="center">

# DevHub

**Станислав Зеленков · Fullstack-разработчик**

3D-визуализация в браузере, интерфейсы на Angular и серверная разработка на Java

[Открыть сайт](https://maldorianr200.github.io/DevHub/) · [Резюме в PDF](assets/Stanislav-Zelenkov.pdf) · [Проекты](#проекты) · [Telegram](https://t.me/Sstanislavsky)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/dark.jpg">
  <img src="docs/1440.png" width="100%" alt="Первый экран портфолио Станислава Зеленкова с интерактивной моделью кухни">
</picture>

[На телефоне](docs/390.png) · [Вся страница](docs/full.jpg) · [Гардеробная](docs/walkin.jpg)

</div>

## Проекты

В TPS я занимаюсь 3D-визуализацией на сайтах. В портфолио собрал пять проектов и две интерактивные сцены на Three.js и WebGL.

| Проект | Что можно сделать в приложении | Технологии |
| :--- | :--- | :--- |
| **Форма** | Расставить модули на плане кухни, открыть дверцы и ящики в 3D и получить смету | Angular, Three.js, Java, PostgreSQL |
| **3D-конфигураторы** · [Демо](https://sandi.test.sitenn.pro/admin/calculator) | Выбрать наполнение шкафа и получить спецификацию деталей и договор с чертежом | Angular, Three.js, NgRx, Spring Boot |
| **LessonKit** | Провести видеоурок с общей доской и проверить ответы учеников | Angular, TypeScript, Java, Spring Boot |
| **AtomWorld** · [Демо](https://maldorianr200.github.io/AtomWorld/) · [Код](https://github.com/MaldorianR200/AtomWorld) | Собрать атом гелия, пройти пять станций и распечатать диплом | JavaScript, Web Audio API, Vite |
| **Adaptive Rowing LMS** · [Демо](https://maldorianr200.github.io/AdaptiveRowingLMS/) · [Код](https://github.com/MaldorianR200/AdaptiveRowingLMS) | Изучить правила безопасности и пройти тест из пяти заданий в прототипе курса по адаптивной гребле | Angular, TypeScript, localStorage |

## Мебель в 3D

### Кухни

Для каждой планировки можно отдельно выбрать отделку фасадов и материал столешницы. В сцене можно открыть шкафчики, выдвинуть ящики и передвинуть чашу с фруктами.

| [Прямая кухня](docs/linear.jpg) | [Угловая кухня](docs/lshape.jpg) |
| :---: | :---: |
| ![Прямая кухня](docs/linear.jpg) | ![Угловая кухня](docs/lshape.jpg) |
| **[П-образная кухня](docs/ushape.jpg)** | **[Кухня с островом](docs/island.jpg)** |
| ![П-образная кухня](docs/ushape.jpg) | ![Кухня с островом](docs/island.jpg) |

### Шкафы

Можно выбрать планировку, изменить размеры и отделку, а затем посмотреть, как открываются дверцы и сколько места занимают ящики.

| [Прямой шкаф](docs/straight.jpg) | [Угловой шкаф](docs/corner.jpg) |
| :---: | :---: |
| ![Прямой шкаф](docs/straight.jpg) | ![Угловой шкаф](docs/corner.jpg) |
| **[Шкаф-купе](docs/sliding.jpg)** | **[Гардеробная](docs/walkin.jpg)** |
| ![Шкаф-купе](docs/sliding.jpg) | ![Гардеробная](docs/walkin.jpg) |

## Разработка

Для локального просмотра откройте [index.html](index.html) в браузере. После изменения JavaScript выполните `npm run build`. Команда `npm test` сама пересоберёт сайт перед запуском проверок в Chrome.

[Структура проекта и команды](docs/DEVELOPMENT.md) · [Описание интерфейса](docs/DESIGN.md)
