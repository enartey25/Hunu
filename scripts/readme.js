/**
 * Builds the README's pictures into assets/readme: node scripts/readme.js
 *
 * Each picture is one SVG: a Blender plate (scripts/readme/plates, rendered by
 * "Glass Scenes.py") with real text and motion on top. GitHub shows an SVG as an image, so
 * everything it needs is embedded and nothing inside it can be clicked. What a reader can
 * click is in the README itself: the four button slices are separate linked images, cut from
 * the same plate as the hero, and the price tag is the summary of a <details>.
 */
import fs from 'fs';

const OUT = 'assets/readme';
const PLATES = 'scripts/readme/plates';
const THEMES = {
  Light: { ink: '#111111', mute: '#4d4e53', blend: 'multiply', pulse: '#ffc400' },
  Dark: { ink: '#ffffff', mute: '#c9c7c1', blend: 'screen', pulse: '#ffb300' }
};

const base64 = (path) => fs.readFileSync(path).toString('base64');
const plate = (name) => `data:image/webp;base64,${base64(`${PLATES}/${name}.webp`)}`;
/** latin-ext carries the cedi sign. */
const face = (set, weight) =>
  `@font-face{font-family:Hind${set === 'latin' ? '' : 'X'};font-weight:${weight};src:url(data:font/woff2;base64,${base64(`node_modules/@fontsource/hind/files/hind-${set}-${weight}-normal.woff2`)}) format('woff2')}`;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const text = (x, y, size, s, { fill, weight = 500, anchor = 'start', cls = '' } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${weight === 600 && size > 34 ? ` letter-spacing="${(-0.025 * size).toFixed(2)}"` : ''}${cls ? ` class="${cls}"` : ''}>${esc(s)}</text>`;
const image = (name, x, y, w, h, extra = '') => `<image href="${plate(name)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"${extra}/>`;
const arrowDown = (x, y, size, color) =>
  `<path transform="translate(${x} ${y}) scale(${size / 24})" d="M12 4v16M4.8 12.8 12 20l7.2-7.2" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;

function save(name, w, h, label, css, body, { weights = [500, 600], cedi = false } = {}) {
  const fonts = weights.map((x) => face('latin', x)).join('') + (cedi ? face('latin-ext', 600) : '');
  fs.writeFileSync(
    `${OUT}/${name}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}">
<style>${fonts}text{font-family:Hind,HindX,'Segoe UI',Helvetica,Arial,sans-serif;font-variant-numeric:tabular-nums}${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
${body}
</svg>
`
  );
}

// ---------- the hero and its buttons: one 1920 x 1240 scene, shown 1000 wide
const HERO_H = 456, BUTTON_H = 127;
/** Frames of the turning H per theme, and how long one swing there and back takes. */
const TURN = { Light: { frames: 32, seconds: 9 }, Dark: { frames: 20, seconds: 6 } };
const COLS = 8, FRAME_W = 460, FRAME_H = 547;
const SWING = { x: 546.9, y: 20.8, w: 364.6, h: 433.3 };

/** The H swings there and back. Eased by hand, because a sprite can only step. */
function swingCss({ frames, seconds }) {
  const rest = cell(Math.round((frames - 1) / 2));
  const steps = [];
  let last = -1;
  for (let i = 0; i < 240; i++) {
    const at = i / 240;
    const frame = Math.round(((1 - Math.cos(2 * Math.PI * at + Math.PI / 2)) / 2) * (frames - 1));
    if (frame !== last) steps.push(`${(at * 100).toFixed(2)}%{transform:${cell(frame)}}`);
    last = frame;
  }
  return `.h{transform:${rest};animation:swing ${seconds}s step-end infinite}@keyframes swing{${steps.join('')}100%{transform:${rest}}}`;
}
/** Lights the dark amber slab's face evenly: half of it is in shadow, where no label colour reads. */
const LIT = '<filter id="b" x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="3"/></filter><rect x="33" y="30" width="188" height="70" rx="12" fill="#f6bd2c" fill-opacity=".9" filter="url(#b)"/>';
const cell = (i) => `translate(${-(i % COLS) * FRAME_W}px,${-Math.floor(i / COLS) * FRAME_H}px)`;

function hero(theme) {
  const t = THEMES[theme], f = 26, s = SWING;
  const edge = (id, x1, y1, x2, y2) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop stop-color="#000"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>`;
  const [r, b] = [s.x + s.w, s.y + s.h];
  save(`Hero ${theme}`, 1000, HERO_H,
    'Your wallet called. It said Hunu. A glass letter H turns slowly in a studio.', swingCss(TURN[theme]),
    `<defs>${edge('l', s.x, 0, s.x + f, 0)}${edge('r', r, 0, r - f, 0)}${edge('u', 0, s.y, 0, s.y + f)}${edge('d', 0, b, 0, b - f)}<mask id="soft" maskUnits="userSpaceOnUse" x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}"><rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="#fff"/>${['l', 'r', 'u', 'd'].map((id) => `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="url(#${id})"/>`).join('')}</mask></defs>
${image(`Hero ${theme}`, 0, 0, 1000, HERO_H)}
<g mask="url(#soft)"><svg x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" viewBox="0 0 ${FRAME_W} ${FRAME_H}" preserveAspectRatio="none">${image(`Swing ${theme}`, 0, 0, FRAME_W * COLS, FRAME_H * Math.ceil(TURN[theme].frames / COLS), ' class="h"')}</svg></g>
${text(40, 188, 62, 'Your wallet called.', { fill: t.ink, weight: 600 })}
${text(40, 252, 62, 'It said Hunu.', { fill: t.ink, weight: 600 })}
${text(41, 312, 28, 'Checks the price in front of you', { fill: t.mute })}
${text(41, 348, 28, 'against 23 stores, near and far.', { fill: t.mute })}`);

  [['Install', '#111111'], ['Ranking'], ['Stores'], ['Develop']].forEach(([label, ink = t.ink], i) =>
    save(`${label} ${theme}`, 250, BUTTON_H, label, '',
      `${image(`${label} ${theme}`, 0, 0, 250, BUTTON_H)}${theme === 'Dark' && i === 0 ? LIT : ''}${text(42, 74, 32, label, { fill: ink, weight: 600 })}${arrowDown(184, 50, 26, ink)}`, { weights: [600] }));
}

// ---------- the price tag you click
function tag() {
  save('Price Tag', 1000, 562, 'Ugly price. A glass tag on a yellow phone says GH₵2,600. Click to Hunu it.',
    `.go{animation:go 3.2s cubic-bezier(.3,0,.2,1) infinite}@keyframes go{0%,55%,100%{transform:none}75%{transform:translateY(5px)}}`,
    `<defs><radialGradient id="s"><stop offset=".45" stop-color="#1a1300" stop-opacity=".5"/><stop offset="1" stop-color="#1a1300" stop-opacity="0"/></radialGradient></defs>
${image('Price Tag', 0, 0, 1000, 562)}
${text(68, 92, 56, 'Ugly price.', { fill: '#fff', weight: 600 })}
<g transform="translate(463 372) rotate(6) skewY(-1)"><ellipse cy="-6" rx="178" ry="66" fill="url(#s)"/>${text(0, -46, 19, 'Price on the tag', { fill: '#ffffffd0', anchor: 'middle' })}${text(0, 22, 70, 'GH₵2,600', { fill: '#fff', weight: 600, anchor: 'middle' })}</g>
<rect x="68" y="482" width="206" height="56" rx="28" fill="#ffd100"/>${text(94, 519, 28, 'Hunu it', { fill: '#111', weight: 600 })}<g class="go">${arrowDown(218, 497, 26, '#111')}</g>`,
    { cedi: true });
}

// ---------- what the click reveals. Listed prices Hunu read on 22 December 2026; the tag price is an example.
const PANES = [
  { shop: 'This shop', price: 2600, note: 'On the tag', chip: 'You saw it' },
  { shop: 'Tonaton', price: 1927, note: 'About, delivered', chip: 'Check first', warn: true },
  { shop: 'Amazon UAE', price: 1967, note: 'Plus delivery', chip: 'Ask about delivery', best: true },
  { shop: 'noon UAE', price: 2033, note: 'Plus delivery', chip: 'Trust 55, fair' }
];
const FLOOR = 562;
const paneTop = (price) => FLOOR - (price / 2600) * 375;

function bars(theme) {
  const t = THEMES[theme];
  // GitHub loads the picture before anyone opens the panel, so it loops: rise, hold, sink.
  const CYCLE = 13, rise = 'cubic-bezier(.16,1,.3,1)', pc = (sec) => `${((sec / CYCLE) * 100).toFixed(1)}%`;
  const loop = (name, start, length, hidden) =>
    `.${name}{animation:${name} ${CYCLE}s infinite}@keyframes ${name}{0%,${pc(start)}{${hidden};animation-timing-function:${rise}}${pc(start + length)},94%{transform:none;opacity:1;animation-timing-function:ease-in}99%,100%{${hidden}}}`;
  const css =
    '.c{transform-box:fill-box;transform-origin:bottom}' +
    PANES.map((_, i) => loop(`c${i}`, 0.4 + i * 0.3, 1.2, 'transform:scaleY(0)') + loop(`w${i}`, 0.95 + i * 0.3, 0.8, 'opacity:0;transform:translateY(10px)')).join('') +
    loop('w4', 2.5, 0.8, 'opacity:0;transform:translateY(10px)');
  const pane = (p, i) => {
    const x = 47 + i * 250, ink = i ? t.ink : '#111111', soft = i === 1 ? t.ink : i ? t.mute : '#3a2f00';
    const chip = p.best ? { back: '#ffd100', ink: '#111111' } : p.warn ? { back: '#fff1e2', ink: '#8f4400' } : { back: theme === 'Dark' && i ? '#ffffff26' : '#ffffff9c', ink: theme === 'Dark' && i ? '#ffffff' : '#111111' };
    return `<g class="w${i}">${text(x, 414, 25, p.shop, { fill: ink, weight: 600 })}${text(x, 458, 41, `GH₵${p.price.toLocaleString('en')}`, { fill: ink, weight: 600 })}${text(x, 487, 21, p.note, { fill: soft })}<rect x="${x - 2}" y="503" width="${p.chip.length * 8.6 + 24}" height="34" rx="17" fill="${chip.back}"/>${text(x + 11, 526, 18.5, p.chip, { fill: chip.ink, weight: 600 })}</g>`;
  };
  const top = paneTop(2600), best = paneTop(1967);
  save(`Reveal ${theme}`, 1000, 612,
    'The grass is greener on the other tab. This shop GH₵2,600. Tonaton about GH₵1,927 delivered, check the seller first. Amazon UAE GH₵1,967 plus delivery, GH₵633 less before you ask about delivery. noon UAE GH₵2,033 plus delivery.',
    css,
    `<defs><clipPath id="up">${PANES.map((p, i) => `<rect class="c c${i}" x="${i * 250}" y="${paneTop(p.price) - 14}" width="250.5" height="${612 - paneTop(p.price) + 14}"/>`).join('')}</clipPath></defs>
${image(`Empty ${theme}`, 0, 0, 1000, 612)}
${image(`Comparison ${theme}`, 0, 0, 1000, 612, ' clip-path="url(#up)"')}
${text(22, 60, 40, 'The grass is greener', { fill: t.ink, weight: 600 })}
${text(22, 102, 40, 'on the other tab.', { fill: t.ink, weight: 600 })}
${PANES.map(pane).join('\n')}
<g class="w4"><path d="M232 ${top}H980" stroke="${t.ink}" stroke-width="1.6" stroke-dasharray="2 5" fill="none"/><path d="M750 ${top + 4}V${best - 2}M745 ${top + 11}l5-8 5 8M745 ${best - 9}l5 8 5-8M732 ${best}h36" fill="none" stroke="${t.ink}" stroke-width="1.6"/>${text(772, top + 34, 30, 'GH₵633 less', { fill: t.ink, weight: 600 })}${text(772, top + 59, 21, 'before delivery', { fill: t.mute })}</g>`,
    { cedi: true });
}

// ---------- 23 stores, asked at once: the question spreads out from the amber tile
function stores(theme) {
  const t = THEMES[theme];
  save(`Asked At Once ${theme}`, 1000, 500, '23 stores, asked at once. A grid of 24 glass tiles; the amber one is the shop you are standing in.',
    `.p{opacity:0;animation:ask 5s cubic-bezier(.2,.6,.3,1) infinite}.p2{animation-delay:.45s}@keyframes ask{0%{transform:scale(.3);opacity:0}8%{opacity:.95}55%,100%{transform:scale(5.4);opacity:0}}.k{mix-blend-mode:${t.blend}}`,
    `<defs><radialGradient id="g"><stop offset=".55" stop-color="${t.pulse}" stop-opacity="0"/><stop offset=".86" stop-color="${t.pulse}" stop-opacity=".75"/><stop offset="1" stop-color="${t.pulse}" stop-opacity="0"/></radialGradient></defs>
${image(`Grid ${theme}`, 0, 0, 1000, 500)}
<g class="k" transform="matrix(90.6 0 -31.7 -61 608 330)"><circle class="p" r="1" fill="url(#g)"/><circle class="p p2" r="1" fill="url(#g)"/></g>
${text(40, 78, 52, '23 stores,', { fill: t.ink, weight: 600 })}
${text(40, 132, 52, 'asked at once.', { fill: t.ink, weight: 600 })}
${['The amber one', 'is the shop', 'you are in.'].map((line, i) => text(41, 176 + i * 32, 26, line, { fill: t.mute })).join('')}`);
}

fs.mkdirSync(OUT, { recursive: true });
for (const theme of Object.keys(THEMES)) {
  hero(theme);
  bars(theme);
  stores(theme);
}
tag();
