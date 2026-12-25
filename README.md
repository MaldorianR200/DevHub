<div align="center">

# DevHub

**Станислав Зеленков · Fullstack-разработчик**

3D-визуализация в браузере, интерфейсы на Angular и серверная разработка на Java

[Открыть сайт](https://maldorianr200.github.io/DevHub/) · [Резюме в PDF](assets/Stanislav-Zelenkov.pdf) · [Проекты](#проекты) · [Запуск](#запуск) · [Дизайн](DESIGN.md) · [Telegram](https://t.me/Sstanislavsky)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/dark.jpg">
  <img src="docs/1440.png" width="100%" alt="Первый экран портфолио Станислава Зеленкова с интерактивной моделью кухни">
</picture>

[На телефоне](docs/390.png) · [Вся страница](docs/full.jpg) · [Шкаф в 3D](docs/rotated.jpg)

</div>

## Проекты

В TPS я занимаюсь 3D-визуализацией на сайтах. В портфолио можно рассмотреть кухню и шкаф с разных ракурсов. Для этих сцен я использовал Three.js и WebGL. Сначала браузер показывает готовое изображение и загружает 3D-модуль при первом взаимодействии. Если WebGL недоступен, обе модели можно посмотреть на изображениях.

| Проект | Что можно сделать в приложении | Технологии |
| :--- | :--- | :--- |
| **Форма** | Расставить модули на плане кухни, открыть дверцы и ящики в 3D и получить смету | Angular, Three.js, Java, PostgreSQL |
| **САНДИ** | Выбрать наполнение шкафа и получить спецификацию деталей и договор с чертежом | Angular, Three.js, NgRx, Spring Boot |
| **LessonKit** | Провести видеоурок с общей доской и проверить ответы учеников | Angular, TypeScript, Java, Spring Boot |
| **AtomWorld** · [Демо](https://maldorianr200.github.io/AtomWorld/) · [Код](https://github.com/MaldorianR200/AtomWorld) | Собрать атом гелия, пройти пять станций и распечатать диплом | JavaScript, Web Audio API, Vite |
| **Adaptive Rowing LMS** · [Демо](https://maldorianr200.github.io/AdaptiveRowingLMS/) · [Код](https://github.com/MaldorianR200/AdaptiveRowingLMS) | Изучить правила безопасности и пройти тест из пяти заданий в прототипе курса по адаптивной гребле | Angular, TypeScript, localStorage |

## Запуск

Скачайте репозиторий и откройте `index.html` в браузере. Шрифты, изображения, PDF и 3D-модуль уже лежат в `assets/`. Сайт работает с диска. Для перехода на внешние сайты нужен интернет.

Чтобы повернуть модель, потяните её мышью или пальцем. С клавиатуры выберите сцену клавишей **Tab** и меняйте ракурс стрелками. **Home** вернёт исходный вид, **Esc** закроет развёрнутую сцену.

## Разработка

После каждого обновления `main` [GitHub Actions](https://github.com/MaldorianR200/DevHub/actions/workflows/pages.yml) собирает сайт и публикует содержимое `dist/` на GitHub Pages.

Для сборки нужен Node.js с npm. Для тестов и экспорта резюме установите Google Chrome.

```sh
npm ci
npm run resume
npm run build
npm test
```

| Команда | Результат |
| --- | --- |
| `npm run resume` | Chrome печатает страницу со стилями из `print.css` в одностраничный PDF. |
| `npm run build` | esbuild собирает модуль Three.js. Скрипт копирует сайт в `dist/` для статического хостинга. |
| `npm test` | Playwright проверяет вёрстку, меню, фильтры, карточки, тему, печать и 3D-сцены с WebGL и без него. Скриншоты остаются в `checks/`. |

<details>
<summary>Как обновить содержимое</summary>

- В `index.html` находятся биография, навыки, опыт, образование и контакты. Описания проектов лежат в массиве `projects` в `app.js`. После правок обновите PDF перед сборкой сайта.
- Перед публикацией проверьте, актуальны ли сведения о работе, образовании и контактах и открываются ли внешние ссылки.
- За вёрстку и темы отвечает `style.css`. Геометрия и материалы моделей заданы в `src/models.js`, камера и освещение в `src/viewer.js`.
- После изменения сцен выполните `npm run build`, затем `node checks/poster.cjs 72`. Повторите сборку, чтобы новые изображения попали в `dist/`.
- Команда `node checks/projects.cjs` обновляет скриншоты трёх веб-приложений из локальных сборок в соседних папках `EdTech`, `AtomWorld` и `AdaptiveRowingLMS`. Для запуска портфолио эти папки не нужны.

</details>
