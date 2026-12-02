# Модуль 5. Understanding authentication and secrets management

🇬🇧 English version: [NOTES.en.md](NOTES.en.md)

> ⚠️ **Черновик до просмотра.** Собран по названиям лекций и общей практике Playwright, видео я не видел. После просмотра сверь и поправь детали, особенно команды dotenvx.

> **Главная идея:** логин и пароль для тестов — это секреты. Они не должны лежать в коде, в git и в открытом виде на диске, который читает AI-ассистент.

## Лекции

| Лекция | Суть |
|---|---|
| Authentication complexities | Почему логин в тестах — отдельная проблема |
| Managing secrets with dotenv | Секреты в `.env`, а не в коде |
| Better secrets with dotenvx | `.env` зашифрован, и его можно коммитить |
| AI knows your secrets | AI-инструменты читают файлы проекта, включая `.env` |

## 1. Authentication complexities

Проблемы логина через UI в каждом тесте:
- **медленно:** +2–5 с на тест, на 500 тестах это десятки минут;
- **flaky:** форма логина — лишняя точка отказа во всех тестах;
- **MFA, CAPTCHA, SSO** — их нельзя (и не нужно) автоматизировать в каждом тесте.

Обычные решения (в курсе может быть часть из них):

| Подход | Идея |
|---|---|
| `storageState` | Залогиниться **один раз**, сохранить cookies/localStorage в файл, переиспользовать во всех тестах |
| Setup project | Отдельный «проект» в конфиге делает логин, остальные зависят от него через `dependencies` |
| Логин через API | Вместо UI отправить `request.post('/login')`: быстрее и стабильнее |
| Тестовые аккаунты | Отдельный пользователь на окружение или воркер, без MFA |

```ts
// playwright.config.ts (схема)
projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    { name: 'chromium', use: { storageState: 'playwright/.auth/user.json' }, dependencies: ['setup'] },
],
```

> Сохранённая сессия — тоже секрет. В твоём `.gitignore` уже есть `/playwright/.auth/`, поэтому путь выше выбран под него.

## 2. Managing secrets with dotenv

```bash
npm i -D dotenv
```

```env
# .env  ← НЕ коммитится
APP_USERNAME=test.user
APP_PASSWORD=s3cret
```

```ts
// playwright.config.ts
import 'dotenv/config';          // загружает .env в process.env

// в тесте
await page.getByLabel('Username').fill(process.env.APP_USERNAME!);
```

| Файл | В git? | Зачем |
|---|---|---|
| `.env` | ❌ (в `.gitignore`) | Реальные значения на твоей машине |
| `.env.example` | ✅ | Шаблон с пустыми значениями: что нужно заполнить |
| CI | — | Значения берутся из secrets пайплайна (GitHub Actions secrets и т.п.) |

**Минусы dotenv:** `.env` лежит на диске открытым текстом, а передавать его коллегам приходится вручную (мессенджер = утечка).

## 3. Better secrets with dotenvx

Идея: значения в `.env` **зашифрованы**, поэтому файл можно коммитить. Расшифровывает только тот, у кого есть приватный ключ.

Что сделано в этом проекте:

```bash
npm i -D @dotenvx/dotenvx
npx dotenvx encrypt                          # шифрует значения в .env (custody: выбрать «Local»)
```

```ts
// playwright.config.ts, первые строки
import '@dotenvx/dotenvx/config';            // читает .env и расшифровывает его ключом из .env.keys
// ...
baseURL: process.env.BASE_URL,
```

Строка в логе при каждом запуске: `⟐ injected env (4) from .env (03B BF3) via .env.keys`. Здесь 4 = `DOTENV_PUBLIC_KEY` + 3 переменные. Воркеры пишут `(0)`: переменные они уже унаследовали от главного процесса.

| Файл | В git? | Что внутри |
|---|---|---|
| `.env` | ✅ | `DOTENV_PUBLIC_KEY=...` + зашифрованные значения `encrypted:...` |
| `.env.example` | ✅ | Ключи без значений |
| `.env.keys` | ❌ **никогда** | `DOTENV_PRIVATE_KEY=...` — ключ для расшифровки |
| CI | — | Только один секрет: `DOTENV_PRIVATE_KEY` |

**Два ключа:** публичным может *зашифровать* кто угодно, а *расшифровать* можно только приватным. Поэтому `.env` с шифром безопасно коммитить, а секретом остаётся один файл `.env.keys`.

**Грабли, на которые мы наступили:** `npx dotenvx`, запущенный не из папки проекта, пытается скачать из npm пакет с именем `dotenvx` (404). `npx` скачивает и запускает незнакомые пакеты: это риск typosquatting. Запускай из корня проекта или используй `npx --no-install dotenvx ...`.

Несколько окружений: `.env.staging` + ключ `DOTENV_PRIVATE_KEY_STAGING`.

## 4. AI knows your secrets

AI-ассистенты (Claude Code, Copilot, Cursor) читают файлы проекта, чтобы понимать контекст. Открытый `.env` может попасть в запрос к провайдеру AI.

Защита:
- **dotenvx:** на диске только шифр, читать нечего;
- **запрет чтения для агента:** в Claude Code правило `permissions.deny` с `Read(./.env*)` в `.claude/settings.json`;
- **не вставлять секреты в чат** и не просить AI «подставить пароль»;
- если секрет утёк, **ротировать** (сменить), а не просто удалить файл.

## Самопроверка (после просмотра)

1. Почему логин через UI в каждом тесте — плохая идея? Назови 2 причины.
2. Что из этого коммитится: `.env` (dotenv), `.env.example`, `.env` (dotenvx), `.env.keys`?
3. Какой один секрет нужен CI при использовании dotenvx?
4. Секрет попал в git. Достаточно ли удалить файл новым коммитом?

<details><summary>Ответы</summary>

1. Медленно (секунды × сотни тестов) и flaky (лишняя точка отказа). Плюс MFA/CAPTCHA.
2. `.env.example` и `.env` от dotenvx (зашифрованный). Открытый `.env` и `.env.keys` — никогда.
3. `DOTENV_PRIVATE_KEY`.
4. Нет: он остаётся в истории git. Секрет нужно ротировать.
</details>
