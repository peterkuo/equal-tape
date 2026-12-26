'use strict';

const el = id => document.getElementById(id);
const LANG_KEY = 'equal-tape.language';
const STATE_KEY = 'equal-tape.state.v1';
const SCHEMA_VERSION = 1;
const SVG_NS = 'http://www.w3.org/2000/svg';
const UNIT_MM = { cm: 10, mm: 1, in: 25.4 };
const BETA_TAG = 'Beta';

const DEFAULT_STATE = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  unit: 'cm',
  precision: 'standard',
  wallMm: 2400,
  count: 3,
  itemMm: 400,
  marginMode: 'equal', // 'equal' | 'half' | 'custom'
  leftMm: 300,
  rightMm: 300,
  mountMode: 'single', // 'single' | 'dual'
  hookSpanMm: 240,
  origin: 'left', // 'left' | 'right'
  zoom: 1, // 1 | 2 | 3
  checked: []
});

let state = { ...DEFAULT_STATE, checked: [] };
let activeHoleId = null;
let undoSnapshot = null;
let toastTimer = null;
let lastCalc = null;

// Safe storage helpers
function readStorage(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function writeStorage(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    return true;
  } catch { return false; }
}

function clampNum(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeState(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_STATE, checked: [] };
  const unit = Object.hasOwn(UNIT_MM, raw.unit) ? raw.unit : DEFAULT_STATE.unit;
  const precision = raw.precision === 'fine' ? 'fine' : 'standard';
  const marginMode = ['equal', 'half', 'custom'].includes(raw.marginMode) ? raw.marginMode : 'equal';
  const mountMode = raw.mountMode === 'dual' ? 'dual' : 'single';
  const origin = raw.origin === 'right' ? 'right' : 'left';
  const zoom = [1, 2, 3].includes(Number(raw.zoom)) ? Number(raw.zoom) : 1;
  const wallMm = clampNum(raw.wallMm, 1, 100000, DEFAULT_STATE.wallMm);
  const count = Math.round(clampNum(raw.count, 1, 24, DEFAULT_STATE.count));
  const itemMm = clampNum(raw.itemMm, 0, 100000, DEFAULT_STATE.itemMm);
  const leftMm = clampNum(raw.leftMm, 0, 100000, DEFAULT_STATE.leftMm);
  const rightMm = clampNum(raw.rightMm, 0, 100000, DEFAULT_STATE.rightMm);
  const hookSpanMm = clampNum(raw.hookSpanMm, 0, 100000, DEFAULT_STATE.hookSpanMm);
  const checked = Array.isArray(raw.checked)
    ? [...new Set(raw.checked.filter(x => typeof x === 'string' && /^\d+[ABC]?$/.test(x)))]
    : [];
  return {
    schemaVersion: SCHEMA_VERSION,
    unit,
    precision,
    wallMm,
    count,
    itemMm,
    marginMode,
    leftMm,
    rightMm,
    mountMode,
    hookSpanMm,
    origin,
    zoom,
    checked
  };
}

function loadState() {
  const raw = readStorage(STATE_KEY);
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      state = sanitizeState(parsed);
    }
  } catch {
    writeStorage(STATE_KEY, null);
    state = { ...DEFAULT_STATE, checked: [] };
  }
}

function saveState() {
  writeStorage(STATE_KEY, JSON.stringify({ ...state, schemaVersion: SCHEMA_VERSION }));
}

function hasCheckedMarks() {
  return Array.isArray(state.checked) && state.checked.length > 0;
}

function clearLocationHash() {
  if (location.protocol !== 'file:' && location.hash) {
    history.replaceState(null, '', location.pathname + location.search);
  }
}

// Parse optional hash parameters for shareable setups (no private data)
function applyHashParams() {
  const rawHash = location.hash ? location.hash.slice(1) : '';
  if (!rawHash) return;
  const params = new URLSearchParams(rawHash);
  if (!params.has('w') && !params.has('n')) return;
  const unit = Object.hasOwn(UNIT_MM, params.get('u')) ? params.get('u') : state.unit;
  const factor = UNIT_MM[unit];
  const next = { ...state, unit, checked: [] };
  if (params.has('w')) next.wallMm = clampNum(Number(params.get('w')) * factor, 1, 100000, state.wallMm);
  if (params.has('n')) next.count = Math.round(clampNum(Number(params.get('n')), 1, 24, state.count));
  if (params.has('iw')) next.itemMm = clampNum(Number(params.get('iw')) * factor, 0, 100000, state.itemMm);
  if (params.has('m') && ['equal', 'half', 'custom'].includes(params.get('m'))) next.marginMode = params.get('m');
  if (params.has('l')) next.leftMm = clampNum(Number(params.get('l')) * factor, 0, 100000, state.leftMm);
  if (params.has('r')) next.rightMm = clampNum(Number(params.get('r')) * factor, 0, 100000, state.rightMm);
  if (params.has('k') && ['single', 'dual'].includes(params.get('k'))) next.mountMode = params.get('k');
  if (params.has('d')) next.hookSpanMm = clampNum(Number(params.get('d')) * factor, 0, 100000, state.hookSpanMm);
  if (params.has('o') && ['left', 'right'].includes(params.get('o'))) next.origin = params.get('o');
  state = sanitizeState(next);
  saveState();
  clearLocationHash();
}

// Language setup
const language = el('language');
const dialog = document.querySelector('dialog');
let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
if (!choice) choice = matchLanguage(readStorage(LANG_KEY));

language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function t(key, vars) {
  const dict = messages[currentLang()] || messages.en;
  let str = dict[key] ?? messages.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll('{' + k + '}', String(v));
    }
  }
  return str;
}

// Render **bold** segments safely using DOM nodes (no innerHTML injection)
function appendRichText(node, text) {
  node.replaceChildren();
  const parts = String(text).split(/\*\*([^*]+)\*\*/g);
  parts.forEach((part, idx) => {
    if (!part) return;
    if (idx % 2 === 1) {
      const b = document.createElement('strong');
      b.textContent = part;
      node.append(b);
    } else {
      node.append(document.createTextNode(part));
    }
  });
}

function renderVersionStamp() {
  const node = el('version');
  node.replaceChildren();
  const ver = typeof RELEASE === 'string' ? RELEASE : 'v001';
  node.append(document.createTextNode(ver + ' · ' + BETA_TAG + ' '));
  const author = document.createElement('span');
  author.className = 'author-tag';
  author.textContent = 'by TaiOne';
  node.append(author);
}

function translate() {
  const code = currentLang();
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = t('appTitle');
  el('appTitle').textContent = t('appTitle');
  language.options[0].textContent = t('auto');
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) {
    el(id).setAttribute('aria-label', t(id));
  }
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (key.startsWith('help') && key !== 'help') {
      appendRichText(node, t(key));
    } else {
      node.textContent = t(key);
    }
  }
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : 'v001';
    const params = new URLSearchParams({ app: 'equal-tape', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  renderVersionStamp();
  syncInputsFromState();
  renderAll();
}

language.onchange = () => {
  choice = matchLanguage(language.value);
  writeStorage(LANG_KEY, choice || null);
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => {
  if (!choice) translate();
});

// Unit formatting helpers
function decimalsForUnit(unit, precision) {
  if (unit === 'mm') return precision === 'fine' ? 1 : 0;
  if (unit === 'in') return precision === 'fine' ? 3 : 2;
  return precision === 'fine' ? 2 : 1; // cm
}

function mmToUnit(mm, unit = state.unit) {
  return mm / UNIT_MM[unit];
}

function formatNum(mm, unit = state.unit, precision = state.precision) {
  const d = decimalsForUnit(unit, precision);
  const val = mmToUnit(mm, unit);
  const fixed = Math.abs(val) < 1e-9 ? 0 : val;
  // Trim trailing zeros only for clean exact ticks? Keep fixed decimal width for tabular stability
  return fixed.toFixed(d);
}

function formatWithUnit(mm, unit = state.unit, precision = state.precision) {
  return formatNum(mm, unit, precision) + ' ' + unit;
}

function formatInputVal(mm, unit = state.unit) {
  const v = mmToUnit(mm, unit);
  const d = unit === 'mm' ? 1 : unit === 'in' ? 3 : 2;
  return Number(v.toFixed(d)).toString();
}

function formatTickLabel(mm, unit = state.unit) {
  const v = mmToUnit(mm, unit);
  if (Math.abs(v - Math.round(v)) < 1e-6) return String(Math.round(v));
  return Number(v.toFixed(2)).toString();
}

// Core exact geometry engine (zero rounding drift — computed in mm)
function calculateLayout(s) {
  const wall = s.wallMm;
  const n = s.count;
  const itemW = s.itemMm;
  const warnings = [];

  if (!Number.isFinite(wall) || wall <= 0 || !Number.isInteger(n) || n < 1 || n > 24) {
    return { valid: false, warnings: [{ key: 'warnInvalid' }], items: [], holes: [], gapMm: 0, leftMm: 0, rightMm: 0 };
  }

  let leftMm = 0;
  let rightMm = 0;
  let gapMm = 0;
  let overflowMm = 0;
  const totalItemsMm = n * itemW;

  if (s.marginMode === 'equal') {
    gapMm = (wall - totalItemsMm) / (n + 1);
    leftMm = gapMm;
    rightMm = gapMm;
    if (gapMm < -1e-6) overflowMm = totalItemsMm - wall;
  } else if (s.marginMode === 'half') {
    gapMm = (wall - totalItemsMm) / n;
    leftMm = gapMm / 2;
    rightMm = gapMm / 2;
    if (gapMm < -1e-6) overflowMm = totalItemsMm - wall;
  } else {
    leftMm = s.leftMm;
    rightMm = s.rightMm;
    if (n === 1) {
      const actualRight = wall - leftMm - itemW;
      if (actualRight < -1e-6) {
        overflowMm = leftMm + itemW - wall;
      } else if (Math.abs(actualRight - rightMm) > 0.2) {
        warnings.push({
          key: 'warnSingleCustom',
          vars: { actual: formatWithUnit(actualRight), entered: formatWithUnit(rightMm) }
        });
      }
      rightMm = actualRight;
      gapMm = null;
    } else {
      gapMm = (wall - leftMm - rightMm - totalItemsMm) / (n - 1);
      if (gapMm < -1e-6) overflowMm = leftMm + rightMm + totalItemsMm - wall;
    }
  }

  if (overflowMm > 1e-6) {
    warnings.push({ key: 'warnOverflow', vars: { amount: formatWithUnit(overflowMm) } });
    return {
      valid: false,
      overflowMm,
      warnings,
      items: [],
      holes: [],
      gapMm: gapMm ?? 0,
      leftMm,
      rightMm
    };
  }

  // Clamp tiny floating-point negatives to 0
  if (gapMm !== null && Math.abs(gapMm) < 1e-9) gapMm = 0;
  if (Math.abs(leftMm) < 1e-9) leftMm = 0;
  if (Math.abs(rightMm) < 1e-9) rightMm = 0;

  const items = [];
  const rawHoles = [];
  const span = s.mountMode === 'dual' ? s.hookSpanMm : 0;

  if (s.mountMode === 'dual' && itemW > 0 && span > itemW + 1e-6) {
    warnings.push({
      key: 'warnHookWide',
      vars: { span: formatWithUnit(span), item: formatWithUnit(itemW) }
    });
  }

  let anyHookOut = false;
  for (let i = 0; i < n; i++) {
    const x0 = n === 1 && s.marginMode === 'custom'
      ? leftMm
      : leftMm + i * (itemW + (gapMm ?? 0));
    const x1 = x0 + itemW;
    const center = x0 + itemW / 2;
    items.push({ index: i + 1, x0, x1, center });

    if (s.mountMode === 'dual' && span > 0) {
      const a = center - span / 2;
      const b = center + span / 2;
      if (a < -1e-6 || a > wall + 1e-6 || b < -1e-6 || b > wall + 1e-6) anyHookOut = true;
      rawHoles.push({ id: `${i + 1}A`, itemIndex: i + 1, sub: 'A', posLeft: a, centerLeft: center });
      rawHoles.push({ id: `${i + 1}B`, itemIndex: i + 1, sub: 'B', posLeft: b, centerLeft: center });
    } else {
      rawHoles.push({ id: `${i + 1}C`, itemIndex: i + 1, sub: '', posLeft: center, centerLeft: center });
    }
  }

  if (anyHookOut) {
    warnings.push({ key: 'warnHookOut', vars: { wall: formatWithUnit(wall) } });
  }

  // Compute displayed tape coordinate respecting origin direction
  const holes = rawHoles
    .map(h => ({
      ...h,
      tapePos: s.origin === 'right' ? wall - h.posLeft : h.posLeft,
      centerTape: s.origin === 'right' ? wall - h.centerLeft : h.centerLeft
    }))
    .sort((a, b) => a.tapePos - b.tapePos);

  holes.forEach((h, idx) => {
    h.order = idx + 1;
    h.deltaPrev = idx === 0 ? h.tapePos : h.tapePos - holes[idx - 1].tapePos;
  });

  return {
    valid: true,
    warnings,
    wallMm: wall,
    gapMm,
    leftMm,
    rightMm,
    hookSpanMm: span,
    items,
    holes
  };
}

// SVG helper
function svgEl(tag, attrs, textContent) {
  const node = document.createElementNS(SVG_NS, tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== undefined && v !== null) node.setAttribute(k, String(v));
    }
  }
  if (textContent !== undefined && textContent !== null) node.textContent = String(textContent);
  return node;
}

function chooseTickStep(wallMm, unit, viewWidthPx) {
  const wallUnit = mmToUnit(wallMm, unit);
  const candidates = unit === 'mm'
    ? [10, 20, 50, 100, 200, 500, 1000, 2000, 5000]
    : unit === 'in'
      ? [1, 2, 4, 6, 12, 24, 36, 48, 60]
      : [1, 2, 5, 10, 20, 25, 50, 100, 200, 500];
  const minMajorPx = 56;
  const maxMajors = Math.max(4, Math.floor(viewWidthPx / minMajorPx));
  for (const major of candidates) {
    if (wallUnit / major <= maxMajors) {
      let minorDiv = 5;
      if (unit === 'in') minorDiv = major === 1 ? 8 : major % 4 === 0 ? 4 : 2;
      else if (major === 2 || major === 20 || major === 200 || major === 2000) minorDiv = 4;
      else if (major === 1) minorDiv = 2;
      return { majorMm: major * UNIT_MM[unit], minorMm: (major * UNIT_MM[unit]) / minorDiv, minorDiv };
    }
  }
  const fallback = Math.ceil(wallUnit / maxMajors / 10) * 10;
  return { majorMm: fallback * UNIT_MM[unit], minorMm: (fallback / 2) * UNIT_MM[unit], minorDiv: 2 };
}

function buildTapeSvg(calc, forExport = false) {
  const baseW = 920;
  const zoom = forExport ? 1 : state.zoom;
  const viewW = baseW * zoom;
  const padX = 48;
  const drawW = viewW - padX * 2;
  const wall = Math.max(1, state.wallMm);
  const toX = mmLeft => padX + (mmLeft / wall) * drawW;

  // Assign non-overlapping staggered label rows
  const rowEnds = [];
  const labelPlans = [];
  const checkedSet = new Set(state.checked);
  const charW = 6.7;

  if (calc.valid) {
    // Process from left visual X so stagger rows never collide
    const visualHoles = [...calc.holes].sort((a, b) => a.posLeft - b.posLeft);
    for (const h of visualHoles) {
      const x = toX(h.posLeft);
      const valText = formatNum(h.tapePos);
      const idText = `#${h.itemIndex}${h.sub}`;
      const halfW = Math.max(24, (Math.max(valText.length, idText.length) * charW) / 2 + 8);
      let row = 0;
      while (row < 48 && rowEnds[row] !== undefined && x - halfW < rowEnds[row] + 6) {
        row++;
      }
      rowEnds[row] = x + halfW;
      labelPlans.push({ hole: h, x, row, valText, idText });
    }
  }

  const maxRow = labelPlans.reduce((m, p) => Math.max(m, p.row), 0);
  const rowStep = 34;
  const wallTop = 44;
  const wallH = 66;
  const tapeTop = wallTop + wallH + 14;
  const tapeH = 44;
  const labelsTop = tapeTop + tapeH + 22;
  const viewH = calc.valid ? labelsTop + (maxRow + 1) * rowStep + 22 : tapeTop + tapeH + 48;

  const svg = svgEl('svg', {
    xmlns: SVG_NS,
    viewBox: `0 0 ${viewW} ${viewH}`,
    width: forExport ? viewW : null,
    height: forExport ? viewH : null
  });

  if (forExport) {
    svg.append(svgEl('rect', { x: 0, y: 0, width: viewW, height: viewH, fill: '#fbf9f3' }));
    const title = `${t('appTitle')} — ${formatWithUnit(wall)} · ${state.count} ${t('unitPcs')} (${t('labelOriginNote', { side: state.origin === 'right' ? t('sideRight') : t('sideLeft') })})`;
    svg.append(svgEl('text', {
      x: padX, y: 20, fill: '#222623', 'font-size': 12, 'font-weight': 700,
      'font-family': 'ui-monospace, Menlo, Consolas, monospace'
    }, title));
  }

  // Subtle architectural baseline grid
  svg.append(svgEl('rect', {
    x: padX, y: wallTop, width: drawW, height: wallH,
    fill: '#f1ede3', stroke: '#beb7a6', 'stroke-width': 1, rx: 3
  }));

  // Draw wall dimension cap header
  svg.append(svgEl('line', {
    x1: padX, y1: wallTop - 16, x2: padX + drawW, y2: wallTop - 16,
    stroke: '#8b8476', 'stroke-width': 1
  }));
  svg.append(svgEl('line', { x1: padX, y1: wallTop - 21, x2: padX, y2: wallTop - 4, stroke: '#8b8476', 'stroke-width': 1 }));
  svg.append(svgEl('line', { x1: padX + drawW, y1: wallTop - 21, x2: padX + drawW, y2: wallTop - 4, stroke: '#8b8476', 'stroke-width': 1 }));
  const wallLabelText = `${t('labelWall')} ${formatWithUnit(wall)}`;
  svg.append(svgEl('rect', {
    x: padX + drawW / 2 - (wallLabelText.length * 3.8 + 10), y: wallTop - 26,
    width: wallLabelText.length * 7.6 + 20, height: 18, fill: '#fbf9f3', rx: 3
  }));
  svg.append(svgEl('text', {
    x: padX + drawW / 2, y: wallTop - 13, 'text-anchor': 'middle',
    fill: '#464d48', 'font-size': 11, 'font-weight': 700
  }, wallLabelText));

  // Helper for dimension arrows between gaps
  const drawGapTag = (xStart, xEnd, mmVal, labelKey) => {
    const pxW = xEnd - xStart;
    if (pxW < 28 || mmVal < 0.01) return;
    const mid = (xStart + xEnd) / 2;
    const y = wallTop + wallH / 2;
    svg.append(svgEl('line', {
      x1: xStart + 2, y1: y, x2: xEnd - 2, y2: y,
      stroke: '#847d6f', 'stroke-width': 1, 'stroke-dasharray': '3 2'
    }));
    const txt = formatNum(mmVal);
    if (pxW > 38) {
      svg.append(svgEl('rect', {
        x: mid - Math.max(14, txt.length * 3.5 + 4), y: y - 9,
        width: Math.max(28, txt.length * 7 + 8), height: 16,
        fill: '#f1ede3', rx: 3
      }));
      svg.append(svgEl('text', {
        x: mid, y: y + 3, 'text-anchor': 'middle',
        fill: '#565d58', 'font-size': 10, 'font-weight': 600
      }, txt));
    }
    if (labelKey && pxW > 56) {
      svg.append(svgEl('text', {
        x: mid, y: y + 18, 'text-anchor': 'middle',
        fill: '#757066', 'font-size': 9.5
      }, labelKey));
    }
  };

  if (calc.valid) {
    // Draw outer margins & inner gaps
    if (calc.leftMm > 0) drawGapTag(padX, toX(calc.leftMm), calc.leftMm, t('labelMarginL'));
    if (calc.rightMm > 0) drawGapTag(toX(wall - calc.rightMm), padX + drawW, calc.rightMm, t('labelMarginR'));
    for (let i = 0; i < calc.items.length - 1; i++) {
      const a = calc.items[i].x1;
      const b = calc.items[i + 1].x0;
      if (b - a > 0) drawGapTag(toX(a), toX(b), b - a, i === 0 ? t('labelGap') : '');
    }

    // Draw item silhouettes
    for (const item of calc.items) {
      const cx = toX(item.center);
      if (state.itemMm > 0.5) {
        const ix = toX(item.x0);
        const iw = Math.max(2, toX(item.x1) - ix);
        svg.append(svgEl('rect', {
          x: ix, y: wallTop + 9, width: iw, height: wallH - 18,
          fill: '#fffdf8', stroke: '#3a413c', 'stroke-width': 1.4, rx: 3
        }));
        if (iw >= 28) {
          svg.append(svgEl('text', {
            x: cx, y: wallTop + wallH / 2 + 4, 'text-anchor': 'middle',
            fill: '#3a413c', 'font-size': 11, 'font-weight': 700
          }, `#${item.index}`));
        }
        // Subtle dashed centerline inside item
        svg.append(svgEl('line', {
          x1: cx, y1: wallTop + 12, x2: cx, y2: wallTop + wallH - 12,
          stroke: '#cbc5b8', 'stroke-width': 1, 'stroke-dasharray': '2 3'
        }));
      } else {
        // Pure nail mode: crisp vertical guide line
        svg.append(svgEl('line', {
          x1: cx, y1: wallTop + 10, x2: cx, y2: wallTop + wallH - 10,
          stroke: '#948d7e', 'stroke-width': 1, 'stroke-dasharray': '3 3'
        }));
        svg.append(svgEl('text', {
          x: cx, y: wallTop + 22, 'text-anchor': 'middle',
          fill: '#464d48', 'font-size': 10, 'font-weight': 700
        }, `#${item.index}`));
      }
    }
  } else {
    svg.append(svgEl('text', {
      x: padX + drawW / 2, y: wallTop + wallH / 2 + 4, 'text-anchor': 'middle',
      fill: '#9f2f21', 'font-size': 13, 'font-weight': 700
    }, '—'));
  }

  // Physical steel tape body (muted warm brass-cream, high contrast ticks)
  svg.append(svgEl('rect', {
    x: padX, y: tapeTop, width: drawW, height: tapeH,
    fill: '#f4e8c9', stroke: '#8c7238', 'stroke-width': 1.25, rx: 3
  }));
  // Metallic bottom edge trim
  svg.append(svgEl('rect', {
    x: padX + 0.5, y: tapeTop + tapeH - 4, width: drawW - 1, height: 3.5,
    fill: '#e2cfa1', rx: 1
  }));
  // Origin hook claw graphic
  const hookX = state.origin === 'right' ? padX + drawW : padX;
  svg.append(svgEl('rect', {
    x: state.origin === 'right' ? hookX : hookX - 6, y: tapeTop - 2,
    width: 6, height: tapeH + 4, fill: '#333834', rx: 1
  }));

  // Draw ruler ticks respecting origin direction
  const { majorMm, minorMm } = chooseTickStep(wall, state.unit, drawW);
  const eps = minorMm * 0.001;
  const maxSteps = Math.min(2000, Math.floor((wall + eps) / minorMm));
  let lastMajorTextX = -Infinity;

  for (let i = 0; i <= maxSteps; i++) {
    const distFromOrigin = i * minorMm;
    if (distFromOrigin > wall + eps) break;
    const clamped = Math.min(wall, distFromOrigin);
    const leftPos = state.origin === 'right' ? wall - clamped : clamped;
    const x = toX(leftPos);
    const ratio = distFromOrigin / majorMm;
    const isMajor = Math.abs(ratio - Math.round(ratio)) < 0.02;
    const tickH = isMajor ? 15 : (i % 2 === 0 ? 10 : 6.5);

    svg.append(svgEl('line', {
      x1: x, y1: tapeTop, x2: x, y2: tapeTop + tickH,
      stroke: isMajor ? '#222623' : '#5e5645', 'stroke-width': isMajor ? 1.2 : 0.85
    }));
    // Subtle lower edge tick for easier reading from below
    if (isMajor) {
      svg.append(svgEl('line', {
        x1: x, y1: tapeTop + tapeH - 7, x2: x, y2: tapeTop + tapeH,
        stroke: '#5e5645', 'stroke-width': 0.9
      }));
    }

    if (isMajor && Math.abs(x - lastMajorTextX) >= 34) {
      const atLeftEdge = x - padX < 18;
      const atRightEdge = padX + drawW - x < 18;
      const isOriginMark = clamped < eps;
      // Avoid duplicating the bold outer origin "0" or clipping edge labels
      if (!isOriginMark) {
        const anchor = atLeftEdge ? 'start' : atRightEdge ? 'end' : 'middle';
        const tx = atLeftEdge ? x + 4 : atRightEdge ? x - 4 : x;
        svg.append(svgEl('text', {
          x: tx, y: tapeTop + 30, 'text-anchor': anchor,
          fill: '#2c2922', 'font-size': 10.5, 'font-weight': 700
        }, formatTickLabel(clamped)));
        lastMajorTextX = x;
      }
    }
  }

  // Always annotate the origin & far end gently if room allows
  svg.append(svgEl('text', {
    x: state.origin === 'right' ? padX + drawW + 10 : padX - 10,
    y: tapeTop + tapeH / 2 + 4,
    'text-anchor': state.origin === 'right' ? 'start' : 'end',
    fill: '#222623', 'font-size': 10, 'font-weight': 800
  }, '0'));

  // Draw drilling crosshairs & staggered cumulative labels
  if (calc.valid) {
    for (const plan of labelPlans) {
      const { hole, x, row, valText, idText } = plan;
      const done = checkedSet.has(hole.id);
      const isActive = activeHoleId === hole.id;
      const color = done ? '#2e5d49' : '#b83c2b';
      const labelY = labelsTop + row * rowStep;

      const g = svgEl('g', {
        class: 'tape-marker',
        tabindex: forExport ? null : '0',
        role: forExport ? null : 'button',
        'data-hole-id': hole.id,
        'aria-label': `${idText} ${valText} ${state.unit}`
      });

      // Vertical piercing guide line from wall object through tape to staggered label
      g.append(svgEl('line', {
        x1: x, y1: wallTop + wallH - 4, x2: x, y2: labelY - 12,
        stroke: color, 'stroke-width': isActive ? 2.4 : 1.4,
        opacity: isActive ? 1 : (done ? 0.65 : 0.92)
      }));

      // Active highlight halo
      if (isActive && !forExport) {
        g.append(svgEl('circle', {
          class: 'marker-ring',
          cx: x, cy: tapeTop + 2, r: 9.5,
          fill: 'none', stroke: color, 'stroke-width': 2.2, opacity: 0.4
        }));
      }

      // Crosshair diamond / dot right on the tape top edge
      g.append(svgEl('circle', {
        class: 'marker-ring',
        cx: x, cy: tapeTop + 2, r: isActive ? 5.8 : 4.6,
        fill: done ? '#2e5d49' : '#fffdf8',
        stroke: color, 'stroke-width': 2
      }));
      if (done) {
        g.append(svgEl('circle', { cx: x, cy: tapeTop + 2, r: 1.9, fill: '#fffdf8' }));
      } else {
        g.append(svgEl('circle', { cx: x, cy: tapeTop + 2, r: 1.7, fill: color }));
      }

      // Label pill
      const pillW = Math.max(46, Math.max(valText.length * 6.9, idText.length * 6.4) + 12);
      g.append(svgEl('rect', {
        x: x - pillW / 2, y: labelY - 13, width: pillW, height: 27,
        rx: 5,
        fill: isActive ? (done ? '#2e5d49' : '#b83c2b') : (done ? '#e3eee8' : '#fffdf8'),
        stroke: color, 'stroke-width': isActive ? 1.8 : 1.1
      }));
      g.append(svgEl('text', {
        x, y: labelY - 1, 'text-anchor': 'middle',
        fill: isActive ? '#ffffff' : color,
        'font-size': 10.5, 'font-weight': 700
      }, valText));
      g.append(svgEl('text', {
        x, y: labelY + 10, 'text-anchor': 'middle',
        fill: isActive ? '#f6f4ef' : '#565d58',
        'font-size': 8.8, 'font-weight': 600
      }, idText));

      if (!forExport) {
        const selectHole = () => {
          activeHoleId = activeHoleId === hole.id ? null : hole.id;
          renderAll();
          if (activeHoleId) scrollListToHole(activeHoleId);
        };
        g.onclick = selectHole;
        g.onkeydown = e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            selectHole();
          }
        };
      }

      svg.append(g);
    }
  }

  return svg;
}

function renderTape(calc) {
  const host = el('tapeSvg');
  const next = buildTapeSvg(calc, false);
  host.setAttribute('viewBox', next.getAttribute('viewBox'));
  host.setAttribute('aria-label', `${t('tapeTitle')} — ${formatWithUnit(state.wallMm)}`);
  host.style.width = state.zoom === 1 ? '100%' : `${state.zoom * 100}%`;
  host.replaceChildren(...next.childNodes);

  const doneCount = calc.valid ? state.checked.filter(id => calc.holes.some(h => h.id === id)).length : 0;
  const sideLabel = t('labelOriginNote', { side: state.origin === 'right' ? t('sideRight') : t('sideLeft') });
  el('tapeStatus').textContent = calc.valid
    ? `${sideLabel} · ${doneCount}/${calc.holes.length} ${t('labelDone')}`
    : sideLabel;
}

function renderKpis(calc) {
  if (!calc.valid) {
    el('kpiGap').textContent = '—';
    el('kpiMargins').textContent = '—';
    el('kpiHoles').textContent = '—';
    el('kpiHook').textContent = '—';
    el('kpiHookCell').hidden = state.mountMode !== 'dual';
    return;
  }
  el('kpiGap').textContent = calc.gapMm === null ? '—' : formatWithUnit(calc.gapMm);
  el('kpiMargins').textContent = `${formatNum(calc.leftMm)} / ${formatNum(calc.rightMm)}`;
  el('kpiHoles').textContent = `${calc.holes.length}`;
  el('kpiHookCell').hidden = state.mountMode !== 'dual';
  el('kpiHook').textContent = formatWithUnit(calc.hookSpanMm);
}

function renderChecklist(calc) {
  const body = el('marksBody');
  body.replaceChildren();
  const checkedSet = new Set(state.checked);
  const validIds = new Set(calc.holes.map(h => h.id));
  const activeTickCount = state.checked.filter(id => validIds.has(id)).length;
  el('clearChecksBtn').disabled = activeTickCount === 0;

  if (!calc.valid) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 5;
    td.textContent = '—';
    td.style.textAlign = 'center';
    tr.append(td);
    body.append(tr);
    return;
  }

  for (const h of calc.holes) {
    const done = checkedSet.has(h.id);
    const isActive = activeHoleId === h.id;
    const tr = document.createElement('tr');
    if (done) tr.classList.add('is-done');
    if (isActive) tr.classList.add('is-active');
    tr.dataset.holeId = h.id;

    // Tick cell
    const tdTick = document.createElement('td');
    tdTick.className = 'col-tick';
    const tickBtn = document.createElement('button');
    tickBtn.type = 'button';
    tickBtn.className = 'tick-btn';
    tickBtn.setAttribute('aria-pressed', done ? 'true' : 'false');
    tickBtn.setAttribute('aria-label', `#${h.itemIndex}${h.sub} ${t('labelDone')}`);
    tickBtn.textContent = '✓';
    tickBtn.onclick = e => {
      e.stopPropagation();
      toggleHoleTick(h.id);
    };
    tdTick.append(tickBtn);

    // ID cell
    const tdId = document.createElement('td');
    tdId.className = 'col-id';
    tdId.textContent = `#${h.itemIndex}`;
    if (h.sub) {
      const badge = document.createElement('span');
      badge.className = 'hole-badge';
      badge.textContent = h.sub;
      tdId.append(badge);
    }

    // Cumulative tape mark cell
    const tdPos = document.createElement('td');
    tdPos.className = 'col-pos';
    const span = document.createElement('span');
    span.className = 'mark-value';
    span.textContent = formatWithUnit(h.tapePos);
    tdPos.append(span);

    // Step from previous hole
    const tdDelta = document.createElement('td');
    tdDelta.className = 'col-delta';
    tdDelta.textContent = (h.order === 1 ? '' : '+') + formatNum(h.deltaPrev);

    // Item center cell
    const tdCenter = document.createElement('td');
    tdCenter.className = 'col-center';
    tdCenter.textContent = formatWithUnit(h.centerTape);

    tr.append(tdTick, tdId, tdPos, tdDelta, tdCenter);
    tr.onclick = () => {
      activeHoleId = activeHoleId === h.id ? null : h.id;
      renderAll();
      if (activeHoleId) scrollTapeToHole(activeHoleId);
    };
    body.append(tr);
  }
}

function scrollTapeToHole(holeId) {
  if (!holeId || state.zoom <= 1) return;
  const scroller = el('tapeScroll');
  const marker = el('tapeSvg')?.querySelector(`[data-hole-id="${holeId}"]`);
  if (!scroller || !marker || typeof scroller.scrollTo !== 'function') return;
  const scrollerRect = scroller.getBoundingClientRect();
  const markerRect = marker.getBoundingClientRect();
  const targetLeft = scroller.scrollLeft + (markerRect.left - scrollerRect.left) + (markerRect.width / 2) - (scrollerRect.width / 2);
  scroller.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
}

function scrollListToHole(holeId) {
  if (!holeId) return;
  const row = el('marksBody')?.querySelector(`tr[data-hole-id="${holeId}"]`);
  if (row && typeof row.scrollIntoView === 'function') {
    row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

function renderWarnings(calc) {
  const box = el('calcWarning');
  if (!calc.warnings || calc.warnings.length === 0) {
    box.hidden = true;
    box.textContent = '';
    return;
  }
  box.hidden = false;
  box.textContent = calc.warnings.map(w => t(w.key, w.vars)).join(' ');
}

function syncSegmented(groupId, dataAttr, currentVal) {
  const buttons = el(groupId).querySelectorAll('button');
  for (const btn of buttons) {
    const active = String(btn.dataset[dataAttr]) === String(currentVal);
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
}

function syncInputsFromState() {
  const active = document.activeElement;
  const setVal = (id, str) => {
    const node = el(id);
    if (node && node !== active) node.value = str;
  };
  const singleCustom = state.count === 1 && state.marginMode === 'custom';
  const displayRightMm = singleCustom
    ? Math.max(0, state.wallMm - state.leftMm - state.itemMm)
    : state.rightMm;
  const maxUnitVal = state.unit === 'mm' ? '100000' : state.unit === 'in' ? '4000' : '10000';

  for (const id of ['wallWidth', 'itemWidth', 'leftMargin', 'rightMargin', 'hookSpan']) {
    const node = el(id);
    if (node) node.max = maxUnitVal;
  }

  setVal('wallWidth', formatInputVal(state.wallMm));
  setVal('itemCount', String(state.count));
  setVal('itemWidth', formatInputVal(state.itemMm));
  setVal('leftMargin', formatInputVal(state.leftMm));
  const rightInput = el('rightMargin');
  if (rightInput) {
    rightInput.readOnly = singleCustom;
    if (singleCustom || rightInput !== active) rightInput.value = formatInputVal(displayRightMm);
    rightInput.closest?.('.stepper')?.classList.toggle('is-readonly', singleCustom);
  }
  el('rightDec').disabled = singleCustom;
  el('rightInc').disabled = singleCustom;
  setVal('hookSpan', formatInputVal(state.hookSpanMm));

  for (const id of ['wallUnit', 'itemUnit', 'leftUnit', 'rightUnit', 'hookUnit']) {
    el(id).textContent = state.unit;
  }
  el('customMarginsRow').hidden = state.marginMode !== 'custom';
  el('hookSpanRow').hidden = state.mountMode !== 'dual';
  el('precisionSelect').value = state.precision;

  syncSegmented('unitGroup', 'unit', state.unit);
  syncSegmented('marginGroup', 'margin', state.marginMode);
  syncSegmented('mountGroup', 'mount', state.mountMode);
  syncSegmented('originGroup', 'origin', state.origin);
  syncSegmented('zoomGroup', 'zoom', state.zoom);
}

function renderAll() {
  const calc = calculateLayout(state);
  lastCalc = calc;
  renderWarnings(calc);
  renderTape(calc);
  renderKpis(calc);
  renderChecklist(calc);
  el('exportSvgBtn').disabled = !calc.valid;
}

function openToast() {
  const node = el('toast');
  node.hidden = false;
  if (typeof node.showPopover === 'function') {
    try { node.showPopover(); } catch {}
  }
}

function closeToast() {
  const node = el('toast');
  if (typeof node.hidePopover === 'function') {
    try { node.hidePopover(); } catch {}
  }
  node.hidden = true;
}

// Toast with optional Undo (does not shift layout; Top Layer via popover="manual")
function showToast(message, undoState = null) {
  clearTimeout(toastTimer);
  el('toastText').textContent = message;
  undoSnapshot = undoState;
  el('toastUndo').hidden = !undoState;
  openToast();
  toastTimer = setTimeout(() => {
    closeToast();
    undoSnapshot = null;
  }, undoState ? 3600 : 1800);
}

el('toastUndo').onclick = () => {
  if (!undoSnapshot) return;
  state = sanitizeState(undoSnapshot);
  undoSnapshot = null;
  closeToast();
  clearTimeout(toastTimer);
  saveState();
  syncInputsFromState();
  renderAll();
};

function syncSingleCustomRight(s) {
  if (s.count === 1 && s.marginMode === 'custom') {
    s.rightMm = Math.max(0, Math.round((s.wallMm - s.leftMm - s.itemMm) * 100) / 100);
  }
}

function mutateGeometry(updater, explicitPrev = null) {
  const prev = explicitPrev || { ...state, checked: [...state.checked] };
  const hadTicks = prev.checked.length > 0;
  updater(state);
  syncSingleCustomRight(state);
  state = sanitizeState(state);
  if (hadTicks) {
    state.checked = [];
    showToast(t('toastTicksReset'), prev);
  }
  clearLocationHash();
  saveState();
  syncInputsFromState();
  renderAll();
}

function toggleHoleTick(holeId) {
  const set = new Set(state.checked);
  if (set.has(holeId)) set.delete(holeId);
  else set.add(holeId);
  state.checked = [...set];
  clearLocationHash();
  saveState();
  renderAll();
}

// Clipboard helper
async function copyText(text, okKey) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      showToast(t(okKey));
      return;
    }
  } catch { /* fallback below */ }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.append(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch {}
  ta.remove();
  showToast(t(ok ? okKey : 'toastCopyFailed'));
}

function buildShareUrl() {
  const base = location.protocol === 'file:'
    ? 'https://peterkuo.github.io/equal-tape/'
    : `${location.origin}${location.pathname}`;
  const params = new URLSearchParams();
  params.set('u', state.unit);
  params.set('w', formatInputVal(state.wallMm));
  params.set('n', String(state.count));
  params.set('iw', formatInputVal(state.itemMm));
  params.set('m', state.marginMode);
  if (state.marginMode === 'custom') {
    params.set('l', formatInputVal(state.leftMm));
    params.set('r', formatInputVal(state.rightMm));
  }
  params.set('k', state.mountMode);
  if (state.mountMode === 'dual') params.set('d', formatInputVal(state.hookSpanMm));
  params.set('o', state.origin);
  return `${base}#${params.toString()}`;
}

function buildChecklistText() {
  const calc = lastCalc || calculateLayout(state);
  const lines = [
    `${t('appTitle')} (${t('labelWall')} ${formatWithUnit(state.wallMm)} · ${state.count} ${t('unitPcs')} · ${t('itemWidth')} ${formatWithUnit(state.itemMm)})`,
    t('labelOriginNote', { side: state.origin === 'right' ? t('sideRight') : t('sideLeft') })
  ];
  if (!calc.valid) {
    lines.push(...calc.warnings.map(w => t(w.key, w.vars)));
    return lines.join('\n');
  }
  if (calc.gapMm !== null) {
    lines.push(`${t('kpiGap')}: ${formatWithUnit(calc.gapMm)} | ${t('kpiMargins')}: ${formatNum(calc.leftMm)} / ${formatNum(calc.rightMm)} ${state.unit}`);
  }
  lines.push('---');
  for (const h of calc.holes) {
    const id = `#${h.itemIndex}${h.sub}`;
    const tick = state.checked.includes(h.id) ? '[x]' : '[ ]';
    lines.push(`${tick} ${id.padEnd(4)}  ${formatWithUnit(h.tapePos)}  (Δ ${h.order === 1 ? '' : '+'}${formatNum(h.deltaPrev)})`);
  }
  return lines.join('\n');
}

// Stepper size adapts sensibly to the active unit
function stepMm(kind) {
  if (kind === 'count') return 1;
  if (state.unit === 'mm') return kind === 'wall' ? 50 : 10;
  if (state.unit === 'in') return kind === 'wall' ? 25.4 : 12.7; // 1 in / 0.5 in
  return kind === 'wall' ? 50 : 10; // 5 cm / 1 cm
}

function wireStepper(inputId, decId, incId, prop, kind, minMm, maxMm) {
  const input = el(inputId);
  let editSnapshot = null;

  const parseTarget = () => {
    const raw = input.value.trim();
    if (raw === '') return null;
    const v = Number(raw);
    if (!Number.isFinite(v)) return null;
    if (kind === 'count') {
      const next = Math.round(v);
      return next >= 1 && next <= 24 ? next : null;
    }
    const mm = v * UNIT_MM[state.unit];
    return mm >= minMm && mm <= maxMm ? mm : null;
  };

  input.onfocus = () => {
    editSnapshot = null;
  };

  input.oninput = () => {
    if (input.readOnly) return;
    const nextVal = parseTarget();
    if (nextVal === null || Math.abs(nextVal - state[prop]) < 1e-9) return;
    if (!editSnapshot) editSnapshot = { ...state, checked: [...state.checked] };
    mutateGeometry(s => { s[prop] = nextVal; }, editSnapshot);
  };

  input.onchange = () => {
    if (input.readOnly) return;
    const raw = input.value.trim();
    const v = Number(raw);
    if (raw !== '' && Number.isFinite(v)) {
      const clamped = kind === 'count'
        ? Math.round(clampNum(v, 1, 24, state[prop]))
        : clampNum(v * UNIT_MM[state.unit], minMm, maxMm, state[prop]);
      if (Math.abs(clamped - state[prop]) > 1e-9) {
        mutateGeometry(s => { s[prop] = clamped; }, editSnapshot);
      } else {
        syncInputsFromState();
      }
    } else {
      syncInputsFromState();
    }
    editSnapshot = null;
  };

  input.onblur = () => {
    editSnapshot = null;
    syncInputsFromState();
  };

  el(decId).onclick = () => {
    if (input.readOnly) return;
    mutateGeometry(s => {
      const delta = stepMm(kind);
      s[prop] = kind === 'count'
        ? Math.max(1, s[prop] - delta)
        : Math.max(minMm, Math.round((s[prop] - delta) * 1000) / 1000);
    });
  };
  el(incId).onclick = () => {
    if (input.readOnly) return;
    mutateGeometry(s => {
      const delta = stepMm(kind);
      s[prop] = kind === 'count'
        ? Math.min(24, s[prop] + delta)
        : Math.min(maxMm, Math.round((s[prop] + delta) * 1000) / 1000);
    });
  };
}

wireStepper('wallWidth', 'wallDec', 'wallInc', 'wallMm', 'wall', 1, 100000);
wireStepper('itemCount', 'countDec', 'countInc', 'count', 'count', 1, 24);
wireStepper('itemWidth', 'itemDec', 'itemInc', 'itemMm', 'item', 0, 100000);
wireStepper('leftMargin', 'leftDec', 'leftInc', 'leftMm', 'margin', 0, 100000);
wireStepper('rightMargin', 'rightDec', 'rightInc', 'rightMm', 'margin', 0, 100000);
wireStepper('hookSpan', 'hookDec', 'hookInc', 'hookSpanMm', 'hook', 0, 100000);

// Segmented controls (explicit ID bindings for clarity and static verification)
const SEGMENTED_BINDINGS = [
  ['unitCm', 'unit', 'cm'], ['unitMm', 'unit', 'mm'], ['unitIn', 'unit', 'in'],
  ['marginEqual', 'margin', 'equal'], ['marginHalf', 'margin', 'half'], ['marginCustom', 'margin', 'custom'],
  ['mountSingle', 'mount', 'single'], ['mountDual', 'mount', 'dual'],
  ['originLeft', 'origin', 'left'], ['originRight', 'origin', 'right'],
  ['zoomFit', 'zoom', 1], ['zoom2x', 'zoom', 2], ['zoom3x', 'zoom', 3]
];

for (const [id, kind, val] of SEGMENTED_BINDINGS) {
  el(id).onclick = () => {
    if (kind === 'unit') {
      state.unit = val;
      saveState();
      syncInputsFromState();
      renderAll();
    } else if (kind === 'margin') {
      mutateGeometry(s => {
        if (val === 'custom' && s.marginMode !== 'custom') {
          const currentCalc = calculateLayout(s);
          if (currentCalc.valid) {
            s.leftMm = Math.max(0, Math.round(currentCalc.leftMm * 100) / 100);
            s.rightMm = Math.max(0, Math.round(currentCalc.rightMm * 100) / 100);
          }
        }
        s.marginMode = val;
      });
    } else if (kind === 'mount') {
      mutateGeometry(s => {
        if (val === 'dual' && s.hookSpanMm <= 0 && s.itemMm > 0) {
          s.hookSpanMm = Math.round(s.itemMm * 0.6 * 10) / 10;
        }
        s.mountMode = val;
      });
    } else if (kind === 'origin') {
      if (val === state.origin) return;
      mutateGeometry(s => { s.origin = val; });
    } else if (kind === 'zoom') {
      state.zoom = Number(val);
      saveState();
      syncInputsFromState();
      renderTape(lastCalc || calculateLayout(state));
    }
  };
}

// Primary actions
el('shareBtn').onclick = async () => {
  const url = buildShareUrl();
  if (navigator.share) {
    try {
      await navigator.share({ title: t('appTitle'), url });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  await copyText(url, 'toastCopiedLink');
};

el('copyListBtn').onclick = () => copyText(buildChecklistText(), 'toastCopiedList');

el('exportSvgBtn').onclick = () => {
  const calc = lastCalc || calculateLayout(state);
  if (!calc.valid) return;
  const svg = buildTapeSvg(calc, true);
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(svg);
  const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.download = `equal-tape-${formatInputVal(state.wallMm)}${state.unit}-${state.count}pcs.svg`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  showToast(t('toastExportedSvg'));
};

el('clearChecksBtn').onclick = () => {
  if (!state.checked.length) return;
  const prev = { ...state, checked: [...state.checked] };
  state.checked = [];
  saveState();
  renderAll();
  showToast(t('toastClearedTicks'), prev);
};

// Help & Preferences
el('help').onclick = () => dialog.showModal();
el('precisionSelect').onchange = () => {
  state.precision = el('precisionSelect').value === 'fine' ? 'fine' : 'standard';
  saveState();
  renderAll();
};

function resetAllDefaults() {
  const prev = { ...state, checked: [...state.checked] };
  state = { ...DEFAULT_STATE, checked: [] };
  activeHoleId = null;
  saveState();
  if (location.protocol !== 'file:' && location.hash) {
    history.replaceState(null, '', location.pathname + location.search);
  }
  el('errorBanner').hidden = true;
  syncInputsFromState();
  renderAll();
  showToast(t('toastReset'), prev);
}

el('resetBtn').onclick = () => {
  resetAllDefaults();
  if (dialog.open) dialog.close();
};
el('errorReset').onclick = resetAllDefaults;

// Keyboard shortcuts (? to open Help, Esc closes dialog via native behavior)
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
  const tag = event.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (event.key === '?' && !dialog.open) {
    event.preventDefault();
    dialog.showModal();
  }
});

// Global error escape hatch
window.addEventListener('error', () => {
  el('errorBanner').hidden = false;
});
window.addEventListener('unhandledrejection', () => {
  el('errorBanner').hidden = false;
});

// Boot
loadState();
applyHashParams();
translate();
