import fs from 'node:fs';
import path from 'node:path';

function loadFontBase64(relativeFontPath: string): string {
  const candidates = [
    path.resolve(process.cwd(), 'node_modules', relativeFontPath),
    path.resolve('/node_modules', relativeFontPath),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return fs.readFileSync(candidate).toString('base64');
    }
  }

  throw new Error(`PDF Template: Font file missing at startup: ${relativeFontPath}`);
}

function loadKatexEmbeddedCss(): string {
  const cssCandidates = [
    path.resolve(process.cwd(), 'node_modules/katex/dist/katex.min.css'),
    path.resolve('/node_modules/katex/dist/katex.min.css'),
  ];

  let rawCss: string | null = null;
  for (const candidate of cssCandidates) {
    if (fs.existsSync(candidate)) {
      rawCss = fs.readFileSync(candidate, 'utf8');
      break;
    }
  }

  if (!rawCss) {
    throw new Error('PDF Template: KaTeX CSS missing at startup: node_modules/katex/dist/katex.min.css');
  }

  // Replace each font URL with its embedded base64 data URI and strip non-woff2 fallbacks
  const fontRegex = /url\(fonts\/(KaTeX_[a-zA-Z0-9_-]+\.woff2)\)[^;}]*/g;
  return rawCss.replace(fontRegex, (_match, filename) => {
    const b64 = loadFontBase64(`katex/dist/fonts/${filename}`);
    return `url(data:font/woff2;base64,${b64}) format("woff2")`;
  });
}

// Embed Noto Sans Bengali, Noto Sans (Latin), and KaTeX CSS at module startup
const bengali400 = loadFontBase64('@fontsource/noto-sans-bengali/files/noto-sans-bengali-bengali-400-normal.woff2');
const bengali700 = loadFontBase64('@fontsource/noto-sans-bengali/files/noto-sans-bengali-bengali-700-normal.woff2');
const latin400 = loadFontBase64('@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff2');
const latin700 = loadFontBase64('@fontsource/noto-sans/files/noto-sans-latin-700-normal.woff2');
const katexEmbeddedCss = loadKatexEmbeddedCss();

const ICONS: Record<string, string> = {
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" x2="12" y1="9" y2="13"/><line x1="12" x2="12.01" y1="17" y2="17"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  lightbulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  formula: '<path d="M4 4h16v2H6.5l6.5 6-6.5 6H20v2H4v-2l6.5-6L4 6z"/>',
  atom: '<circle cx="12" cy="12" r="1"/><path d="M20.2 20.2c2.04-2.03.02-7.36-4.5-11.9-4.54-4.52-9.87-6.54-11.9-4.5-2.04 2.03-.02 7.36 4.5 11.9 4.54 4.52 9.87 6.54 11.9 4.5Z"/><path d="M15.7 20.2c4.54-4.54 6.54-9.87 4.5-11.9-2.03-2.04-7.36-.02-11.9 4.5-4.52 4.54-6.54 9.87-4.5 11.9 2.03 2.04 7.36.02 11.9-4.5Z"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"/><path d="M6 2v20"/>',
  calculator: '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  arrow: '<line x1="5" x2="19" y1="12" y2="12"/><polyline points="12 5 19 12 12 19"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="2"/>',
  flask: '<path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/>',
  magnet: '<path d="m6 15-4-4 6.75-6.77a7.79 7.79 0 0 1 11 11L13 22l-4-4 6.36-6.36a3.26 3.26 0 0 0-4.6-4.6L4.4 13.4"/><path d="m5 8 4 4"/><path d="m12 15 4 4"/>',
  battery: '<rect width="16" height="10" x="2" y="7" rx="2" ry="2"/><line x1="22" x2="22" y1="11" y2="13"/>',
  globe: '<circle cx="12" cy="12" r="10"/><line x1="2" x2="22" y1="12" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
  list: '<line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/>',
};

function replaceIcons(html: string): string {
  return html.replace(/<i\s+[^>]*data-icon=["']([^"']+)["'][^>]*>(?:<\/i>)?/gi, (_match, iconName) => {
    const key = String(iconName).toLowerCase().trim();
    const inner = ICONS[key];
    if (!inner) return '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="inline-icon" style="display:inline-block;vertical-align:-0.15em;margin-right:0.25em;">${inner}</svg>`;
  });
}

function escapeHtml(str: string): string {
  return str.replace(/[&<>"']/g, (m) => {
    switch (m) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      case "'": return '&#39;';
      default: return m;
    }
  });
}
function trimTrailingEmptyElements(html: string): string {
  let cleaned = html.trim();
  const trailingEmptyRegex = /(?:<p[^>]*>\s*(?:&nbsp;|<br\s*\/?>\s*)*<\/p>|<div[^>]*class=["'][^"']*page-break[^"']*["'][^>]*>\s*<\/div>|<div[^>]*>\s*(?:&nbsp;|<br\s*\/?>\s*)*<\/div>|<hr[^>]*>|<br\s*\/?>)\s*$/i;
  while (trailingEmptyRegex.test(cleaned)) {
    cleaned = cleaned.replace(trailingEmptyRegex, '').trim();
  }
  return cleaned;
}

export function renderPdfTemplate(bodyHtml: string, title: string = 'Document'): string {
  const trimmed = trimTrailingEmptyElements(bodyHtml);
  const processedBody = replaceIcons(trimmed);
  const docTitle = escapeHtml(title);

  return `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="utf-8">
  <title>${docTitle}</title>
  <style>
    /* KaTeX embedded styling and base64 fonts */
    ${katexEmbeddedCss}

    @font-face {
      font-family: 'Noto Sans Bengali';
      font-style: normal;
      font-weight: 400;
      font-display: swap;
      src: url(data:font/woff2;base64,${bengali400}) format('woff2');
    }

    @font-face {
      font-family: 'Noto Sans Bengali';
      font-style: normal;
      font-weight: 700;
      font-display: swap;
      src: url(data:font/woff2;base64,${bengali700}) format('woff2');
    }

    @font-face {
      font-family: 'Noto Sans';
      font-style: normal;
      font-weight: 400;
      font-display: swap;
      src: url(data:font/woff2;base64,${latin400}) format('woff2');
    }

    @font-face {
      font-family: 'Noto Sans';
      font-style: normal;
      font-weight: 700;
      font-display: swap;
      src: url(data:font/woff2;base64,${latin700}) format('woff2');
    }

    @page {
      size: A4;
      margin: 16mm 14mm 18mm 14mm;
      @bottom-center {
        content: counter(page) " / " counter(pages);
        font-family: 'Noto Sans', sans-serif;
        font-size: 8pt;
        font-weight: 600;
        color: #64748b;
      }
    }

    * {
      box-sizing: border-box;
    }

    body, .doc {
      margin: 0;
      padding: 0;
      font-family: 'Noto Sans Bengali', 'Noto Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 10pt;
      line-height: 1.55;
      color: #0f172a;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    h1, h2, h3, h4, h5, h6 {
      break-after: avoid;
      page-break-after: avoid;
      color: #0f172a;
      margin-top: 0;
      font-weight: 700;
    }

    h1 {
      font-size: 19pt;
      margin-bottom: 6pt;
      line-height: 1.25;
      letter-spacing: -0.01em;
    }

    h2 {
      font-size: 13.5pt;
      margin-top: 14pt;
      margin-bottom: 6pt;
      border-left: 3.5pt solid #2563eb;
      padding-left: 7pt;
      border-bottom: 1px solid #f1f5f9;
      padding-bottom: 3pt;
      color: #1e293b;
    }

    h3 {
      font-size: 11.5pt;
      font-weight: 600;
      margin-top: 10pt;
      margin-bottom: 4pt;
      color: #334155;
    }

    p {
      margin: 0 0 6pt 0;
      orphans: 3;
      widows: 3;
    }

    .lead {
      font-size: 11pt;
      color: #334155;
      line-height: 1.5;
      margin-bottom: 8pt;
    }

    .cover {
      margin-bottom: 14pt;
      padding: 12pt 14pt;
      background: #f8fafc;
      border: 1.2pt solid #e2e8f0;
      border-left: 4.5pt solid #2563eb;
      border-radius: 6pt;
      break-inside: avoid;
    }

    .cover h1 {
      margin-bottom: 2pt;
      color: #0f172a;
    }

    .cover .subtitle {
      font-size: 10.5pt;
      color: #475569;
      font-weight: 500;
      margin-top: 2pt;
    }

    .card {
      background: #ffffff;
      border: 1.2pt solid #e2e8f0;
      border-radius: 6pt;
      padding: 8pt 10pt;
      margin: 6pt 0;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .card h3 {
      margin-top: 0;
      margin-bottom: 4pt;
      color: #1e293b;
      border-bottom: 1px solid #f1f5f9;
      padding-bottom: 2pt;
    }

    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8pt;
      margin: 6pt 0;
    }

    .grid-3 {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 8pt;
      margin: 6pt 0;
    }

    .callout {
      border-radius: 4pt;
      padding: 7pt 10pt;
      margin: 6pt 0;
      break-inside: avoid;
      page-break-inside: avoid;
      border-left-width: 3.5pt;
      border-left-style: solid;
      font-size: 9.5pt;
      line-height: 1.5;
    }

    .callout--info {
      border-left-color: #2563eb;
      background: #eff6ff;
      color: #1e3a8a;
      border-top: 1px solid #dbeafe;
      border-right: 1px solid #dbeafe;
      border-bottom: 1px solid #dbeafe;
    }

    .callout--tip {
      border-left-color: #059669;
      background: #ecfdf5;
      color: #064e3b;
      border-top: 1px solid #a7f3d0;
      border-right: 1px solid #a7f3d0;
      border-bottom: 1px solid #a7f3d0;
    }

    .callout--warn {
      border-left-color: #d97706;
      background: #fffbeb;
      color: #78350f;
      border-top: 1px solid #fde68a;
      border-right: 1px solid #fde68a;
      border-bottom: 1px solid #fde68a;
    }

    .callout--note {
      border-left-color: #7c3aed;
      background: #f5f3ff;
      color: #4c1d95;
      border-top: 1px solid #ddd6fe;
      border-right: 1px solid #ddd6fe;
      border-bottom: 1px solid #ddd6fe;
    }

    .formula {
      text-align: center;
      font-family: 'Noto Sans', 'Courier New', monospace;
      font-size: 11pt;
      font-weight: 600;
      border: 1.2pt solid #cbd5e1;
      border-left: 3.5pt solid #4f46e5;
      background: #f8fafc;
      padding: 7pt 10pt;
      border-radius: 5pt;
      margin: 6pt 0;
      break-inside: avoid;
      page-break-inside: avoid;
      color: #0f172a;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin: 8pt 0;
      font-size: 9.5pt;
    }

    thead {
      display: table-header-group;
    }

    tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    th {
      background: #f1f5f9;
      font-weight: 700;
      text-align: left;
      padding: 5pt 8pt;
      border: 1.2pt solid #cbd5e1;
      color: #0f172a;
    }

    td {
      padding: 5pt 8pt;
      border: 1px solid #e2e8f0;
      color: #334155;
    }

    tbody tr:nth-child(even) {
      background: #f8fafc;
    }

    tbody tr:nth-child(odd) {
      background: #ffffff;
    }

    .steps {
      counter-reset: step-counter;
      list-style: none;
      padding-left: 0;
      margin: 6pt 0;
    }

    .steps li {
      position: relative;
      padding-left: 22pt;
      margin-bottom: 6pt;
      counter-increment: step-counter;
    }

    .steps li::before {
      content: counter(step-counter);
      position: absolute;
      left: 0;
      top: 0;
      width: 15pt;
      height: 15pt;
      background: #2563eb;
      color: #ffffff;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 8.5pt;
      font-weight: 700;
    }

    .badge {
      display: inline-block;
      padding: 1.5pt 5.5pt;
      font-size: 7.5pt;
      font-weight: 700;
      border-radius: 9999px;
      background: #e0e7ff;
      color: #3730a3;
      border: 1px solid #c7d2fe;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .badge--blue {
      background: #dbeafe;
      color: #1e40af;
      border-color: #bfdbfe;
    }

    .badge--green {
      background: #d1fae5;
      color: #065f46;
      border-color: #a7f3d0;
    }

    .badge--amber {
      background: #fef3c7;
      color: #92400e;
      border-color: #fde68a;
    }

    .badge--rose {
      background: #ffe4e6;
      color: #9f1239;
      border-color: #fecdd3;
    }

    .divider {
      border: 0;
      height: 1.2px;
      background: #e2e8f0;
      margin: 10pt 0;
    }

    .muted {
      color: #64748b;
      font-size: 9pt;
    }

    .page-break {
      page-break-after: always;
      break-after: page;
    }

    i[data-icon], .inline-icon {
      display: inline-flex;
      vertical-align: -0.15em;
      width: 1em;
      height: 1em;
      margin-right: 0.25em;
    }

    /* Prevent trailing elements from spilling onto an accidental empty page */
    body.doc > *:last-child {
      margin-bottom: 0 !important;
    }
  </style>
</head>
<body class="doc">
  ${processedBody}
</body>
</html>`;
}
