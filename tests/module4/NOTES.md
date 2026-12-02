# Модуль 4. Avoiding common anti-patterns

🇬🇧 English version: [NOTES.en.md](NOTES.en.md)

> **Главная идея:** Playwright повторяет попытки **только внутри своих вызовов**. Вытащила значение наружу (`await locator.textContent()`) — сама отвечаешь за тайминг. Оставила внутри (`await expect(locator)...`) — отвечает Playwright.

## Три вида поломок

| Поломка        | Как выглядит                              | Откуда                                                              | Лекция                                   |
| -------------- | ----------------------------------------- | ------------------------------------------------------------------- | ---------------------------------------- |
| **False pass** | Зелёный тест ничего не проверил           | Пропущен `await`, `forEach(async)`                                  | Remember awaits                          |
| **Flaky**      | То красный, то зелёный без изменений кода | Чтение значения раньше времени, `waitForTimeout`, клик до hydration | Avoid bad waiting, Waiting for hydration |
| **Brittle**    | Падает после безобидной правки вёрстки    | `.btn-success`, `nth-child`, XPath по вложенности                   | Use better locators                      |

Каждый файл в папке содержит пары `BAD:` / `GOOD:`. `test.fail(...)` означает «ожидаемо падает»: так показывается антипаттерн, а прогон остаётся зелёным.

## 1. Remember awaits — `01_awaits.test.ts`

```ts
expect(locator).toHaveText('x'); // BAD: без await → "Test ended." (красный, но непонятный)
await expect(locator).toHaveText('x'); // GOOD

['MSFT', 'AAPL'].forEach(async (t) => {
    // BAD: FALSE GREEN
    await po.selectTicker(t);
    await expect(po.currentPrice()).toHaveText('0'); // заведомо неверно, но тест зелёный
});

for (const t of ['MSFT', 'AAPL']) {
    // GOOD
    await po.selectTicker(t);
    await expect(po.currentPrice()).toHaveText(/^\d+$/);
}
```

**Почему `forEach` даёт зелёный тест:** `forEach` не ждёт Promise из колбэка. Цикл заканчивается за ~0 мс, функция теста завершается, и Playwright выносит вердикт PASSED. Клики обрываются при закрытии страницы, а до `expect` дело не доходит. Аналогия: учитель раздал листы, ушёл и записал «все сдали».

**Эксперимент:** добавим после `forEach` `waitForTimeout(5000)` — тест станет **красным** (`Expected "0"`, `Received "359"`). Пауза дала брошенным колбэкам время выполниться. Вывод: такой баг «чинится» и «ломается» от посторонних изменений, поэтому выглядит как мистика или flaky.

**Находка из реального прогона: ломает соседей.** В HTML-отчёте упал _другой_ тест, `03_waiting › BAD: hardcoded waitForTimeout`, с чужим стеком:

```
Error: locator.click: Test ended.
    at forEach (.../module4/01_awaits.test.ts:35:29)   ← стек из другого файла
```

```
Worker #6:
  1. 01_awaits › forEach        → ✓ PASSED, но брошенный клик продолжает выполняться
  2. 03_waiting › waitForTimeout → клик падает уже сейчас, ошибка достаётся этому тесту → ✗
```

Сработало, потому что в конфиге стоят `slowMo: 1000` и `headless: false`: клик длится дольше, и его ошибка «долетает» до следующего теста. Воспроизводится не всегда, это зависит от того, как воркеры распределили тесты.

**Итог: у `forEach(async)` три лица:**

| #   | Эффект         | Как выглядит                                                            |
| --- | -------------- | ----------------------------------------------------------------------- |
| 1   | False pass     | Сам тест зелёный, ничего не проверил                                    |
| 2   | Мистика        | Пауза после него делает тест красным                                    |
| 3   | Ломает соседей | Невинный тест в другом файле падает с чужим стеком, неотличимо от flaky |

> Если тест упал, а в стеке чужой файл, ищи пропущенный `await` или `forEach(async)` в тесте, который выполнялся **перед** ним в том же воркере (номер воркера есть в отчёте: «Executed in Worker #N»).

Поэтому демо-тест переведён в `test.skip`. Чтобы посмотреть ложный зелёный, сними `.skip` и запусти файл отдельно: `npx playwright test tests/module4/01_awaits.test.ts -g forEach`.

**Инструменты** (колонка Biome проверена в этом проекте; typescript-eslint здесь не установлен):

| Что пропущено                       | Biome `noPlaywrightMissingAwait` (`npm run lint`) | `@typescript-eslint/no-floating-promises` |
| ----------------------------------- | ------------------------------------------------- | ----------------------------------------- |
| `await` перед `expect(...).toX()`   | ✅ ловит                                          | ✅ ловит                                  |
| `await` перед `page.goto` / `click` | ❌                                                | ✅ ловит                                  |
| `forEach(async ...)`                | ❌                                                | ✅ ловит (с `no-misused-promises`)        |

В `01_awaits.test.ts` намеренная ошибка помечена `// biome-ignore ... : intentional anti-pattern`, чтобы линтер не падал на демо.

## 2. Use better locators — `02_locators.test.ts`

| BAD (привязан к вёрстке)                                              | GOOD (то, что видит пользователь)                                             |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `#stock-list li:nth-child(1)` — сломается при смене порядка           | `getByTestId('stock-list').getByRole('listitem').filter({ hasText: 'MSFT' })` |
| `.btn-success` — сломается при смене цвета                            | `getByRole('button', { name: 'Buy', exact: true })`                           |
| `//div[@id="trade-panel"]/div[1]/input` — сломается от лишней обёртки | `getByLabel('Limit Price')`                                                   |

**Приоритет:** `getByRole` > `getByLabel` / `getByText` > `getByTestId` > CSS / XPath.

Оба теста сейчас зелёные: хрупкость проявляется только при изменениях.

## 3. Avoid bad waiting — `03_waiting.test.ts`

Приложение рисует баланс через 1.5 с после загрузки.

```ts
expect(await cash.textContent()).toBe('10000.00'); // BAD: снимок прямо сейчас → ''
expect(await page.getByText('10000.00').isVisible()).toBe(true); // BAD: isVisible не ждёт
await page.waitForTimeout(2000); // BAD: всегда 2 с, а на CI может не хватить

await expect(cash).toHaveText('10000.00'); // GOOD: повторяет до 5 с
await expect.poll(() => page.evaluate(() => sessionStorage.getItem('cash'))).toBe('10000.00'); // GOOD: повтор для НЕ-локаторов
```

| Не ждёт (снимок)         | Ждёт (retry)                    |
| ------------------------ | ------------------------------- |
| `locator.isVisible()`    | `expect(locator).toBeVisible()` |
| `locator.textContent()`  | `expect(locator).toHaveText()`  |
| `locator.count()`        | `expect(locator).toHaveCount()` |
| любое `expect(значение)` | `expect.poll(() => значение)`   |

## 4. Waiting for hydration — `04_hydration.test.ts`

**Hydration** — момент, когда JS вешает обработчики на HTML, который уже на экране. До этого кнопка видна и кликабельна для Playwright, но клик **теряется**.

Автоожидание не спасает: оно проверяет, что элемент _виден, включён и стабилен_, а не что он _работает_.

```ts
await po.goto();
await po.selectTicker('MSFT'); // BAD: клик до hydration, панель не откроется никогда

await expect(po.cashBalance()).not.toBeEmpty(); // GOOD #1: ждём сигнал «приложение готово»
await po.selectTicker('MSFT');

await expect(async () => {
    // GOOD #2: нет сигнала → повторяем действие + проверку
    await po.selectTicker('MSFT');
    await expect(po.currentPrice()).toBeVisible({ timeout: 500 });
}).toPass({ timeout: 5000 });
```

**Как это имитируется:** приложение на jQuery и инициализируется мгновенно. `src/helpers/slowHydration.ts` перехватывает `app.js` через `page.route` и оборачивает его в `setTimeout(..., 1500)`.

## 5 правил

1. `await` перед каждым вызовом Playwright.
2. Assert на локаторе, а не на прочитанном значении.
3. Никаких `waitForTimeout`.
4. Локаторы описывают то, что видит пользователь, а не устройство DOM.
5. Видимый ≠ готовый (hydration).

## Самопроверка

1. Почему `forEach(async …)` даёт зелёный тест?
2. Что изменится, если после `forEach` добавить `waitForTimeout(5000)`?
3. Разница между `isVisible()` и `toBeVisible()`?
4. Почему автоожидание не спасает от проблемы hydration?
5. Когда нужен `expect.poll`?
6. Тест упал, а в стеке ошибки чужой файл. Где искать причину?

<details><summary>Ответы</summary>

1. `forEach` не ждёт колбэки: тест заканчивается раньше, чем стартуют проверки.
2. Тест станет красным: пауза даст колбэкам выполниться внутри теста.
3. `isVisible()` — снимок «сейчас», `toBeVisible()` повторяет до таймаута.
4. Элемент уже видим и включён, но обработчиков ещё нет. Playwright проверяет состояние DOM, а не наличие обработчиков.
5. Когда проверяешь не локатор: значение из `sessionStorage`, ответ API, вычисление.
6. В тесте, который выполнялся перед ним в том же воркере: там брошенный Promise (нет `await`, `forEach(async)`).
</details>
