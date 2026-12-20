// Obsidian に依存しない部分（試験しやすいように分けている）
import type { Moment } from "./time";
import type { Strings } from "./i18n";

/** チェックボックスの中の文字 = 記号 */
export const SIGNIFIERS = [" ", "x", ">", "<", "-", "o", "n", "*", "!"] as const;
/** 「記号を切り替え」で回す順番（タスクの一生） */
export const CYCLE = [" ", "x", ">", "<", "-"];

const TASK_RE = /^(\s*)([-*+]) \[(.)\] ?(.*)$/;
const LIST_RE = /^(\s*)([-*+]) (.*)$/;

export function link(path: string, label?: string): string {
  const target = path.replace(/\.md$/, "");
  return label ? `[[${target}|${label}]]` : `[[${target}]]`;
}

export function notePath(root: string, format: string, date: Moment): string {
  const rel = date.format(format);
  return (root ? `${root.replace(/\/+$/, "")}/` : "") + `${rel}.md`;
}

/** {{date}} {{date:書式}} {{名前}} を置き換える。知らない名前は空にする */
export function render(template: string, date: Moment, vars: Record<string, string>): string {
  return template.replace(/\{\{\s*([a-zA-Z]+)(?::([^}]*))?\s*\}\}/g, (_all, key: string, fmt?: string) => {
    if (key === "date") return date.format(fmt ? fmt.trim() : "YYYY-MM-DD");
    return vars[key] ?? "";
  });
}

/** マンスリーログのカレンダー（1日1行） */
export function calendarLines(month: Moment, s: Strings): string {
  const start = month.clone().startOf("month");
  const days = start.daysInMonth();
  const out: string[] = [];
  for (let d = 0; d < days; d++) {
    const day = start.clone().add(d, "days");
    out.push(`- ${day.date()} ${s.weekdays[day.day()]} `);
  }
  return out.join("\n");
}

/** フューチャーログの12か月の見出し */
export function futureMonths(s: Strings): string {
  const out: string[] = [];
  for (let m = 1; m <= 12; m++) out.push(`## ${s.monthName(m)}\n- \n`);
  return out.join("\n");
}

/** フロントマターとコードブロックの中を除いた行番号の集合 */
function contentLines(lines: string[]): Set<number> {
  const ok = new Set<number>();
  let i = 0;
  if (lines[0]?.trim() === "---") {
    i = 1;
    while (i < lines.length && lines[i].trim() !== "---") i++;
    i++;
  }
  let fence = false;
  for (; i < lines.length; i++) {
    if (/^\s*(```|~~~)/.test(lines[i])) {
      fence = !fence;
      continue;
    }
    if (!fence) ok.add(i);
  }
  return ok;
}

export interface OpenTask {
  line: number;
  text: string;
}

/** 未完了タスク（中身のある `- [ ]` の行） */
export function findOpenTasks(content: string): OpenTask[] {
  const lines = content.split("\n");
  const ok = contentLines(lines);
  const out: OpenTask[] = [];
  lines.forEach((l, i) => {
    if (!ok.has(i)) return;
    const m = TASK_RE.exec(l);
    if (m && m[3] === " " && m[4].trim()) out.push({ line: i, text: m[4].trim() });
  });
  return out;
}

/** 指定した行の未完了タスクの記号を変える（もう未完了でない行は触らない） */
export function markLines(content: string, lineNumbers: number[], char: string): string {
  const lines = content.split("\n");
  const target = new Set(lineNumbers);
  return lines
    .map((l, i) => {
      if (!target.has(i)) return l;
      const m = TASK_RE.exec(l);
      if (!m || m[3] !== " ") return l;
      return `${m[1]}${m[2]} [${char}] ${m[4]}`.replace(/ $/, "");
    })
    .join("\n");
}

/** 見出しの下にタスクを足す。見出しが無ければ最後に作る。中身の無い `- [ ]` は片づける */
export function appendUnderHeading(content: string, heading: string, items: string[]): string {
  if (!items.length) return content;
  const lines = content.split("\n");
  const hRe = new RegExp(`^(#{1,6})\\s+${heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`);
  const h = lines.findIndex((l) => hRe.test(l));
  if (h < 0) {
    const body = content.replace(/\s*$/, "");
    return `${body}\n\n## ${heading}\n${items.join("\n")}\n`;
  }
  const level = hRe.exec(lines[h])![1].length;
  let end = h + 1;
  while (end < lines.length) {
    const m = /^(#{1,6})\s/.exec(lines[end]);
    if (m && m[1].length <= level) break;
    end++;
  }
  // 中身の無い「- 」「- [ ] 」は、書き足すときに片づける
  const section = lines.slice(h + 1, end).filter((l) => !/^\s*[-*+](?: \[ \])?\s*$/.test(l));
  while (section.length && section[section.length - 1].trim() === "") section.pop();
  const after = lines.slice(end);
  const merged = [...lines.slice(0, h + 1), ...section, ...items, ...(after.length ? [""] : []), ...after];
  return merged.join("\n");
}

/** 行の記号を、タスクの一生の順に1つ進める */
export function cycleLine(line: string): string {
  const m = TASK_RE.exec(line);
  if (m) {
    const i = CYCLE.indexOf(m[3]);
    const next = CYCLE[(i + 1) % CYCLE.length];
    return `${m[1]}${m[2]} [${next}] ${m[4]}`;
  }
  return setLine(line, " ");
}

/** 行の記号を指定のものにする。タスクでない行はタスクにする */
export function setLine(line: string, char: string): string {
  const t = TASK_RE.exec(line);
  if (t) return `${t[1]}${t[2]} [${char}] ${t[4]}`;
  const l = LIST_RE.exec(line);
  if (l) return `${l[1]}${l[2]} [${char}] ${l[3]}`;
  const indent = /^\s*/.exec(line)![0];
  return `${indent}- [${char}] ${line.trim()}`;
}

export const INDEX_START = "<!-- yutori-bullet-journal:index:start -->";
export const INDEX_END = "<!-- yutori-bullet-journal:index:end -->";

export interface IndexEntry {
  path: string;
  label: string;
}

export function indexBlock(
  s: Strings,
  data: { future: IndexEntry[]; monthly: IndexEntry[]; collections: IndexEntry[] },
): string {
  const section = (title: string, list: IndexEntry[]) =>
    `## ${title}\n` + (list.length ? list.map((e) => `- ${link(e.path, e.label)}`).join("\n") : `- ${s.indexEmpty}`);
  return [
    INDEX_START,
    section(s.indexFuture, data.future),
    "",
    section(s.indexMonthly, data.monthly),
    "",
    section(s.indexCollections, data.collections),
    INDEX_END,
  ].join("\n");
}

/** インデックスの自動部分だけを差し替える（印の外の手書きは残す） */
export function mergeIndex(existing: string, block: string): string {
  const a = existing.indexOf(INDEX_START);
  const b = existing.indexOf(INDEX_END);
  if (a >= 0 && b > a) return existing.slice(0, a) + block + existing.slice(b + INDEX_END.length);
  return `${existing.replace(/\s*$/, "")}\n\n${block}\n`;
}

/** ノートの最後に項目を足す。中身の無い `- [ ]` は片づける */
export function appendItems(content: string, items: string[]): string {
  if (!items.length) return content;
  const lines = content.split("\n").filter((l) => !/^\s*[-*+] \[ \]\s*$/.test(l));
  while (lines.length && lines[lines.length - 1].trim() === "") lines.pop();
  const last = lines[lines.length - 1] ?? "";
  const gap = /^\s*[-*+] /.test(last) ? [] : [""];
  return [...lines, ...gap, ...items, ""].join("\n");
}

/** 指定した行の記号を変える（リストの行でなければそのまま） */
export function setLineAt(content: string, line: number, char: string): string {
  const lines = content.split("\n");
  if (line < 0 || line >= lines.length) return content;
  lines[line] = setLine(lines[line], char);
  return lines.join("\n");
}

/** 行の本文（記号・リストの印・行き先リンクを除いたもの） */
export function itemText(line: string): string {
  const t = TASK_RE.exec(line);
  const l = LIST_RE.exec(line);
  const body = t ? t[4] : l ? l[3] : line.trim();
  return body.replace(/\s*→\s*\[\[[^\]]*\]\]\s*$/, "").trim();
}

/** 予定へ回した元の行：記号を < にして、行き先へのリンクをつける */
export function markScheduled(line: string, target: string): string {
  const base = setLine(line, "<").replace(/\s*→\s*\[\[[^\]]*\]\]\s*$/, "").replace(/\s+$/, "");
  return `${base} → ${target}`;
}

/**
 * マンスリーログの1日1行（「- 24 木 」）に予定を書き足す。
 * 中身があれば「・」でつなぐ。その日の行が無ければ null
 */
export function appendToDayLine(content: string, day: number, text: string): string | null {
  const lines = content.split("\n");
  const re = new RegExp(`^([-*+] (?:\\[.\\] )?${day} \\S+)(.*)$`);
  const i = lines.findIndex((l) => re.test(l));
  if (i < 0) return null;
  const m = re.exec(lines[i])!;
  const rest = m[2].trim();
  lines[i] = rest ? `${m[1]} ${rest} ・ ${text}` : `${m[1]} ${text}`;
  return lines.join("\n");
}
