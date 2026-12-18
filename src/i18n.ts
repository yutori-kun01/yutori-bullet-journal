export type Lang = "ja" | "en";

export interface Strings {
  // ファイル・フォルダ名
  root: string;
  index: string;
  key: string;
  collectionsFolder: string;
  templatesFolder: string;
  futureFormat: string;
  monthlyFormat: string;
  dailyFormat: string;
  // 見出し
  migratedHeading: string;
  tasksHeading: string;
  // テンプレート
  dailyTemplate: string;
  monthlyTemplate: string;
  futureTemplate: string;
  collectionTemplate: string;
  keyNote: string;
  indexIntro: string;
  indexFuture: string;
  indexMonthly: string;
  indexCollections: string;
  indexEmpty: string;
  // 曜日（日曜はじまり）
  weekdays: string[];
  monthName: (m: number) => string;
  // 画面
  cmdDaily: string;
  cmdMonthly: string;
  cmdFuture: string;
  cmdIndex: string;
  cmdCollection: string;
  cmdCycle: string;
  cmdSet: string;
  cmdMigrateDaily: string;
  cmdMigrateMonthly: string;
  cmdExportTemplates: string;
  ribbon: string;
  collectionPrompt: string;
  collectionPlaceholder: string;
  create: string;
  migrateTitle: string;
  migrateDesc: string;
  migrateAll: string;
  migrateNone: string;
  migrateRun: string;
  cancelRun: string;
  migrateEmpty: string;
  migrated: (n: number) => string;
  cancelled: (n: number) => string;
  exported: (n: number) => string;
  signifierPick: string;
  signifierNames: Record<string, string>;
}

const ja: Strings = {
  root: "バレットジャーナル",
  index: "インデックス",
  key: "キー",
  collectionsFolder: "コレクション",
  templatesFolder: "テンプレート",
  futureFormat: "[フューチャーログ]/YYYY",
  monthlyFormat: "YYYY/YYYY-MM",
  dailyFormat: "YYYY/MM/YYYY-MM-DD",
  migratedHeading: "移行してきたタスク",
  tasksHeading: "タスク",
  dailyTemplate: `---
type: bujo-daily
date: {{date}}
cssclasses:
  - bujo
---
# {{date:M月D日（ddd）}}
{{yesterdayLink}} ・ {{monthLink}} ・ {{tomorrowLink}}

- [ ]\u0020
`,
  monthlyTemplate: `---
type: bujo-monthly
month: {{month}}
cssclasses:
  - bujo
---
# {{date:YYYY年M月}}
{{futureLink}} ・ {{indexLink}}

## カレンダー
{{calendar}}

## タスク
- [ ]\u0020

## ふり返り

`,
  futureTemplate: `---
type: bujo-future
year: {{year}}
cssclasses:
  - bujo
---
# {{year}} フューチャーログ
{{indexLink}}

{{months}}
`,
  collectionTemplate: `---
type: bujo-collection
created: {{date}}
cssclasses:
  - bujo
---
# {{title}}
{{indexLink}}

-
`,
  keyNote: `---
type: bujo-key
cssclasses:
  - bujo
---
# キー（記号の意味）

| 書き方 | 表示 | 意味 |
|---|---|---|
| \`- [ ]\` | ・ | タスク |
| \`- [x]\` | × | 完了 |
| \`- [>]\` | > | 移行した（次の日・月へ） |
| \`- [<]\` | < | 予定へ回した（フューチャーログへ） |
| \`- [-]\` | ~~・~~ | 取り消し（やらないことにした） |
| \`- [o]\` | ○ | 予定・できごと |
| \`- [n]\` | – | メモ |
| \`- [*]\` | ＊ | 優先 |
| \`- [!]\` | ！ | ひらめき |

## 見本
- [ ] 歯医者の予約をする
- [x] 企画書を送る
- [>] 本棚を片づける
- [<] 旅行の宿を決める
- [-] 新しいアプリを試す
- [o] 15:00 打ち合わせ
- [n] 午後は少し眠かった
- [*] 締め切りは金曜
- [!] 朝のほうが文章が進む

## 使い方
- 書くときは短く。1行1つ
- 終わらなかったタスクは、コマンド「未完了タスクを今日へ移行」で選んで移す
- 記号はコマンド「記号を切り替え」「記号を選ぶ」でも変えられる
`,
  indexIntro: "このページは自動で作られます。下の印の間は書き換えられるので、メモは印の外に書いてください。",
  indexFuture: "フューチャーログ",
  indexMonthly: "マンスリーログ",
  indexCollections: "コレクション",
  indexEmpty: "（まだありません）",
  weekdays: ["日", "月", "火", "水", "木", "金", "土"],
  monthName: (m) => `${m}月`,
  cmdDaily: "今日のデイリーログを開く",
  cmdMonthly: "今月のマンスリーログを開く",
  cmdFuture: "今年のフューチャーログを開く",
  cmdIndex: "インデックスを開く（更新）",
  cmdCollection: "新しいコレクションを作る",
  cmdCycle: "記号を切り替え",
  cmdSet: "記号を選ぶ",
  cmdMigrateDaily: "未完了タスクを今日へ移行",
  cmdMigrateMonthly: "先月の未完了タスクを今月へ移行",
  cmdExportTemplates: "テンプレートを書き出して編集できるようにする",
  ribbon: "今日のデイリーログ",
  collectionPrompt: "コレクションの名前",
  collectionPlaceholder: "例：読みたい本",
  create: "作る",
  migrateTitle: "未完了タスクの移行",
  migrateDesc: "移すタスクを選んでください。移したタスクは元の場所で「>」になります。やらないと決めたものは「取り消し」にできます。",
  migrateAll: "すべて選ぶ",
  migrateNone: "すべて外す",
  migrateRun: "選んだものを移行",
  cancelRun: "選んだものを取り消し",
  migrateEmpty: "移行する未完了タスクはありません",
  migrated: (n) => `${n} 件のタスクを移行しました`,
  cancelled: (n) => `${n} 件のタスクを取り消しにしました`,
  exported: (n) => `${n} 個のテンプレートを書き出しました。編集すると次から反映されます`,
  signifierPick: "記号を選ぶ",
  signifierNames: {
    " ": "タスク",
    x: "完了",
    ">": "移行",
    "<": "予定へ",
    "-": "取り消し",
    o: "予定・できごと",
    n: "メモ",
    "*": "優先",
    "!": "ひらめき",
  },
};

const en: Strings = {
  root: "Bullet Journal",
  index: "Index",
  key: "Key",
  collectionsFolder: "Collections",
  templatesFolder: "Templates",
  futureFormat: "[Future Log]/YYYY",
  monthlyFormat: "YYYY/YYYY-MM",
  dailyFormat: "YYYY/MM/YYYY-MM-DD",
  migratedHeading: "Migrated tasks",
  tasksHeading: "Tasks",
  dailyTemplate: `---
type: bujo-daily
date: {{date}}
cssclasses:
  - bujo
---
# {{date:dddd, MMMM D}}
{{yesterdayLink}} · {{monthLink}} · {{tomorrowLink}}

- [ ]\u0020
`,
  monthlyTemplate: `---
type: bujo-monthly
month: {{month}}
cssclasses:
  - bujo
---
# {{date:MMMM YYYY}}
{{futureLink}} · {{indexLink}}

## Calendar
{{calendar}}

## Tasks
- [ ]\u0020

## Reflection

`,
  futureTemplate: `---
type: bujo-future
year: {{year}}
cssclasses:
  - bujo
---
# {{year}} Future Log
{{indexLink}}

{{months}}
`,
  collectionTemplate: `---
type: bujo-collection
created: {{date}}
cssclasses:
  - bujo
---
# {{title}}
{{indexLink}}

-
`,
  keyNote: `---
type: bujo-key
cssclasses:
  - bujo
---
# Key

| Markdown | Shows | Meaning |
|---|---|---|
| \`- [ ]\` | • | Task |
| \`- [x]\` | × | Done |
| \`- [>]\` | > | Migrated (to the next day or month) |
| \`- [<]\` | < | Scheduled (to the future log) |
| \`- [-]\` | ~~•~~ | Cancelled |
| \`- [o]\` | ○ | Event |
| \`- [n]\` | – | Note |
| \`- [*]\` | * | Priority |
| \`- [!]\` | ! | Inspiration |

## Examples
- [ ] Book the dentist
- [x] Send the proposal
- [>] Tidy the bookshelf
- [<] Pick a hotel for the trip
- [-] Try the new app
- [o] 3pm meeting
- [n] Felt sleepy after lunch
- [*] Deadline is Friday
- [!] Writing flows better in the morning

## How to use
- Keep entries short, one per line
- Move unfinished tasks with the command "Migrate open tasks to today"
- Change a signifier with "Cycle signifier" or "Choose signifier"
`,
  indexIntro: "This page is generated. The part between the markers is rewritten, so keep your own notes outside it.",
  indexFuture: "Future logs",
  indexMonthly: "Monthly logs",
  indexCollections: "Collections",
  indexEmpty: "(none yet)",
  weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  monthName: (m) => ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m - 1],
  cmdDaily: "Open today's daily log",
  cmdMonthly: "Open this month's monthly log",
  cmdFuture: "Open this year's future log",
  cmdIndex: "Open index (refresh)",
  cmdCollection: "Create a collection",
  cmdCycle: "Cycle signifier",
  cmdSet: "Choose signifier",
  cmdMigrateDaily: "Migrate open tasks to today",
  cmdMigrateMonthly: "Migrate last month's open tasks to this month",
  cmdExportTemplates: "Export templates for editing",
  ribbon: "Today's daily log",
  collectionPrompt: "Collection name",
  collectionPlaceholder: "e.g. Books to read",
  create: "Create",
  migrateTitle: "Migrate open tasks",
  migrateDesc: "Choose the tasks to move. Moved tasks are marked \">\" where they were. Tasks you decide to drop can be cancelled instead.",
  migrateAll: "Select all",
  migrateNone: "Select none",
  migrateRun: "Migrate selected",
  cancelRun: "Cancel selected",
  migrateEmpty: "No open tasks to migrate",
  migrated: (n) => `Migrated ${n} task${n === 1 ? "" : "s"}`,
  cancelled: (n) => `Cancelled ${n} task${n === 1 ? "" : "s"}`,
  exported: (n) => `Exported ${n} template${n === 1 ? "" : "s"}. Edits are used from now on`,
  signifierPick: "Choose a signifier",
  signifierNames: {
    " ": "Task",
    x: "Done",
    ">": "Migrated",
    "<": "Scheduled",
    "-": "Cancelled",
    o: "Event",
    n: "Note",
    "*": "Priority",
    "!": "Inspiration",
  },
};

export const STRINGS: Record<Lang, Strings> = { ja, en };
