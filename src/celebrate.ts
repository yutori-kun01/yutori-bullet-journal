import { App, Modal } from "obsidian";
import { icon } from "./icons";
import { isFull, motionOn } from "./fx";

// 達成したときの知らせと、レベルアップの画面

let stack: HTMLElement | null = null;

function toastStack(): HTMLElement {
  if (stack && stack.isConnected) return stack;
  stack = activeDocument.body.createDiv({ cls: "ybj-toasts" });
  return stack;
}

/** 画面の下に小さく出て、すぐ消える知らせ。decorate で左にアイコンを置ける */
export function toast(text: string, decorate?: (iconBox: HTMLElement) => void) {
  const el = toastStack().createDiv({ cls: "ybj-toast" });
  if (decorate) decorate(el.createDiv({ cls: "ybj-toast-icon" }));
  el.createSpan({ text });
  if (motionOn()) {
    el.animate(
      [
        { transform: "translateY(16px) scale(0.85)", opacity: 0 },
        { transform: "translateY(0) scale(1.04)", opacity: 1, offset: 0.6 },
        { transform: "translateY(0) scale(1)", opacity: 1 },
      ],
      { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }
  window.setTimeout(() => {
    const out = motionOn() ? el.animate([{ opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(8px)" }], { duration: 300 }) : null;
    const remove = () => {
      el.remove();
      if (stack && !stack.childElementCount) {
        stack.remove();
        stack = null;
      }
    };
    if (out) out.onfinish = remove;
    else remove();
  }, 2800);
}

const COLORS = ["#f4b400", "#ff7043", "#ab47bc", "#42a5f5", "#26a69a", "#ec407a"];

/** 紙吹雪（「しっかり」のときだけ） */
export function confetti(pieces = 50) {
  if (!isFull()) return;
  const doc = activeDocument;
  const layer = doc.body.createDiv({ cls: "ybj-confetti" });
  const h = doc.documentElement.clientHeight;
  let left = pieces;
  for (let i = 0; i < pieces; i++) {
    const p = layer.createSpan({ cls: "ybj-confetti-piece" });
    p.setCssProps({ left: `${Math.random() * 100}%`, "--ybj-color": COLORS[i % COLORS.length] });
    const drift = (Math.random() - 0.5) * 240;
    const rot = Math.random() * 720 - 360;
    const a = p.animate(
      [
        { transform: "translate(0, -20px) rotate(0deg)", opacity: 1 },
        { transform: `translate(${drift}px, ${h + 40}px) rotate(${rot}deg)`, opacity: 0.9 },
      ],
      { duration: 1600 + Math.random() * 1100, delay: Math.random() * 350, easing: "cubic-bezier(0.3, 0.6, 0.6, 1)" },
    );
    a.onfinish = () => {
      p.remove();
      if (--left === 0) layer.remove();
    };
  }
}

/** レベルが上がったときの大きな画面 */
export class LevelUpModal extends Modal {
  constructor(app: App, private level: number, private title: string, private body: string, private ok: string) {
    super(app);
  }
  onOpen() {
    this.modalEl.addClass("ybj-levelup");
    const { contentEl } = this;
    const stage = contentEl.createDiv({ cls: "ybj-levelup-stage" });
    stage.createDiv({ cls: "ybj-levelup-rays" });
    const star = stage.createDiv({ cls: "ybj-levelup-star" });
    icon(star, "star", 120);
    star.createDiv({ cls: "ybj-levelup-num", text: String(this.level) });
    contentEl.createEl("h2", { text: this.title });
    contentEl.createEl("p", { text: this.body });
    const b = contentEl.createEl("button", { cls: "mod-cta", text: this.ok });
    b.addEventListener("click", () => this.close());
    if (motionOn()) {
      star.animate(
        [
          { transform: "perspective(400px) rotateY(-200deg) scale(0.3)", opacity: 0 },
          { transform: "perspective(400px) rotateY(15deg) scale(1.12)", opacity: 1, offset: 0.7 },
          { transform: "perspective(400px) rotateY(0) scale(1)", opacity: 1 },
        ],
        { duration: 900, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    }
    confetti(80);
  }
  onClose() {
    this.contentEl.empty();
  }
}
