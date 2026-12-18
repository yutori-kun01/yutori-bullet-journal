// 記録・経験値・連続記録・バッジの計算。
// すべてノートの中身から毎回計算する（保存しない）ので、どの端末でも同じ数字になる。

export interface DayStat {
  date: string; // YYYY-MM-DD
  total: number; // 中身のある項目の数
  done: number;
  open: number;
  migrated: number;
  scheduled: number;
  cancelled: number;
  events: number;
  notes: number;
  other: number;
}

const ITEM_RE = /^\s*[-*+] (?:\[(.)\] ?)?(.*)$/;

export interface Item {
  line: number;
  char: string | null; // null = ただの箇条書き
  text: string;
}

/** ノートの項目（フロントマター・コードブロック・中身の無い行・日付リンクだけの行は除く） */
export function listItems(content: string): Item[] {
  const out: Item[] = [];
  const lines = content.split("\n");
  let i = 0;
  if (lines[0]?.trim() === "---") {
    i = 1;
    while (i < lines.length && lines[i].trim() !== "---") i++;
    i++;
  }
  let fence = false;
  for (; i < lines.length; i++) {
    const l = lines[i];
    if (/^\s*(```|~~~)/.test(l)) {
      fence = !fence;
      continue;
    }
    if (fence) continue;
    const m = ITEM_RE.exec(l);
    if (!m) continue;
    const text = m[2].trim();
    if (!text || /^\[\[[^\]]*\]\](\s*[・·]\s*\[\[[^\]]*\]\])*$/.test(text)) continue;
    out.push({ line: i, char: m[1] ?? null, text });
  }
  return out;
}

/** 1日分のノートを数える */
export function parseDay(date: string, content: string): DayStat {
  const s: DayStat = { date, total: 0, done: 0, open: 0, migrated: 0, scheduled: 0, cancelled: 0, events: 0, notes: 0, other: 0 };
  for (const it of listItems(content)) {
    s.total++;
    switch (it.char) {
      case " ": s.open++; break;
      case "x": case "X": s.done++; break;
      case ">": s.migrated++; break;
      case "<": s.scheduled++; break;
      case "-": s.cancelled++; break;
      case "o": s.events++; break;
      case "n": case null: s.notes++; break;
      default: s.other++;
    }
  }
  return s;
}

/** 達成率（取り消し・予定・メモは数えない） */
export function rate(d: { done: number; open: number; migrated: number }): number {
  const all = d.done + d.open + d.migrated;
  return all ? d.done / all : 0;
}

/** カレンダー・草の濃さ 0〜4 */
export function heat(d: DayStat | undefined, goal: number): number {
  if (!d || !d.total) return 0;
  if (!d.done) return 1;
  const g = goal > 0 ? goal : 3;
  if (d.done >= g) return 4;
  return d.done / g >= 0.5 ? 3 : 2;
}

export interface XpRules {
  done: number;
  migrated: number;
  cancelled: number;
  logged: number;
  goalBonus: number;
}
export const XP: XpRules = { done: 10, migrated: 2, cancelled: 1, logged: 5, goalBonus: 20 };

export function dayXp(d: DayStat, goal: number): number {
  if (!d.total) return 0;
  return d.done * XP.done + d.migrated * XP.migrated + d.cancelled * XP.cancelled + XP.logged + (goal > 0 && d.done >= goal ? XP.goalBonus : 0);
}

/** レベル n に必要な累計経験値：50·n·(n−1)。1→0, 2→100, 3→300, 4→600, 5→1000 … */
export function levelFloor(level: number): number {
  return 50 * level * (level - 1);
}
export function levelOf(xp: number): { level: number; into: number; need: number; progress: number } {
  let level = 1;
  while (levelFloor(level + 1) <= xp) level++;
  const into = xp - levelFloor(level);
  const need = levelFloor(level + 1) - levelFloor(level);
  return { level, into, need, progress: need ? into / need : 0 };
}

export interface Badge {
  id: string;
  icon: string;
  earned: boolean;
}

export interface Stats {
  days: Map<string, DayStat>;
  xp: number;
  level: ReturnType<typeof levelOf>;
  streak: number;
  bestStreak: number;
  freezes: number;
  freezesUsed: number;
  todayLogged: boolean;
  today: DayStat;
  goal: number;
  totalDone: number;
  totalMigrated: number;
  loggedDays: number;
  reviews: number;
  badges: Badge[];
}

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const MAX_FREEZES = 2;

/**
 * 連続記録。何か1つでも書いた日を「記録した日」とする。
 * 7日続くごとに「おやすみ券」を1枚もらえ（最大2枚）、書けなかった日は自動で1枚使って記録を守る。
 * 今日はまだ途中なので、書いていなくても途切れない。
 */
export function computeStreak(days: Map<string, DayStat>, today: string) {
  const logged = [...days.values()].filter((d) => d.total > 0 && d.date <= today).map((d) => d.date).sort();
  let streak = 0;
  let best = 0;
  let freezes = 0;
  let used = 0;
  if (!logged.length) return { streak, best, freezes, used };
  const set = new Set(logged);
  for (let d = logged[0]; d <= today; d = addDays(d, 1)) {
    if (set.has(d)) {
      streak++;
      if (streak % 7 === 0 && freezes < MAX_FREEZES) freezes++;
    } else if (d === today) {
      // 今日はまだ途中
    } else if (freezes > 0 && streak > 0) {
      freezes--;
      used++;
    } else {
      streak = 0;
    }
    best = Math.max(best, streak);
  }
  return { streak, best, freezes, used };
}

export interface BadgeDef {
  id: string;
  icon: string;
  test: (s: Omit<Stats, "badges">) => boolean;
}

export const BADGES: BadgeDef[] = [
  { id: "first-log", icon: "🌱", test: (s) => s.loggedDays >= 1 },
  { id: "streak-3", icon: "🔥", test: (s) => s.bestStreak >= 3 },
  { id: "streak-7", icon: "🔥", test: (s) => s.bestStreak >= 7 },
  { id: "streak-30", icon: "🏆", test: (s) => s.bestStreak >= 30 },
  { id: "streak-100", icon: "👑", test: (s) => s.bestStreak >= 100 },
  { id: "done-10", icon: "✅", test: (s) => s.totalDone >= 10 },
  { id: "done-100", icon: "💯", test: (s) => s.totalDone >= 100 },
  { id: "done-500", icon: "🚀", test: (s) => s.totalDone >= 500 },
  { id: "first-migration", icon: "➡️", test: (s) => s.totalMigrated >= 1 },
  { id: "goal-day", icon: "🎯", test: (s) => [...s.days.values()].some((d) => s.goal > 0 && d.done >= s.goal) },
  { id: "freeze-used", icon: "🧊", test: (s) => s.freezesUsed >= 1 },
  { id: "level-5", icon: "⭐", test: (s) => s.level.level >= 5 },
  { id: "level-10", icon: "🌟", test: (s) => s.level.level >= 10 },
  { id: "review-1", icon: "📝", test: (s) => s.reviews >= 1 },
];

export function computeStats(dayList: DayStat[], today: string, goal: number, reviews = 0): Stats {
  const days = new Map<string, DayStat>();
  for (const d of dayList) days.set(d.date, d);
  let xp = 0;
  let totalDone = 0;
  let totalMigrated = 0;
  let loggedDays = 0;
  for (const d of days.values()) {
    if (d.date > today) continue;
    xp += dayXp(d, goal);
    totalDone += d.done;
    totalMigrated += d.migrated;
    if (d.total > 0) loggedDays++;
  }
  const st = computeStreak(days, today);
  const todayStat = days.get(today) ?? parseDay(today, "");
  const base = {
    days,
    xp,
    level: levelOf(xp),
    streak: st.streak,
    bestStreak: st.best,
    freezes: st.freezes,
    freezesUsed: st.used,
    todayLogged: todayStat.total > 0,
    today: todayStat,
    goal,
    totalDone,
    totalMigrated,
    loggedDays,
    reviews,
  };
  return { ...base, badges: BADGES.map((b) => ({ id: b.id, icon: b.icon, earned: b.test(base) })) };
}

/** 前回と比べて、何が起きたか（演出のきっかけ） */
export interface Changes {
  xpGained: number;
  levelUp: number | null;
  goalReached: boolean;
  newBadges: string[];
  streakUp: boolean;
}
export function diffStats(prev: Stats | null, next: Stats): Changes {
  if (!prev) return { xpGained: 0, levelUp: null, goalReached: false, newBadges: [], streakUp: false };
  const goalBefore = prev.goal > 0 && prev.today.date === next.today.date && prev.today.done >= prev.goal;
  const goalNow = next.goal > 0 && next.today.done >= next.goal;
  return {
    xpGained: next.xp - prev.xp,
    levelUp: next.level.level > prev.level.level ? next.level.level : null,
    goalReached: goalNow && !goalBefore && prev.today.date === next.today.date,
    newBadges: next.badges.filter((b) => b.earned && !prev.badges.find((p) => p.id === b.id)?.earned).map((b) => b.id),
    streakUp: !prev.todayLogged && next.todayLogged && prev.today.date === next.today.date,
  };
}

/** フューチャーログの、ある月の見出しの下にある項目 */
export function monthSection(content: string, heading: string): string[] {
  const lines = content.split("\n");
  const h = lines.findIndex((l) => new RegExp(`^#{1,6}\\s+${heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`).test(l));
  if (h < 0) return [];
  const out: string[] = [];
  for (let i = h + 1; i < lines.length && !/^#{1,6}\s/.test(lines[i]); i++) {
    const m = ITEM_RE.exec(lines[i]);
    if (m && m[2].trim() && m[1] !== "x" && m[1] !== "-") out.push(m[2].trim());
  }
  return out;
}
