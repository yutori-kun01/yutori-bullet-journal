import { ItemView, MarkdownRenderer, Menu, WorkspaceLeaf, setIcon } from "obsidian";
import type { Moment } from "./time";
import type YutoriBulletJournal from "./main";
import { Item, heat, rate } from "./stats";
import { icon, medal } from "./icons";
import { burst, pop, strike } from "./fx";

export const CALENDAR_VIEW = "ybj-calendar";
export const DASHBOARD_VIEW = "ybj-dashboard";

export const GLYPHS: Record<string, string> = { " ": "☐", x: "☑", ">": ">", "<": "<", "-": "—", o: "○", n: "–", "*": "★", "!": "!" };

/** 丸い進み具合 */
function ring(parent: HTMLElement, value: number, label: string, sub?: string) {
  const wrap = parent.createDiv({ cls: "ybj-ring" });
  const svg = wrap.createSvg("svg", { attr: { viewBox: "0 0 36 36", "aria-hidden": "true" } });
  svg.createSvg("circle", { cls: "ybj-ring-track", attr: { cx: "18", cy: "18", r: "15.9155" } });
  const v = Math.max(0, Math.min(1, value));
  svg.createSvg("circle", {
    cls: v >= 1 ? ["ybj-ring-value", "is-full"] : "ybj-ring-value",
    attr: { cx: "18", cy: "18", r: "15.9155", "stroke-dasharray": `${(v * 100).toFixed(1)} 100` },
  });
  const center = wrap.createDiv({ cls: "ybj-ring-center" });
  center.createDiv({ cls: "ybj-ring-label", text: label });
  if (sub) center.createDiv({ cls: "ybj-ring-sub", text: sub });
  return wrap;
}

function bar(parent: HTMLElement, value: number, cls = "") {
  const b = parent.createDiv({ cls: `ybj-bar ${cls}` });
  b.createDiv({ cls: "ybj-bar-fill" }).setCssProps({ "--ybj-value": `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%` });
  return b;
}

/** 記号を変えるメニュー（右クリック・長押し） */
export function signifierMenu(plugin: YutoriBulletJournal, evt: MouseEvent, onPick: (char: string) => void) {
  const menu = new Menu();
  for (const c of [" ", "x", ">", "<", "-", "o", "n", "*", "!"]) {
    menu.addItem((it) =>
      it
        .setTitle(`${GLYPHS[c]}  ${plugin.s.signifierNames[c]}${c === "<" || c === "o" ? "…" : ""}`)
        .setSection("ybj")
        .onClick(() => onPick(c)),
    );
  }
  menu.showAtMouseEvent(evt);
}

// ---------------- カレンダー（右サイドバー） ----------------
export class CalendarView extends ItemView {
  private month: Moment;

  constructor(leaf: WorkspaceLeaf, private plugin: YutoriBulletJournal) {
    super(leaf);
    this.month = plugin.today().startOf("month");
  }
  getViewType() {
    return CALENDAR_VIEW;
  }
  getDisplayText() {
    return this.plugin.ui.calendarTitle;
  }
  getIcon() {
    return "calendar-check";
  }
  async onOpen() {
    this.render();
  }

  showMonth(m: Moment) {
    this.month = m.clone().startOf("month");
    this.render();
  }

  render() {
    const p = this.plugin;
    const ui = p.ui;
    const st = p.stats;
    const el = this.contentEl;
    el.empty();
    el.addClass("ybj-cal");

    // 見出し
    const head = el.createDiv({ cls: "ybj-cal-head" });
    const prev = head.createEl("button", { cls: "clickable-icon ybj-cal-nav", attr: { "aria-label": "‹" } });
    setIcon(prev, "chevron-left");
    prev.addEventListener("click", () => this.showMonth(this.month.clone().subtract(1, "month")));
    const title = head.createEl("button", { cls: "ybj-cal-title", text: p.monthTitle(this.month) });
    title.setAttr("aria-label", p.s.cmdMonthly);
    title.addEventListener("click", () => void p.openMonthly(this.month));
    const next = head.createEl("button", { cls: "clickable-icon ybj-cal-nav", attr: { "aria-label": "›" } });
    setIcon(next, "chevron-right");
    next.addEventListener("click", () => this.showMonth(this.month.clone().add(1, "month")));
    const todayBtn = head.createEl("button", { cls: "ybj-cal-today", text: ui.today });
    todayBtn.addEventListener("click", () => {
      this.showMonth(p.today());
      void p.openDaily(p.today());
    });

    // 曜日
    const grid = el.createDiv({ cls: "ybj-cal-grid" });
    p.s.weekdays.forEach((w, i) => grid.createDiv({ cls: `ybj-cal-wd${i === 0 ? " is-sun" : i === 6 ? " is-sat" : ""}`, text: w }));

    // 日付
    const todayStr = p.today().format("YYYY-MM-DD");
    const active = p.activeDate;
    const first = this.month.clone();
    for (let i = 0; i < first.day(); i++) grid.createDiv({ cls: "ybj-cal-blank" });
    for (let d = 0; d < first.daysInMonth(); d++) {
      const day = first.clone().add(d, "days");
      const key = day.format("YYYY-MM-DD");
      const ds = st?.days.get(key);
      const cell = grid.createEl("button", { cls: `ybj-cal-day ybj-heat-${heat(ds, p.settings.dailyGoal)}` });
      if (key === todayStr) cell.addClass("is-today");
      if (key === active) cell.addClass("is-active");
      if (key > todayStr) cell.addClass("is-future");
      cell.createSpan({ cls: "ybj-cal-num", text: String(day.date()) });
      if (ds && (ds.events || ds.scheduled)) cell.createSpan({ cls: "ybj-cal-dot" });
      cell.setAttr("aria-label", p.dayLabel(day, ds));
      cell.addEventListener("click", (e) => void p.openDaily(day, e.ctrlKey || e.metaKey));
    }

    // 下の小さなまとめ
    if (st) {
      const sum = el.createDiv({ cls: "ybj-cal-summary" });
      const row = sum.createDiv({ cls: "ybj-cal-chips" });
      const c1 = row.createSpan({ cls: `ybj-chip ybj-chip-streak ybj-flame-host${st.todayLogged ? " is-lit" : ""}` });
      icon(c1, "flame", 16);
      c1.createSpan({ text: ui.streak(st.streak) });
      const c2 = row.createSpan({ cls: "ybj-chip" });
      icon(c2, "star", 16);
      c2.createSpan({ text: ui.level(st.level.level) });
      if (st.freezes) {
        const c3 = row.createSpan({ cls: "ybj-chip", attr: { "aria-label": ui.freezeHelp } });
        icon(c3, "ice", 16);
        c3.createSpan({ text: `×${st.freezes}` });
      }
      bar(sum, st.level.progress, "ybj-bar-xp ybj-xp-target");
      sum.createDiv({ cls: "ybj-cal-sub", text: `${ui.goal}：${ui.goalSub(st.today.done, p.settings.dailyGoal)}` });
    }
    const open = el.createEl("button", { cls: "ybj-cal-open mod-cta", text: ui.openDashboard });
    open.addEventListener("click", () => void p.openDashboard());
  }
}

// ---------------- ダッシュボード（タブ） ----------------
export class DashboardView extends ItemView {
  private draftChar = " ";
  private justDone = -1;
  private draft = "";

  constructor(leaf: WorkspaceLeaf, private plugin: YutoriBulletJournal) {
    super(leaf);
  }
  getViewType() {
    return DASHBOARD_VIEW;
  }
  getDisplayText() {
    return this.plugin.ui.dashboardTitle;
  }
  getIcon() {
    return "layout-dashboard";
  }
  async onOpen() {
    await this.render();
  }

  async render() {
    const p = this.plugin;
    const ui = p.ui;
    const st = p.stats;
    const focused = this.contentEl.querySelector(".ybj-add-input") === activeDocument.activeElement;
    const el = this.contentEl;
    el.empty();
    el.addClass("ybj-dash");
    const page = el.createDiv({ cls: "ybj-dash-page" });
    const now = p.today();

    // あいさつ
    const top = page.createDiv({ cls: "ybj-dash-top" });
    const hello = top.createDiv();
    const h = now.hour();
    hello.createDiv({ cls: "ybj-dash-greet", text: h < 11 ? ui.greetingMorning : h < 18 ? ui.greetingDay : ui.greetingEvening });
    hello.createDiv({ cls: "ybj-dash-date", text: now.format(p.settings.lang === "ja" ? "M月D日（ddd）" : "dddd, MMMM D") });
    const links = top.createDiv({ cls: "ybj-dash-links" });
    const link = (icon: string, text: string, fn: () => void) => {
      const b = links.createEl("button", { cls: "ybj-pill" });
      setIcon(b.createSpan(), icon);
      b.createSpan({ text });
      b.addEventListener("click", fn);
    };
    link("calendar-days", ui.monthly, () => void p.openMonthly(now));
    link("calendar-range", ui.future, () => void p.openFuture(now));
    link("list", ui.index, () => void p.openIndex());
    link("notebook-pen", ui.review, () => void p.openReview());

    if (!st) return;

    // 4つの数字
    const cards = page.createDiv({ cls: "ybj-cards" });
    const streak = cards.createDiv({ cls: `ybj-card ybj-card-streak ybj-flame-host${st.todayLogged ? " is-lit" : ""}` });
    icon(streak.createDiv({ cls: "ybj-card-icon" }), "flame", 44);
    streak.createDiv({ cls: "ybj-card-big", text: String(st.streak) });
    streak.createDiv({ cls: "ybj-card-label", text: ui.streakUnit });
    const fr = streak.createDiv({ cls: "ybj-card-sub" });
    fr.createSpan({ text: ui.streakSub(st.bestStreak) });
    const fz = fr.createSpan({ cls: "ybj-freezes", attr: { "aria-label": ui.freezeHelp } });
    for (let i = 0; i < 2; i++) icon(fz.createSpan({ cls: `ybj-freeze${i < st.freezes ? " is-on" : ""}` }), "ice", 18);

    const lv = cards.createDiv({ cls: "ybj-card ybj-card-level" });
    icon(lv.createDiv({ cls: "ybj-card-icon" }), "star", 44);
    lv.createDiv({ cls: "ybj-card-big", text: String(st.level.level) });
    lv.createDiv({ cls: "ybj-card-label", text: ui.level(st.level.level) });
    bar(lv, st.level.progress, "ybj-bar-xp ybj-xp-target");
    lv.createDiv({ cls: "ybj-card-sub", text: ui.xp(st.level.into, st.level.need) });

    const goal = cards.createDiv({ cls: "ybj-card ybj-card-goal" });
    const g = p.settings.dailyGoal;
    ring(goal, g ? st.today.done / g : 0, st.today.done >= g && g > 0 ? ui.goalDone : `${st.today.done}/${g}`);
    goal.createDiv({ cls: "ybj-card-label", text: ui.goal });

    const month = p.monthStat(now);
    const mr = cards.createDiv({ cls: "ybj-card ybj-card-month" });
    ring(mr, rate(month), `${Math.round(rate(month) * 100)}%`);
    mr.createDiv({ cls: "ybj-card-label", text: ui.monthRate });
    mr.createDiv({ cls: "ybj-card-sub", text: ui.monthRateSub(month.done, month.done + month.open + month.migrated) });

    // 今日のログ と これからの予定
    const cols = page.createDiv({ cls: "ybj-cols" });
    const todayCard = cols.createDiv({ cls: "ybj-panel ybj-today" });
    const th = todayCard.createDiv({ cls: "ybj-panel-head" });
    th.createDiv({ cls: "ybj-panel-title", text: ui.todayLog });
    const openBtn = th.createEl("button", { cls: "clickable-icon", attr: { "aria-label": p.s.cmdDaily } });
    setIcon(openBtn, "external-link");
    openBtn.addEventListener("click", () => void p.openDaily(now));

    const pending = p.pendingOpenTasks();
    if (pending > 0) {
      const banner = todayCard.createDiv({ cls: "ybj-banner" });
      banner.createSpan({ text: p.s.migrateTitle + `（${pending}）` });
      const b = banner.createEl("button", { text: ui.migrateButton });
      b.addEventListener("click", () => void p.migrateToToday());
    }

    const { items, path } = await p.todayItems();
    const list = todayCard.createDiv({ cls: "ybj-items" });
    if (!items.length) list.createDiv({ cls: "ybj-empty", text: ui.emptyToday });
    for (const it of items) this.renderItem(list, it, path);

    // 追加
    const add = todayCard.createDiv({ cls: "ybj-add" });
    const kinds = add.createDiv({ cls: "ybj-add-kinds" });
    const kindBtns: HTMLElement[] = [];
    for (const [c, label] of [[" ", ui.addTask], ["o", ui.addEvent], ["n", ui.addNote]] as const) {
      const b = kinds.createEl("button", { cls: `ybj-kind${this.draftChar === c ? " is-on" : ""}`, text: label });
      b.addEventListener("click", () => {
        this.draftChar = c;
        kindBtns.forEach((k) => k.removeClass("is-on"));
        b.addClass("is-on");
        input.focus();
      });
      kindBtns.push(b);
    }
    const input = add.createEl("input", { cls: "ybj-add-input", type: "text", attr: { placeholder: ui.addPlaceholder, enterkeyhint: "done" } });
    input.value = this.draft;
    input.addEventListener("input", () => (this.draft = input.value));
    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.isComposing) return;
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      this.draft = "";
      input.value = "";
      void p.addTodayItem(text, this.draftChar);
    });
    if (focused) window.setTimeout(() => input.focus(), 0);

    const side = cols.createDiv({ cls: "ybj-side" });
    const up = side.createDiv({ cls: "ybj-panel" });
    up.createDiv({ cls: "ybj-panel-title", text: ui.upcoming });
    const upcoming = await p.upcoming();
    if (!upcoming.length) up.createDiv({ cls: "ybj-empty", text: ui.upcomingEmpty });
    const ul = up.createDiv({ cls: "ybj-upcoming" });
    for (const u of upcoming.slice(0, 8)) {
      const r = ul.createDiv({ cls: "ybj-up-row" });
      r.createSpan({ cls: "ybj-up-when", text: u.when });
      r.createSpan({ cls: "ybj-up-text", text: u.text });
      r.addEventListener("click", () => void p.openPath(u.path));
    }

    if (p.reviewDue()) {
      const rv = side.createDiv({ cls: "ybj-panel ybj-review-card" });
      const rt = rv.createDiv({ cls: "ybj-panel-title ybj-with-icon" });
      icon(rt, "note", 22);
      rt.createSpan({ text: ui.review });
      rv.createDiv({ cls: "ybj-card-sub", text: ui.reviewStats(...p.weekNumbers()) });
      const b = rv.createEl("button", { cls: "mod-cta", text: ui.cmdReview });
      b.addEventListener("click", () => void p.openReview());
    }

    // 草
    const hm = page.createDiv({ cls: "ybj-panel" });
    const hh = hm.createDiv({ cls: "ybj-panel-head" });
    hh.createDiv({ cls: "ybj-panel-title", text: ui.heatmap });
    this.renderHeatmap(hm, now);

    // バッジ
    const bd = page.createDiv({ cls: "ybj-panel" });
    const earned = st.badges.filter((b) => b.earned).length;
    bd.createDiv({ cls: "ybj-panel-title", text: `${ui.badges}  ${earned} / ${st.badges.length}` });
    const grid = bd.createDiv({ cls: "ybj-badges" });
    for (const b of st.badges) {
      const [name, desc] = ui.badgeNames[b.id] ?? [b.id, ""];
      const c = grid.createDiv({ cls: `ybj-badge${b.earned ? " is-earned" : ""}`, attr: { "aria-label": desc, "data-badge": b.id } });
      medal(c, b.id, 46, b.earned);
      c.createDiv({ cls: "ybj-badge-name", text: name });
    }

    page.createDiv({ cls: "ybj-foot", text: ui.totalXp(st.xp) });
  }

  private renderItem(list: HTMLElement, it: Item, path: string) {
    const p = this.plugin;
    const row = list.createDiv({ cls: "ybj-item", attr: { "data-task": it.char ?? "" } });
    if (it.char === " " || it.char === "x" || it.char === "X") {
      const box = row.createEl("input", { type: "checkbox", cls: "task-list-item-checkbox" });
      box.checked = it.char !== " ";
      box.addEventListener("click", (e) => {
        e.preventDefault();
        if (it.char === " ") {
          const r = box.getBoundingClientRect();
          burst(box.ownerDocument, r.left + r.width / 2, r.top + r.height / 2);
          this.justDone = it.line;
        }
        void p.setItem(path, it.line, it.char === " " ? "x" : " ");
      });
      if (this.justDone === it.line && it.char !== " ") {
        this.justDone = -1;
        window.requestAnimationFrame(() => {
          pop(box, 1.4);
          strike(row.querySelector(".ybj-item-text") ?? row);
        });
      }
    } else {
      const g = row.createSpan({ cls: "ybj-item-glyph", text: it.char === null ? "–" : GLYPHS[it.char] ?? it.char });
      g.addEventListener("click", (e) => signifierMenu(p, e, (c) => p.pickItem(path, it.line, c)));
    }
    const text = row.createDiv({ cls: "ybj-item-text" });
    void MarkdownRenderer.render(this.app, it.text, text, path, this);
    row.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      signifierMenu(p, e, (c) => p.pickItem(path, it.line, c));
    });
  }

  private renderHeatmap(parent: HTMLElement, now: Moment) {
    const p = this.plugin;
    const st = p.stats!;
    const weeks = p.isMobile ? 17 : 26;
    const end = now.clone().endOf("week");
    const start = end.clone().subtract(weeks * 7 - 1, "days").startOf("day");
    const wrap = parent.createDiv({ cls: "ybj-heatmap-wrap" });
    const grid = wrap.createDiv({ cls: "ybj-heatmap" });
    grid.setCssProps({ "--ybj-weeks": String(weeks) });
    let logged = 0;
    const todayStr = now.format("YYYY-MM-DD");
    for (let w = 0; w < weeks; w++) {
      for (let d = 0; d < 7; d++) {
        const day = start.clone().add(w * 7 + d, "days");
        const key = day.format("YYYY-MM-DD");
        const ds = st.days.get(key);
        if (ds?.total && key <= todayStr) logged++;
        const c = grid.createDiv({ cls: `ybj-hm ybj-heat-${key > todayStr ? "x" : heat(ds, p.settings.dailyGoal)}` });
        c.setCssProps({ "--ybj-col": String(w + 1), "--ybj-row": String(d + 1) });
        if (key === todayStr) c.addClass("is-today");
        c.setAttr("aria-label", p.dayLabel(day, ds));
        c.addEventListener("click", () => void p.openDaily(day));
      }
    }
    const legend = parent.createDiv({ cls: "ybj-heatmap-legend" });
    legend.createSpan({ text: p.ui.heatmapLegend(logged) });
    const scale = legend.createSpan({ cls: "ybj-heat-scale" });
    for (let i = 0; i <= 4; i++) scale.createSpan({ cls: `ybj-hm ybj-heat-${i}` });
  }
}
