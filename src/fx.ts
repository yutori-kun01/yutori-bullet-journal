// 軽い演出。ブラウザに最初からある Web Animations を使い、
// 動かすのは transform と opacity だけ（GPU が処理するので CPU をほとんど使わない）。
// 終わったら要素ごと消すので、開きっぱなしでも負担は残らない。

export type FxLevel = "full" | "light" | "off";

let level: FxLevel = "full";
export function setFxLevel(l: FxLevel) {
  level = l;
}

function reduced(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}
/** 動きを出してよいか */
export function motionOn(): boolean {
  return level !== "off" && !reduced();
}
export function isFull(): boolean {
  return level === "full" && !reduced();
}

const SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)"; // 少し行きすぎて戻る
const SMOOTH = "cubic-bezier(0.22, 1, 0.36, 1)";

function layer(doc: Document): HTMLElement {
  const existing = doc.body.querySelector<HTMLElement>(":scope > .ybj-fx-layer");
  if (existing) return existing;
  return doc.body.createDiv({ cls: "ybj-fx-layer" });
}

function done(a: Animation, el: Element) {
  a.onfinish = () => el.remove();
  a.oncancel = () => el.remove();
}

/** チェックが「ポンッ」と弾む */
export function pop(el: Element, strength = 1.35) {
  if (!motionOn()) return;
  el.animate(
    [{ transform: "scale(1)" }, { transform: `scale(${strength})`, offset: 0.35 }, { transform: "scale(0.92)", offset: 0.7 }, { transform: "scale(1)" }],
    { duration: 420, easing: "ease-out" },
  );
}

const SPARK_COLORS = ["#ffd54f", "#ff8a3d", "#7c5cff", "#4fc3f7", "#66bb6a", "#ff6fa5"];

/** 押した場所から、小さな星と粒がはじける */
export function burst(doc: Document, x: number, y: number, pieces?: number) {
  if (!motionOn()) return;
  const n = pieces ?? (isFull() ? 12 : 6);
  const root = layer(doc);
  for (let i = 0; i < n; i++) {
    const star = i % 3 === 0;
    const p = root.createDiv({ cls: star ? "ybj-spark is-star" : "ybj-spark" });
    p.setCssProps({ left: `${x}px`, top: `${y}px`, "--ybj-color": SPARK_COLORS[i % SPARK_COLORS.length] });
    const angle = (Math.PI * 2 * i) / n + Math.random() * 0.5;
    const dist = 26 + Math.random() * (isFull() ? 34 : 18);
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    const a = p.animate(
      [
        { transform: "translate(-50%, -50%) scale(0.2) rotate(0deg)", opacity: 1 },
        { transform: `translate(calc(-50% + ${dx * 0.8}px), calc(-50% + ${dy * 0.8}px)) scale(1) rotate(90deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 6}px)) scale(0.4) rotate(160deg)`, opacity: 0 },
      ],
      { duration: 620 + Math.random() * 180, easing: SMOOTH },
    );
    done(a, p);
  }
  // 中心の光の輪
  const ring = root.createDiv({ cls: "ybj-shock" });
  ring.setCssProps({ left: `${x}px`, top: `${y}px` });
  done(
    ring.animate(
      [
        { transform: "translate(-50%, -50%) scale(0.3)", opacity: 0.9 },
        { transform: "translate(-50%, -50%) scale(1.8)", opacity: 0 },
      ],
      { duration: 480, easing: SMOOTH },
    ),
    ring,
  );
}

/** 見えているもののうち、最初の1つ */
function visible(doc: Document, selector: string): HTMLElement | null {
  for (const el of Array.from(doc.querySelectorAll<HTMLElement>(selector))) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < doc.documentElement.clientHeight) return el;
  }
  return null;
}

/** 「+10 XP」が浮いて、レベルの棒へ吸い込まれる。棒が見えなければ上へ消える */
export function flyXp(doc: Document, x: number, y: number, text: string) {
  const root = layer(doc);
  const chip = root.createDiv({ cls: "ybj-xp-chip", text });
  chip.setCssProps({ left: `${x}px`, top: `${y}px` });
  const target = motionOn() ? visible(doc, ".ybj-xp-target") : null;
  if (!motionOn()) {
    done(chip.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 1200 }), chip);
    return;
  }
  if (!target) {
    done(
      chip.animate(
        [
          { transform: "translate(-50%, -50%) scale(0.6)", opacity: 0 },
          { transform: "translate(-50%, -120%) scale(1.1)", opacity: 1, offset: 0.25 },
          { transform: "translate(-50%, -260%) scale(1)", opacity: 0 },
        ],
        { duration: 1100, easing: SMOOTH },
      ),
      chip,
    );
    return;
  }
  const r = target.getBoundingClientRect();
  const tx = r.left + r.width * 0.5 - x;
  const ty = r.top + r.height * 0.5 - y;
  const a = chip.animate(
    [
      { transform: "translate(-50%, -50%) scale(0.6)", opacity: 0 },
      { transform: "translate(-50%, -140%) scale(1.15)", opacity: 1, offset: 0.25 },
      { transform: "translate(-50%, -140%) scale(1)", opacity: 1, offset: 0.45 },
      { transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(0.35)`, opacity: 0.6 },
    ],
    { duration: 1000, easing: "cubic-bezier(0.5, 0, 0.75, 0)" },
  );
  a.onfinish = () => {
    chip.remove();
    target.animate([{ transform: "scaleY(1)" }, { transform: "scaleY(1.9)", offset: 0.4 }, { transform: "scaleY(1)" }], { duration: 380, easing: SPRING });
    target.addClass("is-flash");
    window.setTimeout(() => target.removeClass("is-flash"), 500);
  };
  a.oncancel = () => chip.remove();
}

/** 炎がぶわっと燃え上がる */
export function flare(doc: Document) {
  if (!motionOn()) return;
  for (const el of Array.from(doc.querySelectorAll<HTMLElement>(".ybj-flame-host .ybj-icon-flame"))) {
    el.animate(
      [
        { transform: "scale(1) rotate(0)" },
        { transform: "scale(1.55) rotate(-6deg)", offset: 0.3 },
        { transform: "scale(0.95) rotate(4deg)", offset: 0.65 },
        { transform: "scale(1) rotate(0)" },
      ],
      { duration: 900, easing: "ease-out" },
    );
  }
}

/** 目標の輪が光る */
export function ringGlow(doc: Document) {
  if (!motionOn()) return;
  for (const el of Array.from(doc.querySelectorAll<HTMLElement>(".ybj-card-goal .ybj-ring"))) {
    el.animate([{ transform: "scale(1)" }, { transform: "scale(1.12)", offset: 0.4 }, { transform: "scale(1)" }], { duration: 700, easing: SPRING });
  }
}

/** メダルがくるっと回って表に返る */
export function flip(el: Element) {
  if (!motionOn()) return;
  el.animate(
    [
      { transform: "perspective(300px) rotateY(-180deg) scale(0.6)", opacity: 0 },
      { transform: "perspective(300px) rotateY(20deg) scale(1.1)", opacity: 1, offset: 0.7 },
      { transform: "perspective(300px) rotateY(0) scale(1)", opacity: 1 },
    ],
    { duration: 800, easing: SMOOTH },
  );
}

/** 文字に取り消し線がスッと引かれる（ダッシュボード） */
export function strike(el: Element) {
  if (!motionOn()) return;
  const line = (el as HTMLElement).createDiv({ cls: "ybj-strike" });
  done(line.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 320, easing: SMOOTH }), line);
}
