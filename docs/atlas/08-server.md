# 08 · Сервер

Що стоїть на власному сервері, де лежить і як із ним поводитися. Чому саме
так — [ADR-0034](adr/0034-server-docker-layout.md) (розкладка),
[ADR-0035](adr/0035-api-on-the-server.md) (API, HTTPS) і
[ADR-0036](adr/0036-deploy-from-github-actions.md) (випуск кнопкою з GitHub),
[ADR-0037](adr/0037-bot-in-its-own-process.md) (бот окремим процесом) і
[ADR-0038](adr/0038-swagger-ui.md) (Swagger) і
[ADR-0040](adr/0040-host-nginx-instead-of-caddy.md) (HTTPS через nginx сервера).

Сторінка — **опис стану**, а не план. Чого на сервері ще немає, позначено
`TO-BE`. Коли щось на сервері змінюється, ця сторінка й `infra/server/`
правляться в тій самій роботі (правило 9 в [AGENTS.md](../../AGENTS.md)).

**Секретів тут немає й не буде:** ні паролів, ні токенів, ні вмісту `.env`.
Їх власник тримає в менеджері паролів. IP сервера теж там; публічне ім'я
`garageos.duckdns.org` є в конфігу nginx, бо без нього HTTPS не працює. Ім'я
зареєстроване в DuckDNS окремо від інших проєктів на сервері; переїзд сервера —
це зміна IP у DuckDNS, а не нова збірка застосунку.

## Стан (2026-12-25)

| Що | Стан |
|---|---|
| ОС | Ubuntu |
| Docker + Compose plugin | встановлено |
| Мережа `shared` | створено |
| Postgres у `/srv/postgres` | працює, `healthy` |
| Ролі й бази в Postgres | `garageos` створено, схема накочена |
| `TZ: Europe/Kyiv` у Postgres | `TO-BE`: файл у репозиторії оновлено, на сервер ще не скопійовано |
| nginx (у Ubuntu, не в Docker) | працює, тримає 80/443; сайт `budcalc` — інший проєкт, не чіпати |
| Сертифікат certbot для `garageos.duckdns.org` | видано |
| Сайт nginx `garageos` | увімкнено |
| `GarageOS.Api` у `/srv/garageos-api` | працює |
| `GarageOS.BotHost` у `/srv/garageos-bot` | працює |
| Окремий бот для локальної розробки | `@krat1_bot`, у user secrets на ПК |
| Міграції в серверній базі | накочено 13, до `20261225174316_ClientsBelongToMaster` |
| Секрети в GitHub (середовище `garageos`) | внесено |
| Workflow `Deploy` на `main` | працює, запускається вручну |
| Бекап за розкладом | `TO-BE` |

## Розкладка

Кожен сервіс має свою теку в `/srv/` зі своїм `compose.yml`. Тека
`infra/server/` у репозиторії — її **дзеркало** один до одного, без `.env`.

| На сервері | У репозиторії | Що це |
|---|---|---|
| `/srv/postgres/compose.yml` | [infra/server/postgres/compose.yml](../../infra/server/postgres/compose.yml) | Postgres 18 |
| `/srv/postgres/.env` (`chmod 600`) | [infra/server/postgres/.env.example](../../infra/server/postgres/.env.example) | пароль суперкористувача `postgres` |
| `/etc/nginx/sites-available/garageos` | [infra/server/nginx/garageos](../../infra/server/nginx/garageos) | сайт `garageos.duckdns.org`: HTTPS, проксі на `127.0.0.1:5101`; увімкнений симлінком у `sites-enabled` |
| `/srv/garageos-api/compose.yml` | [infra/server/garageos-api/compose.yml](../../infra/server/garageos-api/compose.yml) | `GarageOS.Api`; **копіює workflow** |
| `/srv/garageos-api/.env` (`600`) | [infra/server/garageos-api/.env.example](../../infra/server/garageos-api/.env.example) | рядок підключення, `Jwt__Key`, `Telegram__BotToken`; **пише workflow** із секретів GitHub, руками не правиться |
| `/srv/garageos-bot/compose.yml` | [infra/server/garageos-bot/compose.yml](../../infra/server/garageos-bot/compose.yml) | `GarageOS.BotHost`; **копіює workflow** |
| `/srv/garageos-bot/.env` (`600`) | [infra/server/garageos-bot/.env.example](../../infra/server/garageos-bot/.env.example) | рядок підключення, `Telegram__BotToken`; **пише workflow** |
| — (GitHub Actions) | [.github/workflows/deploy.yml](../../.github/workflows/deploy.yml) | збирає образи, везе на сервер, перезапускає API та/або бота; **міграцій не застосовує** |

Порядок правки: спершу файл у репозиторії, потім копія на сервер
(`scp` або вручну), потім `docker compose up -d` у його теці. Файли
`garageos-api` і `garageos-bot` копіює сам workflow випуску, але теки
`/srv/garageos-api` і `/srv/garageos-bot` створюються раз вручну (`/srv`
належить root).

```mermaid
flowchart LR
    PC["ПК розробника<br>DBeaver / psql"]
    PHONE["Телефон<br>GarageOSMobile"]
    TG["Telegram Bot API"]
    subgraph srv["Сервер (Ubuntu + Docker)"]
        direction LR
        subgraph net["мережа shared"]
            API["garageos-api<br>API, надсилає коди"]
            BOT["garageos-bot<br>long polling"]
            PG[("postgres<br>postgres:18-alpine")]
            OTHER["сервіси інших<br>користувачів"]
        end
        NGINX["nginx (хост)<br>:80 :443<br>+ сайт budcalc"]
        APIPORT["127.0.0.1:5101"]
        VOL[("том pgdata")]
        PHOTOS[("том garageos-photos")]
        LO["127.0.0.1:5432"]
    end
    PHONE -- "HTTPS<br>garageos.duckdns.org" --> NGINX
    NGINX --> APIPORT
    APIPORT -- ":8080" --> API
    API -- "sendMessage" --> TG
    BOT -- "getUpdates" --> TG
    BOT -- "Host=postgres" --> PG
    PC -- "SSH-тунель<br>localhost:5433 → 5432" --> LO
    GH["GitHub Actions<br>Deploy"] -- "SSH: образи, .env" --> API
    GH -- "SSH" --> BOT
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
| контейнер | `garageos-api` | `/srv/garageos-api` | порт `127.0.0.1:5101 → 8080`, лише для nginx на тому ж сервері |
| порт | `127.0.0.1:5101` | `/srv/garageos-api` | лише loopback; `0.0.0.0` відкрив би API в інтернет по HTTP |
| образ | `garageos-api:latest`, `:previous` | workflow `Deploy` | реєстру немає: образ приходить через `docker load`; `:previous` — для відкату |
| контейнер | `garageos-bot` | `/srv/garageos-bot` | портів немає зовсім: лише вихідні запити до Telegram |
| образ | `garageos-bot:latest`, `:previous` | workflow `Deploy` | так само, як образ API |
| том | `garageos-photos` | `/srv/garageos-api` | фото, `Storage__PhotosRoot=/data/photos`; **у дамп Postgres не входять** |

## Postgres: ролі й бази

Кожен застосунок і кожен користувач сервера отримує свою роль і свою базу.
Під суперкористувачем `postgres` застосунки не підключаються.

| Роль | База | Для кого | Стан |
|---|---|---|---|
| `postgres` | — | адміністрування | є |
| `garageos` | `garageos` | `GarageOS.Api`, `GarageOS.BotHost` | є, `CONNECT` лише власнику; власник таблиць |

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

## GarageOS.Api і бот

Два процеси, два контейнери ([ADR-0037](adr/0037-bot-in-its-own-process.md)):

- **`garageos-api`** обслуговує застосунок і **надсилає** коди входу в
  Telegram. Swagger UI — `https://garageos.duckdns.org/swagger`, вимикається
  `Swagger__Enabled: "false"` у compose ([ADR-0038](adr/0038-swagger-ui.md)).
- **`garageos-bot`** **слухає** апдейти (`/start`, «Поділитися номером») через
  long polling. Портів не має: він сам ходить до Telegram.

Поки бот лежить, уже активовані люди входять як і раніше, бо коди надсилає API.
Не працюють лише нові `/start`.

**Один токен бота — один процес, що слухає.** Telegram віддає апдейти лише
одному `getUpdates`. Якщо бот запущений локально з тим самим токеном, що й
серверний, обидва отримують `409 Conflict`, і апдейти губляться. Тому для
розробки є окремий бот `@krat1_bot`: його токен і нік лежать у user secrets на
ПК (`Telegram:BotToken`, `Telegram:BotUsername`). Серверний `@garage_0S_bot`
має токен у секреті GitHub `TELEGRAM_BOT_TOKEN`.

**Міграції — лише руками, до випуску.** Workflow схему бази не чіпає. Нова
міграція накочується з ПК через SSH-тунель, а вже потім випускається код, якому
вона потрібна:

```powershell
ssh -N -L 5433:localhost:5432 garage
```
```powershell
cd GarageOSWeb
dotnet ef database update --project GarageOS.DAL --startup-project GarageOS.Api --connection "Host=localhost;Port=5433;Database=garageos;Username=garageos;Password=..."
```

Що саме застосовано, видно в таблиці `"__EFMigrationsHistory"`. Накочену
міграцію варто записати в журнал унизу сторінки.

**Випуск нової версії** — лише вручну: GitHub → Actions → **Deploy** →
**Run workflow** з гілки `main`, ціль `all`, `api` або `bot`. Workflow збирає
образи, копіює `compose.yml`, переписує `.env` із секретів і перезапускає
контейнери ([ADR-0036](adr/0036-deploy-from-github-actions.md)). Реліз зі
зміною схеми: спершу міграція, потім `all`.

**Версія.** Перед випуском підніми `App:Version` в `appsettings.json` того
процесу, що випускаєш (`GarageOS.Api` чи `GarageOS.BotHost`). Що працює зараз:
`https://garageos.duckdns.org/app-version` для API, команда `/version` у чаті
`@garage_0S_bot` для бота ([ADR-0039](adr/0039-app-version.md)).

**Секрети** — Settings → Environments → `garageos`:

| Секрет | Що це |
|---|---|
| `SSH_HOST`, `SSH_USER` | куди й ким заходити |
| `SSH_PRIVATE_KEY` | окремий ключ `github-actions-deploy`, без фрази |
| `SSH_KNOWN_HOSTS` | ключ сервера, рядок `<IP> ssh-ed25519 …` з `known_hosts` |
| `DB_PASSWORD` | **лише пароль** ролі `garageos`; рядок підключення складає workflow |
| `JWT_KEY` | ключ підпису access-JWT; зміна лише вимагає нових access-токенів, і клієнт отримує їх сам |
| `TELEGRAM_BOT_TOKEN` | токен `@garage_0S_bot` |
| `REVIEW_LOGIN_CODE` | шість цифр, з якими входить перевіряльник Google Play; немає секрету — немає такого входу ([ADR-0043](adr/0043-account-deletion-and-review-login.md)) |

Змінити секрет означає змінити його в GitHub і запустити workflow. Відкликати
доступ GitHub означає видалити рядок `github-actions-deploy` з
`~/.ssh/authorized_keys` на сервері.

**Відкат** на попередню версію (на сервері):

```bash
docker tag garageos-api:previous garageos-api:latest && cd /srv/garageos-api && docker compose up -d
docker tag garageos-bot:previous garageos-bot:latest && cd /srv/garageos-bot && docker compose up -d
```

**Мобільний застосунок** у продовій збірці ходить на сервер: адреса
`https://garageos.duckdns.org` задана в `GarageOSMobile/.env.production`, а
`expo start` цей файл не читає й бере локальний API
([ADR-0008](adr/0008-mobile-http-transport.md)).

## HTTPS: nginx сервера

nginx встановлений у Ubuntu (не в Docker), тримає 80 і 443 і обслуговує ще й
`budcalc` — інший проєкт. GarageOS у ньому — окремий сайт
`/etc/nginx/sites-available/garageos`, що проксує на `127.0.0.1:5101`
([ADR-0040](adr/0040-host-nginx-instead-of-caddy.md)).

**Будь-яка правка nginx — лише через перевірку**, бо помилка кладе й
`budcalc`:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

**Перший запуск сайту** (раз):

```bash
sudo certbot certonly --nginx -d garageos.duckdns.org      # сертифікат, до ввімкнення сайту
sudo cp /tmp/garageos /etc/nginx/sites-available/garageos  # файл з infra/server/nginx/garageos
sudo ln -s /etc/nginx/sites-available/garageos /etc/nginx/sites-enabled/garageos
sudo nginx -t && sudo systemctl reload nginx
```

Поновлює сертифікат таймер certbot (`systemctl list-timers | grep certbot`).

## Новий сервіс

1. Тека `infra/server/<сервіс>/` з `compose.yml` і, якщо треба, `.env.example`.
2. У compose: `networks: [shared]` і `shared: external: true`.
3. Роль і база в Postgres, рядок у таблицю ролей.
4. Якщо сервіс публічний — порт `127.0.0.1:<порт>` у його compose, файл сайту в
   `infra/server/nginx/` і `/etc/nginx/sites-available/`, сертифікат certbot
   (див. «HTTPS» нижче). На `0.0.0.0` порти не публікуються.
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
| 2026-12-25 | Накочено міграцію `20261225174316_ClientsBelongToMaster` ідемпотентним SQL-скриптом від імені `garageos`; перед нею зроблено `pg_dump` у домашню теку |
| 2026-12-24 | Сертифікат certbot для `garageos.duckdns.org`; сайт nginx `garageos` увімкнено (`sites-enabled`), `budcalc` не змінювався. Середовище GitHub `production` обмежено гілкою `main` |
| 2026-12-24 | Накочено ідемпотентний SQL-скрипт (`dotnet ef migrations script --idempotent`) з 12 міграціями від імені `garageos` |
| 2026-12-24 | Створено теки `/srv/garageos-api` і `/srv/garageos-bot`, власник `maksym` |
| 2026-12-23 | Вхід за SSH-ключем з ПК власника, аліас `garage` |
| 2026-12-23 | Створено роль і базу `garageos`, `REVOKE CONNECT ... FROM PUBLIC` |
| 2026-12-23 | Користувача додано в групу `docker`. Створено мережу `shared`, запущено Postgres у `/srv/postgres` |
| 2026-12-23 | Встановлено Docker. Розкладку описано, Postgres ще не запущено |

→ Назад: [README атласу](README.md)
