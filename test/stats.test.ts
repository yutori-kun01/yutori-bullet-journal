import { test } from "node:test";
import assert from "node:assert/strict";
import { computeStats, computeStreak, dayXp, diffStats, levelOf, monthSection, parseDay, DayStat } from "../src/stats";

const day = (date: string, body: string) => parseDay(date, body);
const logged = (date: string, done = 1) => day(date, Array.from({ length: done }, (_, i) => `- [x] t${i}`).join("\n"));

test("1日の数え方", () => {
  const d = day("2026-12-18", "---\ntype: x\n---\n# 見出し\n- [ ] a\n- [x] b\n- [>] c\n- [<] d\n- [-] e\n- [o] f\n- [n] g\n- メモ\n- [ ] \n```\n- [x] コード\n```");
  assert.deepEqual(
    { total: d.total, open: d.open, done: d.done, migrated: d.migrated, scheduled: d.scheduled, cancelled: d.cancelled, events: d.events, notes: d.notes },
    { total: 8, open: 1, done: 1, migrated: 1, scheduled: 1, cancelled: 1, events: 1, notes: 2 },
  );
  assert.equal(day("2026-12-18", "# 12月18日\n[[a|←]] ・ [[b|→]]\n\n- [ ] ").total, 0, "テンプレートのままなら0件");
});

test("経験値とレベル", () => {
  assert.equal(dayXp(logged("2026-12-18", 3), 3), 3 * 10 + 5 + 20);
  assert.equal(dayXp(parseDay("2026-12-18", ""), 3), 0);
  assert.deepEqual(levelOf(0), { level: 1, into: 0, need: 100, progress: 0 });
  assert.equal(levelOf(99).level, 1);
  assert.equal(levelOf(100).level, 2);
  assert.equal(levelOf(1000).level, 5);
  assert.equal(levelOf(350).into, 50);
});

test("連続記録：今日はまだ書いていなくても途切れない", () => {
  const days = new Map<string, DayStat>([["2026-12-16", logged("2026-12-16")], ["2026-12-17", logged("2026-12-17")]]);
  assert.equal(computeStreak(days, "2026-12-18").streak, 2);
  days.set("2026-12-18", logged("2026-12-18"));
  assert.equal(computeStreak(days, "2026-12-18").streak, 3);
});

test("連続記録：おやすみ券は7日ごとに1枚、休んだ日に自動で使う", () => {
  const days = new Map<string, DayStat>();
  for (let i = 1; i <= 7; i++) days.set(`2026-12-0${i}`, logged(`2026-12-0${i}`));
  // 8日は休み、9日・10日は書いた
  days.set("2026-12-09", logged("2026-12-09"));
  days.set("2026-12-10", logged("2026-12-10"));
  const r = computeStreak(days, "2026-12-10");
  assert.equal(r.used, 1);
  assert.equal(r.streak, 9);
  assert.equal(r.freezes, 0);
  // 券が無い状態で休むと途切れる
  days.set("2026-12-12", logged("2026-12-12"));
  assert.equal(computeStreak(days, "2026-12-12").streak, 1);
  assert.equal(computeStreak(days, "2026-12-12").best, 9);
});

test("全体の計算とバッジ・変化の検出", () => {
  const before = computeStats([logged("2026-12-18", 2)], "2026-12-18", 3);
  assert.equal(before.badges.find((b) => b.id === "first-log")!.earned, true);
  assert.equal(before.badges.find((b) => b.id === "goal-day")!.earned, false);
  const after = computeStats([logged("2026-12-18", 3)], "2026-12-18", 3);
  const ch = diffStats(before, after);
  assert.equal(ch.xpGained, 10 + 20);
  assert.equal(ch.goalReached, true);
  assert.deepEqual(ch.newBadges, ["goal-day"]);
  const empty = computeStats([], "2026-12-18", 3);
  const first = computeStats([logged("2026-12-18", 1)], "2026-12-18", 3);
  assert.equal(diffStats(empty, first).streakUp, true);
});

test("フューチャーログの月の項目", () => {
  const c = "# 2026\n## 12月\n- 24日 クリスマス会\n- [x] 済み\n- \n## 1月\n- 初詣";
  assert.deepEqual(monthSection(c, "12月"), ["24日 クリスマス会"]);
  assert.deepEqual(monthSection(c, "1月"), ["初詣"]);
});

test("濃さと達成率", async () => {
  const { heat, rate } = await import("../src/stats");
  assert.equal(heat(undefined, 3), 0);
  assert.equal(heat(day("d", "- [ ] a"), 3), 1);
  assert.equal(heat(logged("d", 1), 3), 2);
  assert.equal(heat(logged("d", 2), 3), 3);
  assert.equal(heat(logged("d", 3), 3), 4);
  assert.equal(rate({ done: 1, open: 2, migrated: 1 }), 0.25);
});
