import { App, Modal } from "obsidian";

// 達成したときの演出。動きを減らす設定の端末では、CSS 側で動きを止める。

let stack: HTMLElement | null = null;

function toastStack(): HTMLElement {
  if (stack && stack.isConnected) return stack;
  stack = activeDocument.body.createDiv({ cls: "ybj-toasts" });
  return stack;
}

/** 画面の下に小さく出て、すぐ消える知らせ */
export function toast(text: string, kind: "xp" | "info" | "big" = "info") {
  const el = toastStack().createDiv({ cls: `ybj-toast ybj-toast-${kind}`, text });
  window.setTimeout(() => el.addClass("is-leaving"), kind === "xp" ? 1100 : 2600);
  window.setTimeout(() => {
    el.remove();
    if (stack && !stack.childElementCount) {
      stack.remove();
      stack = null;
    }
  }, kind === "xp" ? 1500 : 3000);
}

const COLORS = ["#f4b400", "#ff7043", "#ab47bc", "#42a5f5", "#26a69a", "#ec407a"];

/** 紙吹雪 */
export function confetti(pieces = 70) {
  const layer = activeDocument.body.createDiv({ cls: "ybj-confetti" });
  for (let i = 0; i < pieces; i++) {
    const p = layer.createSpan({ cls: "ybj-confetti-piece" });
    p.setCssProps({
      "--ybj-x": `${Math.random() * 100}vw`,
      "--ybj-drift": `${(Math.random() - 0.5) * 30}vw`,
      "--ybj-delay": `${Math.random() * 0.4}s`,
      "--ybj-dur": `${1.6 + Math.random() * 1.2}s`,
      "--ybj-rot": `${Math.random() * 720 - 360}deg`,
      "--ybj-color": COLORS[i % COLORS.length],
    });
  }
  window.setTimeout(() => layer.remove(), 3200);
}

/** レベルが上がったときの大きな画面 */
export class LevelUpModal extends Modal {
  constructor(app: App, private level: number, private title: string, private body: string, private ok: string) {
    super(app);
  }
  onOpen() {
    this.modalEl.addClass("ybj-levelup");
    const { contentEl } = this;
    contentEl.createDiv({ cls: "ybj-levelup-badge", text: String(this.level) });
    contentEl.createEl("h2", { text: this.title });
    contentEl.createEl("p", { text: this.body });
    const b = contentEl.createEl("button", { cls: "mod-cta", text: this.ok });
    b.addEventListener("click", () => this.close());
    confetti(90);
  }
  onClose() {
    this.contentEl.empty();
  }
}
