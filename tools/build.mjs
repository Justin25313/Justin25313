// Erzeugt die animierten SVGs für das GitHub-Profil-README.
// Aufruf: node tools/build.mjs  → schreibt nach assets/
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "assets");
mkdirSync(out, { recursive: true });

// ---------- gemeinsame Werte ----------
const C = {
  bg: "#070b14",
  panel: "#0b1220",
  edge: "#1a2840",
  cell: "#0e1829",
  blue: "#3b8cff",
  cyan: "#7cc4ff",
  text: "#e6efff",
  muted: "#7d93b5",
  dim: "#4a5d7d",
  green: "#3fd68f",
};
const SANS = "'Segoe UI', 'SF Pro Display', Inter, 'Helvetica Neue', Arial, sans-serif";
const MONO = "'SF Mono', 'Cascadia Code', Consolas, 'JetBrains Mono', Menlo, monospace";

// deterministischer Zufall, damit das SVG bei jedem Build gleich bleibt
let seed = 25313;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const f = (n) => Number(n.toFixed(2));
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const reduced = `@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`;

// Tipp-Effekt: Clip-Rechteck wächst Zeichen für Zeichen (SMIL, läuft in jedem Browser im <img>)
function typed({ id, x, y, text, cw, size, fill, begin, speed = 0.055, family = MONO, weight = 400, anchor = "start" }) {
  const n = text.length;
  const w = n * cw;
  const left = anchor === "middle" ? x - w / 2 : x;
  const steps = Array.from({ length: n + 1 }, (_, i) => f(i * cw)).join(";");
  const dur = f(n * speed);
  return {
    end: begin + n * speed,
    width: w,
    left,
    svg: `
  <clipPath id="${id}"><rect x="${f(left)}" y="${y - size}" height="${size * 1.5}" width="0">
    <animate attributeName="width" values="${steps}" dur="${dur}s" begin="${f(begin)}s" calcMode="discrete" fill="freeze"/>
  </rect></clipPath>
  <text x="${f(left)}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}"
        textLength="${f(w)}" lengthAdjust="spacing" clip-path="url(#${id})" xml:space="preserve">${esc(text)}</text>`,
  };
}

// Blinkender Cursor, der dem Tipp-Effekt folgt und am Ende stehen bleibt
function cursor({ x0, y, cw, n, size, begin, speed = 0.055, color = C.blue, until = null }) {
  const xs = Array.from({ length: n + 1 }, (_, i) => f(x0 + i * cw)).join(";");
  const hide = until !== null ? `<set attributeName="visibility" to="hidden" begin="${f(until)}s" fill="freeze"/>` : "";
  return `
  <rect x="${f(x0)}" y="${y - size + 2}" width="${f(cw * 0.95)}" height="${size + 2}" fill="${color}" visibility="hidden">
    <set attributeName="visibility" to="visible" begin="${f(begin)}s" fill="freeze"/>
    <animate attributeName="x" values="${xs}" dur="${f(n * speed)}s" begin="${f(begin)}s" calcMode="discrete" fill="freeze"/>
    <animate attributeName="opacity" values="1;1;0;0" keyTimes="0;0.5;0.5;1" dur="1s" begin="${f(begin + n * speed)}s" repeatCount="indefinite"/>
    ${hide}
  </rect>`;
}

// ---------- EKG-Pfad ----------
function ekgPath(x0, x1, y, beats, scale = 1) {
  let d = `M${x0} ${y}`;
  for (const cx of beats) {
    const s = scale;
    d += ` L${cx - 70 * s} ${y}`;
    d += ` q${10 * s} ${-12 * s} ${20 * s} 0`; // P-Welle
    d += ` L${cx - 14 * s} ${y}`;
    d += ` l${4 * s} ${8 * s}`; // Q
    d += ` l${8 * s} ${-78 * s}`; // R
    d += ` l${9 * s} ${104 * s}`; // S
    d += ` l${7 * s} ${-34 * s}`;
    d += ` L${cx + 34 * s} ${y}`;
    d += ` q${16 * s} ${-22 * s} ${34 * s} 0`; // T-Welle
  }
  return d + ` L${x1} ${y}`;
}

// ================= HEADER =================
function header() {
  const W = 1200, H = 360;
  const name = "Justin Kanig";

  // Pixel-Raster
  const pitch = 21, cs = 16, rows = 6, cols = 51;
  const gx = (W - (cols * pitch - (pitch - cs))) / 2, gy = 212;
  let cells = "";
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = gx + c * pitch, y = gy + r * pitch;
      const centre = 1 - Math.abs(c - cols / 2) / (cols / 2); // Mitte heller
      const lit = rnd() < 0.18 + centre * 0.3;
      if (!lit) {
        cells += `<rect x="${f(x)}" y="${y}" width="${cs}" height="${cs}" rx="3" fill="${C.cell}"/>`;
        continue;
      }
      const cls = "b" + (1 + Math.floor(rnd() * 4));
      const delay = f(rnd() * 6);
      cells += `<rect class="${cls}" style="animation-delay:-${delay}s" x="${f(x)}" y="${y}" width="${cs}" height="${cs}" rx="3"/>`;
    }
  }

  const ey = gy + (rows * pitch) / 2 - 3;
  const ekg = ekgPath(30, W - 30, ey, [290, 600, 910], 1);

  // Leiterbahnen in den Ecken
  const tracesL = [
    `M40 64 H110 L130 44 H190`,
    `M40 64 V110 L56 126`,
  ];
  const mirror = (d) => `<path d="${d}" transform="translate(${W} 0) scale(-1 1)"/>`;
  const traceSvg = tracesL.map((d) => `<path d="${d}"/>`).join("") + tracesL.map(mirror).join("");
  const nodes = [[190, 44], [56, 126], [40, 64]]
    .flatMap(([x, y]) => [[x, y], [W - x, y]])
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="${C.bg}" stroke="${C.blue}" stroke-width="2"/>`)
    .join("");
  const runner = (d, dur, begin, mirrorIt) => `
    <circle r="3" fill="${C.cyan}" filter="url(#soft)" ${mirrorIt ? `transform="translate(${W} 0) scale(-1 1)"` : ""}>
      <animateMotion path="${d}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;0.6;1" calcMode="linear"/>
      <animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;0.05;0.55;0.6;1" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>
    </circle>`;

  const sub = "Webdesign · Web-Apps · iOS · Automatisierung";
  const cw = 11.2;
  const t = typed({ id: "subclip", x: W / 2, y: 166, text: sub, cw, size: 19, fill: C.muted, begin: 1.1, speed: 0.045, anchor: "middle" });
  const cur = cursor({ x0: t.left, y: 166, cw, n: sub.length, size: 19, begin: 1.1, speed: 0.045 });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Justin Kanig – Webdesign, Web-Apps, iOS, Automatisierung">
  <title>Justin Kanig</title>
  <defs>
    <linearGradient id="nameGrad" gradientUnits="userSpaceOnUse" x1="-500" y1="0" x2="0" y2="0">
      <stop offset="0" stop-color="${C.text}"/>
      <stop offset="0.42" stop-color="${C.text}"/>
      <stop offset="0.5" stop-color="${C.cyan}"/>
      <stop offset="0.58" stop-color="${C.text}"/>
      <stop offset="1" stop-color="${C.text}"/>
      <animateTransform attributeName="gradientTransform" type="translate" values="0 0;1700 0" dur="5s" repeatCount="indefinite"/>
    </linearGradient>
    <linearGradient id="edgeFade" x1="0" x2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/>
      <stop offset="0.12" stop-color="#fff"/>
      <stop offset="0.88" stop-color="#fff"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <mask id="fade"><rect width="${W}" height="${H}" fill="url(#edgeFade)"/></mask>
    <radialGradient id="halo" cx="0.5" cy="0.62" r="0.55">
      <stop offset="0" stop-color="${C.blue}" stop-opacity="0.16"/>
      <stop offset="1" stop-color="${C.blue}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1" fill="${C.edge}"/>
    </pattern>
    <filter id="glow" x="-10%" y="-50%" width="120%" height="200%">
      <feGaussianBlur stdDeviation="4" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <filter id="soft" x="-200%" y="-200%" width="500%" height="500%">
      <feGaussianBlur stdDeviation="2.2" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <clipPath id="card"><rect width="${W}" height="${H}" rx="20"/></clipPath>
    ${t.svg.match(/<clipPath[\s\S]*?<\/clipPath>/)[0]}
  </defs>
  <style>
    .b1,.b2,.b3,.b4 { fill: ${C.cell}; }
    .b1 { animation: px 4.2s ease-in-out infinite; }
    .b2 { animation: px 5.6s ease-in-out infinite; }
    .b3 { animation: px2 3.4s ease-in-out infinite; }
    .b4 { animation: px2 6.8s ease-in-out infinite; }
    @keyframes px  { 0%,100% { fill: ${C.cell}; } 45% { fill: #1d4fb8; } 55% { fill: #2f6fed; } }
    @keyframes px2 { 0%,100% { fill: #13264a; } 50% { fill: #3b8cff; } }
    .name { animation: rise 1s cubic-bezier(.2,.8,.2,1) both; }
    @keyframes rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
    .breathe { animation: breathe 4s ease-in-out infinite; }
    @keyframes breathe { 0%,100% { opacity: .55; } 50% { opacity: 1; } }
    ${reduced}
  </style>

  <g clip-path="url(#card)">
    <rect width="${W}" height="${H}" fill="${C.bg}"/>
    <rect width="${W}" height="${H}" fill="url(#dots)" opacity="0.55"/>
    <rect width="${W}" height="${H}" fill="url(#halo)"/>

    <g mask="url(#fade)">${cells}</g>

    <!-- EKG: schwache Grundlinie + wandernder Puls -->
    <g mask="url(#fade)" fill="none" stroke-linejoin="round" stroke-linecap="round">
      <path d="${ekg}" stroke="${C.blue}" stroke-opacity="0.22" stroke-width="2"/>
      <path d="${ekg}" pathLength="1000" stroke="${C.blue}" stroke-width="3" stroke-dasharray="170 1200" filter="url(#glow)">
        <animate attributeName="stroke-dashoffset" values="170;-1030" dur="3.6s" repeatCount="indefinite"/>
      </path>
      <path d="${ekg}" pathLength="1000" stroke="#ffffff" stroke-width="1.6" stroke-dasharray="40 1330">
        <animate attributeName="stroke-dashoffset" values="40;-1160" dur="3.6s" repeatCount="indefinite"/>
      </path>
    </g>
    <circle r="5" fill="#ffffff" filter="url(#glow)">
      <animateMotion path="${ekg}" dur="3.6s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;${f(1000 / 1200)};1" calcMode="linear"/>
      <animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;0.08;0.75;0.83;1" dur="3.6s" repeatCount="indefinite"/>
    </circle>

    <!-- Leiterbahnen -->
    <g fill="none" stroke="${C.blue}" stroke-opacity="0.55" stroke-width="2" class="breathe">${traceSvg}</g>
    ${nodes}
    ${tracesL.map((d, i) => runner(d, 3.2 + i, i * 0.9, false)).join("")}
    ${tracesL.map((d, i) => runner(d, 3.2 + i, 1.6 + i * 0.9, true)).join("")}

    <!-- Name + Untertitel -->
    <g class="name">
      <text x="${W / 2}" y="118" text-anchor="middle" font-family="${SANS}" font-size="68" font-weight="800"
            letter-spacing="1" fill="url(#nameGrad)">${name}</text>
    </g>
    ${t.svg.replace(/<clipPath[\s\S]*?<\/clipPath>/, "")}
    ${cur}
  </g>
  <rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="19.5" fill="none" stroke="${C.edge}" stroke-width="1.5"/>
</svg>
`;
}

// ================= TERMINAL =================
function terminal() {
  const W = 900;
  const size = 16, cw = 9.6, lh = 28, x = 34;
  const script = [
    { cmd: "whoami" },
    { out: [[C.text, "Justin Kanig – ich baue Websites, Web-Apps und kleine Tools,"], [C.text, "am liebsten schnell, schlicht und local-first."]] },
    { cmd: "cat jetzt.txt" },
    {
      out: [
        [C.cyan, "→ ", C.text, "Websites für lokale Unternehmen (Astro, schnell & barrierearm)"],
        [C.cyan, "→ ", C.text, "Web-Apps mit TypeScript, React und Supabase"],
        [C.cyan, "→ ", C.text, "iOS-Apps in Swift, die ohne Cloud auskommen"],
        [C.cyan, "→ ", C.text, "Automatisierung mit Python, wo Handarbeit nervt"],
      ],
    },
    { cmd: "ls ~/projekte --public" },
    { out: [[C.blue, "focus/   whoopraw/   noop/   justin25313.github.io/"]] },
    { cmd: "" },
  ];

  const lineCount = script.reduce((n, s) => n + (s.out ? s.out.length : 1), 0);
  const top = 74;
  const H = top + lineCount * lh + 26;

  let body = "", defs = "", y = top, time = 0.6, idx = 0;
  const prompt = (yy) =>
    `<text x="${x}" y="${yy}" font-family="${MONO}" font-size="${size}" xml:space="preserve"><tspan fill="${C.green}">justin</tspan><tspan fill="${C.dim}">@</tspan><tspan fill="${C.blue}">kanig</tspan><tspan fill="${C.dim}"> ~ $</tspan></text>`;
  const promptW = "justin@kanig ~ $ ".length * cw;

  for (let i = 0; i < script.length; i++) {
    const s = script[i];
    if (s.cmd !== undefined) {
      body += `<g opacity="0"><set attributeName="opacity" to="1" begin="${f(time)}s" fill="freeze"/>${prompt(y)}</g>`;
      const last = i === script.length - 1;
      if (s.cmd) {
        const t = typed({ id: `c${idx++}`, x: x + promptW, y, text: s.cmd, cw, size, fill: C.text, begin: time + 0.35, speed: 0.07 });
        defs += t.svg.match(/<clipPath[\s\S]*?<\/clipPath>/)[0];
        body += t.svg.replace(/<clipPath[\s\S]*?<\/clipPath>/, "");
        body += cursor({ x0: x + promptW, y, cw, n: s.cmd.length, size, begin: time + 0.35, speed: 0.07, until: t.end + 0.35 });
        time = t.end + 0.45;
      } else if (last) {
        body += cursor({ x0: x + promptW, y, cw, n: 0, size, begin: time + 0.1 });
      }
      y += lh;
    } else {
      for (const parts of s.out) {
        let spans = "";
        for (let p = 0; p < parts.length; p += 2) spans += `<tspan fill="${parts[p]}">${esc(parts[p + 1])}</tspan>`;
        body += `<text x="${x}" y="${y}" font-family="${MONO}" font-size="${size}" opacity="0" xml:space="preserve">${spans}<animate attributeName="opacity" from="0" to="1" dur="0.25s" begin="${f(time)}s" fill="freeze"/></text>`;
        time += 0.12;
        y += lh;
      }
      time += 0.35;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Terminal: whoami – Justin Kanig, Websites, Web-Apps, iOS-Apps und Automatisierung">
  <title>whoami</title>
  <defs>
    <linearGradient id="bar" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="#111b2e"/><stop offset="1" stop-color="#0c1424"/>
    </linearGradient>
    <radialGradient id="tglow" cx="0.15" cy="0" r="0.9">
      <stop offset="0" stop-color="${C.blue}" stop-opacity="0.10"/><stop offset="1" stop-color="${C.blue}" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="tcard"><rect width="${W}" height="${H}" rx="14"/></clipPath>
    ${defs}
  </defs>
  <style>${reduced}</style>
  <g clip-path="url(#tcard)">
    <rect width="${W}" height="${H}" fill="${C.panel}"/>
    <rect width="${W}" height="${H}" fill="url(#tglow)"/>
    <rect width="${W}" height="40" fill="url(#bar)"/>
    <line x1="0" y1="40" x2="${W}" y2="40" stroke="${C.edge}"/>
    <circle cx="24" cy="20" r="6" fill="#ff5f57"/><circle cx="44" cy="20" r="6" fill="#febc2e"/><circle cx="64" cy="20" r="6" fill="#28c840"/>
    <text x="${W / 2}" y="25" text-anchor="middle" font-family="${MONO}" font-size="13" fill="${C.dim}">justin@kanig: ~</text>
    ${body}
  </g>
  <rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="13.5" fill="none" stroke="${C.edge}" stroke-width="1.5"/>
</svg>
`;
}

// ================= STACK =================
function stack() {
  const W = 900;
  const items = [
    ["TypeScript", "#3178c6"], ["React", "#61dafb"], ["Astro", "#ff5d01"], ["Node.js", "#5fa04e"],
    ["Tailwind CSS", "#38bdf8"], ["Supabase", "#3ecf8e"], ["Vercel", "#e6efff"],
    ["Swift", "#f05138"], ["Python", "#ffd43b"], ["C#", "#a179dc"], ["Unity", "#c9d4e4"], ["Git", "#f1502f"],
  ];
  const size = 15, cw = 8.6, h = 38, gap = 12, padL = 34, padR = 18;
  const rowsOut = [];
  let row = [], rowW = 0;
  for (const [label, color] of items) {
    const w = padL + label.length * cw + padR;
    if (rowW + w + (row.length ? gap : 0) > W - 60) { rowsOut.push({ row, rowW }); row = []; rowW = 0; }
    rowW += w + (row.length ? gap : 0);
    row.push({ label, color, w });
  }
  rowsOut.push({ row, rowW });

  const top = 62;
  const H = top + rowsOut.length * (h + 14) + 18;
  let pills = "", i = 0;
  const n = items.length;
  rowsOut.forEach(({ row, rowW }, r) => {
    let x = (W - rowW) / 2;
    const y = top + r * (h + 14);
    for (const p of row) {
      const d = f(0.15 + i * 0.07);
      const wave = f(i * (3.6 / n));
      pills += `
    <g class="pill" style="animation-delay:${d}s">
      <rect x="${f(x)}" y="${y}" width="${f(p.w)}" height="${h}" rx="${h / 2}" fill="#0f1a2c" stroke="${C.edge}"/>
      <circle cx="${f(x + 19)}" cy="${y + h / 2}" r="5" fill="${p.color}"/>
      <circle cx="${f(x + 19)}" cy="${y + h / 2}" r="5" fill="${p.color}" class="ping" style="animation-delay:${wave}s"/>
      <text x="${f(x + padL)}" y="${y + h / 2 + 5}" font-family="${SANS}" font-size="${size}" font-weight="600" fill="${C.text}"
            textLength="${f(p.label.length * cw)}" lengthAdjust="spacing">${esc(p.label)}</text>
    </g>`;
      x += p.w + gap;
      i++;
    }
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Stack: ${items.map((x) => x[0]).join(", ")}">
  <title>Stack</title>
  <style>
    .pill { animation: pop .6s cubic-bezier(.2,.9,.3,1.3) both; transform-box: fill-box; transform-origin: center; }
    @keyframes pop { from { opacity: 0; transform: translateY(10px) scale(.92); } to { opacity: 1; transform: none; } }
    .ping { transform-box: fill-box; transform-origin: center; animation: ping 3.6s ease-out infinite; opacity: 0; }
    @keyframes ping { 0% { opacity: .7; transform: scale(1); } 22% { opacity: 0; transform: scale(2.8); } 100% { opacity: 0; transform: scale(2.8); } }
    ${reduced}
  </style>
  <text x="${W / 2}" y="34" text-anchor="middle" font-family="${MONO}" font-size="14" fill="${C.muted}" letter-spacing="3">// WOMIT ICH BAUE</text>
  ${pills}
</svg>
`;
}

// ================= TRENNLINIE / FOOTER =================
function divider({ W = 900, H = 60, text = null, dur = 4.2 } = {}) {
  const y = text ? 26 : H / 2 + 8;
  const d = ekgPath(0, W, y, [W / 2], 0.42);
  const label = text
    ? `<text x="${W / 2}" y="${H - 8}" text-anchor="middle" font-family="${MONO}" font-size="13" fill="${C.muted}" letter-spacing="2">${esc(text)}</text>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${text ? esc(text) : "Trennlinie"}">
  <defs>
    <linearGradient id="dfade" x1="0" x2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.2" stop-color="#fff"/>
      <stop offset="0.8" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <mask id="dm"><rect width="${W}" height="${H}" fill="url(#dfade)"/></mask>
    <filter id="dg" x="-10%" y="-100%" width="120%" height="300%">
      <feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <g mask="url(#dm)" fill="none" stroke-linejoin="round" stroke-linecap="round">
    <path d="${d}" stroke="${C.blue}" stroke-opacity="0.25" stroke-width="1.5"/>
    <path d="${d}" pathLength="1000" stroke="${C.blue}" stroke-width="2.4" stroke-dasharray="140 1300" filter="url(#dg)">
      <animate attributeName="stroke-dashoffset" values="140;-1160" dur="${dur}s" repeatCount="indefinite"/>
    </path>
  </g>
  ${label}
</svg>
`;
}

const files = {
  "header.svg": header(),
  "terminal.svg": terminal(),
  "stack.svg": stack(),
  "divider.svg": divider(),
  "footer.svg": divider({ H: 70, text: "danke fürs vorbeischauen", dur: 5 }),
};
for (const [name, svg] of Object.entries(files)) {
  writeFileSync(join(out, name), svg.replace(/\n\s*\n/g, "\n"));
  console.log(`${name.padEnd(14)} ${(Buffer.byteLength(svg) / 1024).toFixed(1)} KB`);
}
