# renderer/ — спільний інтерактивний застосунок «Історія Майорки»

Одна **статична** оболонка (HTML + CSS + vanilla JS, без збірки й npm), що читає готові дані з `renderer/data/`.
Повністю готова до PWA: маніфест, service worker, офлайн-кеш.

> **Назва папки.** Це `renderer/`, а НЕ `dist/`, `build/`, `out/`: ці папки на комп'ютері можуть зникнути при оновленні. Усе, що тут лежить, **відтворюється** командою `python3 tools/publish.py`, а оболонка (`index.html`, `styles.css`, `app.js`, `sw.js`) — вихідний код і живе в git.

## Що всередині

```
renderer/
├── index.html · styles.css · app.js      оболонка (мобільна, світла/темна тема)
├── sw.js                                  service worker (версія = хеш контенту; штампує publish.py)
├── manifest.webmanifest · icon.svg        PWA: «Історія Майорки» / «Майорка», standalone
└── data/                                  генерується tools/publish.py — руками не редагувати
    ├── manifest.json                      мови (uk активна; es, ca, en, de — слоти), книги, метадані 12 глав
    ├── uk/adult.json · uk/kids.json       глави: розділи s01…s11, готовий безпечний HTML, фото, текст для пошуку
    ├── timeline.json                      105 подій (з data/events.jsonl)
    ├── disputes.json                      15 спірних питань (з data/disputes.jsonl)
    ├── sources.json                       короткі підписи джерел для таймлайна й спорів
    └── i18n/uk.json                       рядки інтерфейсу (копія ui/strings/uk.json)
```

## Як побачити локально

```bash
cd /workspace/mallorca-history
python3 tools/publish.py              # (пере)збирає manuscripts/ і renderer/data/
cd renderer && python3 -m http.server 8080
# відкрити http://localhost:8080/
```

Відкривати `index.html` подвійним кліком (file://) не варто: `fetch` JSON та service worker потребують http(s).
Готові до друку/PDF книги — у `../manuscripts/*.html` (Ctrl+P → «Зберегти як PDF»).

## Маршрути (hash-роутинг, працює на будь-якому статичному хостингу)

| Адреса | Екран |
|---|---|
| `#/` | головна: гасло, 4 картки, «Продовжити читання» |
| `#/book/adult`, `#/book/kids` | зміст книги |
| `#/read/<book>/<chNN>[/<sNN>]` | читання; перемикач Дорослі ↔ Діти зберігає главу **і** розділ |
| `#/timeline[/<id події>]` | таймлайн (фільтри: період, достовірність A–E, текст; дитячі підказки) |
| `#/disputes[/<D-NN>]` | спірні питання науки |
| `#/search/<book>?q=…` | повнотекстовий пошук по активній книзі |

## Деплой

**Netlify (найпростіше).** Опублікувати папку `renderer/` як є (build command — порожня, publish directory — `renderer`):

```bash
npx netlify-cli deploy --dir=renderer --prod     # потрібен NETLIFY_AUTH_TOKEN
```

або перетягнути папку `renderer/` у Netlify Drop. Інші статичні хостинги (GitHub Pages, Cloudflare Pages, S3) — теж без налаштувань. Потрібен HTTPS, щоб працював service worker.

**Встановлення як застосунок.** Chrome/Android — «Встановити застосунок» (кнопка на головній); iOS Safari — «Поділитися → На екран “Додому”». Після першого відкриття тексти й дані читаються без інтернету (фото з Wikimedia Commons кешуються в міру перегляду).

## Мобільний застосунок (iOS / Android)

Оболонка вже мобільна, тож найшвидший шлях — **Capacitor** над цією ж папкою:

```bash
npm init -y && npm i @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
npx cap init "Історія Майорки" com.example.mallorca --web-dir=renderer
npx cap add ios && npx cap add android
npx cap sync && npx cap open ios      # або android
```

Для магазинів додати PNG-іконки (1024×1024 з `icon.svg`) і сплеш-екран. Альтернатива — Trusted Web Activity (Android) поверх задеплоєного PWA.

## Локалізація (uk · es · ca · en · de)

Код і контент розділені: нова мова = нові файли даних, **без змін у JS/CSS**.

1. Перекласти `content/<lang>/adult|kids/ch*.md` (ті самі якорі `{#s01}`…`{#s11}` і `:::img{id=…}`), `ui/strings/<lang>.json`.
2. У `tools/publish.py` змінити `LANG`/додати цикл по мовах — він згенерує `renderer/data/<lang>/adult.json|kids.json` та `data/i18n/<lang>.json`.
3. У `manifest.json` (секція `languages`) змінити `status` мови з `planned` на `active` — вона з'явиться в перемикачі мов.

## Дані та безпека

- HTML розділів збирається **лише** з Markdown проєкту: весь текст екранується, дозволені тільки теги, які генерує `publish.py`; зовнішні посилання відкриваються з `rel="noopener"`.
- Кожне фото: прямий https-URL Wikimedia Commons (`Special:FilePath`), автор, ліцензія й посилання на сторінку файлу — під фото та в додатку «Подяки за ілюстрації».
