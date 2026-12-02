# Модуль 1. Why learn advanced Playwright?

🇬🇧 English version: [NOTES.en.md](NOTES.en.md)

> **Главная идея:** базовый Playwright учит _писать_ тесты. Продвинутый уровень учит делать так, чтобы 500 тестов можно было поддерживать: без дублей, без flaky, без утечек секретов.

## Лекции

| Лекция                         | Суть                                                                                                                                                     |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Introduction                   | Курс не про новые команды, а про организацию кода и надёжность                                                                                           |
| Project overview and setup     | Демо-приложение (Express на `:3000`) + конфиг, который сам его поднимает                                                                                 |
| Advanced features vs. patterns | **Features** — возможности Playwright (fixtures, `page.route`, `storageState`). **Patterns** — как организовать свой код (POM, factory, типы). Нужны оба |
| Course overview                | Дальше: POM → fixtures → антипаттерны → секреты → структура проекта                                                                                      |

## Конфиг проекта: что за что отвечает

`playwright.config.ts`:

```ts
testDir: './tests',                        // где искать *.test.ts / *.spec.ts
fullyParallel: true,                       // тесты внутри файла тоже параллельно
workers: process.env.CI ? 1 : '50%',       // на CI 1 поток, локально половина ядер
use: {
  baseURL: process.env.BASE_URL,           // из .env (модуль 5); page.goto('index.html') → <baseURL>/index.html
  actionTimeout: 5000,                     // сколько ждать click/fill
  headless: false,                         // браузер виден (удобно учиться, на CI = true)
  launchOptions: { slowMo: 1000 },         // пауза 1 с между действиями, только для наблюдения
},
webServer: {
  command: 'npm run start',                // Playwright сам запускает приложение
  url: 'http://localhost:3000/',           // и ждёт, пока URL ответит
  reuseExistingServer: !process.env.CI,    // локально использует уже запущенный сервер
},
```

> `slowMo: 1000` и `headless: false` нужны для обучения. В реальном проекте их выключают, иначе прогон в разы медленнее.

## Базовые знания (prerequisites), которые курс считает известными

Файл: `prerequisites.test.ts`

| Тема                                      | Пример                                                                    |
| ----------------------------------------- | ------------------------------------------------------------------------- |
| Browser context = изолированный «профиль» | `await browser.newContext({ locale: 'es-ES', javaScriptEnabled: false })` |
| Локаторы, по приоритету                   | `getByRole` → `getByLabel` / `getByText` → `getByTestId` → CSS/XPath      |
| Действия                                  | `fill`, `click`, загрузка/скачивание файлов, диалоги                      |
| API без браузера                          | fixture `request`: `await request.get(url)`                               |
| Web-first assertions                      | `await expect(locator).toBeVisible()`, `toBeInViewport()`                 |

## Связь с модулем 4

В `prerequisites.test.ts` есть строка `const ctx = browser.newContext({...})` **без `await`**. В `ctx` лежит Promise, а не контекст. TypeScript ругается только на то, что `ctx` не используется, и пропущенный `await` не видит. Это ровно антипаттерн из лекции «Remember awaits».

В `sample.test.ts`: `Number(await page.getByTestId('cash').textContent())` читает значение один раз («снимок»). Пока работает, потому что приложение обновляет баланс синхронно. Подробнее в модуле 4, «Avoid bad waiting».

## Самопроверка

1. Что даёт `baseURL` и как тогда выглядит `page.goto`?
2. Зачем `reuseExistingServer: !process.env.CI`?
3. Чем feature отличается от pattern? Приведи по одному примеру.

<details><summary>Ответы</summary>

1. Базовый адрес: можно писать относительный путь `page.goto('index.html')` и легко переключать окружения.
2. Локально не поднимать второй сервер, если он уже запущен (иначе порт занят). На CI всегда стартовать чистый.
3. Feature — встроенная возможность инструмента (fixtures, `page.route`). Pattern — способ организовать свой код (POM, page factory).
</details>
