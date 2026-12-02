# Модуль 3. Extending Playwright with fixtures

🇬🇧 English version: [NOTES.en.md](NOTES.en.md)

> **Главная идея:** fixture — это «официант». Тест называет, что ему нужно (`async ({ stockPage })`), а fixture готовит это до теста и убирает после. Подготовка и очистка уходят из тестов в одно место.

## Лекции

| Лекция                             | Суть                                                                    | Где в коде                                             |
| ---------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------ |
| Creating your first custom fixture | `test.extend` + `use()`                                                 | `src/fixtures/base2.ts` → `stockPage`, `analyticsPage` |
| Overriding existing fixtures       | Fixture с именем встроенного (`page`) получает оригинал и дополняет его | `base.ts` → `page: async ({ page }, use)`              |
| Console monitoring                 | Ловим JS-ошибки страницы                                                | `page.on('pageerror', ...)`                            |
| HTTP monitoring                    | Ловим ответы со статусом ≥ 400                                          | `page.on('response', ...)` + `expect.soft`             |
| Configuring fixtures               | Включаем/выключаем поведение из конфига                                 | `failOnJSError: [true, { option: true }]`              |
| Creating own strict test function  | Отдельный `strictTest` с мониторингом; обычный `test` без него          | `base2.ts` → `strictTest`                              |
| More on fixtures                   | Обзор: scope, auto, box                                                 | —                                                      |

## Скелет, который нужно помнить наизусть

```ts
import { test as base, expect } from '@playwright/test';

type MyFixtures = { stockPage: StockTradingPage };

export const test = base.extend<MyFixtures>({
    stockPage: async ({ page }, use) => {
        // 1. закажи (зависимость)
        const stockPage = new StockTradingPage(page); // 2. приготовь
        await use(stockPage); // 3. подай: ТУТ выполняется тест
        // 4. убери: код после use = teardown
    },
});
export { expect };
```

**Мнемоника: «Закажи → приготовь → подай → убери».**

| Деталь                                       | Почему                                                                           |
| -------------------------------------------- | -------------------------------------------------------------------------------- |
| `test as base`                               | Наша версия займёт имя `test`, оригинал переименовываем, чтобы не было конфликта |
| `<MyFixtures>`                               | Тип нужен для подсказок и проверки `({ stockPage })` в тестах                    |
| `await use(x)`                               | Функция «замирает» на время теста. Без `await` или без `use` тест не запустится  |
| Тесты импортируют `test` из **своего** файла | Иначе fixtures не будет                                                          |

## Как fixtures себя ведут

- **Ленивые.** Создаётся только то, что тест назвал в параметрах. `({ analyticsPage })` → `stockPage` не создаётся.
- **Свежие для каждого теста** (scope `test` по умолчанию).
- **Вкладываются, как матрёшки.** `stockPage` зависит от `page`, поэтому порядок такой:

  ```
  page: before → stockPage: before → ТЕСТ → stockPage: after → page: after
  ```

  Teardown идёт в обратном порядке, как закрытие скобок `( [ тест ] )`.

## Переопределение `page` + мониторинг

```ts
page: async ({ page, failOnJSError }, use) => {
    const errors: Error[] = [];
    page.on('pageerror', (e) => errors.push(e));            // до теста: подписка

    page.on('response', (r) =>
        expect.soft(r.status(), `${r.status()} ${r.url()}`).toBeLessThan(400));

    await use(page);                                         // тест

    if (failOnJSError) expect(errors).toHaveLength(0);       // после теста: вердикт
},
```

| Событие                                | Что ловит                                                         |
| -------------------------------------- | ----------------------------------------------------------------- |
| `pageerror`                            | Необработанные исключения JS на странице (`throw new Error(...)`) |
| `console` (+ `msg.type() === 'error'`) | Вызовы `console.error(...)`. Это другое событие, не путать        |
| `response`                             | Каждый HTTP-ответ: удобно ловить 404/500                          |

`expect.soft` не останавливает тест, а собирает все ошибки и падает в конце. Для мониторинга это правильно: видны все проблемы сразу.

> В демо-приложении ошибки заложены специально: `non-existing.js` (404) и `throw new Error('something happened')`. Тесты с мониторингом **должны** на них краснеть, это и есть демонстрация.

## Опции из конфига

```ts
// fixture-файл
type ConfigOptions = { failOnJSError: boolean };
failOnJSError: [true, { option: true }],   // [значение по умолчанию, настройки]

// playwright.config.ts
export default defineConfig<ConfigOptions>({
    projects: [{ name: 'chromium', use: { failOnJSError: true } }],
});
```

Без `option: true` конфиг падает: `Fixture "failOnJSError" cannot be overridden in the configuration "use" section`. Мы ловили эту ошибку.

## Strict test: два «вкуса» test

```ts
export const test = base.extend<PageFixtures>({ ... });  // обычный
export const strictTest = test.extend({ page: ... });    // + мониторинг
```
Ты сама выбираешь, какому тесту нужна строгость: `test(...)` для функциональных проверок, `strictTest(...)` там, где важна «чистота» страницы.

## More on fixtures (кратко)

| Настройка             | Смысл                                                               |
| --------------------- | ------------------------------------------------------------------- |
| `{ scope: 'worker' }` | Один экземпляр на воркер, а не на тест (дорогие ресурсы: логин, БД) |
| `{ auto: true }`      | Fixture запускается для каждого теста, даже если его не назвали     |
| `box: true` / `title` | Как fixture выглядит в отчёте (скрыть шаги / дать имя)              |

## Самопроверка

1. Где в fixture выполняется тест?
2. Что выведется для теста `({ analyticsPage })`, если в `page` и `stockPage` стоят `console.log` до/после?
3. Чем `pageerror` отличается от `console`?
4. Зачем `{ option: true }`?

<details><summary>Ответы</summary>

1. Внутри `await use(...)`.
2. Только `page: before` / `page: after`: `analyticsPage` тоже зависит от `page`, а `stockPage` не заказан и не создаётся.
3. `pageerror` — необработанное исключение, `console` — любой вывод в консоль, включая `console.error`.
4. Чтобы значение можно было задать в `use` конфига или проекта.
</details>
