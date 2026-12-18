import {
  App,
  Editor,
  Modal,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
  SuggestModal,
  TFile,
  moment,
  normalizePath,
} from "obsidian";
import type { Moment } from "moment";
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
} from "./core";
import { Lang, STRINGS, Strings } from "./i18n";

interface Settings {
  lang: Lang;
  root: string;
  dailyFormat: string;
  monthlyFormat: string;
  futureFormat: string;
  lookbackDays: number;
  signifiersEverywhere: boolean;
  openDailyOnStartup: boolean;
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
    openDailyOnStartup: false,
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

const GLYPHS: Record<string, string> = { " ": "•", x: "×", ">": ">", "<": "<", "-": "•", o: "○", n: "–", "*": "*", "!": "!" };

interface Candidate extends OpenTask {
  file: TFile;
  label: string;
}

export default class YutoriBulletJournal extends Plugin {
  settings: Settings = defaultsFor("ja");

  get s(): Strings {
    return STRINGS[this.settings.lang];
  }

  async onload() {
    const stored = (await this.loadData()) as Partial<Settings> | null;
    const lang: Lang = stored?.lang ?? (moment.locale().startsWith("ja") ? "ja" : "en");
    this.settings = { ...defaultsFor(lang), ...(stored ?? {}) };
    this.applyBodyClass();

    const s = this.s;
    this.addRibbonIcon("notebook-pen", s.ribbon, () => void this.openDaily(this.today()));
    this.addCommand({ id: "open-daily", name: s.cmdDaily, callback: () => void this.openDaily(this.today()) });
    this.addCommand({ id: "open-monthly", name: s.cmdMonthly, callback: () => void this.openMonthly(this.today()) });
    this.addCommand({ id: "open-future", name: s.cmdFuture, callback: () => void this.openFuture(this.today()) });
    this.addCommand({ id: "open-index", name: s.cmdIndex, callback: () => void this.openIndex() });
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
        new SignifierModal(this.app, this.s, (c) => this.eachSelectedLine(editor, (l) => setLine(l, c))).open(),
    });
    this.addCommand({ id: "migrate-to-today", name: s.cmdMigrateDaily, callback: () => void this.migrateToToday() });
    this.addCommand({ id: "migrate-to-month", name: s.cmdMigrateMonthly, callback: () => void this.migrateToMonth() });
    this.addCommand({ id: "export-templates", name: s.cmdExportTemplates, callback: () => void this.exportTemplates() });

    this.addSettingTab(new SettingsTab(this.app, this));

    this.app.workspace.onLayoutReady(() => {
      if (this.settings.openDailyOnStartup) void this.openDaily(this.today());
    });
  }

  onunload() {
    activeDocument.body.removeClass("ybj-everywhere");
  }

  async saveSettings() {
    await this.saveData(this.settings);
    this.applyBodyClass();
  }

  applyBodyClass() {
    activeDocument.body.toggleClass("ybj-everywhere", this.settings.signifiersEverywhere);
  }

  today(): Moment {
    return moment().locale(this.settings.lang);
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

  private async open(file: TFile) {
    await this.app.workspace.getLeaf(false).openFile(file);
  }

  async openDaily(d: Moment) {
    const { file } = await this.ensureNote(this.dailyPath(d), "daily", d);
    await this.open(file);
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
      .setName(ja ? "起動したら今日のデイリーログを開く" : "Open today's daily log on startup")
      .addToggle((t) => t.setValue(st.openDailyOnStartup).onChange(async (v) => { st.openDailyOnStartup = v; await p.saveSettings(); }));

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
