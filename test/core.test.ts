import { test } from "node:test";
import assert from "node:assert/strict";
import moment from "moment";
import "moment/locale/ja";
import {
  appendUnderHeading, calendarLines, cycleLine, findOpenTasks, futureMonths, indexBlock,
  markLines, mergeIndex, notePath, render, setLine, INDEX_START,
  appendToDayLine, itemText, markScheduled,
} from "../src/core";
import { STRINGS } from "../src/i18n";

const ja = STRINGS.ja;
const d = moment("2026-12-18", "YYYY-MM-DD").locale("ja");

test("パスの組み立て", () => {
  assert.equal(notePath("バレットジャーナル", ja.dailyFormat, d), "バレットジャーナル/2026/12/2026-12-18.md");
  assert.equal(notePath("バレットジャーナル", ja.futureFormat, d), "バレットジャーナル/フューチャーログ/2026.md");
  assert.equal(notePath("", "YYYY-MM", d), "2026-12.md");
});

test("テンプレートの置き換え", () => {
  const out = render(ja.dailyTemplate, d, { yesterdayLink: "[[昨日]]", monthLink: "[[月]]", tomorrowLink: "[[明日]]" });
  assert.match(out, /date: 2026-12-18/);
  assert.match(out, /# 12月18日（金）/);
  assert.match(out, /\[\[昨日\]\] ・ \[\[月\]\] ・ \[\[明日\]\]/);
  assert.equal(render("{{unknown}}x", d, {}), "x");
});

test("カレンダーとフューチャーログ", () => {
  const cal = calendarLines(moment("2026-02-10"), ja).split("\n");
  assert.equal(cal.length, 28);
  assert.equal(cal[0], "- 1 日 "); // 2026-02-01 は日曜
  assert.equal(futureMonths(ja).match(/^## /gm)!.length, 12);
});

test("未完了タスクを探す（フロントマター・コード・空のタスクは除く）", () => {
  const c = ["---", "x: - [ ] no", "---", "- [ ] 買い物", "- [x] 済み", "  - [ ] 子タスク", "- [ ] ", "```", "- [ ] コード", "```", "* [ ] 星でも"].join("\n");
  assert.deepEqual(findOpenTasks(c).map((t) => t.text), ["買い物", "子タスク", "星でも"]);
});

test("移行の印をつける", () => {
  const c = "- [ ] a\n- [x] b\n- [ ] c";
  assert.equal(markLines(c, [0, 1, 2], ">"), "- [>] a\n- [x] b\n- [>] c");
});

test("見出しの下に足す・空のタスクは片づける", () => {
  const c = "# 12月\n\n## タスク\n- [ ] \n\n## ふり返り\nよかった";
  const out = appendUnderHeading(c, "タスク", ["- [ ] 移ってきた"]);
  assert.equal(out, "# 12月\n\n## タスク\n- [ ] 移ってきた\n\n## ふり返り\nよかった");
  const out2 = appendUnderHeading("# 日\n- [ ] 今日の", "移行してきたタスク", ["- [ ] 昨日の"]);
  assert.equal(out2, "# 日\n- [ ] 今日の\n\n## 移行してきたタスク\n- [ ] 昨日の\n");
  const out3 = appendUnderHeading(out2, "移行してきたタスク", ["- [ ] もう1つ"]);
  assert.match(out3, /- \[ \] 昨日の\n- \[ \] もう1つ$/);
});

test("記号の切り替えと指定", () => {
  assert.equal(cycleLine("- [ ] a"), "- [x] a");
  assert.equal(cycleLine("- [x] a"), "- [>] a");
  assert.equal(cycleLine("- [-] a"), "- [ ] a");
  assert.equal(cycleLine("- [o] a"), "- [ ] a");
  assert.equal(cycleLine("- メモ"), "- [ ] メモ");
  assert.equal(cycleLine("ただの文"), "- [ ] ただの文");
  assert.equal(cycleLine("  - [ ] 子"), "  - [x] 子");
  assert.equal(setLine("- [ ] 会議", "o"), "- [o] 会議");
});

test("インデックスの差し替えは印の中だけ", () => {
  const block = indexBlock(ja, { future: [{ path: "B/フューチャーログ/2026.md", label: "2026" }], monthly: [], collections: [] });
  assert.match(block, /\[\[B\/フューチャーログ\/2026\|2026\]\]/);
  assert.match(block, /（まだありません）/);
  const first = mergeIndex("# インデックス\n手書きのメモ", block);
  const second = mergeIndex(first + "\n最後のメモ", block.replace("2026", "2027"));
  assert.match(second, /手書きのメモ/);
  assert.match(second, /最後のメモ/);
  assert.equal(second.split(INDEX_START).length, 2);
});

test("テンプレートの空のタスクは行末に空白がある（Obsidian がタスクと認識するため）", () => {
  for (const lang of ["ja", "en"] as const) {
    const s = STRINGS[lang];
    for (const t of [s.dailyTemplate, s.monthlyTemplate]) assert.match(t, /^- \[ \] $/m);
  }
});

test("ノートの最後に項目を足す・行の記号を変える", async () => {
  const { appendItems, setLineAt } = await import("../src/core");
  assert.equal(appendItems("# 見出し\nリンク\n\n- [ ] \n", ["- [ ] a"]), "# 見出し\nリンク\n\n- [ ] a\n");
  assert.equal(appendItems("# h\n- [x] b\n", ["- [o] c"]), "# h\n- [x] b\n- [o] c\n");
  assert.equal(setLineAt("a\n- [ ] b\n", 1, "x"), "a\n- [x] b\n");
});

test("予定へ回す：本文の取り出しと、元の行の印", () => {
  assert.equal(itemText("- [ ] 歯医者の予約"), "歯医者の予約");
  assert.equal(itemText("  - [<] 歯医者 → [[a/b|12/24]]"), "歯医者");
  assert.equal(itemText("- メモ"), "メモ");
  assert.equal(markScheduled("- [ ] 歯医者", "[[x|12/24]]"), "- [<] 歯医者 → [[x|12/24]]");
  assert.equal(markScheduled("- [<] 歯医者 → [[y|1月]]", "[[x|2月]]"), "- [<] 歯医者 → [[x|2月]]");
});

test("マンスリーの1日1行に書き足す", () => {
  const c = "## カレンダー\n- 23 水 \n- 24 木 \n- 25 金 映画\n";
  assert.equal(appendToDayLine(c, 24, "打ち合わせ"), "## カレンダー\n- 23 水 \n- 24 木 打ち合わせ\n- 25 金 映画\n");
  assert.equal(appendToDayLine(c, 25, "ごはん"), "## カレンダー\n- 23 水 \n- 24 木 \n- 25 金 映画 ・ ごはん\n");
  assert.equal(appendToDayLine(c, 2, "x"), null);
  assert.equal(appendToDayLine("- [x] 1 火 \n- 10 木 \n", 1, "a"), "- [x] 1 火 a\n- 10 木 \n");
});

test("見出しの下に足すとき、中身の無い「- 」も片づける", () => {
  const c = "## 1月\n- \n\n## 2月\n- \n";
  assert.equal(appendUnderHeading(c, "1月", ["- [ ] 歯医者"]), "## 1月\n- [ ] 歯医者\n\n## 2月\n- \n");
});
