// 自作の立体風アイコン（SVG）。絵文字と違って、どの端末でも同じ見た目になる。
// 立体感はグラデーション・つや・影の重ね描きだけで出す（重い 3D 描画は使わない）。

type Stops = [string, string];
let seq = 0;

function svgRoot(parent: HTMLElement, size: number, cls: string) {
  return parent.createSvg("svg", {
    cls: `ybj-icon ${cls}`.split(/\s+/).filter(Boolean),
    attr: { viewBox: "0 0 24 24", width: String(size), height: String(size), "aria-hidden": "true" },
  });
}

function linear(svg: SVGSVGElement, [top, bottom]: Stops, x2 = "0", y2 = "1"): string {
  const id = `ybj-g${++seq}`;
  const defs = svg.querySelector("defs") ?? svg.createSvg("defs");
  const g = defs.createSvg("linearGradient", { attr: { id, x1: "0", y1: "0", x2, y2 } });
  g.createSvg("stop", { attr: { offset: "0", "stop-color": top } });
  g.createSvg("stop", { attr: { offset: "1", "stop-color": bottom } });
  return `url(#${id})`;
}

function radial(svg: SVGSVGElement, [inner, outer]: Stops): string {
  const id = `ybj-g${++seq}`;
  const defs = svg.querySelector("defs") ?? svg.createSvg("defs");
  const g = defs.createSvg("radialGradient", { attr: { id, cx: "0.35", cy: "0.3", r: "0.8" } });
  g.createSvg("stop", { attr: { offset: "0", "stop-color": inner } });
  g.createSvg("stop", { attr: { offset: "1", "stop-color": outer } });
  return `url(#${id})`;
}

function path(svg: SVGSVGElement, d: string, attr: Record<string, string> = {}) {
  return svg.createSvg("path", { attr: { d, ...attr } });
}

/** 下の影（床に落ちる影） */
function floorShadow(svg: SVGSVGElement, w = 7) {
  svg.createSvg("ellipse", { cls: "ybj-icon-shadow", attr: { cx: "12", cy: "22.4", rx: String(w), ry: "1.1" } });
}

/** 左上のつや */
function gloss(svg: SVGSVGElement, cx: number, cy: number, rx: number, ry: number, rot = -30) {
  svg.createSvg("ellipse", {
    cls: "ybj-icon-gloss",
    attr: { cx: String(cx), cy: String(cy), rx: String(rx), ry: String(ry), transform: `rotate(${rot} ${cx} ${cy})` },
  });
}

const FLAME_OUT = "M12 1.6c1.3 3.4 6.2 6 6.2 11.9a6.2 6.2 0 0 1-12.4 0c0-2.7 1.3-4.7 2.9-6 .1 2 .9 3.3 2.1 3.9C10.4 7.7 10.7 4.5 12 1.6z";
const FLAME_IN = "M12 10.4c.7 1.8 3.1 3 3.1 5.6a3.1 3.1 0 0 1-6.2 0c0-1.3.6-2.3 1.4-3 .1 1 .5 1.6 1 1.9-.2-1.8 0-3.3.7-4.5z";
const STAR = "M12 2.4l2.9 5.9 6.5.95-4.7 4.6 1.1 6.45L12 17.25l-5.8 3.05 1.1-6.45L2.6 9.25l6.5-.95z";

export type IconName = "flame" | "star" | "ice" | "note" | "target" | "check" | "lock";

/** 単体のアイコン */
export function icon(parent: HTMLElement, name: IconName, size = 24, cls = ""): SVGSVGElement {
  const svg = svgRoot(parent, size, `ybj-icon-${name} ${cls}`);
  switch (name) {
    case "flame": {
      floorShadow(svg, 5.5);
      path(svg, FLAME_OUT, { fill: linear(svg, ["#ffb347", "#ff4e1f"]) });
      path(svg, FLAME_IN, { fill: linear(svg, ["#fff6b0", "#ffc21a"]) });
      gloss(svg, 9.4, 9.6, 1.1, 2.6, 25);
      break;
    }
    case "star": {
      floorShadow(svg, 6);
      path(svg, STAR, { fill: linear(svg, ["#ffe36e", "#f59e0b"]), stroke: "#d97706", "stroke-width": "0.6", "stroke-linejoin": "round" });
      path(svg, "M12 5.2l1.9 3.9 4.2.6-3.1 3 .7 4.2L12 14.9z", { fill: "#fff", opacity: "0.28" });
      gloss(svg, 9.2, 8.6, 1.6, 0.8);
      break;
    }
    case "ice": {
      floorShadow(svg, 6);
      path(svg, "M12 2.2l8.4 4.9v9.8L12 21.8l-8.4-4.9V7.1z", { fill: linear(svg, ["#e0f7ff", "#5ab8f0"]) });
      path(svg, "M12 2.2l8.4 4.9L12 12 3.6 7.1z", { fill: "#fff", opacity: "0.45" });
      path(svg, "M12 12v9.8l8.4-4.9V7.1z", { fill: "#1e7fc2", opacity: "0.22" });
      path(svg, "M12 6.5v11M8 9.5l8 5M16 9.5l-8 5", { stroke: "#fff", "stroke-width": "1.1", "stroke-linecap": "round", opacity: "0.85" });
      break;
    }
    case "note": {
      floorShadow(svg, 6);
      svg.createSvg("rect", { attr: { x: "4.5", y: "3", width: "15", height: "18", rx: "2.6", fill: linear(svg, ["#ffffff", "#dfe4ee"]), stroke: "#b8c0cf", "stroke-width": "0.6" } });
      path(svg, "M8 8.5h8M8 12h8M8 15.5h5", { stroke: "#7c8aa5", "stroke-width": "1.4", "stroke-linecap": "round" });
      path(svg, "M15.5 14.5l3.8-3.8 1.6 1.6-3.8 3.8-2.2.6z", { fill: linear(svg, ["#ffb347", "#f97316"]) });
      break;
    }
    case "target": {
      floorShadow(svg, 6.5);
      svg.createSvg("circle", { attr: { cx: "12", cy: "11.5", r: "9.5", fill: radial(svg, ["#ff8a80", "#e53935"]) } });
      svg.createSvg("circle", { attr: { cx: "12", cy: "11.5", r: "6.6", fill: "#fff" } });
      svg.createSvg("circle", { attr: { cx: "12", cy: "11.5", r: "4", fill: radial(svg, ["#ff8a80", "#e53935"]) } });
      svg.createSvg("circle", { attr: { cx: "12", cy: "11.5", r: "1.6", fill: "#fff" } });
      gloss(svg, 8.2, 6.8, 2.6, 1.1);
      break;
    }
    case "check": {
      svg.createSvg("circle", { attr: { cx: "12", cy: "12", r: "10", fill: radial(svg, ["#7ee2a8", "#16a34a"]) } });
      path(svg, "M7 12.4l3.3 3.3L17.2 8.8", { fill: "none", stroke: "#fff", "stroke-width": "2.4", "stroke-linecap": "round", "stroke-linejoin": "round" });
      gloss(svg, 8.4, 7.4, 3, 1.3);
      break;
    }
    case "lock": {
      path(svg, "M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5", { fill: "none", stroke: "#8a93a5", "stroke-width": "2", "stroke-linecap": "round" });
      svg.createSvg("rect", { attr: { x: "5.5", y: "10", width: "13", height: "10", rx: "2.4", fill: linear(svg, ["#c3cad6", "#8a93a5"]) } });
      svg.createSvg("circle", { attr: { cx: "12", cy: "14.6", r: "1.4", fill: "#5d6678" } });
      break;
    }
  }
  return svg;
}

// ---------- バッジ（メダル） ----------
type Tier = "bronze" | "silver" | "gold" | "blue" | "purple" | "green";
const TIERS: Record<Tier, { face: Stops; rim: Stops; ink: string }> = {
  bronze: { face: ["#ffd3a8", "#c7743a"], rim: ["#f1b27c", "#8a4a1f"], ink: "#6b3510" },
  silver: { face: ["#ffffff", "#aab4c3"], rim: ["#e9edf3", "#7d8798"], ink: "#4b5466" },
  gold: { face: ["#fff1a6", "#f2a100"], rim: ["#ffe27a", "#b86e00"], ink: "#7a4300" },
  blue: { face: ["#d4efff", "#3c95e6"], rim: ["#a9dcff", "#1f5fa8"], ink: "#123f73" },
  purple: { face: ["#efdcff", "#9b5de5"], rim: ["#d9b8ff", "#5f2aa8"], ink: "#3d1a73" },
  green: { face: ["#d9ffe6", "#2fb36a"], rim: ["#a8f0c4", "#177a43"], ink: "#0c4d29" },
};

/** メダルの中の絵（白っぽい浮き彫り）。0〜24 の座標で、中心 12,12 に縮めて描く */
const GLYPHS: Record<string, (svg: SVGSVGElement, ink: string) => void> = {
  sprout: (s, ink) => {
    path(s, "M12 19.5V11", { stroke: ink, "stroke-width": "1.6", "stroke-linecap": "round" });
    path(s, "M12 13c0-3.6-2.8-5.4-6-5.4 0 3.2 2.4 5.4 6 5.4z", { fill: ink });
    path(s, "M12 11.2c0-3 2.4-4.8 5.4-4.8 0 2.8-2 4.8-5.4 4.8z", { fill: ink });
  },
  flame: (s, ink) => path(s, FLAME_OUT, { fill: ink, transform: "translate(2.4 2.4) scale(0.8)" }),
  flames: (s, ink) => {
    path(s, FLAME_OUT, { fill: ink, transform: "translate(0.6 4) scale(0.62)" });
    path(s, FLAME_OUT, { fill: ink, transform: "translate(8.6 4) scale(0.62)" });
  },
  trophy: (s, ink) => {
    path(s, "M7.5 4.5h9v3.5a4.5 4.5 0 0 1-9 0z", { fill: ink });
    path(s, "M7.5 6H5.2a2.6 2.6 0 0 0 3 3.4M16.5 6h2.3a2.6 2.6 0 0 1-3 3.4", { fill: "none", stroke: ink, "stroke-width": "1.3" });
    path(s, "M10.8 12.3h2.4v3.4h-2.4zM8.5 16.4h7v2.6h-7z", { fill: ink });
  },
  crown: (s, ink) => path(s, "M4 8.5l4 3.5L12 5.5l4 6.5 4-3.5-1.8 9.5H5.8z", { fill: ink }),
  check: (s, ink) => path(s, "M6.5 12.4l3.6 3.6 7.4-7.6", { fill: "none", stroke: ink, "stroke-width": "2.6", "stroke-linecap": "round", "stroke-linejoin": "round" }),
  hundred: (s, ink) => {
    const t = s.createSvg("text", { attr: { x: "12", y: "15.2", "text-anchor": "middle", "font-size": "9", "font-weight": "900", fill: ink, "font-family": "system-ui, sans-serif" } });
    t.textContent = "100";
  },
  rocket: (s, ink) => {
    path(s, "M12 3.5c2.8 1.9 4.2 5.2 4.2 8.9l-2.3 3.8h-3.8l-2.3-3.8C7.8 8.7 9.2 5.4 12 3.5z", { fill: ink });
    s.createSvg("circle", { attr: { cx: "12", cy: "9.6", r: "1.6", fill: "#fff", opacity: "0.85" } });
    path(s, "M7.9 12.4l-2.2 3.4 2.7-.2M16.1 12.4l2.2 3.4-2.7-.2M10.6 17.4L12 20.5l1.4-3.1", { fill: ink });
  },
  arrow: (s, ink) => path(s, "M5 12h11.5M12.5 7l5 5-5 5", { fill: "none", stroke: ink, "stroke-width": "2.4", "stroke-linecap": "round", "stroke-linejoin": "round" }),
  target: (s, ink) => {
    s.createSvg("circle", { attr: { cx: "12", cy: "12", r: "6.8", fill: "none", stroke: ink, "stroke-width": "1.8" } });
    s.createSvg("circle", { attr: { cx: "12", cy: "12", r: "3.4", fill: "none", stroke: ink, "stroke-width": "1.8" } });
    s.createSvg("circle", { attr: { cx: "12", cy: "12", r: "1.1", fill: ink } });
  },
  ice: (s, ink) => path(s, "M12 5v14M6 8.5l12 7M18 8.5l-12 7M10 5.8l2 1.6 2-1.6M10 18.2l2-1.6 2 1.6", { fill: "none", stroke: ink, "stroke-width": "1.6", "stroke-linecap": "round" }),
  star: (s, ink) => path(s, STAR, { fill: ink, transform: "translate(2.6 2.4) scale(0.78)" }),
  stars: (s, ink) => {
    path(s, STAR, { fill: ink, transform: "translate(1.2 5) scale(0.55)" });
    path(s, STAR, { fill: ink, transform: "translate(9.6 5) scale(0.55)" });
  },
  note: (s, ink) => path(s, "M7.5 6.5h9M7.5 10.5h9M7.5 14.5h6", { fill: "none", stroke: ink, "stroke-width": "1.9", "stroke-linecap": "round" }),
};

const BADGE_STYLE: Record<string, [Tier, string]> = {
  "first-log": ["green", "sprout"],
  "streak-3": ["bronze", "flame"],
  "streak-7": ["silver", "flames"],
  "streak-30": ["gold", "trophy"],
  "streak-100": ["purple", "crown"],
  "done-10": ["bronze", "check"],
  "done-100": ["silver", "hundred"],
  "done-500": ["gold", "rocket"],
  "first-migration": ["blue", "arrow"],
  "goal-day": ["green", "target"],
  "freeze-used": ["blue", "ice"],
  "level-5": ["silver", "star"],
  "level-10": ["gold", "stars"],
  "review-1": ["purple", "note"],
};

/** バッジのメダル。獲得前は CSS でくすませ、鍵をのせる */
export function medal(parent: HTMLElement, id: string, size = 48, earned = true): HTMLElement {
  const [tier, glyph] = BADGE_STYLE[id] ?? ["silver", "star"];
  const t = TIERS[tier];
  const wrap = parent.createDiv({ cls: `ybj-medal${earned ? " is-earned" : ""}` });
  const svg = svgRoot(wrap, size, "ybj-medal-svg");
  floorShadow(svg, 6.5);
  // ふち（厚み）→ 面 → 内側の溝 → 絵 → つや
  svg.createSvg("circle", { attr: { cx: "12", cy: "11.6", r: "10.4", fill: linear(svg, t.rim) } });
  svg.createSvg("circle", { attr: { cx: "12", cy: "11", r: "9.2", fill: radial(svg, t.face) } });
  svg.createSvg("circle", { attr: { cx: "12", cy: "11", r: "7.6", fill: "none", stroke: t.ink, "stroke-opacity": "0.25", "stroke-width": "0.7" } });
  const g = svg.createSvg("g", { attr: { transform: "translate(12 11) scale(0.62) translate(-12 -12)", opacity: "0.9" } });
  GLYPHS[glyph]?.(g as unknown as SVGSVGElement, t.ink);
  gloss(svg, 8.3, 6.4, 3.4, 1.5);
  if (!earned) icon(wrap, "lock", Math.round(size * 0.42), "ybj-medal-lock");
  return wrap;
}
