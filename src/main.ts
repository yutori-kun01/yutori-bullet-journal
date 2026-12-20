import {
  App,
  Editor,
  MarkdownPostProcessorContext,
  MarkdownView,
  Modal,
  Notice,
  Platform,
  Plugin,
  PluginSettingTab,
  Setting,
  SuggestModal,
  TAbstractFile,
  TFile,
  WorkspaceLeaf,
  debounce,
  normalizePath,
} from "obsidian";
import { moment } from "./time";
import type { Moment } from "./time";
import {
  IndexEntry,
  OpenTask,
  SIGNIFIERS,
  appendUnderHeading,
  calendarLines,
  cycleLine,
  findOpenTasks,
  futureMonths,
  indexBlock,
  link,
  markLines,
  mergeIndex,
  notePath,
  render,
  setLine,
  appendItems,
  setLineAt,
  appendToDayLine,
  itemText,
  markScheduled,
} from "./core";
import { Lang, STRINGS, Strings } from "./i18n";
import { UI, UiStrings } from "./ui-strings";
import { NoteInfo, analyze, noteInfo, decorateReading, ensureHero, journalEditorExtension } from "./notes";
import { DayStat, Item, Stats, computeStats, dayXp, diffStats, Changes, listItems, monthSection, parseDay } from "./stats";
import { CALENDAR_VIEW, CalendarView, DASHBOARD_VIEW, DashboardView, GLYPHS as MENU_GLYPHS, signifierMenu } from "./views";
import { LevelUpModal, confetti, toast } from "./celebrate";
import { FxLevel, burst, flare, flip, flyXp, pop, ringGlow, setFxLevel } from "./fx";
import { icon, medal } from "./icons";
import { ReviewModal, reviewNote } from "./review";
import { SchedTarget, ScheduleModal } from "./schedule";

/** 選ぶと「いつに回す？」を出す記号 */
export const SCHEDULE_CHARS = new Set(["<", "o"]);

interface Settings {
  lang: Lang;
  root: string;
  dailyFormat: string;
  monthlyFormat: string;
  futureFormat: string;
  lookbackDays: number;
  signifiersEverywhere: boolean;
  startup: "none" | "daily" | "dashboard";
  dailyGoal: number;
  effects: FxLevel;
  hideProperties: boolean;
  calendarOnOpen: boolean;
  streakReminder: boolean;
  calendarPlaced: boolean;
  lastReminder: string;
  noteHeader: boolean;
}

function defaultsFor(lang: Lang): Settings {
  const s = STRINGS[lang];
  return {
    lang,
    root: s.root,
    dailyFormat: s.dailyFormat,
    monthlyFormat: s.monthlyFormat,
    futureFormat: s.futureFormat,
    lookbackDays: 7,
    signifiersEverywhere: false,
    startup: "none",
    dailyGoal: 3,
    effects: "full",
    hideProperties: true,
    calendarOnOpen: true,
    streakReminder: true,
    calendarPlaced: false,
    lastReminder: "",
    noteHeader: true,
  };
}

type TemplateKind = "daily" | "monthly" | "future" | "collection";

const TEMPLATE_FILES: Record<Lang, Record<TemplateKind, string>> = {
  ja: { daily: "デイリーログ", monthly: "マンスリーログ", future: "フューチャーログ", collection: "コレクション" },
  en: { daily: "Daily log", monthly: "Monthly log", future: "Future log", collection: "Collection" },
};

const NAV: Record<Lang, { prev: string; next: string }> = {
  ja: { prev: "← 前の日", next: "次の日 →" },
  en: { prev: "← Previous day", next: "Next day →" },
};

const GLYPHS = MENU_GLYPHS;

interface Candidate extends OpenTask {
  file: TFile;
  label: string;
}

export default class YutoriBulletJournal extends Plugin {
  settings: Settings = defaultsFor("ja");
  stats: Stats | null = null;
  activeDate: string | null = null;
  private dayCache = new Map<string, DayStat>();
  private wantCelebrate = false;
  private lastToday = "";
  private wasBujo = false;
  private hintShown = false;
  private lastPointer: { x: number; y: number; t: number } | null = null;
  private recomputeSoon = debounce(() => this.recompute(), 300, true);
  /** 行の印を作り直す合図 */
  decoVersion = 0;
  private statsVersion = 0;
  private heroSoon = debounce(() => this.refreshHeroes(), 60, false);

  get s(): Strings {
    return STRINGS[this.settings.lang];
  }
  get ui(): UiStrings {
    return UI[this.settings.lang];
  }
  get isMobile(): boolean {
    return Platform.isMobile;
  }

  async onload() {
    const stored = (await this.loadData()) as (Partial<Settings> & { openDailyOnStartup?: boolean; celebrate?: boolean }) | null;
    const lang: Lang = stored?.lang ?? (moment.locale().startsWith("ja") ? "ja" : "en");
    this.settings = { ...defaultsFor(lang), ...(stored ?? {}) };
    if (stored?.openDailyOnStartup && !stored.startup) this.settings.startup = "daily";
    if (stored?.celebrate === false && !stored.effects) this.settings.effects = "off";
    setFxLevel(this.settings.effects);
    this.applyBodyClass();

    this.registerView(CALENDAR_VIEW, (leaf) => new CalendarView(leaf, this));
    this.registerView(DASHBOARD_VIEW, (leaf) => new DashboardView(leaf, this));

    const s = this.s;
    const ui = this.ui;
    this.addRibbonIcon("layout-dashboard", ui.openDashboard, () => void this.openDashboard());
    this.addRibbonIcon("notebook-pen", s.ribbon, () => void this.openDaily(this.today()));
    this.addCommand({ id: "open-dashboard", name: ui.openDashboard, callback: () => void this.openDashboard() });
    this.addCommand({ id: "open-calendar", name: ui.openCalendar, callback: () => void this.openCalendar(true) });
    this.addCommand({ id: "open-daily", name: s.cmdDaily, callback: () => void this.openDaily(this.today()) });
    this.addCommand({ id: "open-monthly", name: s.cmdMonthly, callback: () => void this.openMonthly(this.today()) });
    this.addCommand({ id: "open-future", name: s.cmdFuture, callback: () => void this.openFuture(this.today()) });
    this.addCommand({ id: "open-index", name: s.cmdIndex, callback: () => void this.openIndex() });
    this.addCommand({ id: "weekly-review", name: ui.cmdReview, callback: () => void this.openReview() });
    this.addCommand({
      id: "new-collection",
      name: s.cmdCollection,
      callback: () => new NameModal(this.app, this.s, (name) => void this.createCollection(name)).open(),
    });
    this.addCommand({
      id: "cycle-signifier",
      name: s.cmdCycle,
      editorCallback: (editor) => this.eachSelectedLine(editor, cycleLine),
    });
    this.addCommand({
      id: "choose-signifier",
      name: s.cmdSet,
      editorCallback: (editor) =>
        new SignifierModal(this.app, this.s, (c) => this.pickInEditor(editor, this.app.workspace.getActiveFile(), c)).open(),
    });
    this.addCommand({ id: "migrate-to-today", name: s.cmdMigrateDaily, callback: () => void this.migrateToToday() });
    this.addCommand({ id: "migrate-to-month", name: s.cmdMigrateMonthly, callback: () => void this.migrateToMonth() });
    this.addCommand({ id: "export-templates", name: s.cmdExportTemplates, callback: () => void this.exportTemplates() });

    this.addSettingTab(new SettingsTab(this.app, this));

    // 右クリックで記号（編集画面）
    this.registerEvent(
      this.app.workspace.on("editor-menu", (menu, editor, info) => {
        if (!this.isJournalFile(info.file)) return;
        const line = editor.getLine(editor.getCursor().line);
        if (!/^\s*[-*+] /.test(line)) return;
        const cur = /^\s*[-*+] \[(.)\]/.exec(line)?.[1] ?? null;
        for (const c of SIGNIFIERS) {
          menu.addItem((it) =>
            it
              .setTitle(`${GLYPHS[c]}  ${this.s.signifierNames[c]}${SCHEDULE_CHARS.has(c) ? "…" : ""}`)
              .setChecked(cur === c)
              .setSection("ybj")
              .onClick(() => this.pickInEditor(editor, info.file, c)),
          );
        }
      }),
    );
    // 記号（○ や > など）は押しても変わらないようにする。変えるのは右クリックから
    const guard = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLInputElement) || !el.hasClass("task-list-item-checkbox")) return;
      if (e instanceof MouseEvent) this.lastPointer = { x: e.clientX, y: e.clientY, t: Date.now() };
      if (!el.closest(".bujo, .ybj-journal") && !this.settings.signifiersEverywhere) return;
      const char = el.closest("[data-task]")?.getAttribute("data-task") ?? " ";
      if (char === " " && e.type === "click") {
        // ノートでタスクを完了にした瞬間：弾んで、星がはじける
        pop(el);
        if (e instanceof MouseEvent) burst(el.ownerDocument, e.clientX, e.clientY);
        return;
      }
      if (char === " " || char === "x" || char === "X") return;
      e.preventDefault();
      e.stopPropagation();
      if (e.type === "click" && !this.hintShown) {
        this.hintShown = true;
        new Notice(this.ui.changeHint);
      }
    };
    for (const type of ["pointerdown", "mousedown", "click"] as const) this.registerDomEvent(this.app.workspace.containerEl.ownerDocument, type, guard, { capture: true });
    // 右クリックで記号（読み取り画面）
    this.registerMarkdownPostProcessor((el, ctx) => this.attachReadingMenu(el, ctx));
    // ノートの見た目：ヘッダーと、行ごとの印
    this.registerEditorExtension(journalEditorExtension(this));
    this.registerMarkdownPostProcessor((el, ctx) => decorateReading(this, el, ctx));
    this.registerEvent(this.app.workspace.on("active-leaf-change", () => this.heroSoon()));
    this.registerEvent(this.app.metadataCache.on("changed", (f) => {
      if (this.isJournalFile(f)) this.heroSoon();
    }));

    // 記録の更新
    this.registerEvent(this.app.vault.on("modify", (f) => void this.onFileChanged(f)));
    this.registerEvent(this.app.vault.on("create", (f) => void this.onFileChanged(f)));
    this.registerEvent(
      this.app.vault.on("delete", (f) => {
        if (this.dayCache.delete(f.path)) this.recomputeSoon();
      }),
    );
    this.registerEvent(
      this.app.vault.on("rename", (f, old) => {
        this.dayCache.delete(old);
        void this.onFileChanged(f);
      }),
    );
    this.registerEvent(
      this.app.workspace.on("editor-change", (editor, info) => {
        const f = info.file;
        if (!f) return;
        const date = this.dailyDateOf(f.path);
        if (!date) return;
        this.dayCache.set(f.path, parseDay(date, editor.getValue()));
        this.wantCelebrate = true;
        this.recomputeSoon();
      }),
    );
    this.registerEvent(this.app.workspace.on("file-open", (f) => this.onFileOpen(f)));
    this.registerEvent(this.app.workspace.on("layout-change", () => {
      this.markJournalViews();
      this.heroSoon();
    }));
    this.registerEvent(this.app.workspace.on("window-open", () => this.applyBodyClass()));
    this.registerInterval(
      window.setInterval(() => {
        if (this.todayKey() !== this.lastToday) this.recompute();
      }, 60_000),
    );

    this.app.workspace.onLayoutReady(() => void this.start());
  }

  private async start() {
    await this.scanAll();
    if (!this.settings.calendarPlaced) {
      this.settings.calendarPlaced = true;
      await this.saveData(this.settings);
      if (!this.isMobile) await this.openCalendar(false);
    }
    if (this.settings.startup === "daily") await this.openDaily(this.today());
    else if (this.settings.startup === "dashboard") await this.openDashboard();
    this.onFileOpen(this.app.workspace.getActiveFile());
    const st = this.stats;
    const today = this.todayKey();
    if (st && this.settings.streakReminder && st.streak > 0 && !st.todayLogged && this.settings.lastReminder !== today) {
      new Notice(this.ui.reminder(st.streak), 8000);
      this.settings.lastReminder = today;
      await this.saveData(this.settings);
    }
  }

  onunload() {
    this.app.workspace.containerEl.ownerDocument.querySelectorAll(".ybj-hero").forEach((el) => el.remove());
    for (const b of this.bodies()) b.removeClass("ybj-everywhere", "ybj-clean");
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) leaf.view.containerEl.removeClass("ybj-journal");
  }

  async saveSettings() {
    setFxLevel(this.settings.effects);
    await this.saveData(this.settings);
    this.applyBodyClass();
    this.redecorate();
    this.recompute();
  }

  /** メインの画面と、別ウィンドウに出したノートの画面すべて */
  private bodies(): HTMLElement[] {
    const out = new Set<HTMLElement>([this.app.workspace.containerEl.ownerDocument.body]);
    this.app.workspace.iterateAllLeaves((leaf) => out.add(leaf.view.containerEl.ownerDocument.body));
    return [...out];
  }

  applyBodyClass() {
    for (const b of this.bodies()) {
      b.toggleClass("ybj-everywhere", this.settings.signifiersEverywhere);
      b.toggleClass("ybj-clean", this.settings.hideProperties);
    }
  }

  today(): Moment {
    return moment().locale(this.settings.lang);
  }
  todayKey(): string {
    return moment().format("YYYY-MM-DD");
  }

  // ---------- 記録 ----------
  dailyDateOf(path: string): string | null {
    const root = this.root();
    const prefix = root ? `${root}/` : "";
    if (!path.startsWith(prefix) || !path.endsWith(".md")) return null;
    const m = moment(path.slice(prefix.length, -3), this.settings.dailyFormat, true);
    return m.isValid() ? m.format("YYYY-MM-DD") : null;
  }

  isJournalFile(f: TFile | null | undefined): boolean {
    if (!f) return false;
    if (this.settings.signifiersEverywhere) return true;
    const root = this.root();
    if (!root || f.path.startsWith(`${root}/`)) return true;
    const cls = this.app.metadataCache.getFileCache(f)?.frontmatter?.cssclasses as unknown;
    return Array.isArray(cls) ? cls.includes("bujo") : cls === "bujo";
  }

  private async scanAll() {
    this.dayCache.clear();
    for (const f of this.app.vault.getMarkdownFiles()) {
      const date = this.dailyDateOf(f.path);
      if (date) this.dayCache.set(f.path, parseDay(date, await this.app.vault.cachedRead(f)));
    }
    this.recompute();
  }

  private async onFileChanged(f: TAbstractFile) {
    if (!(f instanceof TFile)) return;
    if (f.path.startsWith(`${this.reviewFolder()}/`)) {
      this.recomputeSoon();
      return;
    }
    const date = this.dailyDateOf(f.path);
    if (!date) return;
    this.dayCache.set(f.path, parseDay(date, await this.app.vault.cachedRead(f)));
    // 開いているノートでの変化（読み取り画面でのチェックなど）は演出する。同期などの裏の変化は静かに
    if (this.app.workspace.getActiveFile()?.path === f.path) this.wantCelebrate = true;
    this.recomputeSoon();
  }

  private reviewCount(): number {
    const prefix = `${this.reviewFolder()}/`;
    return this.app.vault.getMarkdownFiles().filter((f) => f.path.startsWith(prefix)).length;
  }

  recompute() {
    const today = this.todayKey();
    this.lastToday = today;
    const next = computeStats([...this.dayCache.values()], today, this.settings.dailyGoal, this.reviewCount());
    const ch = diffStats(this.stats, next);
    this.stats = next;
    if (this.wantCelebrate) this.celebrate(ch);
    this.wantCelebrate = false;
    this.statsVersion++;
    if (today !== this.lastDecoDay) {
      // 日付が変わったら「今日」の印を付け直す
      this.lastDecoDay = today;
      this.redecorate();
    }
    this.refreshViews();
    this.heroSoon();
  }
  private lastDecoDay = "";

  /** 開いたとき、隠した見出しの行にカーソルがいたら、ノートの最後へ移す（そこから書き始められる） */
  private skipHiddenLines(f: TFile | null) {
    if (!f || !this.settings.noteHeader) return;
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view || view.file !== f || view.getMode() !== "source") return;
    const info = noteInfo(this, f);
    if (!info || !["daily", "monthly", "future"].includes(info.kind)) return;
    const editor = view.editor;
    const hidden = analyze(this, editor.getValue(), info);
    if (!hidden.get(editor.getCursor().line)?.cls.includes("ybj-hide-line")) return;
    if (info.kind === "daily") {
      // デイリーは短いので、最後の行（書き足すところ）へ
      const last = editor.lastLine();
      editor.setCursor({ line: last, ch: editor.getLine(last).length });
      return;
    }
    // マンスリー・フューチャーは長いので、隠した行のすぐ下へ（上のヘッダーが見えたまま）
    let next = Math.max(...[...hidden.entries()].filter(([, m]) => m.cls.includes("ybj-hide-line")).map(([n]) => n)) + 1;
    while (next < editor.lastLine() && !editor.getLine(next).trim()) next++;
    editor.setCursor({ line: Math.min(next, editor.lastLine()), ch: 0 });
    view.currentMode.applyScroll(0);
  }

  /** 編集画面の行の印を作り直す */
  redecorate() {
    this.decoVersion++;
    this.app.workspace.updateOptions();
  }

  /** 開いているノートすべてのヘッダーを整える */
  refreshHeroes() {
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      if (leaf.view instanceof MarkdownView) ensureHero(this, leaf.view);
    }
  }

  /** ヘッダーを作り直すかどうかの目印 */
  heroKey(info: NoteInfo, view: MarkdownView): string {
    const extra = info.kind === "future" ? listItems(view.getViewData()).length : "";
    return [this.statsVersion, this.todayKey(), this.settings.dailyGoal, this.settings.lang, view.getMode(), extra].join("|");
  }

  /** 保管庫の中のパスから、ジャーナルのフォルダ部分と .md を外したもの */
  relPath(path: string): string | null {
    const root = this.root();
    const prefix = root ? `${root}/` : "";
    if (!path.startsWith(prefix) || !path.endsWith(".md")) return null;
    return path.slice(prefix.length, -3);
  }

  private celebrate(ch: Changes) {
    const ui = this.ui;
    const st = this.stats!;
    const doc = activeDocument;
    const lp = this.lastPointer && Date.now() - this.lastPointer.t < 4000 ? this.lastPointer : null;
    const x = lp?.x ?? doc.documentElement.clientWidth / 2;
    const y = lp?.y ?? doc.documentElement.clientHeight - 120;
    if (ch.xpGained > 0) flyXp(doc, x, y, ui.xpGain(ch.xpGained));
    if (this.settings.effects === "off") {
      if (ch.levelUp) new LevelUpModal(this.app, ch.levelUp, ui.levelUpTitle(ch.levelUp), ui.levelUpBody, ui.ok).open();
      return;
    }
    // 画面が描き直されてから動かす
    window.setTimeout(() => {
      if (ch.streakUp) {
        flare(doc);
        toast(ui.streakKept(st.streak), (b) => icon(b, "flame", 26));
      }
      if (ch.goalReached) {
        ringGlow(doc);
        toast(ui.goalReached, (b) => icon(b, "target", 26));
        confetti(50);
      }
      for (const id of ch.newBadges) {
        toast(ui.badgeEarned(ui.badgeNames[id]?.[0] ?? id), (b) => flip(medal(b, id, 30, true)));
        const card = doc.querySelector(`.ybj-badge[data-badge="${id}"] .ybj-medal`);
        if (card) flip(card);
      }
    }, 120);
    if (ch.levelUp) {
      const lv = ch.levelUp;
      window.setTimeout(() => new LevelUpModal(this.app, lv, ui.levelUpTitle(lv), ui.levelUpBody, ui.ok).open(), 900);
    }
  }

  refreshViews() {
    for (const leaf of this.app.workspace.getLeavesOfType(CALENDAR_VIEW)) {
      if (leaf.view instanceof CalendarView) leaf.view.render();
    }
    for (const leaf of this.app.workspace.getLeavesOfType(DASHBOARD_VIEW)) {
      if (leaf.view instanceof DashboardView) void leaf.view.render();
    }
  }

  /** バレットジャーナルのノートを開いている画面に印をつける（見た目を整えるため） */
  private markJournalViews() {
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const v = leaf.view;
      if (v instanceof MarkdownView) v.containerEl.toggleClass("ybj-journal", this.isJournalFile(v.file));
    }
  }

  private onFileOpen(f: TFile | null) {
    this.markJournalViews();
    this.redecorate();
    window.setTimeout(() => this.skipHiddenLines(f), 30);
    this.activeDate = f ? this.dailyDateOf(f.path) : null;
    const root = this.root();
    const isBujo = !!f && (root ? f.path.startsWith(`${root}/`) : !!this.dailyDateOf(f.path));
    if (isBujo && !this.wasBujo && this.settings.calendarOnOpen && !this.isMobile) void this.openCalendar(true);
    this.wasBujo = isBujo;
    for (const leaf of this.app.workspace.getLeavesOfType(CALENDAR_VIEW)) {
      if (leaf.view instanceof CalendarView) {
        if (this.activeDate) leaf.view.showMonth(moment(this.activeDate));
        else leaf.view.render();
      }
    }
  }

  // ---------- 画面を開く ----------
  async openCalendar(reveal: boolean) {
    const ws = this.app.workspace;
    let leaf: WorkspaceLeaf | null = ws.getLeavesOfType(CALENDAR_VIEW)[0] ?? null;
    if (!leaf) {
      leaf = ws.getRightLeaf(false);
      if (!leaf) return;
      await leaf.setViewState({ type: CALENDAR_VIEW, active: false });
    }
    if (reveal) await ws.revealLeaf(leaf);
  }

  async openDashboard() {
    const ws = this.app.workspace;
    const existing = ws.getLeavesOfType(DASHBOARD_VIEW)[0];
    if (existing) {
      await ws.revealLeaf(existing);
      return;
    }
    const leaf = ws.getLeaf("tab");
    await leaf.setViewState({ type: DASHBOARD_VIEW, active: true });
    await ws.revealLeaf(leaf);
  }

  async openPath(path: string) {
    const f = this.app.vault.getFileByPath(path);
    if (f) await this.open(f);
  }

  // ---------- 画面のための数字 ----------
  monthTitle(m: Moment) {
    return m.clone().locale(this.settings.lang).format(this.settings.lang === "ja" ? "YYYY年M月" : "MMMM YYYY");
  }

  dayLabel(day: Moment, ds: DayStat | undefined) {
    const d = day.clone().locale(this.settings.lang).format(this.settings.lang === "ja" ? "M/D（ddd）" : "ddd, MMM D");
    if (!ds || !ds.total) return d;
    const xp = dayXp(ds, this.settings.dailyGoal);
    return this.settings.lang === "ja" ? `${d}  完了 ${ds.done}・残り ${ds.open}・${xp} XP` : `${d}  ${ds.done} done · ${ds.open} open · ${xp} XP`;
  }

  monthStat(m: Moment) {
    const prefix = m.format("YYYY-MM");
    const sum = { done: 0, open: 0, migrated: 0 };
    for (const d of this.stats?.days.values() ?? []) {
      if (!d.date.startsWith(prefix)) continue;
      sum.done += d.done;
      sum.open += d.open;
      sum.migrated += d.migrated;
    }
    return sum;
  }

  /** 過去の日に残っている未完了タスクの数（移行の候補） */
  pendingOpenTasks(): number {
    const today = this.todayKey();
    const from = moment().subtract(this.settings.lookbackDays, "days").format("YYYY-MM-DD");
    let n = 0;
    for (const d of this.stats?.days.values() ?? []) if (d.date < today && d.date >= from) n += d.open;
    return n;
  }

  async todayItems(): Promise<{ items: Item[]; path: string }> {
    const path = this.dailyPath(this.today());
    const f = this.app.vault.getFileByPath(path);
    if (!f) return { items: [], path };
    return { items: listItems(await this.app.vault.cachedRead(f)), path };
  }

  async setItem(path: string, line: number, char: string) {
    const f = this.app.vault.getFileByPath(path);
    if (!f) return;
    const date = this.dailyDateOf(path);
    const content = await this.app.vault.process(f, (c) => setLineAt(c, line, char));
    if (date) {
      this.dayCache.set(path, parseDay(date, content));
      this.wantCelebrate = true;
      this.recompute();
    }
  }

  /** メニューで記号を選んだとき（予定にする記号なら、いつにするかを聞く） */
  pickItem(path: string, line: number, char: string) {
    if (!SCHEDULE_CHARS.has(char)) {
      void this.setItem(path, line, char);
      return;
    }
    const f = this.app.vault.getFileByPath(path);
    if (!f) return;
    void this.app.vault.cachedRead(f).then((content) => {
      const src = content.split("\n")[line] ?? "";
      new ScheduleModal(this.app, this, itemText(src), char, (target, asEvent) => {
        void (async () => {
          if (target.kind === "none") return this.setItem(path, line, char);
          const text = itemText(src);
          const place = await this.placeScheduled(text, target, asEvent, path);
          if (!place) return this.setItem(path, line, char);
          const content2 = await this.app.vault.process(f, (c) => {
            const ls = c.split("\n");
            if (ls[line] !== undefined && itemText(ls[line]) === text) ls[line] = markScheduled(ls[line], place.link);
            return ls.join("\n");
          });
          this.afterSourceChange(path, content2);
          new Notice(this.ui.sched.done(place.label));
        })();
      }).open();
    });
  }

  /** 編集画面で記号を選んだとき（選んだ行すべて） */
  pickInEditor(editor: Editor, file: TFile | null, char: string) {
    if (!SCHEDULE_CHARS.has(char) || !file) {
      this.eachSelectedLine(editor, (l) => setLine(l, char));
      return;
    }
    const from = editor.getCursor("from").line;
    const to = editor.getCursor("to").line;
    const rows: number[] = [];
    for (let i = from; i <= to; i++) if (itemText(editor.getLine(i))) rows.push(i);
    if (!rows.length) {
      this.eachSelectedLine(editor, (l) => setLine(l, char));
      return;
    }
    const preview = rows.map((i) => itemText(editor.getLine(i))).join(" / ");
    new ScheduleModal(this.app, this, preview, char, (target, asEvent) => {
      void (async () => {
        if (target.kind === "none") return this.eachSelectedLine(editor, (l) => setLine(l, char));
        let label = "";
        for (const i of rows) {
          const line = editor.getLine(i);
          const place = await this.placeScheduled(itemText(line), target, asEvent, file.path);
          if (!place) {
            editor.setLine(i, setLine(line, char));
            continue;
          }
          editor.setLine(i, markScheduled(line, place.link));
          label = place.label;
        }
        if (label) new Notice(this.ui.sched.done(label));
      })();
    }).open();
  }

  /**
   * 予定を行き先に書き込む。行き先のリンクと名前を返す。
   * 行き先が元のノートと同じなら書かずに null（記号を変えるだけにする）
   */
  async placeScheduled(text: string, target: SchedTarget, asEvent: boolean, fromPath: string): Promise<{ link: string; label: string } | null> {
    const t = this.ui.sched;
    const item = `- [${asEvent ? "o" : " "}] ${text}`;
    if (target.kind === "date") {
      const d = target.date.clone().locale(this.settings.lang);
      const label = t.dateLabel(d.month() + 1, d.date());
      if (!asEvent) {
        const path = this.dailyPath(d);
        if (path === fromPath) return null;
        const { file } = await this.ensureNote(path, "daily", d);
        const c = await this.app.vault.process(file, (x) => appendItems(x, [item]));
        this.afterSourceChange(file.path, c);
        return { link: link(file.path, label), label };
      }
      const path = this.monthlyPath(d);
      const { file, created } = await this.ensureNote(path, "monthly", d);
      if (created) await this.refreshIndex();
      await this.app.vault.process(file, (x) => appendToDayLine(x, d.date(), text) ?? appendUnderHeading(x, this.s.tasksHeading, [`- [o] ${label} ${text}`]));
      return { link: link(file.path, label), label };
    }
    if (target.kind === "month") {
      const m = target.month.clone().startOf("month");
      const now = this.today();
      const label = t.monthLabel(Number(m.format("YYYY")), m.month() + 1, m.format("YYYY") === now.format("YYYY"));
      if (m.format("YYYY-MM") === now.format("YYYY-MM")) {
        const path = this.monthlyPath(m);
        if (path === fromPath) return null;
        const { file, created } = await this.ensureNote(path, "monthly", m);
        if (created) await this.refreshIndex();
        await this.app.vault.process(file, (x) => appendUnderHeading(x, this.s.tasksHeading, [item]));
        return { link: link(file.path, label), label };
      }
      const path = this.futurePath(m);
      const { file, created } = await this.ensureNote(path, "future", m);
      if (created) await this.refreshIndex();
      await this.app.vault.process(file, (x) => appendUnderHeading(x, this.s.monthName(m.month() + 1), [item]));
      return { link: link(file.path, label), label };
    }
    return null;
  }

  /** デイリーログを書き換えたら、数字を数え直す */
  private afterSourceChange(path: string, content: string) {
    const date = this.dailyDateOf(path);
    if (!date) return;
    this.dayCache.set(path, parseDay(date, content));
    this.recompute();
  }

  /** マンスリーの上の入力欄から：予定はその日の行へ、タスクは「タスク」の見出しの下へ */
  async addToMonth(file: TFile, day: number, text: string, asEvent: boolean) {
    const t = text.trim();
    if (!t) return;
    await this.app.vault.process(file, (x) =>
      asEvent ? appendToDayLine(x, day, t) ?? appendUnderHeading(x, this.s.tasksHeading, [`- [o] ${day} ${t}`]) : appendUnderHeading(x, this.s.tasksHeading, [`- [ ] ${t}`]),
    );
  }

  async addTodayItem(text: string, char: string) {
    const d = this.today();
    const { file } = await this.ensureNote(this.dailyPath(d), "daily", d);
    const content = await this.app.vault.process(file, (c) => appendItems(c, [`- [${char}] ${text}`]));
    this.dayCache.set(file.path, parseDay(this.todayKey(), content));
    this.wantCelebrate = true;
    this.recompute();
  }

  /** これからの予定：フューチャーログの今月・来月、マンスリーログのカレンダー、先の日付のデイリーログ */
  async upcoming(): Promise<{ when: string; text: string; path: string; sort: string }[]> {
    const out: { when: string; text: string; path: string; sort: string }[] = [];
    const now = this.today();
    const today = this.todayKey();
    const ja = this.settings.lang === "ja";
    for (const offset of [0, 1]) {
      const m = now.clone().startOf("month").add(offset, "month");
      const fut = this.app.vault.getFileByPath(this.futurePath(m));
      if (fut) {
        for (const text of monthSection(await this.app.vault.cachedRead(fut), this.s.monthName(m.month() + 1))) {
          out.push({ when: this.s.monthName(m.month() + 1), text, path: fut.path, sort: `${m.format("YYYY-MM")}-99` });
        }
      }
      const mon = this.app.vault.getFileByPath(this.monthlyPath(m));
      if (mon) {
        for (const l of (await this.app.vault.cachedRead(mon)).split("\n")) {
          const r = /^- (\d{1,2}) \S+ (.+)$/.exec(l);
          if (!r || !r[2].trim()) continue;
          const day = m.clone().date(Number(r[1]));
          const key = day.format("YYYY-MM-DD");
          if (key < today) continue;
          out.push({ when: day.locale(this.settings.lang).format(ja ? "M/D（ddd）" : "MMM D"), text: r[2].trim(), path: mon.path, sort: key });
        }
      }
    }
    for (const [path, d] of this.dayCache) {
      if (d.date <= today || d.date > now.clone().add(45, "days").format("YYYY-MM-DD")) continue;
      const f = this.app.vault.getFileByPath(path);
      if (!f) continue;
      const day = moment(d.date).locale(this.settings.lang);
      for (const it of listItems(await this.app.vault.cachedRead(f))) {
        if (it.char === "x" || it.char === "-") continue;
        out.push({ when: day.format(ja ? "M/D（ddd）" : "MMM D"), text: it.text, path, sort: d.date });
      }
    }
    return out.sort((a, b) => a.sort.localeCompare(b.sort));
  }

  // ---------- 週のふり返り ----------
  reviewFolder() {
    return this.join(this.ui.reviewFolder);
  }
  private weekKey() {
    return moment().format("GGGG-[W]WW");
  }
  private reviewPath() {
    return normalizePath(`${this.reviewFolder()}/${this.weekKey()}.md`);
  }
  reviewDue(): boolean {
    const dow = moment().isoWeekday();
    return dow >= 5 && !this.app.vault.getFileByPath(this.reviewPath());
  }
  weekNumbers(): [number, number, number] {
    const start = moment().startOf("isoWeek").format("YYYY-MM-DD");
    const today = this.todayKey();
    let done = 0;
    let days = 0;
    let xp = 0;
    for (const d of this.stats?.days.values() ?? []) {
      if (d.date < start || d.date > today) continue;
      done += d.done;
      if (d.total) days++;
      xp += dayXp(d, this.settings.dailyGoal);
    }
    return [done, days, xp];
  }
  async openReview() {
    const existing = this.app.vault.getFileByPath(this.reviewPath());
    if (existing) {
      await this.open(existing);
      return;
    }
    const ui = this.ui;
    const week = this.weekKey();
    const summary = ui.reviewStats(...this.weekNumbers());
    new ReviewModal(this.app, ui, week, summary, async (a) => {
      const path = this.reviewPath();
      await this.ensureFolder(path);
      const f = await this.app.vault.create(path, reviewNote(ui, week, summary, a));
      new Notice(ui.reviewSaved);
      this.wantCelebrate = true;
      this.recompute();
      await this.open(f);
    }).open();
  }

  // ---------- 読み取り画面の右クリック ----------
  private attachReadingMenu(el: HTMLElement, ctx: MarkdownPostProcessorContext) {
    const f = this.app.vault.getFileByPath(ctx.sourcePath);
    if (!this.isJournalFile(f)) return;
    el.querySelectorAll<HTMLElement>("li.task-list-item").forEach((li) => {
      li.addEventListener("contextmenu", (e) => {
        const info = ctx.getSectionInfo(el);
        const rel = Number(li.getAttr("data-line"));
        if (!info || Number.isNaN(rel) || !f) return;
        e.preventDefault();
        e.stopPropagation();
        const line = info.lineStart + rel;
        signifierMenu(this, e, (c) => this.pickItem(f.path, line, c));
      });
    });
  }

  // ---------- パス ----------
  private root() {
    return normalizePath(this.settings.root || "/").replace(/^\/$/, "");
  }
  private join(name: string) {
    const r = this.root();
    return normalizePath(r ? `${r}/${name}` : name);
  }
  dailyPath(d: Moment) {
    return normalizePath(notePath(this.root(), this.settings.dailyFormat, d));
  }
  monthlyPath(d: Moment) {
    return normalizePath(notePath(this.root(), this.settings.monthlyFormat, d));
  }
  futurePath(d: Moment) {
    return normalizePath(notePath(this.root(), this.settings.futureFormat, d));
  }
  indexPath() {
    return this.join(`${this.s.index}.md`);
  }
  keyPath() {
    return this.join(`${this.s.key}.md`);
  }
  collectionsFolder() {
    return this.join(this.s.collectionsFolder);
  }
  templatePath(kind: TemplateKind) {
    return this.join(`${this.s.templatesFolder}/${TEMPLATE_FILES[this.settings.lang][kind]}.md`);
  }

  // ---------- ノートを作る ----------
  private async ensureFolder(path: string) {
    const dir = path.split("/").slice(0, -1).join("/");
    if (!dir || this.app.vault.getFolderByPath(dir)) return;
    await this.app.vault.createFolder(dir).catch(() => undefined);
  }

  private async template(kind: TemplateKind): Promise<string> {
    const f = this.app.vault.getFileByPath(this.templatePath(kind));
    if (f) return this.app.vault.read(f);
    const s = this.s;
    return { daily: s.dailyTemplate, monthly: s.monthlyTemplate, future: s.futureTemplate, collection: s.collectionTemplate }[kind];
  }

  private vars(d: Moment): Record<string, string> {
    const s = this.s;
    const nav = NAV[this.settings.lang];
    return {
      year: d.format("YYYY"),
      month: d.format("YYYY-MM"),
      indexLink: link(this.indexPath(), s.index),
      futureLink: link(this.futurePath(d), `${d.format("YYYY")} ${s.indexFuture}`),
      monthLink: link(this.monthlyPath(d), s.monthName(d.month() + 1)),
      yesterdayLink: link(this.dailyPath(d.clone().subtract(1, "day")), nav.prev),
      tomorrowLink: link(this.dailyPath(d.clone().add(1, "day")), nav.next),
      calendar: calendarLines(d, s),
      months: futureMonths(s),
    };
  }

  /** 無ければテンプレートから作る。作ったら true */
  private async ensureNote(path: string, kind: TemplateKind, d: Moment, extra: Record<string, string> = {}) {
    const existing = this.app.vault.getFileByPath(path);
    if (existing) return { file: existing, created: false };
    await this.ensureFolder(path);
    const content = render(await this.template(kind), d, { ...this.vars(d), ...extra });
    const file = await this.app.vault.create(path, content);
    return { file, created: true };
  }

  private async open(file: TFile, newTab = false) {
    const ws = this.app.workspace;
    // ダッシュボードの上には開かない
    const cur = ws.getMostRecentLeaf();
    const leaf = newTab || !cur || cur.view.getViewType() === DASHBOARD_VIEW || cur.view.getViewType() === CALENDAR_VIEW ? ws.getLeaf("tab") : ws.getLeaf(false);
    await leaf.openFile(file);
  }

  async openDaily(d: Moment, newTab = false) {
    const { file } = await this.ensureNote(this.dailyPath(d), "daily", d);
    await this.open(file, newTab);
  }

  async openMonthly(d: Moment) {
    const { file, created } = await this.ensureNote(this.monthlyPath(d), "monthly", d);
    if (created) await this.refreshIndex();
    await this.open(file);
  }

  async openFuture(d: Moment) {
    const { file, created } = await this.ensureNote(this.futurePath(d), "future", d);
    if (created) await this.refreshIndex();
    await this.open(file);
  }

  async createCollection(name: string) {
    const clean = name.replace(/[\\/:*?"<>|#^[\]]/g, "").trim();
    if (!clean) return;
    const path = normalizePath(`${this.collectionsFolder()}/${clean}.md`);
    const { file } = await this.ensureNote(path, "collection", this.today(), { title: clean });
    await this.refreshIndex();
    await this.open(file);
  }

  async openIndex() {
    const file = await this.refreshIndex();
    await this.open(file);
  }

  /** インデックスとキーを作り、インデックスの一覧を最新にする */
  async refreshIndex(): Promise<TFile> {
    const s = this.s;
    const keyPath = this.keyPath();
    if (!this.app.vault.getFileByPath(keyPath)) {
      await this.ensureFolder(keyPath);
      await this.app.vault.create(keyPath, s.keyNote);
    }

    const root = this.root();
    const prefix = root ? `${root}/` : "";
    const future: IndexEntry[] = [];
    const monthly: IndexEntry[] = [];
    const collections: IndexEntry[] = [];
    const colPrefix = `${this.collectionsFolder()}/`;
    for (const f of this.app.vault.getMarkdownFiles()) {
      if (!f.path.startsWith(prefix)) continue;
      const rel = f.path.slice(prefix.length).replace(/\.md$/, "");
      if (f.path.startsWith(colPrefix)) {
        collections.push({ path: f.path, label: f.basename });
        continue;
      }
      const asFuture = moment(rel, this.settings.futureFormat, true);
      if (asFuture.isValid()) {
        future.push({ path: f.path, label: asFuture.format("YYYY") });
        continue;
      }
      const asMonth = moment(rel, this.settings.monthlyFormat, true);
      if (asMonth.isValid()) {
        monthly.push({ path: f.path, label: render(this.settings.lang === "ja" ? "{{date:YYYY年M月}}" : "{{date:MMMM YYYY}}", asMonth.locale(this.settings.lang), {}) });
      }
    }
    future.sort((a, b) => b.label.localeCompare(a.label));
    monthly.sort((a, b) => b.path.localeCompare(a.path));
    collections.sort((a, b) => a.label.localeCompare(b.label));

    const block = indexBlock(s, { future, monthly, collections });
    const path = this.indexPath();
    const existing = this.app.vault.getFileByPath(path);
    if (existing) {
      await this.app.vault.process(existing, (c) => mergeIndex(c, block));
      return existing;
    }
    await this.ensureFolder(path);
    const head = `---\ntype: bujo-index\ncssclasses:\n  - bujo\n---\n# ${s.index}\n${link(keyPath, s.key)}\n\n> ${s.indexIntro}\n\n`;
    return this.app.vault.create(path, head + block + "\n");
  }

  // ---------- 記号 ----------
  private eachSelectedLine(editor: Editor, fn: (line: string) => string) {
    const from = editor.getCursor("from").line;
    const to = editor.getCursor("to").line;
    for (let i = from; i <= to; i++) {
      const before = editor.getLine(i);
      const after = fn(before);
      if (after !== before) editor.setLine(i, after);
    }
  }

  // ---------- 移行 ----------
  private async collect(files: { file: TFile | null; label: string }[]): Promise<Candidate[]> {
    const out: Candidate[] = [];
    for (const { file, label } of files) {
      if (!file) continue;
      const content = await this.app.vault.cachedRead(file);
      for (const t of findOpenTasks(content)) out.push({ ...t, file, label });
    }
    return out;
  }

  async migrateToToday() {
    const today = this.today();
    const todayPath = this.dailyPath(today);
    const sources = [];
    for (let i = this.settings.lookbackDays; i >= 1; i--) {
      const d = today.clone().subtract(i, "days");
      const p = this.dailyPath(d);
      if (p !== todayPath) sources.push({ file: this.app.vault.getFileByPath(p), label: d.format(this.settings.lang === "ja" ? "M/D（ddd）" : "ddd, MMM D") });
    }
    const candidates = await this.collect(sources);
    if (!candidates.length) {
      new Notice(this.s.migrateEmpty);
      return;
    }
    new MigrateModal(this.app, this.s, candidates, async (chosen, mode) => {
      if (mode === "migrate") {
        const { file } = await this.ensureNote(todayPath, "daily", today);
        await this.moveTasks(chosen, file, this.s.migratedHeading);
        new Notice(this.s.migrated(chosen.length));
        await this.open(file);
      } else {
        await this.markTasks(chosen, "-");
        new Notice(this.s.cancelled(chosen.length));
      }
    }).open();
  }

  async migrateToMonth() {
    const thisMonth = this.today().startOf("month");
    const last = thisMonth.clone().subtract(1, "month");
    const sources: { file: TFile | null; label: string }[] = [
      { file: this.app.vault.getFileByPath(this.monthlyPath(last)), label: this.s.monthName(last.month() + 1) },
    ];
    for (let d = 0; d < last.daysInMonth(); d++) {
      const day = last.clone().add(d, "days");
      sources.push({ file: this.app.vault.getFileByPath(this.dailyPath(day)), label: day.format(this.settings.lang === "ja" ? "M/D（ddd）" : "ddd, MMM D") });
    }
    const candidates = await this.collect(sources);
    if (!candidates.length) {
      new Notice(this.s.migrateEmpty);
      return;
    }
    new MigrateModal(this.app, this.s, candidates, async (chosen, mode) => {
      if (mode === "migrate") {
        const { file, created } = await this.ensureNote(this.monthlyPath(thisMonth), "monthly", thisMonth);
        if (created) await this.refreshIndex();
        await this.moveTasks(chosen, file, this.s.tasksHeading);
        new Notice(this.s.migrated(chosen.length));
        await this.open(file);
      } else {
        await this.markTasks(chosen, "-");
        new Notice(this.s.cancelled(chosen.length));
      }
    }).open();
  }

  private async markTasks(chosen: Candidate[], char: string) {
    const byFile = new Map<TFile, number[]>();
    for (const c of chosen) byFile.set(c.file, [...(byFile.get(c.file) ?? []), c.line]);
    for (const [file, lines] of byFile) await this.app.vault.process(file, (content) => markLines(content, lines, char));
  }

  private async moveTasks(chosen: Candidate[], target: TFile, heading: string) {
    await this.app.vault.process(target, (content) => appendUnderHeading(content, heading, chosen.map((c) => `- [ ] ${c.text}`)));
    await this.markTasks(chosen.filter((c) => c.file !== target), ">");
  }

  // ---------- テンプレートの書き出し ----------
  async exportTemplates() {
    let n = 0;
    const s = this.s;
    const builtIn: Record<TemplateKind, string> = { daily: s.dailyTemplate, monthly: s.monthlyTemplate, future: s.futureTemplate, collection: s.collectionTemplate };
    for (const kind of Object.keys(builtIn) as TemplateKind[]) {
      const path = this.templatePath(kind);
      if (this.app.vault.getFileByPath(path)) continue;
      await this.ensureFolder(path);
      await this.app.vault.create(path, builtIn[kind]);
      n++;
    }
    new Notice(s.exported(n));
    const first = this.app.vault.getFileByPath(this.templatePath("daily"));
    if (first) await this.open(first);
  }
}

class NameModal extends Modal {
  constructor(app: App, private s: Strings, private onSubmit: (name: string) => void) {
    super(app);
  }
  onOpen() {
    this.setTitle(this.s.collectionPrompt);
    let value = "";
    new Setting(this.contentEl).addText((t) => {
      t.setPlaceholder(this.s.collectionPlaceholder).onChange((v) => (value = v));
      t.inputEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          this.close();
          this.onSubmit(value);
        }
      });
      window.setTimeout(() => t.inputEl.focus(), 0);
    });
    new Setting(this.contentEl).addButton((b) =>
      b.setButtonText(this.s.create).setCta().onClick(() => {
        this.close();
        this.onSubmit(value);
      }),
    );
  }
  onClose() {
    this.contentEl.empty();
  }
}

class SignifierModal extends SuggestModal<string> {
  constructor(app: App, private s: Strings, private onPick: (char: string) => void) {
    super(app);
    this.setPlaceholder(s.signifierPick);
  }
  getSuggestions(query: string): string[] {
    const q = query.trim().toLowerCase();
    return SIGNIFIERS.filter((c) => !q || this.s.signifierNames[c].toLowerCase().includes(q) || c === q);
  }
  renderSuggestion(c: string, el: HTMLElement) {
    el.createSpan({ cls: "ybj-suggest-glyph", text: GLYPHS[c] });
    el.createSpan({ text: ` ${this.s.signifierNames[c]}` });
    el.createSpan({ cls: "ybj-suggest-code", text: ` [${c}]` });
  }
  onChooseSuggestion(c: string) {
    this.onPick(c);
  }
}

class MigrateModal extends Modal {
  private picked = new Set<number>();
  private boxes: HTMLInputElement[] = [];

  constructor(
    app: App,
    private s: Strings,
    private tasks: Candidate[],
    private onRun: (chosen: Candidate[], mode: "migrate" | "cancel") => Promise<void>,
  ) {
    super(app);
    tasks.forEach((_t, i) => this.picked.add(i));
  }

  onOpen() {
    const { contentEl } = this;
    this.setTitle(this.s.migrateTitle);
    contentEl.createEl("p", { text: this.s.migrateDesc, cls: "setting-item-description" });

    new Setting(contentEl)
      .addButton((b) => b.setButtonText(this.s.migrateAll).onClick(() => this.setAll(true)))
      .addButton((b) => b.setButtonText(this.s.migrateNone).onClick(() => this.setAll(false)));

    const list = contentEl.createDiv({ cls: "ybj-migrate-list" });
    let lastLabel = "";
    this.tasks.forEach((t, i) => {
      if (t.label !== lastLabel) {
        list.createDiv({ cls: "ybj-migrate-source", text: t.label });
        lastLabel = t.label;
      }
      const row = list.createEl("label", { cls: "ybj-migrate-row" });
      const box = row.createEl("input", { type: "checkbox" });
      box.checked = true;
      box.addEventListener("change", () => {
        if (box.checked) this.picked.add(i);
        else this.picked.delete(i);
      });
      this.boxes.push(box);
      row.createSpan({ text: t.text });
    });

    new Setting(contentEl)
      .addButton((b) => b.setButtonText(this.s.cancelRun).onClick(() => void this.run("cancel")))
      .addButton((b) => b.setButtonText(this.s.migrateRun).setCta().onClick(() => void this.run("migrate")));
  }

  private setAll(on: boolean) {
    this.boxes.forEach((b, i) => {
      b.checked = on;
      if (on) this.picked.add(i);
      else this.picked.delete(i);
    });
  }

  private async run(mode: "migrate" | "cancel") {
    const chosen = this.tasks.filter((_t, i) => this.picked.has(i));
    if (!chosen.length) return;
    this.close();
    await this.onRun(chosen, mode);
  }

  onClose() {
    this.contentEl.empty();
  }
}

class SettingsTab extends PluginSettingTab {
  constructor(app: App, private plugin: YutoriBulletJournal) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    const p = this.plugin;
    const st = p.settings;
    const ja = st.lang === "ja";
    containerEl.empty();

    new Setting(containerEl)
      .setName(ja ? "言語" : "Language")
      .setDesc(ja ? "テンプレートと画面の言語。コマンド名は Obsidian を開き直すと切り替わります" : "Language for templates and the interface. Command names change after restarting Obsidian")
      .addDropdown((d) =>
        d
          .addOption("ja", "日本語")
          .addOption("en", "English")
          .setValue(st.lang)
          .onChange(async (v) => {
            const old = defaultsFor(st.lang);
            const next = defaultsFor(v as Lang);
            // 既定のままの項目だけ、新しい言語の既定に合わせる
            if (st.root === old.root) st.root = next.root;
            if (st.futureFormat === old.futureFormat) st.futureFormat = next.futureFormat;
            st.lang = v as Lang;
            await p.saveSettings();
            this.display();
          }),
      );

    new Setting(containerEl).setName(ja ? "置き場所" : "Location").setHeading();
    new Setting(containerEl)
      .setName(ja ? "フォルダ" : "Folder")
      .setDesc(ja ? "バレットジャーナルのノートを置くフォルダ" : "Folder for all bullet journal notes")
      .addText((t) => t.setValue(st.root).onChange(async (v) => { st.root = v.trim(); await p.saveSettings(); }));
    new Setting(containerEl)
      .setName(ja ? "デイリーログの名前" : "Daily log path")
      .setDesc(ja ? "日付の書式（Moment.js）。/ でフォルダを分けられます" : "Moment.js format. Use / for subfolders")
      .addText((t) => t.setValue(st.dailyFormat).onChange(async (v) => { st.dailyFormat = v.trim() || defaultsFor(st.lang).dailyFormat; await p.saveSettings(); }));
    new Setting(containerEl)
      .setName(ja ? "マンスリーログの名前" : "Monthly log path")
      .addText((t) => t.setValue(st.monthlyFormat).onChange(async (v) => { st.monthlyFormat = v.trim() || defaultsFor(st.lang).monthlyFormat; await p.saveSettings(); }));
    new Setting(containerEl)
      .setName(ja ? "フューチャーログの名前" : "Future log path")
      .addText((t) => t.setValue(st.futureFormat).onChange(async (v) => { st.futureFormat = v.trim() || defaultsFor(st.lang).futureFormat; await p.saveSettings(); }));

    new Setting(containerEl).setName(ja ? "使い方" : "Behavior").setHeading();
    new Setting(containerEl)
      .setName(ja ? "移行で振り返る日数" : "Days to look back when migrating")
      .setDesc(ja ? "「未完了タスクを今日へ移行」で、何日前までのデイリーログを見るか" : "How many past daily logs \"Migrate open tasks to today\" looks at")
      .addText((t) => t.setValue(String(st.lookbackDays)).onChange(async (v) => { st.lookbackDays = Math.max(1, Math.min(60, Number(v) || 7)); await p.saveSettings(); }));
    new Setting(containerEl)
      .setName(ja ? "すべてのノートで記号を表示" : "Show signifiers in every note")
      .setDesc(ja ? "オフのときは、このプラグインで作ったノートだけに記号を表示します" : "When off, signifiers are shown only in notes made by this plugin")
      .addToggle((t) => t.setValue(st.signifiersEverywhere).onChange(async (v) => { st.signifiersEverywhere = v; await p.saveSettings(); }));
    new Setting(containerEl)
      .setName(ja ? "起動したときに開く画面" : "Open on startup")
      .addDropdown((d) =>
        d
          .addOption("none", ja ? "なにもしない" : "Nothing")
          .addOption("dashboard", ja ? "ダッシュボード" : "Dashboard")
          .addOption("daily", ja ? "今日のデイリーログ" : "Today's daily log")
          .setValue(st.startup)
          .onChange(async (v) => { st.startup = v as Settings["startup"]; await p.saveSettings(); }),
      );
    new Setting(containerEl)
      .setName(ja ? "ノートをすっきり見せる" : "Clean note view")
      .setDesc(ja ? "バレットジャーナルのノートでは、プロパティと上の大きなファイル名を隠します" : "Hide properties and the inline title in bullet journal notes")
      .addToggle((t) => t.setValue(st.hideProperties).onChange(async (v) => { st.hideProperties = v; await p.saveSettings(); }));
    new Setting(containerEl)
      .setName(ja ? "ノートの上にヘッダーを出す" : "Note header")
      .setDesc(ja ? "日付・進み具合・前後へ移動するボタンを、ノートの上にまとめて出します" : "Show the date, progress and previous/next buttons at the top of journal notes")
      .addToggle((t) => t.setValue(st.noteHeader).onChange(async (v) => { st.noteHeader = v; await p.saveSettings(); }));
    new Setting(containerEl)
      .setName(ja ? "ノートを開いたら右にカレンダーを出す" : "Show the calendar when a journal note opens")
      .setDesc(ja ? "パソコンだけ。スマホでは、ダッシュボードか右のメニューから開けます" : "Desktop only")
      .addToggle((t) => t.setValue(st.calendarOnOpen).onChange(async (v) => { st.calendarOnOpen = v; await p.saveSettings(); }));

    new Setting(containerEl).setName(ja ? "続けるしくみ" : "Motivation").setHeading();
    new Setting(containerEl)
      .setName(ja ? "1日の目標（完了するタスクの数）" : "Daily goal (tasks to complete)")
      .setDesc(ja ? "達成すると +20 XP。カレンダーの色の濃さもこの数で決まります" : "Reaching it gives +20 XP and sets the calendar colors")
      .addSlider((sl) => sl.setLimits(1, 10, 1).setValue(st.dailyGoal).onChange(async (v) => { st.dailyGoal = v; await p.saveSettings(); }));
    new Setting(containerEl)
      .setName(ja ? "達成したときの演出" : "Celebrations")
      .setDesc(ja ? "チェックしたときに星がはじける・経験値が飛ぶ・紙吹雪など。動きを減らす設定の端末では、自動で止まります" : "Sparks, flying XP and confetti. Turned off automatically when your device asks for reduced motion")
      .addDropdown((d) =>
        d
          .addOption("full", ja ? "しっかり" : "Full")
          .addOption("light", ja ? "控えめ（紙吹雪なし・粒は少なめ）" : "Light")
          .addOption("off", ja ? "なし（数字だけ）" : "Off")
          .setValue(st.effects)
          .onChange(async (v) => { st.effects = v as FxLevel; await p.saveSettings(); }),
      );
    new Setting(containerEl)
      .setName(ja ? "連続記録のお知らせ" : "Streak reminder")
      .setDesc(ja ? "Obsidian を開いたとき、今日まだ書いていなければ1日1回お知らせします" : "Once a day when you open Obsidian, if you haven't logged yet")
      .addToggle((t) => t.setValue(st.streakReminder).onChange(async (v) => { st.streakReminder = v; await p.saveSettings(); }));
    new Setting(containerEl)
      .setName(ja ? "経験値のしくみ" : "How XP works")
      .setDesc(
        ja
          ? "タスク完了 +10 ／ 移行 +2 ／ 取り消し +1 ／ その日に1行でも書く +5 ／ 目標達成 +20。すべてノートの中身から数えるので、どの端末でも同じ数字になります"
          : "Done +10 / migrated +2 / cancelled +1 / logged a day +5 / daily goal +20. Counted from your notes, so every device shows the same numbers",
      );

    new Setting(containerEl).setName(ja ? "テンプレート" : "Templates").setHeading();
    new Setting(containerEl)
      .setName(ja ? "テンプレートを編集する" : "Edit templates")
      .setDesc(
        ja
          ? `テンプレートを「${p.settings.root}/${p.s.templatesFolder}」に書き出します。書き換えると、次に作るノートから反映されます`
          : `Exports the templates to "${p.settings.root}/${p.s.templatesFolder}". Your edits are used for new notes`,
      )
      .addButton((b) => b.setButtonText(ja ? "書き出す" : "Export").onClick(() => void p.exportTemplates()));
  }
}
