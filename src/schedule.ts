// 「いつに回す？」の画面。記号を「予定へ回した（<）」「予定（○）」にするときに、
// 日付か月を選んで、その日のログ・マンスリー・フューチャーログへ入れる。
import { App, Modal } from "obsidian";
import type YutoriBulletJournal from "./main";
import { pop } from "./fx";
import { moment, type Moment } from "./time";

export type SchedTarget = { kind: "date"; date: Moment } | { kind: "month"; month: Moment } | { kind: "none" };

export class ScheduleModal extends Modal {
  private asEvent: boolean;

  constructor(
    app: App,
    private plugin: YutoriBulletJournal,
    private preview: string,
    char: string,
    private onPick: (target: SchedTarget, asEvent: boolean) => void,
  ) {
    super(app);
    this.asEvent = char === "o";
  }

  onOpen() {
    const p = this.plugin;
    const t = p.ui.sched;
    const lang = p.settings.lang;
    const today = p.today();
    this.modalEl.addClass("ybj-sched-modal");
    const c = this.contentEl;
    c.empty();
    c.addClass("ybj-sched");

    const title = c.createDiv({ cls: "ybj-sched-title" });
    const titleText = title.createSpan();
    const seg = title.createDiv({ cls: "ybj-seg" });
    const taskBtn = seg.createEl("button", { text: t.asTask });
    const eventBtn = seg.createEl("button", { text: t.asEvent });
    if (this.preview) c.createDiv({ cls: "ybj-sched-preview", text: this.preview });

    // 日付で
    c.createDiv({ cls: "ybj-sched-label", text: t.byDate });
    const quick = c.createDiv({ cls: "ybj-sched-chips" });
    const nextDow = (dow: number) => {
      const d = today.clone().add(1, "day");
      while (d.day() !== dow) d.add(1, "day");
      return d;
    };
    const picks: [string, Moment][] = [
      [t.tomorrow, today.clone().add(1, "day")],
      [t.dayAfter, today.clone().add(2, "days")],
      [t.weekend, nextDow(6)],
      [t.nextWeek, nextDow(1)],
    ];
    for (const [label, d] of picks) {
      const b = quick.createEl("button", { cls: "ybj-sched-chip" });
      b.createSpan({ text: label });
      b.createSpan({ cls: "ybj-sched-sub", text: d.clone().locale(lang).format(lang === "ja" ? "M/D（ddd）" : "ddd, MMM D") });
      b.addEventListener("click", () => this.finish({ kind: "date", date: d }, b));
    }
    const row = c.createDiv({ cls: "ybj-sched-row" });
    const input = row.createEl("input", { type: "date", cls: "ybj-sched-date" });
    input.value = today.clone().add(1, "day").format("YYYY-MM-DD");
    const go = row.createEl("button", { cls: "mod-cta", text: t.pick });
    const pickDate = () => {
      const d = moment(input.value, "YYYY-MM-DD", true);
      if (d.isValid()) this.finish({ kind: "date", date: d }, go);
    };
    go.addEventListener("click", pickDate);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") pickDate();
    });
    const whereDate = c.createDiv({ cls: "ybj-sched-hint" });

    // 月で
    c.createDiv({ cls: "ybj-sched-label", text: t.byMonth });
    const months = c.createDiv({ cls: "ybj-sched-months" });
    for (let n = 0; n < 12; n++) {
      const m = today.clone().startOf("month").add(n, "months");
      const label = n === 0 ? t.thisMonth : t.monthLabel(Number(m.format("YYYY")), m.month() + 1, m.format("YYYY") === today.format("YYYY"));
      const b = months.createEl("button", { cls: ["ybj-sched-month", ...(n === 0 ? ["is-now"] : [])], text: label });
      b.addEventListener("click", () => this.finish({ kind: "month", month: m }, b));
    }
    c.createDiv({ cls: "ybj-sched-hint", text: t.whereMonth });

    const foot = c.createDiv({ cls: "ybj-sched-foot" });
    const keep = foot.createEl("button", { cls: "ybj-sched-keep", text: t.keepHere });
    keep.addEventListener("click", () => this.finish({ kind: "none" }, keep));

    const refresh = () => {
      titleText.setText(this.asEvent ? t.titleEvent : t.titleTask);
      taskBtn.toggleClass("is-on", !this.asEvent);
      eventBtn.toggleClass("is-on", this.asEvent);
      whereDate.setText(this.asEvent ? t.whereEventDate : t.whereTaskDate);
    };
    taskBtn.addEventListener("click", () => {
      this.asEvent = false;
      refresh();
    });
    eventBtn.addEventListener("click", () => {
      this.asEvent = true;
      refresh();
    });
    refresh();
  }

  private finish(target: SchedTarget, from: HTMLElement) {
    pop(from, 1.12);
    const asEvent = this.asEvent;
    window.setTimeout(() => {
      this.close();
      this.onPick(target, asEvent);
    }, 120);
  }

  onClose() {
    this.contentEl.empty();
  }
}
