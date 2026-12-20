// ノートの画面を整える：上に「ヘッダー」（日付・進み具合・移動ボタン）を出し、
// マンスリーの1日1行・フューチャーの月の見出しなどに印をつけて、CSS で見た目を整える。
// ノートの中身（Markdown）は一切書き換えない。
import { RangeSetBuilder } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView, ViewPlugin, ViewUpdate } from "@codemirror/view";
import { MarkdownPostProcessorContext, MarkdownView, TFile, editorInfoField, setIcon } from "obsidian";
import type YutoriBulletJournal from "./main";
import { icon } from "./icons";
import { isFull, motionOn, pop } from "./fx";
import { dayXp, heat, listItems, rate } from "./stats";
import { moment, type Moment } from "./time";

export type NoteKind = "daily" | "monthly" | "future" | "index" | "key" | "collection" | "review";
export interface NoteInfo {
  kind: NoteKind;
  date: Moment | null;
}

const TYPES: Record<string, NoteKind> = {
  "bujo-daily": "daily",
  "bujo-monthly": "monthly",
  "bujo-future": "future",
  "bujo-index": "index",
  "bujo-key": "key",
  "bujo-collection": "collection",
  "bujo-review": "review",
};
const WEEKDAY = /^(日|月|火|水|木|金|土|Sun|Mon|Tue|Wed|Thu|Fri|Sat)(?=\s|$)/;
const NAV_LINE = /^\s*(\[\[[^\]]+\]\]\s*[・·|]?\s*)+$/;
const SMOOTH = "cubic-bezier(0.22, 1, 0.36, 1)";

/** このノートが何のログか */
export function noteInfo(plugin: YutoriBulletJournal, f: TFile | null | undefined): NoteInfo | null {
  if (!f || f.extension !== "md" || !plugin.isJournalFile(f)) return null;
  const fm = plugin.app.metadataCache.getFileCache(f)?.frontmatter;
  const type = typeof fm?.type === "string" ? TYPES[fm.type] : undefined;
  const daily = plugin.dailyDateOf(f.path);
  if (type === "daily" || (!type && daily)) {
    const raw = daily ?? (typeof fm?.date === "string" ? fm.date : null);
    const m = raw ? moment(raw, "YYYY-MM-DD", true) : null;
    return { kind: "daily", date: m?.isValid() ? m : null };
  }
  const rel = plugin.relPath(f.path);
  if (type === "monthly" || (!type && rel && moment(rel, plugin.settings.monthlyFormat, true).isValid())) {
    let m = typeof fm?.month === "string" ? moment(fm.month, "YYYY-MM", true) : null;
    if (!m?.isValid() && rel) m = moment(rel, plugin.settings.monthlyFormat, true);
    return { kind: "monthly", date: m?.isValid() ? m : null };
  }
  if (type === "future" || (!type && rel && moment(rel, plugin.settings.futureFormat, true).isValid())) {
    const yr: unknown = fm?.year;
    let m = typeof yr === "number" || typeof yr === "string" ? moment(String(yr), "YYYY", true) : null;
    if (!m?.isValid() && rel) m = moment(rel, plugin.settings.futureFormat, true);
    return { kind: "future", date: m?.isValid() ? m : null };
  }
  if (type) return { kind: type, date: null };
  return null;
}

// ---------- 行の印（編集画面と読み取り画面で共通） ----------
interface LineMark {
  cls: string[];
  /** 「12 土」の部分（行の中の文字位置） */
  tag?: [number, number];
}

/** ノート全体を見て、印をつける行を決める */
export function analyze(plugin: YutoriBulletJournal, text: string, info: NoteInfo): Map<number, LineMark> {
  const out = new Map<number, LineMark>();
  const lines = text.split("\n");
  let i = 0;
  if (lines[0]?.trim() === "---") {
    i = 1;
    while (i < lines.length && lines[i].trim() !== "---") i++;
    i++;
  }
  const hero = plugin.settings.noteHeader;
  const titled = info.kind === "daily" || info.kind === "monthly" || info.kind === "future";
  // 一番上の見出しと、その下の「前の日・次の日」のリンク行は、ヘッダーに任せる
  for (let j = i; j < lines.length; j++) {
    if (!lines[j].trim()) continue;
    if (/^# /.test(lines[j])) {
      if (hero && titled) out.set(j, { cls: ["ybj-hide-line"] });
      let k = j + 1;
      while (k < lines.length && !lines[k].trim()) k++;
      if (hero && k < lines.length && NAV_LINE.test(lines[k])) out.set(k, { cls: ["ybj-hide-line"] });
    }
    break;
  }
  const today = plugin.today();
  if (info.kind === "monthly" && info.date) {
    const month = info.date;
    const sameMonth = month.format("YYYY-MM") === today.format("YYYY-MM");
    const past = month.format("YYYY-MM") < today.format("YYYY-MM");
    for (let j = i; j < lines.length; j++) {
      const m = /^([-*+] (?:\[.\] )?)(\d{1,2}) (\S+)/.exec(lines[j]);
      if (!m || !WEEKDAY.test(m[3])) continue;
      const day = Number(m[2]);
      if (day < 1 || day > 31) continue;
      const d = month.clone().date(Math.min(day, month.daysInMonth()));
      const cls = ["ybj-dayline"];
      const wd = d.day();
      if (wd === 0) cls.push("is-sun");
      if (wd === 6) cls.push("is-sat");
      if (sameMonth && day === today.date()) cls.push("is-today");
      else if (past || (sameMonth && day < today.date())) cls.push("is-past");
      const rest = lines[j].slice(m[0].length).trim();
      if (!rest) cls.push("is-empty");
      const start = m[1].length;
      out.set(j, { cls, tag: [start, start + m[2].length + 1 + m[3].length] });
    }
  }
  if (info.kind === "future" && info.date) {
    const names: string[] = [];
    for (let n = 1; n <= 12; n++) names.push(plugin.s.monthName(n));
    const y = info.date.format("YYYY");
    const nowY = today.format("YYYY");
    for (let j = i; j < lines.length; j++) {
      const m = /^## (.+?)\s*$/.exec(lines[j]);
      if (!m) continue;
      const idx = names.indexOf(m[1]);
      if (idx < 0) continue;
      const cls = ["ybj-monthline"];
      if (y === nowY && idx === today.month()) cls.push("is-current");
      else if (y < nowY || (y === nowY && idx < today.month())) cls.push("is-past");
      out.set(j, { cls });
    }
  }
  return out;
}

// ---------- 編集画面（Live Preview） ----------
export function journalEditorExtension(plugin: YutoriBulletJournal) {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      private version = plugin.decoVersion;
      private path: string | undefined;
      constructor(view: EditorView) {
        this.decorations = this.build(view);
      }
      update(u: ViewUpdate) {
        // ノートを開いた直後はファイルがまだ分からないことがあるので、ファイルが変わったときも作り直す
        const path = u.state.field(editorInfoField, false)?.file?.path;
        if (u.docChanged || this.version !== plugin.decoVersion || path !== this.path) {
          this.version = plugin.decoVersion;
          this.decorations = this.build(u.view);
        }
      }
      build(view: EditorView): DecorationSet {
        const b = new RangeSetBuilder<Decoration>();
        const file = view.state.field(editorInfoField, false)?.file;
        this.path = file?.path;
        const info = noteInfo(plugin, file);
        if (!info) return b.finish();
        const doc = view.state.doc;
        const marks = analyze(plugin, doc.toString(), info);
        const sorted = [...marks.entries()].sort((a, c) => a[0] - c[0]);
        for (const [n, mark] of sorted) {
          if (n + 1 > doc.lines) continue;
          const line = doc.line(n + 1);
          b.add(line.from, line.from, Decoration.line({ class: mark.cls.join(" ") }));
          if (mark.tag && line.from + mark.tag[1] <= line.to) {
            b.add(line.from + mark.tag[0], line.from + mark.tag[1], Decoration.mark({ class: "ybj-daytag" }));
          }
        }
        return b.finish();
      }
    },
    {
      decorations: (v) => v.decorations,
      eventHandlers: {
        mousedown(e: MouseEvent, view: EditorView) {
          const tag = (e.target as HTMLElement | null)?.closest?.(".ybj-daytag");
          if (!tag) return false;
          const line = view.state.doc.lineAt(view.posAtDOM(tag));
          e.preventDefault();
          view.dispatch({ selection: { anchor: line.to } });
          view.focus();
          return true;
        },
      },
    },
  );
}

// ---------- 読み取り画面 ----------
export function decorateReading(plugin: YutoriBulletJournal, el: HTMLElement, ctx: MarkdownPostProcessorContext) {
  const f = plugin.app.vault.getFileByPath(ctx.sourcePath);
  const info = noteInfo(plugin, f);
  if (!info) return;
  const sec = ctx.getSectionInfo(el);
  if (!sec) return;
  const marks = analyze(plugin, sec.text, info);
  // 見出し・リンク行のまるごと
  let all = true;
  for (let n = sec.lineStart; n <= sec.lineEnd; n++) if (!marks.get(n)?.cls.includes("ybj-hide-line")) all = false;
  if (all) el.addClass("ybj-hide-block");
  el.querySelectorAll<HTMLElement>("li[data-line]").forEach((li) => {
    const mark = marks.get(sec.lineStart + Number(li.getAttr("data-line")));
    if (!mark) return;
    li.addClasses(mark.cls);
    if (!mark.tag) return;
    // 先頭の文字の「12 土」を包む
    const walker = el.ownerDocument.createTreeWalker(li, NodeFilter.SHOW_TEXT);
    const node = walker.nextNode() as Text | null;
    if (!node) return;
    const m = /^\s*(\d{1,2} \S+)/.exec(node.data);
    if (!m) return;
    const startAt = node.data.indexOf(m[1]);
    const tagNode = node.splitText(startAt);
    tagNode.splitText(m[1].length);
    const span = createSpan({ cls: "ybj-daytag" });
    tagNode.replaceWith(span);
    span.appendChild(tagNode);
  });
  const head = marks.get(sec.lineStart);
  if (head?.cls.includes("ybj-monthline") && el.querySelector("h2")) el.addClasses(head.cls);
}

// ---------- ヘッダー ----------
function navButton(parent: HTMLElement, iconName: string, label: string, onClick: () => void, cls = "") {
  const b = parent.createEl("button", { cls: ["ybj-hero-btn", ...cls.split(" ").filter(Boolean)], attr: { "aria-label": label } });
  setIcon(b, iconName);
  b.addEventListener("click", (e) => {
    e.preventDefault();
    onClick();
  });
  return b;
}

function textButton(parent: HTMLElement, text: string, label: string, onClick: () => void, cls = "") {
  const b = parent.createEl("button", { cls: ["ybj-hero-link", ...cls.split(" ").filter(Boolean)], text, attr: { "aria-label": label } });
  b.addEventListener("click", (e) => {
    e.preventDefault();
    onClick();
  });
  return b;
}

function bar(parent: HTMLElement, value: number, prev: number | null, done = false) {
  const wrap = parent.createDiv({ cls: ["ybj-hero-bar", ...(done ? ["is-full"] : [])] });
  const fill = wrap.createDiv({ cls: "ybj-hero-bar-fill" });
  const v = Math.max(0, Math.min(1, value));
  fill.setCssProps({ "--ybj-fill": String(v) });
  if (motionOn() && prev !== v) {
    fill.animate([{ transform: `scaleX(${prev ?? 0})` }, { transform: `scaleX(${v})` }], { duration: prev === null ? 700 : 450, easing: SMOOTH, delay: prev === null ? 120 : 0 });
  }
  return wrap;
}

function chip(parent: HTMLElement, text: string, cls = "") {
  return parent.createSpan({ cls: ["ybj-hero-chip", ...cls.split(" ").filter(Boolean)], text });
}

/** 開いているノートの画面に、ヘッダーをつける（無ければ作り、数字が変わったら作り直す） */
export function ensureHero(plugin: YutoriBulletJournal, view: MarkdownView) {
  const info = plugin.settings.noteHeader ? noteInfo(plugin, view.file) : null;
  const targets: { host: HTMLElement; before: Element | null }[] = [];
  const src = view.contentEl.querySelector<HTMLElement>(".markdown-source-view .cm-sizer");
  if (src) targets.push({ host: src, before: src.querySelector(":scope > .cm-contentContainer") });
  // 読み取り画面は中身を描き直すたびに sizer の中を入れ替えるので、その外（すぐ上）に置く
  const rd = view.contentEl.querySelector<HTMLElement>(".markdown-reading-view .markdown-preview-view");
  if (rd) targets.push({ host: rd, before: rd.querySelector(":scope > .markdown-preview-sizer") });
  for (const { host, before } of targets) {
    const old = host.querySelector<HTMLElement>(":scope > .ybj-hero");
    if (!info || !view.file) {
      old?.remove();
      continue;
    }
    const key = `${view.file.path}|${plugin.heroKey(info, view)}`;
    if (old && old.dataset.key === key) continue;
    // 入力欄に書いている途中なら作り直さない（あとで）
    if (old && old.dataset.path === view.file.path && old.contains(old.ownerDocument.activeElement)) continue;
    const samePath = old?.dataset.path === view.file.path;
    const prevFill = samePath && old?.dataset.fill ? Number(old.dataset.fill) : null;
    const el = createDiv({ cls: ["ybj-hero", `ybj-hero-${info.kind}`] });
    el.dataset.key = key;
    el.dataset.path = view.file.path;
    buildHero(plugin, el, info, view, prevFill);
    if (old) old.replaceWith(el);
    else host.insertBefore(el, before && before.parentElement === host ? before : null);
    if (!samePath && motionOn()) {
      el.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: SMOOTH });
      if (isFull()) {
        el.querySelectorAll(".ybj-mini-day, .ybj-mini-month").forEach((c, n) =>
          c.animate([{ opacity: 0, transform: "scale(0.6)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: 80 + n * 9, easing: SMOOTH, fill: "backwards" }),
        );
      }
    }
    if (samePath && prevFill !== null && Number(el.dataset.fill) > prevFill && motionOn()) {
      el.addClass("is-flash");
      window.setTimeout(() => el.removeClass("is-flash"), 900);
    }
  }
}

function buildHero(plugin: YutoriBulletJournal, el: HTMLElement, info: NoteInfo, view: MarkdownView, prevFill: number | null) {
  const h = plugin.ui.hero;
  const lang = plugin.settings.lang;
  const today = plugin.today();
  const top = el.createDiv({ cls: "ybj-hero-top" });
  const eyebrow = top.createDiv({ cls: "ybj-hero-eyebrow" });
  const tools = top.createDiv({ cls: "ybj-hero-tools" });
  const main = el.createDiv({ cls: "ybj-hero-main" });

  if (info.kind === "daily" && info.date) {
    const d = info.date.clone().locale(lang);
    const key = d.format("YYYY-MM-DD");
    const ds = plugin.stats?.days.get(key);
    const goal = plugin.settings.dailyGoal;
    textButton(eyebrow, plugin.monthTitle(d), h.monthly, () => void plugin.openMonthly(d));
    navButton(tools, "chevron-left", h.prevDay, () => void plugin.openDaily(d.clone().subtract(1, "day")));
    if (key !== plugin.todayKey()) textButton(tools, h.goToday, h.goToday, () => void plugin.openDaily(today), "is-pill");
    navButton(tools, "chevron-right", h.nextDay, () => void plugin.openDaily(d.clone().add(1, "day")));
    navButton(tools, "layout-dashboard", h.dashboard, () => void plugin.openDashboard());

    const date = main.createDiv({ cls: "ybj-hero-date" });
    date.createDiv({ cls: "ybj-hero-big", text: String(d.date()) });
    const sub = date.createDiv({ cls: "ybj-hero-sub" });
    const wd = d.day();
    sub.createDiv({ cls: ["ybj-hero-weekday", ...(wd === 0 ? ["is-sun"] : wd === 6 ? ["is-sat"] : [])], text: d.format("dddd") });
    const diff = daysBetween(plugin.todayKey(), key);
    sub.createDiv({ cls: ["ybj-hero-rel", ...(diff === 0 ? ["is-today"] : [])], text: h.relative(diff) });

    const side = main.createDiv({ cls: "ybj-hero-side" });
    const met = !!ds && goal > 0 && ds.done >= goal;
    const badge = side.createDiv({ cls: ["ybj-hero-goal", ...(met ? ["is-met"] : [])] });
    icon(badge, met ? "star" : "target", 30);
    badge.createDiv({ cls: "ybj-hero-goal-text", text: met ? h.goalMet : h.goal(ds?.done ?? 0, goal) });

    const actionable = (ds?.done ?? 0) + (ds?.open ?? 0);
    const value = actionable ? (ds?.done ?? 0) / actionable : 0;
    el.dataset.fill = String(value);
    bar(el, value, prevFill, actionable > 0 && value >= 1);
    const chips = el.createDiv({ cls: "ybj-hero-chips" });
    if (!ds || !ds.total) chip(chips, h.empty, "is-muted");
    else {
      chip(chips, h.done(ds.done), "is-done");
      if (ds.open) chip(chips, h.open(ds.open));
      if (ds.events) chip(chips, h.events(ds.events), "is-event");
      chip(chips, h.xp(dayXp(ds, goal)), "is-xp");
    }
    return;
  }

  if (info.kind === "monthly" && info.date) {
    const m = info.date.clone().locale(lang).startOf("month");
    textButton(eyebrow, `${m.format("YYYY")} ${h.future}`, h.future, () => void plugin.openFuture(m));
    navButton(tools, "chevron-left", h.prevMonth, () => void plugin.openMonthly(m.clone().subtract(1, "month")));
    if (m.format("YYYY-MM") !== today.format("YYYY-MM")) textButton(tools, h.goToday, h.goToday, () => void plugin.openMonthly(today), "is-pill");
    navButton(tools, "chevron-right", h.nextMonth, () => void plugin.openMonthly(m.clone().add(1, "month")));
    navButton(tools, "layout-dashboard", h.dashboard, () => void plugin.openDashboard());

    const date = main.createDiv({ cls: "ybj-hero-date" });
    const big = date.createDiv({ cls: "ybj-hero-big", text: h.bigMonth(m.month() + 1) });
    if (h.monthUnit) big.createSpan({ cls: "ybj-hero-unit", text: h.monthUnit });
    const sub = date.createDiv({ cls: "ybj-hero-sub" });
    sub.createDiv({ cls: "ybj-hero-weekday", text: m.format("YYYY") });
    sub.createDiv({ cls: "ybj-hero-rel", text: h.monthly });

    // 小さなカレンダー（押すとその日のログ）
    const mini = main.createDiv({ cls: "ybj-hero-side ybj-mini" });
    const grid = mini.createDiv({ cls: "ybj-mini-grid" });
    const lead = m.day();
    for (let n = 0; n < lead; n++) grid.createDiv({ cls: "ybj-mini-pad" });
    const todayKey = plugin.todayKey();
    let logged = 0;
    for (let n = 0; n < m.daysInMonth(); n++) {
      const day = m.clone().add(n, "days");
      const k = day.format("YYYY-MM-DD");
      const ds = plugin.stats?.days.get(k);
      if (ds?.total) logged++;
      const cell = grid.createEl("button", {
        cls: ["ybj-mini-day", `ybj-heat-${ds ? heat(ds, plugin.settings.dailyGoal) : 0}`, ...(k === todayKey ? ["is-today"] : [])],
        attr: { "aria-label": plugin.dayLabel(day, ds) },
      });
      cell.dataset.day = String(n + 1);
      cell.addEventListener("click", (e) => {
        e.preventDefault();
        el.dispatchEvent(new CustomEvent("ybj-pick-day", { detail: n + 1 }));
      });
      cell.addEventListener("dblclick", (e) => {
        e.preventDefault();
        void plugin.openDaily(day);
      });
    }
    const st = plugin.monthStat(m);
    const value = rate(st);
    el.dataset.fill = String(value);
    bar(el, value, prevFill, value >= 1);
    const chips = el.createDiv({ cls: "ybj-hero-chips" });
    chip(chips, h.done(st.done), "is-done");
    if (st.open) chip(chips, h.open(st.open));
    if (st.migrated) chip(chips, h.migrated(st.migrated));
    const elapsed = m.format("YYYY-MM") < today.format("YYYY-MM") ? m.daysInMonth() : m.format("YYYY-MM") === today.format("YYYY-MM") ? today.date() : 0;
    if (elapsed) chip(chips, h.logged(logged, elapsed), "is-xp");
    if (view.file) monthAdd(plugin, el, view.file, m);
    return;
  }

  if (info.kind === "future" && info.date) {
    const y = info.date.clone().locale(lang).startOf("year");
    textButton(eyebrow, h.future, h.future, () => undefined, "is-static");
    navButton(tools, "chevron-left", h.prevYear, () => void plugin.openFuture(y.clone().subtract(12, "months")));
    if (y.format("YYYY") !== today.format("YYYY")) textButton(tools, h.goToday, h.goToday, () => void plugin.openFuture(today), "is-pill");
    navButton(tools, "chevron-right", h.nextYear, () => void plugin.openFuture(y.clone().add(12, "months")));
    navButton(tools, "layout-dashboard", h.dashboard, () => void plugin.openDashboard());

    const date = main.createDiv({ cls: "ybj-hero-date" });
    date.createDiv({ cls: "ybj-hero-big", text: y.format("YYYY") });
    const sub = date.createDiv({ cls: "ybj-hero-sub" });
    const planned = listItems(view.getViewData()).length;
    sub.createDiv({ cls: "ybj-hero-weekday", text: h.planned(planned) });
    sub.createDiv({ cls: "ybj-hero-rel", text: h.future });
    main.addClass("is-stack");
    const strip = main.createDiv({ cls: "ybj-hero-side ybj-mini-months" });
    for (let n = 0; n < 12; n++) {
      const mm = y.clone().add(n, "months");
      const cur = mm.format("YYYY-MM") === today.format("YYYY-MM");
      const past = mm.format("YYYY-MM") < today.format("YYYY-MM");
      const b = strip.createEl("button", { cls: ["ybj-mini-month", ...(cur ? ["is-today"] : past ? ["is-past"] : [])], text: h.monthShort(n + 1) });
      b.addEventListener("click", (e) => {
        e.preventDefault();
        void plugin.openMonthly(mm);
      });
    }
    el.dataset.fill = "";
    return;
  }

  // インデックス・キー・コレクション・ふり返り：見出しはそのまま、上に小さな帯だけ
  el.addClass("is-compact");
  const names: Record<string, string> = { index: h.index, key: h.key, collection: h.collection, review: h.review };
  textButton(eyebrow, names[info.kind] ?? "", names[info.kind] ?? "", () => undefined, "is-static");
  textButton(tools, h.todayLog, h.todayLog, () => void plugin.openDaily(today), "is-pill");
  navButton(tools, "layout-dashboard", h.dashboard, () => void plugin.openDashboard());
  main.remove();
  el.dataset.fill = "";
}

/** マンスリーの入力欄：日にちを選んで、予定（その日の行）かタスク（タスクの見出し）を書き足す */
function monthAdd(plugin: YutoriBulletJournal, hero: HTMLElement, file: TFile, m: Moment) {
  const t = plugin.ui.sched;
  const today = plugin.today();
  const box = hero.createDiv({ cls: "ybj-hero-add" });
  const top = box.createDiv({ cls: "ybj-hero-add-top" });
  const select = top.createEl("select", { cls: "dropdown ybj-hero-add-day" });
  const wds = plugin.s.weekdays;
  for (let n = 1; n <= m.daysInMonth(); n++) {
    const wd = m.clone().date(n).day();
    select.createEl("option", { value: String(n), text: `${n} ${wds[wd]}` });
  }
  const isThisMonth = m.format("YYYY-MM") === today.format("YYYY-MM");
  select.value = String(isThisMonth ? today.date() : 1);
  const open = top.createEl("button", { cls: "ybj-hero-btn", attr: { "aria-label": t.openDay } });
  setIcon(open, "file-text");
  open.addEventListener("click", (e) => {
    e.preventDefault();
    void plugin.openDaily(m.clone().date(Number(select.value)));
  });
  const seg = top.createDiv({ cls: "ybj-seg" });
  const evBtn = seg.createEl("button", { text: t.addEvent, cls: "is-on" });
  const tkBtn = seg.createEl("button", { text: t.addTask });
  let asEvent = true;
  const setKind = (ev: boolean) => {
    asEvent = ev;
    evBtn.toggleClass("is-on", ev);
    tkBtn.toggleClass("is-on", !ev);
    select.toggleClass("is-dim", !ev);
  };
  evBtn.addEventListener("click", (e) => {
    e.preventDefault();
    setKind(true);
  });
  tkBtn.addEventListener("click", (e) => {
    e.preventDefault();
    setKind(false);
  });
  const row = box.createDiv({ cls: "ybj-hero-add-row" });
  const input = row.createEl("input", { type: "text", cls: "ybj-hero-add-input", attr: { placeholder: t.addPlaceholder } });
  const add = row.createEl("button", { cls: "mod-cta ybj-hero-add-btn", text: t.add });
  const note = row.createSpan({ cls: "ybj-hero-added", text: t.added });
  const mark = () => {
    hero.querySelectorAll(".ybj-mini-day.is-picked").forEach((c) => c.removeClass("is-picked"));
    hero.querySelector(`.ybj-mini-day[data-day="${select.value}"]`)?.addClass("is-picked");
  };
  mark();
  select.addEventListener("change", mark);
  hero.addEventListener("ybj-pick-day", (e) => {
    select.value = String((e as CustomEvent<number>).detail);
    mark();
    setKind(true);
    input.focus();
  });
  const submit = async () => {
    const text = input.value.trim();
    if (!text) return;
    await plugin.addToMonth(file, Number(select.value), text, asEvent);
    input.value = "";
    input.focus();
    pop(add, 1.15);
    note.removeClass("is-show");
    void note.offsetWidth;
    note.addClass("is-show");
    const cell = hero.querySelector(`.ybj-mini-day[data-day="${select.value}"]`);
    if (cell && asEvent) pop(cell, 1.6);
  };
  add.addEventListener("click", (e) => {
    e.preventDefault();
    void submit();
  });
  input.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      void submit();
    }
  });
}

function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}
