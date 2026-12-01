// Builds /home/komp/dev-digest-presentation/DevDigest.pptx
const fs = require('fs');
const path = require('path');
const pptxgen = require('pptxgenjs');
const React = require('react');
const RDS = require('react-dom/server');
const sharp = require('sharp');
const Lu = require('react-icons/lu');
const { applyTheme } = require(process.env.SKILL_DIR + '/scripts/apply_theme.js');

const OUT_DIR = '/home/komp/dev-digest-presentation';
const CROPS = path.join(__dirname, 'crops');
const STATS = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'stats.json'), 'utf8'));

// ---------- palette ----------
const BG = '0E1117', PANEL = '171B24', PANEL2 = '1F2430', BORDER = '2C3344';
const TEXT = 'F2F4F8', MUTED = 'A3ABBA', DIM = '6B7385';
const ACC = '8B7CFF', GREEN = '34D399', RED = 'F87171', AMBER = 'FBBF24', BLUE = '60A5FA';

const THEME = {
  name: 'DevDigest Dark',
  headFontFace: 'Arial',
  bodyFontFace: 'Calibri',
  colors: {
    dk1: BG, lt1: TEXT, dk2: PANEL, lt2: MUTED,
    accent1: ACC, accent2: GREEN, accent3: RED, accent4: AMBER, accent5: BLUE, accent6: 'C084FC',
    hlink: BLUE, folHlink: 'C084FC',
  },
};
const HEAD = 'Arial', BODY = 'Calibri', MONO = 'Courier New';

// ---------- speaker notes from talk-script.md ----------
const script = fs.readFileSync(path.join(OUT_DIR, 'talk-script.md'), 'utf8');
function section(re) {
  const m = script.match(re);
  if (!m) throw new Error('notes section not found: ' + re);
  let body = script.slice(m.index + m[0].length);
  const end = body.search(/\n---\n|\n## /);
  if (end >= 0) body = body.slice(0, end);
  return body.replace(/\*\*/g, '').replace(/`/g, '').replace(/^\*\(|\)\*$/gm, '').trim();
}
const notesFor = (n) => section(new RegExp(`\\n## ${n}\\. [^\\n]*\\n`));

// ---------- icons ----------
const iconCache = {};
async function iconPng(name, color) {
  const key = name + color;
  if (iconCache[key]) return iconCache[key];
  const Comp = Lu[name];
  if (!Comp) throw new Error('icon missing ' + name);
  const svg = RDS.renderToStaticMarkup(React.createElement(Comp, { color: '#' + color, size: 256 }));
  const buf = await sharp(Buffer.from(svg)).resize(256, 256).png().toBuffer();
  return (iconCache[key] = 'image/png;base64,' + buf.toString('base64'));
}

// ---------- deck ----------
const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5
pres.title = 'DevDigest: local-first AI pull-request review';
pres.author = 'Dmytro';
pres.theme = { headFontFace: HEAD, bodyFontFace: BODY };

pres.defineSlideMaster({
  title: 'Dark Title',
  background: { color: BG },
  objects: [],
});
pres.defineSlideMaster({
  title: 'Content',
  background: { color: BG },
  objects: [
    { text: { text: 'DevDigest · local-first AI PR review', options: { x: 0.6, y: 7.05, w: 6, h: 0.3, fontFace: BODY, fontSize: 10, color: DIM, margin: 0 } } },
    { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.62, w: 12.1, h: 0.8, fontFace: HEAD, fontSize: 32, bold: true, color: TEXT, valign: 'middle', align: 'left', margin: 0 }, text: '' } },
  ],
  slideNumber: { x: 12.2, y: 7.05, w: 0.5, h: 0.3, fontFace: BODY, fontSize: 10, color: DIM, align: 'right' },
});

let currentSection = '';
function newSlide(layout, sectionTitle) {
  if (sectionTitle !== currentSection) { pres.addSection({ title: sectionTitle }); currentSection = sectionTitle; }
  return pres.addSlide({ masterName: layout, sectionTitle });
}
function content(sectionTitle, kicker, title) {
  const s = newSlide('Content', sectionTitle);
  s.addText(kicker.toUpperCase(), { x: 0.6, y: 0.32, w: 9, h: 0.3, fontFace: HEAD, fontSize: 12, bold: true, color: ACC, charSpacing: 2, margin: 0, isTextBox: true });
  s.addText(title, { placeholder: 'title' });
  return s;
}
function card(s, x, y, w, h, opts = {}) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, {
    x, y, w, h, rectRadius: 0.12,
    fill: { color: opts.fill || PANEL }, line: { color: opts.line || BORDER, width: opts.lineW || 1 },
    objectName: opts.name,
  });
}
async function iconBadge(s, name, x, y, size, color) {
  s.addShape(pres.shapes.OVAL, { x, y, w: size, h: size, fill: { color, transparency: 82 }, line: { color, width: 1, transparency: 40 } });
  const pad = size * 0.24;
  s.addImage({ data: await iconPng(name, color), x: x + pad, y: y + pad, w: size - 2 * pad, h: size - 2 * pad });
}
function txt(s, text, x, y, w, h, o = {}) {
  s.addText(text, Object.assign({ x, y, w, h, fontFace: BODY, fontSize: 16, color: TEXT, margin: 0, valign: 'top', isTextBox: true }, o));
}
function bullets(s, items, x, y, w, h, o = {}) {
  const runs = items.map((it, i) => {
    const parts = Array.isArray(it) ? it : [it];
    return parts.map((p, j) => {
      const isObj = typeof p === 'object';
      const t = isObj ? p.text : p;
      const opt = Object.assign({}, isObj ? p.options : {});
      
      if (j === parts.length - 1 && i < items.length - 1) opt.breakLine = true;
      return { text: t, options: opt };
    });
  }).flat();
  s.addText(runs, Object.assign({ x, y, w, h, fontFace: BODY, fontSize: 16, color: TEXT, margin: 0, valign: 'top', paraSpaceAfter: 9, isTextBox: true }, o));
}
const b = (t, color) => ({ text: t, options: { bold: true, color: color || TEXT } });
const imgSize = (file) => { const m = require('child_process').execSync(`python3 -c "import struct;f=open('${file}','rb');f.read(16);print(*struct.unpack('>II',f.read(8)))"`).toString().trim().split(' ').map(Number); return m; };
function shot(s, name, x, y, maxW, maxH, alt) {
  const file = path.join(CROPS, name + '.png');
  const [pw, ph] = imgSize(file);
  let w = maxW, h = (maxW * ph) / pw;
  if (h > maxH) { h = maxH; w = (maxH * pw) / ph; }
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x - 0.06, y: y - 0.06, w: w + 0.12, h: h + 0.12, rectRadius: 0.08, fill: { color: PANEL2 }, line: { color: BORDER, width: 1 },
    shadow: { type: 'outer', color: '000000', opacity: 0.45, blur: 12, offset: 4, angle: 90 } });
  s.addImage({ path: file, x, y, w, h, altText: alt || name });
  return { w, h };
}
function arrow(s, x1, y1, x2, y2, color = MUTED) {
  s.addShape(pres.shapes.LINE, {
    x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1),
    flipH: x2 < x1, flipV: y2 < y1,
    line: { color, width: 1.75, endArrowType: 'triangle' },
  });
}
function chip(s, text, x, y, w, color, o = {}) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h: o.h || 0.36, rectRadius: 0.08, fill: { color, transparency: 80 }, line: { color, width: 0.75, transparency: 30 } });
  txt(s, text, x, y, w, o.h || 0.36, { fontSize: o.size || 12, bold: true, color, align: 'center', valign: 'middle', fontFace: o.font || BODY });
}

(async () => {
  // ===== 1. Title =====
  {
    const s = newSlide('Dark Title', 'Intro');
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.8, y: 1.55, w: 0.95, h: 0.95, rectRadius: 0.18, fill: { color: ACC } });
    s.addImage({ data: await iconPng('LuLayers', BG), x: 1.0, y: 1.75, w: 0.55, h: 0.55 });
    txt(s, 'DevDigest', 0.8, 2.75, 6.2, 1.1, { fontFace: HEAD, fontSize: 60, bold: true });
    txt(s, 'Local-first AI pull-request review that makes every finding prove itself', 0.8, 3.95, 5.6, 1.1, { fontSize: 22, color: MUTED });
    txt(s, 'Dmytro  ·  2026', 0.8, 5.6, 5.5, 0.4, { fontSize: 16, color: DIM });
    shot(s, 'multi', 7.0, 1.2, 5.8, 5.2, 'Multi-agent review screen');
    s.addNotes(notesFor(1));
  }

  // ===== 2. Problem =====
  {
    const s = content('Intro', 'Why', 'Code review is the bottleneck, and AI made it noisier');
    const items = [
      ['LuVolume2', AMBER, 'Noise', 'Twenty comments per PR, half of them nitpicks. Teams learn to ignore the bot.'],
      ['LuGhost', RED, 'Hallucinations', '"Line 142 has SQL injection", and line 142 is a comment, or not in the diff.'],
      ['LuCoins', GREEN, 'Cost blindness', 'Nobody knows what a review costs, per PR or per month.'],
      ['LuEyeOff', BLUE, 'Black box', 'You cannot see the prompt, change it, or measure whether a change helped.'],
    ];
    for (let i = 0; i < 4; i++) {
      const [ic, col, h, d] = items[i];
      const x = 0.6 + (i % 2) * 6.15, y = 1.75 + Math.floor(i / 2) * 2.55;
      card(s, x, y, 5.95, 2.3);
      await iconBadge(s, ic, x + 0.35, y + 0.4, 0.8, col);
      txt(s, h, x + 1.45, y + 0.42, 4.2, 0.45, { fontFace: HEAD, fontSize: 20, bold: true });
      txt(s, d, x + 1.45, y + 0.95, 4.2, 1.1, { fontSize: 16, color: MUTED });
    }
    s.addNotes(notesFor(2));
  }

  // ===== 3. Idea =====
  {
    const s = content('Intro', 'The idea', 'A review studio on your machine, with your keys');
    txt(s, '"Run against your repository, and make every finding prove itself."', 0.6, 1.65, 12.1, 0.6, { fontSize: 22, italic: true, color: MUTED });
    const p = [
      ['LuLaptop', ACC, 'Local-first', 'Postgres, API and UI run locally. Only GitHub and the LLM provider are called.'],
      ['LuUserCog', BLUE, 'You own the reviewers', 'Agent = model + system prompt + skills. Every part is editable.'],
      ['LuCrosshair', GREEN, 'Grounded', 'Every finding must cite a real line of the diff, or it is dropped.'],
      ['LuGauge', AMBER, 'Measured', 'Cost per run, evals per agent, and the same agent in CI.'],
    ];
    for (let i = 0; i < 4; i++) {
      const [ic, col, h, d] = p[i];
      const x = 0.6 + i * 3.1;
      card(s, x, 2.6, 2.9, 3.9);
      await iconBadge(s, ic, x + 0.3, 2.95, 0.85, col);
      txt(s, h, x + 0.3, 3.95, 2.4, 0.8, { fontFace: HEAD, fontSize: 18, bold: true, color: col, valign: 'bottom' });
      txt(s, d, x + 0.3, 4.9, 2.35, 1.5, { fontSize: 15, color: MUTED });
    }
    s.addNotes(notesFor(3));
  }

  // ===== 4. Numbers =====
  {
    const s = content('Intro', 'By the numbers · it reviewed itself while it was built', 'About half a cent per agent run');
    const stats = [
      ['19', 'pull requests reviewed', ACC],
      ['148k', 'changed lines in 793 files', BLUE],
      ['80', 'agent runs completed locally (+2 in CI)', GREEN],
      ['$0.40', 'total LLM spend, ~$0.005 per run', AMBER],
      ['3.5M', 'input tokens · 0.5M output', MUTED],
      ['58', 'eval runs in 16 batches', 'C084FC'],
    ];
    for (let i = 0; i < 6; i++) {
      const [n, l, col] = stats[i];
      const x = 0.6 + (i % 3) * 2.75, y = 1.7 + Math.floor(i / 3) * 2.45;
      card(s, x, y, 2.55, 2.2);
      txt(s, n, x + 0.25, y + 0.3, 2.1, 0.9, { fontFace: HEAD, fontSize: 44, bold: true, color: col });
      txt(s, l, x + 0.25, y + 1.25, 2.1, 0.8, { fontSize: 14, color: MUTED });
    }
    card(s, 8.95, 1.7, 3.78, 4.65);
    txt(s, '104 findings by severity', 9.2, 1.9, 3.3, 0.4, { fontFace: HEAD, fontSize: 16, bold: true });
    s.addChart(pres.charts.BAR, [{ name: 'Findings', labels: ['CRITICAL', 'WARNING', 'SUGGESTION'], values: [54, 40, 10] }], {
      x: 9.1, y: 2.35, w: 3.5, h: 3.0, barDir: 'bar', chartColors: [RED, AMBER, BLUE], varyColors: true,
      showValue: true, dataLabelPosition: 'outEnd', dataLabelColor: TEXT, dataLabelFontSize: 12, dataLabelFontFace: '+mn-lt',
      catAxisLabelColor: MUTED, catAxisLabelFontSize: 11, catAxisLabelFontFace: '+mn-lt', catAxisOrientation: 'maxMin',
      valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' }, showLegend: false,
      catAxisLineShow: false, valAxisMaxVal: 65, barGapWidthPct: 45,
    });
    txt(s, 'Many CRITICALs are planted bugs in a test PR, put there for the reviewers to find.', 9.2, 5.45, 3.3, 0.8, { fontSize: 12, color: DIM });
    txt(s, `Source: dev database, ${STATS.period}. Model: DeepSeek V4 Flash via OpenRouter.`, 0.6, 6.6, 8.2, 0.3, { fontSize: 11, color: DIM });
    s.addNotes(notesFor(4));
  }

  // ===== 5. Architecture =====
  {
    const s = content('How it works', 'Architecture', 'Five packages, one Zod contract');
    card(s, 0.6, 1.6, 8.6, 5.2, { fill: '121620', line: BORDER });
    txt(s, 'YOUR MACHINE', 0.85, 1.75, 3, 0.3, { fontSize: 11, bold: true, color: DIM, charSpacing: 2 });
    const box = (x, y, w, h, t, sub, col) => {
      card(s, x, y, w, h, { fill: PANEL2, line: col });
      txt(s, t, x + 0.15, y + 0.15, w - 0.3, 0.4, { fontFace: HEAD, fontSize: 15, bold: true, color: col });
      txt(s, sub, x + 0.15, y + 0.52, w - 0.25, h - 0.55, { fontSize: 11, color: MUTED });
    };
    box(0.9, 2.15, 2.3, 1.25, 'client/', 'Next.js 15 · React 19\nstudio UI · :3000', BLUE);
    box(3.7, 2.15, 2.5, 1.25, 'server/', 'Fastify 5 · Drizzle\nAPI + run executor · :3001', ACC);
    box(6.65, 2.15, 2.3, 1.25, 'reviewer-core/', 'pure engine: diff →\nprompt → LLM → findings', GREEN);
    box(3.7, 3.95, 2.5, 1.25, 'Postgres 16', 'pgvector · runs, findings,\ntraces, evals', MUTED);
    box(6.65, 3.95, 2.3, 1.25, 'repo-intel', 'clone + index symbols,\nimport graph → repo map', AMBER);
    box(0.9, 3.95, 2.3, 1.25, 'Settings', 'BYO keys, models\n(SecretsProvider port)', MUTED);
    card(s, 0.9, 5.55, 8.05, 0.9, { fill: PANEL2, line: 'C084FC' });
    txt(s, [b('@devdigest/shared', 'C084FC'), { text: '  one Zod contract for every package: a renamed field breaks the build, not production', options: { color: MUTED } }],
      1.05, 5.55, 7.8, 0.9, { fontSize: 13, valign: 'middle' });
    arrow(s, 3.2, 2.77, 3.7, 2.77);
    arrow(s, 6.2, 2.77, 6.65, 2.77);
    arrow(s, 4.95, 3.4, 4.95, 3.95);
    arrow(s, 7.8, 3.95, 7.8, 3.4, AMBER);
    txt(s, 'repo map', 7.88, 3.52, 1.0, 0.3, { fontSize: 10, color: AMBER });
    // externals
    const ext = (y, t, sub, col) => { card(s, 9.85, y, 2.85, 0.85, { fill: PANEL, line: col }); txt(s, t, 10.0, y + 0.1, 2.6, 0.35, { fontFace: HEAD, fontSize: 14, bold: true, color: col }); txt(s, sub, 10.0, y + 0.45, 2.6, 0.35, { fontSize: 11, color: MUTED }); };
    txt(s, 'OUTSIDE', 9.85, 1.75, 2, 0.3, { fontSize: 11, bold: true, color: DIM, charSpacing: 2 });
    ext(2.35, 'LLM provider', 'OpenRouter · Anthropic', GREEN);
    ext(4.15, 'GitHub', 'PR data, clone, Actions', MUTED);
    ext(5.15, 'MCP server', '5 tools for coding agents', BLUE);
    ext(6.1, 'agent-runner', 'same engine in GitHub Actions', ACC);
    arrow(s, 8.95, 2.77, 9.85, 2.77, GREEN);
    arrow(s, 8.95, 4.57, 9.85, 4.57);
    s.addNotes(notesFor(5));
  }

  // ===== 6. Pipeline =====
  {
    const s = content('How it works', 'Review pipeline', 'Every finding has to prove itself');
    const steps = [
      ['LuFileSearch', BLUE, 'Inputs', 'diff · system prompt · skills · repo map · PR intent'],
      ['LuShield', ACC, 'Assemble prompt', 'PR text fenced as untrusted, with an injection guard'],
      ['LuBrain', 'C084FC', 'LLM call', 'Zod → JSON Schema, parse with repair'],
      ['LuCrosshair', GREEN, 'Grounding gate', 'no real diff line → dropped. In code, not by the model'],
      ['LuCoins', AMBER, 'Score + cost', 'score recomputed from survivors; unpriced call → cost unknown'],
      ['LuHistory', MUTED, 'Run trace', 'the exact prompt sent, stored and viewable'],
    ];
    const w = 1.88, gap = 0.17;
    for (let i = 0; i < steps.length; i++) {
      const [ic, col, h, d] = steps[i];
      const x = 0.6 + i * (w + gap);
      const hl = h === 'Grounding gate';
      card(s, x, 1.85, w, 3.3, hl ? { fill: '13261F', line: GREEN, lineW: 2 } : {});
      await iconBadge(s, ic, x + 0.22, 2.1, 0.7, col);
      txt(s, `${i + 1}`, x + w - 0.5, 2.15, 0.3, 0.3, { fontSize: 14, bold: true, color: DIM, align: 'right' });
      txt(s, h, x + 0.22, 3.0, w - 0.4, 0.65, { fontFace: HEAD, fontSize: 15, bold: true, color: hl ? GREEN : TEXT });
      txt(s, d, x + 0.22, 3.62, w - 0.38, 1.45, { fontSize: 13, color: MUTED });
      if (i < steps.length - 1) arrow(s, x + w + 0.01, 3.5, x + w + gap - 0.01, 3.5, DIM);
    }
    card(s, 0.6, 5.5, 12.1, 1.2, { fill: PANEL });
    await iconBadge(s, 'LuCheck', 0.85, 5.72, 0.75, GREEN);
    txt(s, [b('The grounding gate is the key step. '), { text: 'A finding that does not cite a file and line that exist in the diff never reaches the user. The model cannot hallucinate a location past it.', options: { color: MUTED } }],
      1.85, 5.6, 10.6, 1.0, { fontSize: 16, valign: 'middle' });
    s.addNotes(notesFor(6));
  }

  // ===== 7. PR list =====
  {
    const s = content('Product tour', 'Add a repo → import PRs', 'Every PR shows its score, findings and cost');
    bullets(s, [
      [b('Add a repository: '), 'the server clones and indexes it'],
      [b('Import PRs: '), 'diff, commits, body, linked issue'],
      [b('Score, findings, cost '), 'come from the latest review'],
      ['A 16,600-line PR: ', b('$0.049', AMBER), ' across all its runs'],
    ], 0.6, 1.8, 4.3, 4.6);
    shot(s, 'list', 5.3, 1.7, 7.4, 5.1, 'Pull request list with score, findings and cost columns');
    s.addNotes(notesFor(7));
  }

  // ===== 8. PR detail =====
  {
    const s = content('Product tour', 'PR detail', 'Know what the PR is about before you read it');
    const rows = [
      ['LuSparkles', ACC, 'PR Brief', 'Verdict, summary and risk areas with their files, in one grounded call'],
      ['LuLightbulb', AMBER, 'Intent', 'Why the PR exists: description, commits, linked issue'],
      ['LuNetwork', GREEN, 'Blast radius', 'Changed symbols → callers → endpoints and cron jobs. No LLM, free'],
    ];
    for (let i = 0; i < 3; i++) {
      const [ic, col, h, d] = rows[i];
      const y = 1.75 + i * 1.62;
      card(s, 0.6, y, 4.6, 1.45);
      await iconBadge(s, ic, 0.8, y + 0.32, 0.7, col);
      txt(s, h, 1.7, y + 0.2, 3.3, 0.4, { fontFace: HEAD, fontSize: 17, bold: true, color: col });
      txt(s, d, 1.7, y + 0.6, 3.35, 0.8, { fontSize: 13, color: MUTED });
    }
    chip(s, 'NEXT: + Jira ticket', 3.35, 3.55, 1.7, AMBER, { size: 11, h: 0.3 });
    shot(s, 'brief', 5.6, 1.7, 7.1, 5.1, 'PR Brief with verdict and risk areas');
    s.addNotes(notesFor(8));
  }

  // ===== 9. Smart Diff =====
  {
    const s = content('Product tour', 'Smart Diff', 'Files in the order a reviewer should read them');
    const groups = [['core', 'the substance of the change', ACC], ['tests', 'what proves it works', GREEN], ['wiring', 'config, barrels, CI', BLUE], ['docs · boilerplate', 'collapsed by default', DIM]];
    groups.forEach(([g, d, col], i) => {
      const y = 1.8 + i * 0.85;
      chip(s, String(i + 1), 0.6, y + 0.05, 0.45, col, { size: 13 });
      txt(s, g, 1.25, y, 3.4, 0.35, { fontFace: HEAD, fontSize: 16, bold: true, color: col });
      txt(s, d, 1.25, y + 0.36, 3.4, 0.35, { fontSize: 13, color: MUTED });
    });
    txt(s, [b('Findings sit on the lines they cite.'), { text: ' Accept · Reject · Turn into eval case', options: { color: MUTED, breakLine: false } }], 0.6, 5.35, 4.1, 1.2, { fontSize: 15 });
    shot(s, 'diff', 5.0, 1.75, 7.7, 5.0, 'Smart diff with an inline finding');
    s.addNotes(notesFor(9));
  }

  // ===== 10. Runs =====
  {
    const s = content('Product tour', 'Findings and run history', 'Every run is visible: verdict, severity, cost');
    bullets(s, [
      'Agent, model, verdict and score per run',
      'Findings by severity: critical, warning, suggestion',
      [b('Cost '), 'down to fractions of a cent'],
      [b('Failures are shown, '), 'e.g. a 15-min timeout'],
      [b('Accept / Reject '), 'feeds the evals: must find / must not flag'],
    ], 0.6, 1.8, 4.3, 4.8);
    shot(s, 'runs', 5.3, 1.7, 7.4, 5.1, 'Agent runs timeline');
    s.addNotes(notesFor(10));
  }

  // ===== 11. Agents / Skills / Conventions =====
  {
    const s = content('Product tour', 'Agents · Skills · Conventions', 'Reviewers that enforce your house style');
    const cols = [
      ['Agents', 'model + system prompt + skills. Ships with General, Security, Performance, Test Quality', ACC],
      ['Skills', 'reusable review instructions, with versions and stats. The preview shows the exact prompt text and token cost', GREEN],
      ['Conventions', 'house style extracted from the repo, with evidence and confidence. One click → skill', AMBER],
    ];
    cols.forEach(([h, d, col], i) => {
      const x = 0.6 + i * 4.1;
      txt(s, h, x, 1.7, 3.9, 0.4, { fontFace: HEAD, fontSize: 18, bold: true, color: col });
      txt(s, d, x, 2.1, 3.9, 0.85, { fontSize: 13, color: MUTED });
    });
    shot(s, 'skills', 0.65, 3.2, 6.0, 3.55, 'Skills lab preview');
    shot(s, 'conv', 7.05, 3.2, 5.6, 3.55, 'Extracted conventions with evidence');
    s.addNotes(notesFor(11));
  }

  // ===== 12. Multi-agent =====
  {
    const s = content('Product tour', 'Multi-agent review', 'Parallel reviewers, and where they disagree');
    shot(s, 'multi', 0.65, 1.75, 5.9, 4.4, 'Multi-agent columns');
    shot(s, 'disagree', 6.85, 1.75, 5.85, 3.3, 'Where agents disagree');
    txt(s, [b('Agreement '), { text: 'raises confidence. ', options: { color: MUTED } }, b('Disagreement '), { text: 'shows exactly where a human should look. Grouping is deterministic, with no extra LLM call.', options: { color: MUTED } }],
      6.85, 5.4, 5.85, 1.3, { fontSize: 15 });
    s.addNotes(notesFor(12));
  }

  // ===== 13. Evals =====
  {
    const s = content('Product tour', 'Evals', 'Measure prompt changes instead of guessing');
    txt(s, 'Each case is a real finding you accepted (must find) or rejected (must not flag).', 0.6, 1.75, 5.4, 0.8, { fontSize: 16, color: MUTED });
    const m = [['33%', 'Recall', 'did it find what it should?', AMBER], ['100%', 'Precision', 'did it stay quiet where it should?', GREEN], ['100%', 'Citation accuracy', 'did it point at the right lines?', GREEN]];
    m.forEach(([n, l, d, col], i) => {
      const y = 2.7 + i * 1.18;
      card(s, 0.6, y, 5.4, 1.02);
      txt(s, n, 0.8, y + 0.12, 1.7, 0.8, { fontFace: HEAD, fontSize: 32, bold: true, color: col, valign: 'middle' });
      txt(s, l, 2.55, y + 0.17, 3.3, 0.35, { fontFace: HEAD, fontSize: 15, bold: true });
      txt(s, d, 2.55, y + 0.53, 3.3, 0.35, { fontSize: 13, color: MUTED });
    });
    txt(s, [b('Compare: '), { text: 'old prompt vs new, prompt diff, per-metric deltas, then promote the winner.', options: { color: MUTED } }], 0.6, 6.3, 5.4, 0.6, { fontSize: 14 });
    shot(s, 'evals', 6.5, 1.7, 6.2, 5.1, 'Security Reviewer eval results');
    s.addNotes(notesFor(13));
  }

  // ===== 14. Export to CI =====
  {
    const s = content('Product tour', 'Export to CI', 'One click puts the same agent in GitHub Actions');
    shot(s, 'wizard', 0.65, 1.8, 6.6, 3.5, 'Add to CI wizard');
    txt(s, 'Target → Preview → Configure → Install opens a PR with the workflow and the agent config. The build fails on severity, decided in code.', 0.6, 5.55, 6.7, 1.0, { fontSize: 15, color: MUTED });
    const adr = [
      ['ADR 0001', 'Poll GitHub, no webhook', 'The studio is local and not reachable. No public URL and no shared secret. The returned artifact is untrusted: same commit, same repo, 1 MB cap.'],
      ['ADR 0002', 'Ship the whole runner bundle', 'CI does not depend on our servers or a package registry. Same reviewer-core as the studio.'],
    ];
    adr.forEach(([k, h, d], i) => {
      const y = 1.75 + i * 2.5;
      card(s, 7.7, y, 5.0, 2.25);
      chip(s, k, 7.95, y + 0.25, 1.2, ACC, { size: 11, h: 0.32 });
      txt(s, h, 7.95, y + 0.7, 4.5, 0.4, { fontFace: HEAD, fontSize: 17, bold: true });
      txt(s, d, 7.95, y + 1.12, 4.55, 1.05, { fontSize: 13, color: MUTED });
    });
    s.addNotes(notesFor(14));
  }

  // ===== 15. MCP =====
  {
    const s = content('Product tour', 'MCP server', 'Coding agents can call DevDigest as a tool');
    const node = async (x, ic, col, h, d) => { card(s, x, 2.1, 3.3, 2.0, { line: col }); await iconBadge(s, ic, x + 0.3, 2.35, 0.75, col); txt(s, h, x + 1.2, 2.4, 2.0, 0.45, { fontFace: HEAD, fontSize: 17, bold: true, color: col }); txt(s, d, x + 1.2, 2.85, 1.95, 1.1, { fontSize: 13, color: MUTED }); };
    await node(0.6, 'LuBot', BLUE, 'Coding agent', 'Claude Code, Cursor and others');
    await node(5.0, 'LuPlug', ACC, 'devdigest-mcp', 'stdio or Streamable HTTP');
    await node(9.4, 'LuServer', GREEN, 'DevDigest API', 'reviews, findings, index');
    arrow(s, 3.9, 3.1, 5.0, 3.1); arrow(s, 8.3, 3.1, 9.4, 3.1);
    const tools = ['list_review_agents', 'review_pull_request', 'get_findings', 'get_repo_conventions', 'get_blast_radius'];
    tools.forEach((t, i) => chip(s, t, 0.6 + i * 2.45, 4.6, 2.3, ACC, { size: 12, font: MONO, h: 0.45 }));
    txt(s, [b('Loop: '), { text: 'write code → review_pull_request → get_findings → fix, before a human sees the PR.   ', options: { color: MUTED } }, b('~1,700 tokens', AMBER), { text: ' for all five tool definitions, kept under a test budget.', options: { color: MUTED } }],
      0.6, 5.5, 12.1, 0.9, { fontSize: 16 });
    s.addNotes(notesFor(15));
  }

  // ===== 16. Onboarding tour =====
  {
    const s = content('Product tour', 'Onboarding tour', 'A guided tour of the codebase for new joiners');
    const secs = ['Architecture', 'Critical paths', 'Run locally', 'Reading path: by import-graph centrality', 'First tasks: from real open findings'];
    secs.forEach((t, i) => chip(s, t, 0.6 + [0, 2.0, 4.1, 6.05, 0][i], i < 4 ? 1.8 : 2.35, [1.8, 1.9, 1.75, 4.25, 3.9][i], i % 2 ? GREEN : ACC, { size: 12, h: 0.4 }));
    shot(s, 'tour', 0.65, 3.1, 12.0, 3.6, 'Onboarding tour first tasks');
    s.addNotes(notesFor(16));
  }

  // ===== 17. Demo =====
  {
    const s = newSlide('Dark Title', 'Live demo');
    await iconBadge(s, 'LuPlay', 0.8, 1.0, 1.0, GREEN);
    txt(s, 'Live demo', 2.05, 1.05, 6, 0.9, { fontFace: HEAD, fontSize: 44, bold: true, valign: 'middle' });
    txt(s, '~8 minutes  ·  fallback: slides 7–14', 2.05, 1.9, 6, 0.4, { fontSize: 16, color: DIM });
    const steps = [
      ['PR list', 'score · findings · cost columns, then open PR #6'],
      ['Overview', 'Brief verdict, risk areas, blast radius'],
      ['Run Review', 'Performance Reviewer runs live (~20 s)'],
      ['Files changed', 'Smart Diff groups, inline findings, Accept'],
      ['Agent runs', 'the new run, its cost and its prompt trace'],
      ['Multi-agent', 'columns, then "Where agents disagree"'],
      ['Evals → CI', 'metrics, then the Add to CI wizard (no install)'],
    ];
    steps.forEach(([h, d], i) => {
      const col = i < 4 ? 0 : 1, row = i < 4 ? i : i - 4;
      const x = 0.8 + col * 6.2, y = 2.9 + row * 1.0;
      chip(s, String(i + 1), x, y + 0.08, 0.5, GREEN, { size: 14, h: 0.5 });
      txt(s, h, x + 0.7, y + 0.02, 5.2, 0.35, { fontFace: HEAD, fontSize: 17, bold: true });
      txt(s, d, x + 0.7, y + 0.4, 5.2, 0.35, { fontSize: 14, color: MUTED });
    });
    s.addNotes(section(/\n## 17\. [^\n]*\n/));
  }

  // ===== 18. How it was built =====
  {
    const s = content('Engineering', 'How it was built', 'Spec-driven development with a chain of subagents');
    const ph = [
      ['1 · Initiation', ['researcher'], BLUE],
      ['2 · Planning', ['spec-creator', 'implementation-planner'], ACC],
      ['3 · Implementation', ['implementer'], GREEN],
      ['4 · Validation', ['plan-verifier', 'architecture-reviewer', '/code-review', 'test-writer'], AMBER],
      ['5 · Completion', ['doc-writer', 'INSIGHTS wrap-up'], 'C084FC'],
    ];
    const w = 2.3, gap = 0.15;
    ph.forEach(([h, agents, col], i) => {
      const x = 0.6 + i * (w + gap);
      card(s, x, 1.75, w, 3.35, { line: col });
      txt(s, h, x + 0.18, 1.9, w - 0.3, 0.4, { fontFace: HEAD, fontSize: 15, bold: true, color: col });
      agents.forEach((a, j) => chip(s, a, x + 0.18, 2.45 + j * 0.6, w - 0.36, col, { size: 12, font: a.startsWith('/') ? MONO : BODY, h: 0.45 }));
      if (i < ph.length - 1) arrow(s, x + w + 0.01, 3.4, x + w + gap - 0.01, 3.4, DIM);
    });
    txt(s, '★ Only a human approves a spec', 3.23, 4.5, 1.95, 0.5, { fontSize: 12, bold: true, color: ACC });
    const gates = [
      ['LuLock', 'spec-scope hook', 'the spec agent can only write into specs/'],
      ['LuShieldCheck', 'pr-self-review gate', 'git push and gh pr create are blocked until a review with no CRITICAL findings covers the exact diff'],
      ['LuListChecks', '22 specs', 'EARS acceptance criteria, checked by scripts/check-specs.sh'],
    ];
    for (let i = 0; i < 3; i++) {
      const [ic, h, d] = gates[i];
      const x = 0.6 + i * 4.1;
      card(s, x, 5.35, 3.9, 1.4);
      await iconBadge(s, ic, x + 0.2, 5.6, 0.65, RED);
      txt(s, h, x + 1.0, 5.5, 2.75, 0.35, { fontFace: HEAD, fontSize: 15, bold: true });
      txt(s, d, x + 1.0, 5.85, 2.8, 0.85, { fontSize: 12, color: MUTED });
    }
    s.addNotes(notesFor(18));
  }

  // ===== 19. Engineering quality =====
  {
    const s = content('Engineering', 'Engineering quality', 'One test suite and one CI workflow per package');
    const suites = [
      ['LuLaptop', BLUE, 'client', 'vitest + React Testing Library (jsdom)'],
      ['LuServer', ACC, 'server unit', 'hermetic, no Docker'],
      ['LuDatabase', ACC, 'server integration', 'real Postgres via testcontainers'],
      ['LuBrain', GREEN, 'reviewer-core', 'stubbed LLM, so free and deterministic'],
      ['LuPlug', AMBER, 'mcp', 'protocol tests + dependency-cruiser'],
      ['LuPlay', 'C084FC', 'e2e', 'browser flows on a hermetic seeded stack, no LLM'],
    ];
    for (let i = 0; i < 6; i++) {
      const [ic, col, h, d] = suites[i];
      const x = 0.6 + (i % 3) * 4.1, y = 1.8 + Math.floor(i / 3) * 2.05;
      card(s, x, y, 3.9, 1.8);
      await iconBadge(s, ic, x + 0.3, y + 0.5, 0.8, col);
      txt(s, h, x + 1.35, y + 0.42, 2.4, 0.4, { fontFace: HEAD, fontSize: 17, bold: true });
      txt(s, d, x + 1.35, y + 0.85, 2.4, 0.8, { fontSize: 13, color: MUTED });
    }
    txt(s, 'Architecture rules are enforced by tooling, not only written down: onion layering, ports and adapters, a pure engine.', 0.6, 6.0, 12.1, 0.6, { fontSize: 15, color: MUTED });
    s.addNotes(notesFor(19));
  }

  // ===== 20. INSIGHTS =====
  {
    const s = content('Engineering', 'INSIGHTS.md', 'How the project remembers what surprised us');
    txt(s, 'An append-only log of non-obvious lessons, one per package. Each entry is dated, tagged and backed by file:line evidence.', 0.6, 1.7, 6.0, 0.9, { fontSize: 15, color: MUTED });
    const loop = [
      ['LuPencil', ACC, 'Write', 'engineering-insights skill records a finding when it is confirmed'],
      ['LuZap', AMBER, 'Trigger', 'hook on each session\'s first prompt: wrap up the last session, then read'],
      ['LuRoute', GREEN, 'Route', 'insights-for.sh returns only entries citing the files you touch, plus all titles'],
    ];
    for (let i = 0; i < 3; i++) {
      const [ic, col, h, d] = loop[i];
      const y = 2.7 + i * 1.12;
      card(s, 0.6, y, 6.0, 0.98);
      await iconBadge(s, ic, 0.78, y + 0.17, 0.64, col);
      txt(s, h, 1.6, y + 0.1, 1.2, 0.78, { fontFace: HEAD, fontSize: 16, bold: true, color: col, valign: 'middle' });
      txt(s, d, 2.7, y + 0.1, 3.75, 0.78, { fontSize: 13, color: MUTED, valign: 'middle' });
    }
    card(s, 0.6, 6.12, 6.0, 0.7, { fill: '13261F', line: GREEN });
    txt(s, [b('22–44k → 5–10k tokens ', GREEN), { text: 'per task, measured once routing was on', options: { color: MUTED } }], 0.8, 6.12, 5.7, 0.7, { fontSize: 15, valign: 'middle' });
    txt(s, 'Three lessons from the log', 7.0, 1.7, 5.7, 0.4, { fontFace: HEAD, fontSize: 17, bold: true });
    const les = [
      ['[fix]', 'Grounding looped over a model-controlled number', 'Treat LLM output as untrusted input, even inside your own pipeline.', RED],
      ['[dep]', 'One unpriced call makes the whole run\'s cost unknown', 'On purpose: never show a number that is quietly too small.', AMBER],
      ['[odd]', 'A "read-only" shell allowlist was not read-only', 'find and rg can run programs. After 7 rounds of blocking flags, narrowing the allowlist was the fix.', BLUE],
    ];
    les.forEach(([tag, h, d, col], i) => {
      const y = 2.25 + i * 1.55;
      card(s, 7.0, y, 5.7, 1.4);
      chip(s, tag, 7.2, y + 0.18, 0.75, col, { size: 11, h: 0.3, font: MONO });
      txt(s, h, 8.1, y + 0.14, 4.45, 0.55, { fontFace: HEAD, fontSize: 14, bold: true });
      txt(s, d, 7.2, y + 0.72, 5.35, 0.62, { fontSize: 12.5, color: MUTED });
    });
    s.addNotes(notesFor(20));
  }

  // ===== 21. Roadmap =====
  {
    const s = content('Wrap-up', 'Roadmap', 'What comes next');
    const r = [
      ['LuTicket', AMBER, 'Jira-enriched intent', 'Link a PR to its Jira ticket and check the code against the ticket\'s acceptance criteria'],
      ['LuBookOpen', BLUE, 'Project context folder', 'Feed ADRs and specs to the reviewer, so it knows why the code looks this way'],
      ['LuFlaskConical', GREEN, 'Eval compare + promote', 'Old prompt vs new, fully in the UI'],
      ['LuBrain', 'C084FC', 'Memory and dashboards', 'Persistent reviewer memory, per-agent stats, weekly digest'],
      ['LuBuilding2', ACC, 'Team mode', 'Hosted on a company server, with SSO and per-team workspaces (see Q&A)'],
    ];
    for (let i = 0; i < 5; i++) {
      const [ic, col, h, d] = r[i];
      const y = 1.7 + i * 1.03;
      card(s, 0.6, y, 12.1, 0.88, i === 0 || i === 4 ? { line: col, lineW: 1.5 } : {});
      await iconBadge(s, ic, 0.78, y + 0.12, 0.64, col);
      txt(s, h, 1.65, y, 3.6, 0.88, { fontFace: HEAD, fontSize: 17, bold: true, color: col, valign: 'middle' });
      txt(s, d, 5.3, y, 7.2, 0.88, { fontSize: 14, color: MUTED, valign: 'middle' });
    }
    s.addNotes(notesFor(21));
  }

  // ===== 22. Q&A =====
  {
    const s = newSlide('Dark Title', 'Wrap-up');
    await iconBadge(s, 'LuCircleHelp', 6.07, 1.6, 1.2, ACC);
    txt(s, 'Questions?', 0.6, 3.0, 12.1, 1.1, { fontFace: HEAD, fontSize: 54, bold: true, align: 'center' });
    txt(s, 'Local-first  ·  grounded  ·  measured', 0.6, 4.2, 12.1, 0.5, { fontSize: 20, color: MUTED, align: 'center' });
    s.addNotes(section(/\n## 22\. [^\n]*\n/));
  }

  // ===== B1. Hosted =====
  {
    const s = content('Backup', 'Backup · Q&A', 'From one laptop to a shared team server');
    txt(s, 'Already in the code', 0.6, 1.7, 5.8, 0.4, { fontFace: HEAD, fontSize: 18, bold: true, color: GREEN });
    bullets(s, [
      [b('Tenancy in the schema: '), 'users, workspaces, workspace_members (owner/member). Data carries workspace_id'],
      [b('Every request: '), 'getContext(req) → { workspaceId, userId }'],
      [b('Auth is a port: '), 'today LocalNoAuthProvider (one system user)'],
      [b('Secrets are a port: '), 'today ~/.devdigest/secrets.json (0600)'],
      [b('Safe default: '), 'binds to 127.0.0.1, and warns loudly about no auth otherwise'],
    ], 0.6, 2.2, 5.8, 4.6, { fontSize: 14 });
    card(s, 6.85, 1.7, 5.85, 5.05);
    txt(s, 'Path to hosted', 7.1, 1.85, 5.4, 0.4, { fontFace: HEAD, fontSize: 18, bold: true, color: ACC });
    const steps = ['Containers + managed Postgres/pgvector, behind TLS', 'OIDC AuthProvider (company SSO)', 'Workspace per team or department', 'Vault SecretsProvider, LLM keys per workspace', 'Job queue + workers for review runs', 'Per-team budgets: cost is already per run', 'LLM endpoint per workspace (data residency)'];
    steps.forEach((t, i) => {
      chip(s, String(i + 1), 7.1, 2.42 + i * 0.6, 0.42, ACC, { size: 12, h: 0.4 });
      txt(s, t, 7.7, 2.42 + i * 0.6, 4.85, 0.4, { fontSize: 14, valign: 'middle' });
    });
    s.addNotes(section(/\n## Q1\. [^\n]*\n/));
  }

  // ===== B2. Auth =====
  {
    const s = content('Backup', 'Backup · Q&A', 'Authentication and multi-tenancy (proposed design)');
    const flow = [['Company IdP', 'Entra ID · Okta · Keycloak', BLUE], ['Fastify onRequest hook', 'session cookie / API token', ACC], ['OidcAuthProvider', 'replaces LocalNoAuthProvider', GREEN], ['getContext(req)', 'workspace-scoped queries', AMBER]];
    const w = 2.8, gap = 0.3;
    flow.forEach(([h, d, col], i) => {
      const x = 0.6 + i * (w + gap);
      card(s, x, 1.75, w, 1.3, { line: col });
      txt(s, h, x + 0.18, 1.88, w - 0.3, 0.45, { fontFace: HEAD, fontSize: 15, bold: true, color: col });
      txt(s, d, x + 0.18, 2.35, w - 0.3, 0.6, { fontSize: 13, color: MUTED });
      if (i < flow.length - 1) arrow(s, x + w + 0.02, 2.4, x + w + gap - 0.02, 2.4, DIM);
    });
    const c = [
      ['LuGitMerge', 'GitHub App', 'Repo access mirrors GitHub permissions. Short-lived installation tokens replace one shared PAT'],
      ['LuUsers', 'Roles (RBAC)', 'owner/member exist today. Add admin, reviewer, viewer: only admins edit prompts or install CI'],
      ['LuKeyRound', 'Tokens for tools', 'MCP over HTTP and service clients use scoped bearer tokens. stdio stays local'],
      ['LuHistory', 'Audit log', 'Who ran a review, accepted or rejected a finding, or changed a prompt'],
    ];
    for (let i = 0; i < 4; i++) {
      const [ic, h, d] = c[i];
      const x = 0.6 + (i % 2) * 6.15, y = 3.35 + Math.floor(i / 2) * 1.5;
      card(s, x, y, 5.95, 1.32);
      await iconBadge(s, ic, x + 0.25, y + 0.3, 0.7, ACC);
      txt(s, h, x + 1.15, y + 0.15, 4.6, 0.4, { fontFace: HEAD, fontSize: 15, bold: true });
      txt(s, d, x + 1.15, y + 0.55, 4.65, 0.75, { fontSize: 13, color: MUTED });
    }
    s.addNotes(section(/\n## Q2\. [^\n]*\n/) + '\n\n' + section(/\n## Q3\. [^\n]*\n/));
  }

  // ===== B3. Other =====
  {
    const s = content('Backup', 'Backup · Q&A', 'Other likely questions');
    const qa = [
      ['What leaves my machine?', 'Only PR data from GitHub and the prompt sent to your chosen LLM. There is no DevDigest cloud.'],
      ['What does it cost?', '~$0.005 per agent run on DeepSeek V4 Flash. $0.40 for 80 runs over 19 PRs.'],
      ['False positives?', 'The grounding gate, accept/reject → evals with measured precision, and multi-agent disagreement.'],
      ['vs Copilot review / CodeRabbit?', 'Self-hosted, any model, editable prompts and skills, your own eval harness, visible cost.'],
      ['Which models?', 'Anything on OpenRouter, or Anthropic directly. Chosen per agent.'],
      ['Jira in the Intent card?', 'Planned: a Jira key in the branch or title → ticket summary and acceptance criteria as evidence.'],
    ];
    qa.forEach(([q, a], i) => {
      const x = 0.6 + (i % 2) * 6.15, y = 1.7 + Math.floor(i / 2) * 1.7;
      card(s, x, y, 5.95, 1.52);
      txt(s, q, x + 0.25, y + 0.18, 5.5, 0.4, { fontFace: HEAD, fontSize: 15, bold: true, color: ACC });
      txt(s, a, x + 0.25, y + 0.6, 5.5, 0.85, { fontSize: 13.5, color: MUTED });
    });
    s.addNotes(section(/\n## Other likely questions\n/));
  }

  const out = path.join(OUT_DIR, 'DevDigest.pptx');
  await pres.writeFile({ fileName: out });
  await applyTheme(out, THEME);
  console.log('wrote', out);
})().catch((e) => { console.error(e); process.exit(1); });
