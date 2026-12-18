import { App, Modal, Setting } from "obsidian";
import type { UiStrings } from "./ui-strings";

export interface ReviewAnswers {
  good: string;
  bad: string;
  next: string;
}

/** 週のふり返り：3つの問いに答えるだけ */
export class ReviewModal extends Modal {
  private a: ReviewAnswers = { good: "", bad: "", next: "" };

  constructor(
    app: App,
    private ui: UiStrings,
    private week: string,
    private summary: string,
    private onSave: (a: ReviewAnswers) => Promise<void>,
  ) {
    super(app);
  }

  onOpen() {
    this.modalEl.addClass("ybj-review");
    this.setTitle(this.ui.reviewTitle(this.week));
    const { contentEl } = this;
    contentEl.createDiv({ cls: "ybj-review-summary", text: this.summary });
    const field = (label: string, key: keyof ReviewAnswers) => {
      contentEl.createDiv({ cls: "ybj-review-label", text: label });
      const ta = contentEl.createEl("textarea", { cls: "ybj-review-input", attr: { rows: "3" } });
      ta.addEventListener("input", () => (this.a[key] = ta.value));
      return ta;
    };
    const first = field(this.ui.reviewGood, "good");
    field(this.ui.reviewBad, "bad");
    field(this.ui.reviewNext, "next");
    window.setTimeout(() => first.focus(), 0);
    new Setting(contentEl).addButton((b) =>
      b
        .setButtonText(this.ui.reviewSave)
        .setCta()
        .onClick(async () => {
          this.close();
          await this.onSave(this.a);
        }),
    );
  }

  onClose() {
    this.contentEl.empty();
  }
}

export function reviewNote(ui: UiStrings, week: string, summary: string, a: ReviewAnswers): string {
  const block = (t: string) => (t.trim() ? t.trim().split("\n").map((l) => `- ${l}`).join("\n") : "- ");
  return `---
type: bujo-review
week: ${week}
cssclasses:
  - bujo
---
# ${ui.reviewTitle(week)}
${summary}

## ${ui.reviewGood}
${block(a.good)}

## ${ui.reviewBad}
${block(a.bad)}

## ${ui.reviewNext}
${block(a.next)}
`;
}
