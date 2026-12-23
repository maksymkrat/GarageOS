# ADR-0038 · Swagger UI для API, на сервері — за прапорцем

**Статус:** Accepted · **Дата:** 2026-12-24

## Контекст

API вже генерував OpenAPI-документ (`Microsoft.AspNetCore.OpenApi`,
`/openapi/v1.json`), але лише в Development і без інтерфейсу. Щоб перевірити
ендпойнт, доводилося писати `curl` з токеном руками. Власник хоче
Swagger, у тому числі на сервері.

Джерелом істини про контракт лишається клієнт
([ADR-0002](0002-client-contract-source-of-truth.md)): Swagger — це
інструмент для перегляду й ручної перевірки, а не опис, з якого щось
генерується.

## Рішення

- **Інтерфейс — `Swashbuckle.AspNetCore.SwaggerUI`** на `/swagger`, поверх
  наявного документа `/openapi/v1.json`. Генератор Swashbuckle не
  підключається: документ і далі будує вбудований `AddOpenApi`.
- **Кнопка Authorize.** `BearerSecuritySchemeTransformer` оголошує в
  документі схему `Bearer`. Токен береться з відповіді `POST /auth/verify`.
- **Де ввімкнено:** локально (Development) — завжди. Поза Development — лише
  з `Swagger:Enabled=true`; на сервері це `Swagger__Enabled: "true"` у
  `infra/server/garageos-api/compose.yml`.

## Наслідки

- На сервері будь-хто бачить перелік шляхів і форм даних. Самі ендпойнти так
  само вимагають токен, тож Swagger показує API, але не відкриває доступу.
  Сховати його — означає поставити `"false"` у compose і випустити API.
- Запити зі Swagger на сервері — справжні: вони пишуть у робочу базу.
- `POST /auth/request-code` зі Swagger надсилає справжній код у Telegram.

## Альтернативи

- **Scalar** замість Swagger UI — сучасніший вигляд, але Swagger UI знайомий
  і не потребує окремої конфігурації авторизації.
- **Swashbuckle повністю** (генератор + UI) — дублював би вбудований
  `AddOpenApi`, який у .NET 10 і є рекомендованим генератором.
- **Лише в Development** — тоді на сервері ендпойнти перевіряються тільки
  через `curl`.
