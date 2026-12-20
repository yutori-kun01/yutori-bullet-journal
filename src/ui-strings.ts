import type { Lang } from "./i18n";

export interface HeroStrings {
  daily: string;
  monthly: string;
  future: string;
  index: string;
  key: string;
  collection: string;
  review: string;
  prevDay: string;
  nextDay: string;
  prevMonth: string;
  nextMonth: string;
  prevYear: string;
  nextYear: string;
  goToday: string;
  dashboard: string;
  todayLog: string;
  relative: (days: number) => string;
  done: (n: number) => string;
  open: (n: number) => string;
  events: (n: number) => string;
  xp: (n: number) => string;
  goal: (done: number, goal: number) => string;
  goalMet: string;
  migrated: (n: number) => string;
  logged: (n: number, of: number) => string;
  planned: (n: number) => string;
  empty: string;
  monthShort: (m: number) => string;
  bigMonth: (m: number) => string;
  monthUnit: string;
}

export interface SchedStrings {
  titleTask: string;
  titleEvent: string;
  byDate: string;
  byMonth: string;
  tomorrow: string;
  dayAfter: string;
  weekend: string;
  nextWeek: string;
  thisMonth: string;
  pick: string;
  keepHere: string;
  asTask: string;
  asEvent: string;
  whereTaskDate: string;
  whereEventDate: string;
  whereMonth: string;
  done: (where: string) => string;
  dateLabel: (m: number, d: number) => string;
  monthLabel: (y: number, m: number, thisYear: boolean) => string;
  addPlaceholder: string;
  addEvent: string;
  addTask: string;
  add: string;
  openDay: string;
  added: string;
}

export interface UiStrings {
  sched: SchedStrings;
  hero: HeroStrings;
  calendarTitle: string;
  dashboardTitle: string;
  openDashboard: string;
  openCalendar: string;
  today: string;
  greetingMorning: string;
  greetingDay: string;
  greetingEvening: string;
  streak: (n: number) => string;
  streakUnit: string;
  ok: string;
  streakSub: (best: number) => string;
  freezes: (n: number) => string;
  freezeHelp: string;
  level: (n: number) => string;
  xp: (into: number, need: number) => string;
  totalXp: (n: number) => string;
  goal: string;
  goalSub: (done: number, goal: number) => string;
  goalDone: string;
  monthRate: string;
  monthRateSub: (done: number, all: number) => string;
  todayLog: string;
  addPlaceholder: string;
  addTask: string;
  addEvent: string;
  addNote: string;
  emptyToday: string;
  migrateButton: string;
  upcoming: string;
  upcomingEmpty: string;
  heatmap: string;
  heatmapLegend: (n: number) => string;
  badges: string;
  badgeNames: Record<string, [string, string]>;
  monthly: string;
  future: string;
  index: string;
  review: string;
  // 演出
  xpGain: (n: number) => string;
  levelUpTitle: (n: number) => string;
  levelUpBody: string;
  goalReached: string;
  badgeEarned: (name: string) => string;
  streakKept: (n: number) => string;
  reminder: (n: number) => string;
  // 右クリック
  changeSignifier: string;
  changeHint: string;
  // ふり返り
  reviewTitle: (week: string) => string;
  reviewStats: (done: number, days: number, xp: number) => string;
  reviewGood: string;
  reviewBad: string;
  reviewNext: string;
  reviewSave: string;
  reviewSaved: string;
  reviewFolder: string;
  cmdReview: string;
}

const ja: UiStrings = {
  sched: {
    titleTask: "いつに回す？",
    titleEvent: "いつの予定？",
    byDate: "日付で",
    byMonth: "月で（日にちはまだ決めない）",
    tomorrow: "明日",
    dayAfter: "明後日",
    weekend: "今週の土曜",
    nextWeek: "来週の月曜",
    thisMonth: "今月",
    pick: "この日にする",
    keepHere: "日付は決めず、記号だけ変える",
    asTask: "タスク",
    asEvent: "予定",
    whereTaskDate: "その日のデイリーログに入ります",
    whereEventDate: "その月のマンスリーログの、その日の行に入ります",
    whereMonth: "今月ならマンスリーログ、先の月ならフューチャーログに入ります",
    done: (w) => `${w} に入れました`,
    dateLabel: (m, d) => `${m}/${d}`,
    monthLabel: (y, m, thisYear) => (thisYear ? `${m}月` : `${y}年${m}月`),
    addPlaceholder: "予定やタスクを書いて Enter",
    addEvent: "予定",
    addTask: "タスク",
    add: "追加",
    openDay: "この日のデイリーログを開く",
    added: "追加しました",
  },
  hero: {
    daily: "デイリーログ",
    monthly: "マンスリーログ",
    future: "フューチャーログ",
    index: "インデックス",
    key: "キー",
    collection: "コレクション",
    review: "ふり返り",
    prevDay: "前の日",
    nextDay: "次の日",
    prevMonth: "前の月",
    nextMonth: "次の月",
    prevYear: "前の年",
    nextYear: "次の年",
    goToday: "今日",
    dashboard: "ダッシュボード",
    todayLog: "今日のログ",
    relative: (d) => (d === 0 ? "今日" : d === -1 ? "昨日" : d === 1 ? "明日" : d < 0 ? `${-d}日前` : `${d}日後`),
    done: (n) => `完了 ${n}`,
    open: (n) => `残り ${n}`,
    events: (n) => `予定 ${n}`,
    xp: (n) => `+${n} XP`,
    goal: (d, g) => `目標 ${d}/${g}`,
    goalMet: "目標達成",
    migrated: (n) => `移行 ${n}`,
    logged: (n, of) => `書いた日 ${n}/${of}`,
    planned: (n) => `予定 ${n}件`,
    empty: "まだ何もありません",
    monthShort: (m) => `${m}月`,
    bigMonth: (m) => String(m),
    monthUnit: "月",
  },
  calendarTitle: "バレットジャーナル・カレンダー",
  dashboardTitle: "バレットジャーナル",
  openDashboard: "ダッシュボードを開く",
  openCalendar: "カレンダーを開く",
  today: "今日",
  greetingMorning: "おはようございます",
  greetingDay: "こんにちは",
  greetingEvening: "おつかれさまです",
  streak: (n) => `${n}日連続`,
  streakUnit: "日連続",
  ok: "やった！",
  streakSub: (best) => `最高 ${best}日`,
  freezes: (n) => `おやすみ券 ${n}枚`,
  freezeHelp: "7日続けるごとに1枚もらえます。書けなかった日に自動で使われ、連続記録を守ります（最大2枚）",
  level: (n) => `レベル ${n}`,
  xp: (into, need) => `${into} / ${need} XP`,
  totalXp: (n) => `累計 ${n} XP`,
  goal: "今日の目標",
  goalSub: (done, goal) => `${done} / ${goal} 完了`,
  goalDone: "達成！",
  monthRate: "今月の達成率",
  monthRateSub: (done, all) => `${all}件中 ${done}件 完了`,
  todayLog: "今日のログ",
  addPlaceholder: "ひとこと書いて Enter",
  addTask: "タスク",
  addEvent: "予定",
  addNote: "メモ",
  emptyToday: "まだ何もありません。1行目を書いてみましょう",
  migrateButton: "未完了を移行",
  upcoming: "これからの予定",
  upcomingEmpty: "フューチャーログに予定を書くと、ここに出ます",
  heatmap: "記録の積み重ね",
  heatmapLegend: (n) => `この半年で ${n}日 書きました`,
  badges: "バッジ",
  badgeNames: {
    "first-log": ["はじめの一歩", "初めてログを書いた"],
    "streak-3": ["三日坊主卒業", "3日連続で書いた"],
    "streak-7": ["1週間", "7日連続で書いた"],
    "streak-30": ["1か月", "30日連続で書いた"],
    "streak-100": ["百日の王", "100日連続で書いた"],
    "done-10": ["はじめての10個", "タスクを10個完了"],
    "done-100": ["100の完了", "タスクを100個完了"],
    "done-500": ["500の完了", "タスクを500個完了"],
    "first-migration": ["見直し上手", "初めてタスクを移行した"],
    "goal-day": ["目標達成", "1日の目標を達成した"],
    "freeze-used": ["ひと休み", "おやすみ券で記録を守った"],
    "level-5": ["レベル5", "レベル5になった"],
    "level-10": ["レベル10", "レベル10になった"],
    "review-1": ["ふり返りの人", "週のふり返りを書いた"],
  },
  monthly: "マンスリー",
  future: "フューチャー",
  index: "インデックス",
  review: "週のふり返り",
  xpGain: (n) => `+${n} XP`,
  levelUpTitle: (n) => `レベル ${n} になりました！`,
  levelUpBody: "毎日の小さな1行が、ちゃんと積み上がっています。",
  goalReached: "今日の目標を達成しました！ +20 XP",
  badgeEarned: (name) => `バッジ獲得：${name}`,
  streakKept: (n) => `${n}日連続！ 今日も記録できました`,
  reminder: (n) => `🔥 ${n}日の連続記録が続いています。今日も1行書いて守りましょう`,
  changeSignifier: "記号を変える…",
  changeHint: "記号は右クリック（スマホは長押し）で変えられます",
  reviewTitle: (w) => `週のふり返り（${w}）`,
  reviewStats: (done, days, xp) => `今週は ${days}日書いて、タスクを ${done}個 完了しました（${xp} XP）`,
  reviewGood: "よかったこと",
  reviewBad: "うまくいかなかったこと",
  reviewNext: "来週ひとつだけ変えるなら",
  reviewSave: "保存する",
  reviewSaved: "ふり返りを保存しました",
  reviewFolder: "ふり返り",
  cmdReview: "週のふり返りを書く",
};

const en: UiStrings = {
  sched: {
    titleTask: "Schedule for when?",
    titleEvent: "When is it?",
    byDate: "On a date",
    byMonth: "In a month (no day yet)",
    tomorrow: "Tomorrow",
    dayAfter: "In 2 days",
    weekend: "This Saturday",
    nextWeek: "Next Monday",
    thisMonth: "This month",
    pick: "Use this date",
    keepHere: "No date — just change the signifier",
    asTask: "Task",
    asEvent: "Event",
    whereTaskDate: "Goes into that day's daily log",
    whereEventDate: "Goes onto that day's line in the monthly log",
    whereMonth: "This month goes to the monthly log; later months go to the future log",
    done: (w) => `Added to ${w}`,
    dateLabel: (m, d) => `${m}/${d}`,
    monthLabel: (y, m, thisYear) => {
      const n = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1];
      return thisYear ? n : `${n} ${y}`;
    },
    addPlaceholder: "Add an event or task, then Enter",
    addEvent: "Event",
    addTask: "Task",
    add: "Add",
    openDay: "Open this day's log",
    added: "Added",
  },
  hero: {
    daily: "Daily log",
    monthly: "Monthly log",
    future: "Future log",
    index: "Index",
    key: "Key",
    collection: "Collection",
    review: "Review",
    prevDay: "Previous day",
    nextDay: "Next day",
    prevMonth: "Previous month",
    nextMonth: "Next month",
    prevYear: "Previous year",
    nextYear: "Next year",
    goToday: "Today",
    dashboard: "Dashboard",
    todayLog: "Today's log",
    relative: (d) => (d === 0 ? "Today" : d === -1 ? "Yesterday" : d === 1 ? "Tomorrow" : d < 0 ? `${-d} days ago` : `in ${d} days`),
    done: (n) => `${n} done`,
    open: (n) => `${n} open`,
    events: (n) => `${n} events`,
    xp: (n) => `+${n} XP`,
    goal: (d, g) => `Goal ${d}/${g}`,
    goalMet: "Goal met",
    migrated: (n) => `${n} migrated`,
    logged: (n, of) => `${n}/${of} days logged`,
    planned: (n) => `${n} planned`,
    empty: "Nothing yet",
    monthShort: (m) => ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1],
    bigMonth: (m) => ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m - 1],
    monthUnit: "",
  },
  calendarTitle: "Bullet Journal calendar",
  dashboardTitle: "Bullet Journal",
  openDashboard: "Open dashboard",
  openCalendar: "Open calendar",
  today: "Today",
  greetingMorning: "Good morning",
  greetingDay: "Hello",
  greetingEvening: "Good evening",
  streak: (n) => `${n}-day streak`,
  streakUnit: "day streak",
  ok: "Nice!",
  streakSub: (best) => `Best ${best} days`,
  freezes: (n) => `${n} streak freeze${n === 1 ? "" : "s"}`,
  freezeHelp: "Earn one every 7 days in a row (up to 2). A freeze is used automatically on a missed day to keep your streak",
  level: (n) => `Level ${n}`,
  xp: (into, need) => `${into} / ${need} XP`,
  totalXp: (n) => `${n} XP total`,
  goal: "Today's goal",
  goalSub: (done, goal) => `${done} / ${goal} done`,
  goalDone: "Done!",
  monthRate: "This month",
  monthRateSub: (done, all) => `${done} of ${all} done`,
  todayLog: "Today's log",
  addPlaceholder: "Write a line and press Enter",
  addTask: "Task",
  addEvent: "Event",
  addNote: "Note",
  emptyToday: "Nothing yet. Write your first line",
  migrateButton: "Migrate open tasks",
  upcoming: "Coming up",
  upcomingEmpty: "Items in your future log show up here",
  heatmap: "Your practice",
  heatmapLegend: (n) => `${n} days logged in the last six months`,
  badges: "Badges",
  badgeNames: {
    "first-log": ["First step", "Wrote your first log"],
    "streak-3": ["Three days", "Logged 3 days in a row"],
    "streak-7": ["One week", "Logged 7 days in a row"],
    "streak-30": ["One month", "Logged 30 days in a row"],
    "streak-100": ["Hundred days", "Logged 100 days in a row"],
    "done-10": ["First ten", "Completed 10 tasks"],
    "done-100": ["A hundred done", "Completed 100 tasks"],
    "done-500": ["Five hundred", "Completed 500 tasks"],
    "first-migration": ["Mindful mover", "Migrated a task"],
    "goal-day": ["Goal reached", "Hit your daily goal"],
    "freeze-used": ["A little rest", "A freeze saved your streak"],
    "level-5": ["Level 5", "Reached level 5"],
    "level-10": ["Level 10", "Reached level 10"],
    "review-1": ["Reflector", "Wrote a weekly review"],
  },
  monthly: "Monthly",
  future: "Future",
  index: "Index",
  review: "Weekly review",
  xpGain: (n) => `+${n} XP`,
  levelUpTitle: (n) => `You reached level ${n}!`,
  levelUpBody: "Small daily lines add up.",
  goalReached: "Daily goal reached! +20 XP",
  badgeEarned: (name) => `Badge earned: ${name}`,
  streakKept: (n) => `${n}-day streak! You logged today`,
  reminder: (n) => `🔥 You're on a ${n}-day streak. Write one line today to keep it`,
  changeSignifier: "Change signifier…",
  changeHint: "Right-click (long-press on mobile) to change a signifier",
  reviewTitle: (w) => `Weekly review (${w})`,
  reviewStats: (done, days, xp) => `You logged ${days} days and completed ${done} tasks this week (${xp} XP)`,
  reviewGood: "What went well",
  reviewBad: "What didn't",
  reviewNext: "One thing to change next week",
  reviewSave: "Save",
  reviewSaved: "Weekly review saved",
  reviewFolder: "Reviews",
  cmdReview: "Write weekly review",
};

export const UI: Record<Lang, UiStrings> = { ja, en };
