# 08 · Сервер

Що стоїть на власному сервері, де лежить і як із ним поводитися. Чому саме
так — [ADR-0034](adr/0034-server-docker-layout.md) (розкладка) і
[ADR-0035](adr/0035-api-on-the-server.md) (API, HTTPS, доставка образу).

Сторінка — **опис стану**, а не план. Чого на сервері ще немає, позначено
`TO-BE`. Коли щось на сервері змінюється, ця сторінка й `infra/server/`
правляться в тій самій роботі (правило 9 в [AGENTS.md](../../AGENTS.md)).

**Секретів тут немає й не буде:** ні паролів, ні токенів, ні вмісту `.env`.
Їх власник тримає в менеджері паролів. IP сервера теж там; публічне ім'я
`api.bud-prostir.duckdns.org` є в `Caddyfile`, бо без нього HTTPS не працює.

## Стан (2026-12-23)

| Що | Стан |
|---|---|
| ОС | Ubuntu |
| Docker + Compose plugin | встановлено |
| Мережа `shared` | створено |
| Postgres у `/srv/postgres` | працює, `healthy` |
| Ролі й бази в Postgres | `garageos` створено, таблиць ще немає |
| `TZ: Europe/Kyiv` у Postgres | `TO-BE`: файл у репозиторії оновлено, на сервер ще не скопійовано |
| Caddy у `/srv/caddy` | `TO-BE` |
| `GarageOS.Api` + бот у `/srv/garageos-api` | `TO-BE`. Поки API працює лише локально |
| Окремий бот для локальної розробки | `TO-BE` |
| Міграції в серверній базі | `TO-BE` |
| Бекап за розкладом | `TO-BE` |

## Розкладка

Кожен сервіс має свою теку в `/srv/` зі своїм `compose.yml`. Тека
`infra/server/` у репозиторії — її **дзеркало** один до одного, без `.env`.

| На сервері | У репозиторії | Що це |
|---|---|---|
| `/srv/postgres/compose.yml` | [infra/server/postgres/compose.yml](../../infra/server/postgres/compose.yml) | Postgres 18 |
| `/srv/postgres/.env` (`chmod 600`) | [infra/server/postgres/.env.example](../../infra/server/postgres/.env.example) | пароль суперкористувача `postgres` |
| `/srv/caddy/compose.yml` | [infra/server/caddy/compose.yml](../../infra/server/caddy/compose.yml) | HTTPS-проксі, єдиний контейнер із публічними портами |
| `/srv/caddy/Caddyfile` | [infra/server/caddy/Caddyfile](../../infra/server/caddy/Caddyfile) | які імена куди ведуть |
| `/srv/garageos-api/compose.yml` | [infra/server/garageos-api/compose.yml](../../infra/server/garageos-api/compose.yml) | `GarageOS.Api` разом із ботом |
| `/srv/garageos-api/.env` (`chmod 600`) | [infra/server/garageos-api/.env.example](../../infra/server/garageos-api/.env.example) | рядок підключення, `Jwt__Key`, `Telegram__BotToken` |
| — (запускається на ПК) | [infra/server/garageos-api/deploy.ps1](../../infra/server/garageos-api/deploy.ps1) | збирає образ API й везе його на сервер |

Порядок правки: спершу файл у репозиторії, потім копія на сервер
(`scp` або вручну), потім `docker compose up -d` у його теці.

```mermaid
flowchart LR
    PC["ПК розробника<br>DBeaver / psql / deploy.ps1"]
    PHONE["Телефон<br>GarageOSMobile"]
    TG["Telegram Bot API"]
    subgraph srv["Сервер (Ubuntu + Docker)"]
        direction LR
        subgraph net["мережа shared"]
            CADDY["caddy<br>:80 :443"]
            API["garageos-api<br>API + бот"]
            PG[("postgres<br>postgres:18-alpine")]
            OTHER["сервіси інших<br>користувачів"]
        end
        VOL[("том pgdata")]
        PHOTOS[("том garageos-photos")]
        LO["127.0.0.1:5432"]
    end
    PHONE -- "HTTPS<br>api.bud-prostir.duckdns.org" --> CADDY
    CADDY -- "garageos-api:8080" --> API
    API -- "long polling" --> TG
    PC -- "SSH-тунель<br>localhost:5433 → 5432" --> LO
    PC -- "scp образу" --> API
    LO --> PG
    API -- "Host=postgres" --> PG
    OTHER -- "Host=postgres" --> PG
    PG --- VOL
    API --- PHOTOS
```

## Docker-об'єкти

| Тип | Ім'я | Хто створює | Примітка |
|---|---|---|---|
| мережа | `shared` | вручну, раз: `docker network create shared` | `external` у кожному compose; сервіси бачать базу як `postgres` |
| контейнер | `postgres` | `/srv/postgres` | `restart: unless-stopped` |
| том | `pgdata` | `/srv/postgres` | **усі дані Postgres**; ім'я зафіксоване й не залежить від теки |
| порт | `127.0.0.1:5432` | `/srv/postgres` | лише loopback. Docker обходить `ufw`, тож `0.0.0.0` відкрив би базу в інтернет |
| контейнер | `caddy` | `/srv/caddy` | **єдиний** із публічними портами: 80, 443 (TCP і UDP) |
| том | `caddy_data` | `/srv/caddy` | сертифікати Let's Encrypt; втрата = перевипуск, а він обмежений лімітами |
| контейнер | `garageos-api` | `/srv/garageos-api` | портів не публікує, доступний лише через Caddy |
| образ | `garageos-api:latest`, `:previous` | `deploy.ps1` | реєстру немає: образ приходить файлом; `:previous` — для відкату |
| том | `garageos-photos` | `/srv/garageos-api` | фото, `Storage__PhotosRoot=/data/photos`; **у дамп Postgres не входять** |

## Postgres: ролі й бази

Кожен застосунок і кожен користувач сервера отримує свою роль і свою базу.
Під суперкористувачем `postgres` застосунки не підключаються.

| Роль | База | Для кого | Стан |
|---|---|---|---|
| `postgres` | — | адміністрування | є |
| `garageos` | `garageos` | `GarageOS.Api` | є, `CONNECT` лише власнику; міграції ще не застосовано |

Створити роль і базу (паролі — з менеджера паролів, сюди не пишуться):

```bash
docker exec -it postgres psql -U postgres
```
```sql
CREATE USER garageos WITH PASSWORD '...';
CREATE DATABASE garageos OWNER garageos;
REVOKE CONNECT ON DATABASE garageos FROM PUBLIC;
GRANT CONNECT ON DATABASE garageos TO garageos;
```

Без `REVOKE` будь-яка роль може підключитися до будь-якої бази. Таблиць
вона не прочитає, але бачитиме базу й зможе в неї зайти. Суперкористувача
`postgres` це не обмежує: його пароль (`PG_PASSWORD`) відкриває всі бази.
Усередині контейнера (`docker exec ... psql`) образ пускає без пароля взагалі,
тож для когось із доступом до Docker база відкрита й так.

Нову роль чи базу дописати рядком у таблицю вище.

> Пароль `postgres` з `.env` застосовується **лише на порожньому томі**. Змінити
> його потім можна тільки через `ALTER USER postgres WITH PASSWORD '...'`.

## Доступ

**Хто в групі `docker`, той фактично root**: він може зайти в контейнер, прочитати
`.env`, скопіювати чи видалити том. Ролі Postgres розділяють бази між
користувачами від випадкових помилок, але від когось із доступом до Docker не
захищають. Інші користувачі сервера мають доступ до Docker, тож довіра до них
є частиною моделі безпеки.

**SSH з ПК власника** — за ключем `~/.ssh/id_ed25519` (з фразою, вона в
`ssh-agent`), сервер описаний у `~/.ssh/config` аліасом `garage`. Тому всі
команди з ПК пишуться як `ssh garage`. Вхід за паролем на сервері поки
ввімкнений (`TO-BE`: вимкнути).

**Підключення з ПК** — тільки через SSH-тунель, порт 5432 назовні закритий:

```powershell
ssh -N -L 5433:localhost:5432 garage
```

Після цього база доступна на ПК як `localhost:5433`. У DBeaver те саме можна
налаштувати на вкладці SSH з'єднання. Рядок підключення для локального API —
`Host=localhost;Port=5433;Database=garageos;Username=garageos;Password=...` у
user secrets ([05-cross-cutting.md](05-cross-cutting.md)).

**Підключення сервісу на сервері** — через мережу `shared`, `Host=postgres`,
порт 5432. Через `localhost` контейнер бази не бачить.

## GarageOS.Api

API й бот — один процес, один контейнер. Бот працює через long polling: він
сам ходить до Telegram, тож вхідного порту для нього не треба.

**Один токен бота — один процес.** Telegram віддає апдейти лише одному
`getUpdates`. Якщо локальний API запущений з тим самим токеном, що й
серверний, обидва отримують `409 Conflict`, і коди входу губляться. Тому для
розробки є окремий бот: його токен і нік лежать у user secrets на ПК
(`Telegram:BotToken`, `Telegram:BotUsername`), а серверний — у
`/srv/garageos-api/.env`.

**Випуск нової версії** — з ПК, з кореня репозиторію:

```powershell
powershell -ExecutionPolicy Bypass -File infra\server\garageos-api\deploy.ps1
```

Скрипт збирає образ, передає його файлом через `scp`, на сервері позначає
поточний як `:previous` і перезапускає контейнер. Міграції він **не**
застосовує. Якщо в релізі є нова міграція, її застосовують **до** випуску
через тунель:

```powershell
dotnet ef database update --project GarageOSWeb\GarageOS.DAL --startup-project GarageOSWeb\GarageOS.Api --connection "Host=localhost;Port=5433;Database=garageos;Username=garageos;Password=..."
```

**Відкат** на попередню версію (на сервері):

```bash
docker tag garageos-api:previous garageos-api:latest && cd /srv/garageos-api && docker compose up -d
```

**Мобільний застосунок** ходить на сервер, коли зібраний з
`EXPO_PUBLIC_API_URL=https://api.bud-prostir.duckdns.org`
([ADR-0008](adr/0008-mobile-http-transport.md)).

## Новий сервіс

1. Тека `infra/server/<сервіс>/` з `compose.yml` і, якщо треба, `.env.example`.
2. У compose: `networks: [shared]` і `shared: external: true`.
3. Роль і база в Postgres, рядок у таблицю ролей.
4. Якщо сервіс публічний — блок у `Caddyfile` з його ім'ям і
   `reverse_proxy <контейнер>:<порт>`. Власних портів сервіс не публікує.
5. Рядок у таблиці «Розкладка» й «Стан», на діаграмі — вузол.
6. Копія на сервер у `/srv/<сервіс>/`, далі `docker compose up -d`.

## Команди: що безпечно

Виконуються в теці сервісу.

| Команда | Що робить | Дані бази |
|---|---|---|
| `docker compose up -d` | запускає й перестворює лише змінені сервіси | цілі |
| `docker compose restart` | перезапускає сервіс | цілі |
| `docker compose pull && docker compose up -d` | оновлює образ | цілі |
| `docker compose down` | видаляє контейнери, томи лишає | цілі |
| `docker compose logs -f` | показує лог | — |
| `docker compose down -v` | видаляє **й томи** | **знищено** |
| `docker volume rm pgdata`, `docker volume prune`, `docker system prune --volumes` | прибирання | **знищено** |

Оновлення мажорної версії Postgres (18 → 19) **не** робиться заміною тегу
образу: новий сервер не прочитає старий том. Спершу `pg_dump`, потім новий
том і відновлення.

## Бекап

`TO-BE`: щоденний `pg_dump` за `cron`. Поки що вручну:

```bash
docker exec postgres pg_dump -U postgres garageos > ~/garageos-$(date +%F).sql
```

Фото в дамп не входять ([ADR-0026](adr/0026-vehicle-photo-storage.md)):
вони в томі `garageos-photos` і бекапляться окремо:

```bash
docker run --rm -v garageos-photos:/data:ro -v ~/:/backup alpine tar czf /backup/photos-$(date +%F).tgz -C /data .
```

## Журнал змін на сервері

Що зроблено на сервері руками, від нового до старого. Сюди потрапляє все, що
не видно з файлів у `infra/server/`: створені мережі, ролі, ручні міграції,
переїзди.

| Дата | Що |
|---|---|
| 2026-12-23 | Вхід за SSH-ключем з ПК власника, аліас `garage` |
| 2026-12-23 | Створено роль і базу `garageos`, `REVOKE CONNECT ... FROM PUBLIC` |
| 2026-12-23 | Користувача додано в групу `docker`. Створено мережу `shared`, запущено Postgres у `/srv/postgres` |
| 2026-12-23 | Встановлено Docker. Розкладку описано, Postgres ще не запущено |

→ Назад: [README атласу](README.md)
