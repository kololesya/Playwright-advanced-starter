# Модуль 2. Implementing the POM pattern

🇬🇧 English version: [NOTES.en.md](NOTES.en.md)

> **Главная идея:** тест говорит, **ЧТО** проверяем («купить MSFT»), а Page Object знает, **КАК** это сделать (какие локаторы, в каком порядке кликать). Когда меняется вёрстка, правишь одно место, а не 30 тестов.

## Лекции

| Лекция                                  | Суть                                                                                                              |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| POM: One pattern, many variations       | POM — не один шаблон, а лестница уровней. Чем выше уровень, тем меньше деталей в тесте                            |
| Using AI to write scripts without POM   | AI без контекста генерирует «сырые» скрипты: локаторы копируются в каждый тест                                    |
| **Level 1: Encapsulating the locators** | Локаторы переезжают в класс страницы                                                                              |
| **Level 2: Encapsulating the actions**  | Последовательности действий становятся методами                                                                   |
| **Level 3: Encapsulating assertions**   | Проверки тоже в методах страницы, но аккуратно (см. ниже)                                                         |
| Using AI with POM                       | Если дать AI готовые Page Objects как контекст, сгенерированные тесты переиспользуют методы, а не плодят локаторы |
| Breaking up page classes                | Общие части (навигация) выносятся в компоненты                                                                    |
| Creating custom types                   | Данные теста описываются типом (`Order`)                                                                          |
| Creating a page factory                 | Один объект создаёт все страницы сразу                                                                            |

## Уровни POM на твоём коде

Было (`module1/sample.test.ts`): всё в тесте.

```ts
await page.getByTestId('stock-list').getByRole('listitem').filter({ hasText: 'MSFT' }).click();
```

**Level 1, локаторы** (`src/pages/StockTradingPage.ts`): тест всё ещё сам кликает, но не знает селекторов.

```ts
tickerItem(ticker: string): Locator {
    return this.page.getByTestId('stock-list').getByRole('listitem').filter({ hasText: ticker });
}
// тест:
await stockTradingPage.tickerItem('MSFT').click();
```

**Level 2, действия**: тест читается как сценарий.

```ts
async selectTicker(ticker: string) { await this.tickerItem(ticker).click(); }
async createOrder(order: Order) { /* fill price, fill qty, Buy/Sell */ }
// тест:
await stockTradingPage.selectTicker('MSFT');
await stockTradingPage.createOrder({ price: '100', quantity: '1', side: 'Buy' });
```

**Level 3, проверки**: метод вроде `expectInsufficientCash()`. Минус: проверка прячется из теста, и по тесту уже не видно, что он проверяет. Обычный компромисс: assertions оставлять в тестах, в PO выносить только повторяющиеся составные проверки.

> **Почему локаторы — методы, а не поля?** `tickerItem('MSFT')` принимает параметр. К тому же Locator ленивый: он ищет элемент в момент действия, так что метод ничего не «кэширует» и всегда актуален.

## Компоненты: разбивка страниц

`NavigationSection.ts` — навигация есть на обеих страницах, поэтому она отдельный класс, который страница _содержит_:

```ts
export class StockTradingPage {
    readonly navigation: NavigationSection;
    constructor(page: Page) {
        this.navigation = new NavigationSection(page);
    }
}
// тест:
await stockTradingPage.navigation.clickAnalyticsLink();
```
Это **композиция** («страница содержит меню»), а не наследование.

## Свои типы

`src/models/Order.ts`:

```ts
export interface Order {
    price: string;
    quantity: string;
    side: 'Buy' | 'Sell'; // union: опечатка 'buy' не скомпилируется
}
```
Вместо 4 параметров `createOrder(price, qty, side, ...)` передаётся один объект: читаемо и легко расширять.

## Page Factory

`src/pages/PageFactory.ts`:

```ts
export class PageFactory {
    readonly stockTradingPage: StockTradingPage;
    readonly analyticsPage: AnalyticsPage;
    constructor(page: Page) {
        /* new ... для каждой страницы */
    }
}
// тест:
const { stockTradingPage, analyticsPage } = new PageFactory(page);
```
Минус: строку `new PageFactory(page)` всё равно пишешь в каждом тесте. Модуль 3 (fixtures) убирает и её.

## Подводные камни

- `getCashBalance()` возвращает число — это снимок на момент вызова. `expect(await po.getCashBalance()).toBe(x)` не повторяет попытки. Если значение меняется асинхронно, лучше `await expect(po.cashBalance()).toHaveText(...)` (модуль 4).
- `getCurrentPrice()` бросает понятную ошибку, если цена пустая. Такая валидация внутри PO экономит время на разбор падений.

## Самопроверка

1. Чем Level 2 лучше Level 1? Что меняется в тесте?
2. Почему `NavigationSection` — отдельный класс, а не методы в каждой странице?
3. Какую проблему PageFactory не решает?

<details><summary>Ответы</summary>

1. Тест описывает намерение (`selectTicker`, `createOrder`), а не клики. Порядок действий хранится в одном месте.
2. Навигация общая для страниц: без компонента её локаторы дублировались бы в каждом классе.
3. Создание объектов всё ещё внутри каждого теста. Fixtures переносят его в инфраструктуру.
</details>
