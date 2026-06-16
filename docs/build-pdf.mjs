import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import MarkdownIt from 'markdown-it';
import puppeteer from 'puppeteer';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SRC = join(__dirname, 'GDD.md');
const OUT_HTML = join(__dirname, 'GDD.html');
const OUT_PDF = join(__dirname, 'GDD.pdf');
const MERMAID = join(__dirname, '..', 'node_modules', 'mermaid', 'dist', 'mermaid.min.js');

const raw = readFileSync(SRC, 'utf8');

// Extract the leading title + intro before the first "---" so we can build a cover page.
const md = new MarkdownIt({ html: true, linkify: true, typographer: true });

// Render fenced mermaid blocks into <pre class="mermaid"> for client-side rendering.
const defaultFence = md.renderer.rules.fence.bind(md.renderer.rules);
md.renderer.rules.fence = (tokens, idx, options, env, self) => {
  const token = tokens[idx];
  if (token.info.trim() === 'mermaid') {
    return `<div class="mermaid-wrap"><pre class="mermaid">${token.content}</pre></div>`;
  }
  return defaultFence(tokens, idx, options, env, self);
};

const bodyHtml = md.render(raw);
const mermaidSrc = readFileSync(MERMAID, 'utf8');

const css = `
:root{
  --ink:#1c1a26;
  --muted:#5d5870;
  --line:#e3def0;
  --bg:#ffffff;
  --arcane:#7c3aed;
  --arcane-soft:#f3effd;
  --fire:#e0532f;
  --water:#2477b8;
  --gold:#b8893a;
  --near-black:#15121f;
}
*{box-sizing:border-box;}
html,body{margin:0;padding:0;}
body{
  font-family:"Iowan Old Style","Palatino Linotype",Palatino,Georgia,"Times New Roman",serif;
  color:var(--ink);
  font-size:10.5pt;
  line-height:1.6;
  background:var(--bg);
  -webkit-print-color-adjust:exact;
  print-color-adjust:exact;
}
.page{padding:0 14mm;}

/* ---------- Cover ---------- */
.cover{
  position:relative;
  height:262mm;
  width:100%;
  margin:0;
  padding:26mm 20mm;
  border-radius:14px;
  color:#efe9ff;
  background:
    radial-gradient(1200px 600px at 18% 12%, rgba(124,58,237,.45), transparent 60%),
    radial-gradient(900px 500px at 88% 85%, rgba(36,119,184,.40), transparent 60%),
    radial-gradient(700px 500px at 80% 10%, rgba(224,83,47,.30), transparent 55%),
    linear-gradient(160deg,#15121f 0%, #1b1530 55%, #120f1c 100%);
  display:flex;
  flex-direction:column;
  page-break-after:always;
  overflow:hidden;
}
.cover::before{
  content:"";
  position:absolute;
  top:50%;left:50%;
  width:520px;height:520px;
  transform:translate(-50%,-50%);
  border-radius:50%;
  border:1px solid rgba(184,137,58,.35);
  box-shadow:0 0 0 18px rgba(124,58,237,.06), inset 0 0 80px rgba(124,58,237,.18);
  opacity:.55;
}
.cover::after{
  content:"";
  position:absolute;
  top:50%;left:50%;
  width:320px;height:320px;
  transform:translate(-50%,-50%);
  border-radius:50%;
  border:1px solid rgba(184,137,58,.25);
  opacity:.5;
}
.cover .eyebrow{
  font-family:"SF Mono",ui-monospace,Menlo,monospace;
  letter-spacing:.42em;
  text-transform:uppercase;
  font-size:9pt;
  color:#c9b6ff;
  margin-bottom:auto;
  position:relative;z-index:2;
}
.cover h1{
  font-size:46pt;
  line-height:1.04;
  margin:0 0 10px;
  font-weight:700;
  letter-spacing:.5px;
  color:#ffdcab;
  position:relative;z-index:2;
}
.cover .tagline{
  font-size:13pt;
  font-style:italic;
  color:#d8cdf2;
  max-width:150mm;
  margin:0 0 26px;
  position:relative;z-index:2;
}
.cover .pitch{
  padding:10px 0;
  font-size:11pt;
  color:#efe9ff;
  max-width:150mm;
  position:relative;z-index:2;
}
.cover .meta{
  margin-top:26px;
  display:grid;
  grid-template-columns:repeat(2,1fr);
  gap:10px 40px;
  max-width:160mm;
  position:relative;z-index:2;
}
.cover .meta .item{border-top:1px solid rgba(255,255,255,.16);padding-top:8px;}
.cover .meta .k{
  font-family:"SF Mono",ui-monospace,Menlo,monospace;
  font-size:7.5pt;letter-spacing:.18em;text-transform:uppercase;color:#9d8fc7;
}
.cover .meta .v{font-size:10.5pt;color:#f4efff;margin-top:2px;}
.cover .footer{
  margin-top:auto;
  display:flex;justify-content:space-between;align-items:flex-end;
  font-family:"SF Mono",ui-monospace,Menlo,monospace;
  font-size:8pt;letter-spacing:.18em;color:#8f82b8;
  position:relative;z-index:2;
}

/* ---------- Typography ---------- */
.content h1{
  font-size:21pt;
  margin:0 0 6px;
  color:var(--near-black);
  letter-spacing:.3px;
}
.content h2{
  font-size:15.5pt;
  margin:26px 0 10px;
  padding-bottom:6px;
  color:var(--near-black);
  border-bottom:2px solid var(--line);
  page-break-after:avoid;
}
.content h2::before{
  content:"";
  display:inline-block;
  width:9px;height:9px;
  margin-right:9px;
  border-radius:2px;
  transform:rotate(45deg) translateY(-1px);
  background:linear-gradient(135deg,var(--arcane),var(--water));
}
.content h3{
  font-size:11.5pt;
  margin:18px 0 6px;
  color:var(--arcane);
  page-break-after:avoid;
}
.content p{margin:0 0 9px;}
.content a{color:var(--water);text-decoration:none;}
.content strong{color:var(--near-black);}
.content code{
  font-family:"SF Mono",ui-monospace,Menlo,monospace;
  font-size:8.6pt;
  background:var(--arcane-soft);
  color:#5b21b6;
  padding:1px 5px;
  border-radius:4px;
}
.content pre{
  background:#1b1530;
  color:#e7e1ff;
  border-radius:8px;
  padding:14px 16px;
  overflow:auto;
  font-size:8.4pt;
  line-height:1.5;
  page-break-inside:avoid;
}
.content pre code{background:none;color:inherit;padding:0;font-size:8.4pt;}

/* Blockquotes as design "notes" */
.content blockquote{
  margin:12px 0;
  padding:10px 16px;
  background:linear-gradient(90deg,var(--arcane-soft),#fbfaff);
  border-left:4px solid var(--arcane);
  border-radius:0 8px 8px 0;
  color:#3b3550;
  font-size:9.8pt;
  page-break-inside:avoid;
}
.content blockquote p{margin:0;}
.content blockquote p + p{margin-top:6px;}

/* Tables */
.content table{
  border-collapse:collapse;
  width:100%;
  margin:12px 0 16px;
  font-size:9pt;
  page-break-inside:avoid;
  box-shadow:0 1px 0 var(--line);
}
.content thead th{
  background:linear-gradient(135deg,#2a2140,#1b1530);
  color:#efe9ff;
  text-align:left;
  padding:7px 10px;
  font-size:8.4pt;
  letter-spacing:.04em;
  font-weight:600;
}
.content thead th strong,
.content thead th em,
.content thead th code{color:#efe9ff;background:none;}
.content tbody td{
  padding:6px 10px;
  border-bottom:1px solid var(--line);
  vertical-align:top;
}
.content tbody tr:nth-child(even){background:#faf8ff;}
.content tbody tr:last-child td{border-bottom:1px solid var(--arcane);}

/* The leading key/value spec table (first table, 2 cols, empty header) */
.content table.spec thead{display:none;}
.content table.spec td:first-child{
  width:34%;
  color:var(--muted);
  font-variant:small-caps;
  letter-spacing:.03em;
}

ul,ol{margin:0 0 10px;padding-left:20px;}
li{margin:2px 0;}
hr{border:none;border-top:1px solid var(--line);margin:22px 0;}

/* Mermaid */
.mermaid-wrap{
  margin:14px 0 18px;
  padding:16px;
  background:#faf8ff;
  border:1px solid var(--line);
  border-radius:10px;
  text-align:center;
  page-break-inside:avoid;
}
.mermaid-wrap pre.mermaid,
pre.mermaid{
  background:none !important;
  color:inherit !important;
  padding:0 !important;
  margin:0;
  overflow:visible;
  display:block;
}
.mermaid svg{
  height:158mm;
  width:auto;
  max-width:100%;
}

.content > em:last-child{display:block;color:var(--muted);font-size:9pt;}
`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Arcane Duel — Game Design Document</title>
<style>${css}</style>
</head>
<body>
<section class="cover">
  <div class="eyebrow">Game Design Document &nbsp;·&nbsp; v1.0</div>
  <h1>Arcane&nbsp;Duel</h1>
  <div class="tagline">A fast, decision-dense duel of archmages — deckbuilding fused with collectible-card-game board combat.</div>
  <div class="pitch">"A 12-minute deckbuilding duel where every card you buy reshapes the deck you'll draw next turn, and Fire and Water pull you toward opposite playstyles."</div>
  <div class="meta">
    <div class="item"><div class="k">Genre</div><div class="v">Tactical card game · deckbuilder × CCG</div></div>
    <div class="item"><div class="k">Status</div><div class="v">Playable vertical slice</div></div>
    <div class="item"><div class="k">Platform</div><div class="v">PC (Win / macOS / Linux) · browser proto</div></div>
    <div class="item"><div class="k">Players</div><div class="v">1 vs AI · 10–15 min sessions</div></div>
    <div class="item"><div class="k">Engine (proto)</div><div class="v">TypeScript + React / Vite</div></div>
    <div class="item"><div class="k">Last updated</div><div class="v">2026-06-16</div></div>
  </div>
  <div class="footer">
    <span>ARCANE · DUEL</span>
    <span>DESIGN DOCUMENT</span>
  </div>
</section>
<main class="page content">
${bodyHtml}
</main>
<script>${mermaidSrc}</script>
<script>
  // Tag the first 2-column spec table for special styling.
  (function(){
    var tables = document.querySelectorAll('.content table');
    if(tables.length){
      var first = tables[0];
      var ths = first.querySelectorAll('thead th');
      if(ths.length === 2 && !ths[0].textContent.trim() && !ths[1].textContent.trim()){
        first.classList.add('spec');
      }
    }
  })();
  window.mermaid.initialize({
    startOnLoad:false,
    theme:'base',
    themeVariables:{
      fontFamily:'SF Mono, ui-monospace, Menlo, monospace',
      fontSize:'13px',
      primaryColor:'#f3effd',
      primaryBorderColor:'#7c3aed',
      primaryTextColor:'#1c1a26',
      lineColor:'#7c3aed',
      tertiaryColor:'#fbfaff'
    },
    flowchart:{ curve:'basis', htmlLabels:true }
  });
</script>
</body>
</html>`;

writeFileSync(OUT_HTML, html, 'utf8');

const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--font-render-hinting=none'],
});
const page = await browser.newPage();
await page.goto('file://' + OUT_HTML, { waitUntil: 'networkidle0' });
await page.evaluate(async () => {
  await window.mermaid.run({ querySelector: '.mermaid' });
});
await new Promise((r) => setTimeout(r, 400));

await page.pdf({
  path: OUT_PDF,
  format: 'A4',
  printBackground: true,
  margin: { top: '14mm', bottom: '16mm', left: '0mm', right: '0mm' },
  displayHeaderFooter: true,
  headerTemplate: '<div></div>',
  footerTemplate:
    '<div style="width:100%;font-family:SF Mono,monospace;font-size:7pt;color:#9d8fc7;padding:0 14mm;display:flex;justify-content:space-between;"><span>Arcane Duel — Game Design Document</span><span>v1.0 · <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
});

await browser.close();
console.log('PDF written to', OUT_PDF);
