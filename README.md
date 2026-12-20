# Yutori Bullet Journal

A Bullet Journal for Obsidian that you'll actually keep up with — the classic method, plus a calendar, a dashboard and a light reward system, in one plugin.

![Dashboard](docs/dashboard.jpg)

## Features (English)
- **Designed note pages** — daily, monthly and future logs get a header with the date, progress bar, mini calendar (monthly) or 12-month strip (future), and previous / next / today buttons. Monthly day lines show weekday tags with weekends coloured and today highlighted; past months fade in the future log. Works in editing and reading view, light and dark, desktop and mobile. The Markdown itself is never changed.
- **Calendar sidebar** — each day is shaded by how much you got done. Click a day to open (or create) its daily log.
- **Dashboard** — streak, level and XP, a daily-goal ring, this month's completion rate, today's log with quick capture (task / event / note), upcoming items from your future and monthly logs, a six-month heatmap and 14 badges.
- **Rewards** — +10 XP per completed task, +5 for logging a day, +20 for hitting your daily goal. Every 7-day streak earns a streak freeze (up to 2) that protects a missed day.
- **Light effects** — a pop and a spark burst when you check a task, XP that flies into your level bar, a glowing goal ring, flipping badges and a level-up screen. Built only with the Web Animations API (no libraries), animating transform and opacity only. Choose Full / Light / Off; reduced-motion settings are respected.
- **Hand-made SVG icons** — flame, star, freeze and badge medals look the same on every device, in light and dark themes.
- **Classic Bullet Journal** — index, key, future log, monthly log (one line per day), daily logs and collections, all from editable templates.
- **Signifiers** — tasks are normal checkboxes. Right-click (long-press on mobile) any list line to set: migrated `>`, scheduled `<`, cancelled `-`, event `o`, note `n`, priority `*`, inspiration `!`.
- **Schedule with a date or month** — choosing "scheduled `<`" or "event `o`" asks *when*: tomorrow, this Saturday, next Monday, any date, or a month. Tasks with a date go into that day's daily log, events onto that day's line in the monthly log, and month-only items into the monthly log (this month) or the future log (later months). The original line is marked `<` with a link to where it went.
- **Quick entry in the monthly log** — pick a day (or tap it in the mini calendar), choose event or task, type and press Enter. Clicking a day tag such as "24 Thu" puts the cursor at the end of that line.
- **Migration** — pick unfinished tasks from recent days (or last month) and move them to today (or this month); the originals are marked `>`.
- **Weekly review** — three quick questions, saved as a note.
- **Same numbers everywhere** — everything is counted from your notes, so synced devices show the same streak and level.
- **Clean note view** — hides properties and the inline title in journal notes (optional).
- Japanese and English.

## Commands
Open dashboard · Open calendar · Open today's daily log · Open this month's monthly log · Open this year's future log · Open index · New collection · Cycle signifier · Choose signifier · Migrate open tasks to today · Migrate last month's tasks to this month · Write weekly review · Export templates for editing

---

## 日本語

紙のバレットジャーナルを、Obsidian で「続けられる形」にしたプラグインです。

## 続けたくなるしくみ
| | |
|---|---|
| ノートの画面 | デイリー・マンスリー・フューチャーの上に、日付・進み具合・前後へ移動するボタンをまとめたヘッダー。マンスリーは小さなカレンダー、フューチャーは12か月のボタンつき。1日1行のカレンダーは曜日の札・土日の色・今日の強調で見やすく。ノートの中身は書き換えません |
| 日付・月を決めて予定に回す | 記号を「予定へ回した（<）」か「予定（○）」にすると「いつに回す？」が出ます。明日・今週の土曜・来週の月曜・好きな日付・月から選べます。日付つきのタスクはその日のデイリーへ、予定はその月のマンスリーの日付の行へ、月だけなら今月はマンスリー・先の月はフューチャーログへ。元の行には < と行き先のリンクがつきます |
| マンスリーの入力欄 | 日にちを選んで（小さなカレンダーを押してもOK）、予定かタスクかを選び、書いて Enter。「24 木」の札を押すと、その行の最後から書けます |
| 右のカレンダー | その日どれだけできたかで色が濃くなります。日付を押すとその日のログへ |
| ダッシュボード | 連続記録・レベル・今日の目標の輪・今月の達成率・今日のログ・これからの予定・半年分の積み重ね・バッジを1画面に |
| 経験値とレベル | 完了 +10、移行 +2、取り消し +1、その日に書く +5、目標達成 +20 |
| 連続記録とおやすみ券 | 1行でも書けば連続記録。7日続くごとに「おやすみ券」がもらえ、書けなかった日を1日守ります |
| 演出 | チェックするとポンッと弾んで星がはじけ、「+10 XP」がレベルの棒へ飛んでいきます。目標達成で輪が金色に、バッジはくるっと回って登場、レベルアップでは星が回転して光ります |
| アイコン | 炎・星・氷・14種のバッジは、すべて自作の立体風 SVG。どの端末でも同じ見た目です |
| 週のふり返り | 金〜日曜に、3つの問いに答えるだけのふり返り画面 |
| どの端末でも同じ | 数字はノートの中身から毎回数えるので、同期すれば PC とスマホで同じ記録になります |

## 軽さへのこだわり
- 演出は、ブラウザに最初からある仕組み（Web Animations）だけで動かしています。外部のライブラリは使っていません
- 動かすのは位置・大きさ・透明度だけです。画面の部品（GPU）が処理するので、CPU をほとんど使いません
- 演出が終われば、その要素ごと消えます
- 設定で「しっかり／控えめ／なし」を選べます。端末で「視差効果を減らす」設定がオンなら、自動で止まります
- ライト・ダークどちらのテーマでも見やすい色にしています

![ダークモード](docs/dashboard-dark.jpg)

## 操作
- タスクは普通のチェックボックス。押せば完了です
- 記号を変えたいときは、行を**右クリック**（スマホは長押し）。記号の意味も一緒に出ます
- ノートでは、プロパティと上の大きなファイル名を隠して、すっきり見せます（設定で戻せます）
- ダッシュボードの入力欄にひとこと書いて Enter で、今日のログに足せます（タスク・予定・メモ）

## できること

| 機能 | 内容 |
|---|---|
| インデックス | 全体の目次。フューチャーログ・マンスリーログ・コレクションを自動で一覧にします |
| キー | 記号の意味の一覧と見本 |
| フューチャーログ | 1年分。12か月の見出しつき |
| マンスリーログ | 1日1行のカレンダー、その月のタスク、ふり返り |
| デイリーログ | 今日の記録。前の日・次の日・その月へのリンクつき |
| コレクション | 「読みたい本」など、テーマごとのページ |
| 記号の表示 | タスク以外の記号（> < — ○ – ★ !）を、紙と同じ形で表示します |
| 記号の切り替え | タスク → 完了 → 移行 → 予定へ → 取り消し の順に1つ進める／一覧から選ぶ |
| 移行 | 終わらなかったタスクを一覧で選んで、今日・今月へ移す。元の行は「>」になります |
| テンプレートの編集 | テンプレートを書き出して、自分の形に書き換えられます |

## 記号

| 書き方 | 表示 | 意味 |
|---|---|---|
| `- [ ]` | ☐ | タスク |
| `- [x]` | ☑ | 完了 |
| `- [>]` | > | 移行した |
| `- [<]` | < | 予定へ回した（フューチャーログへ） |
| `- [-]` | — | 取り消し |
| `- [o]` | ○ | 予定・できごと |
| `- [n]` | – | メモ |
| `- [*]` | ★ | 優先 |
| `- [!]` | ! | ひらめき |

記号は、このプラグインで作ったノートにだけ表示されます。設定で、すべてのノートに広げることもできます。

## コマンド

| コマンド | 内容 |
|---|---|
| ダッシュボードを開く | 左のリボンのボタンでも開けます |
| カレンダーを開く | 右のサイドバーに出します |
| 週のふり返りを書く | |
| 今日のデイリーログを開く | 無ければテンプレートから作る（左のリボンのボタンでも開けます） |
| 今月のマンスリーログを開く | |
| 今年のフューチャーログを開く | |
| インデックスを開く（更新） | 目次を最新にして開く。キーも作られます |
| 新しいコレクションを作る | 名前を入れて作る |
| 記号を切り替え | 今いる行（選んだ行すべて）の記号を1つ進める |
| 記号を選ぶ | 一覧から記号を選ぶ |
| 未完了タスクを今日へ移行 | 過去7日（設定で変更可）のデイリーログから |
| 先月の未完了タスクを今月へ移行 | 先月のマンスリーログとデイリーログから |
| テンプレートを書き出して編集できるようにする | |

キーボードの割り当ては最初は空です。設定 → ホットキーで、好きなキーを割り当ててください。

## ノートの置き場所（最初の設定）

```
バレットジャーナル/
├── インデックス.md
├── キー.md
├── フューチャーログ/2026.md
├── 2026/
│   ├── 2026-12.md          ← マンスリーログ
│   └── 12/2026-12-18.md    ← デイリーログ
├── コレクション/読みたい本.md
└── テンプレート/           ← 書き出したときだけ
```

フォルダ名と日付の形は、設定で変えられます（Moment.js の書式）。

## テンプレートで使える差し込み

| 書き方 | 入るもの |
|---|---|
| `{{date}}` | 2026-12-18 |
| `{{date:書式}}` | 好きな形の日付（例：`{{date:M月D日（ddd）}}`） |
| `{{title}}` | コレクションの名前 |
| `{{year}}` `{{month}}` | 2026 ／ 2026-12 |
| `{{calendar}}` | その月のカレンダー（1日1行） |
| `{{months}}` | 12か月の見出し |
| `{{indexLink}}` `{{futureLink}}` `{{monthLink}}` | インデックス・フューチャーログ・マンスリーログへのリンク |
| `{{yesterdayLink}}` `{{tomorrowLink}}` | 前の日・次の日へのリンク |

## Disclosures（開示事項）
- **No network use.** This plugin does not connect to the internet.
- **No account required, no telemetry, no ads, no payments.**
- It only creates and edits notes inside the folder you set (default: `バレットジャーナル` / `Bullet Journal`).
- Streaks, XP and badges are computed from your notes each time; nothing is stored or sent elsewhere.

- ネット通信はしません。アカウントも不要です
- 利用状況の送信・広告・課金はありません
- 設定したフォルダの中のノートだけを作成・編集します

## 開発
```
npm install
npm test        # テンプレート・移行・記号の試験
npm run lint    # Obsidian 公式のルールでチェック
npm run build
```

## ライセンス
MIT
