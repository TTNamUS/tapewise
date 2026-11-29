import { type BlockNode, type InlineNode, parseMarkdown } from './markdown';
import { clock } from './transcript-export';

export interface HtmlExportLine {
  start: number;
  speaker: string | null;
  text: string;
}

export interface HtmlExportInput {
  title: string;
  meta: string;
  summaryMarkdown: string | null;
  lines: HtmlExportLine[];
}

const SPEAKER_HUES = [28, 160, 250, 330, 80, 200];

const STYLE = `
:root{color-scheme:light dark;--bg:#fbf9f6;--ink:#241f1a;--ink2:#5d554c;--line:#e4ded6;--soft:#f1ece5;--accent:#c2410c}
@media (prefers-color-scheme:dark){:root{--bg:#171411;--ink:#f1ece5;--ink2:#a79d90;--line:#332d27;--soft:#221d19;--accent:#fb923c}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:46rem;margin:0 auto;padding:3rem 1.25rem 5rem}
h1{font:400 2.4rem/1.15 Georgia,"Times New Roman",serif;margin:0 0 .4rem}
.meta{color:var(--ink2);font-size:.9rem;margin:0 0 2.5rem}
h2.section{font-size:.72rem;letter-spacing:.12em;text-transform:uppercase;color:var(--ink2);margin:2.5rem 0 1rem;padding-bottom:.5rem;border-bottom:1px solid var(--line)}
.summary h1,.summary h2,.summary h3,.summary h4{font-family:inherit;line-height:1.3;margin:1.6rem 0 .5rem}
.summary h1{font-size:1.4rem}.summary h2{font-size:1.2rem}.summary h3,.summary h4{font-size:1rem}
.summary p,.summary ul,.summary ol,.summary blockquote{margin:.6rem 0}
.summary blockquote{border-left:3px solid var(--line);padding-left:1rem;color:var(--ink2)}
.summary pre{background:var(--soft);padding:.8rem 1rem;border-radius:10px;overflow:auto}
code{background:var(--soft);padding:.1rem .35rem;border-radius:6px;font-size:.88em}
a{color:var(--accent)}
.line{display:flex;gap:.9rem;padding:.35rem 0}
.time{flex:none;width:3.6rem;color:var(--ink2);font:.8rem/1.9 ui-monospace,Consolas,monospace}
.who{font-weight:600;margin-right:.35rem}
@media print{body{background:#fff;color:#000}.line{break-inside:avoid}}
`;

export const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const inlineHtml = (node: InlineNode): string => {
  const text = escapeHtml(node.text);

  switch (node.type) {
    case 'bold':
      return `<strong>${text}</strong>`;
    case 'italic':
      return `<em>${text}</em>`;
    case 'code':
      return `<code>${text}</code>`;
    case 'link':
      return `<a href="${escapeHtml(node.href)}" rel="noopener noreferrer">${text}</a>`;
    case 'timestamp':
      return `<span class="time">[${text}]</span>`;
    default:
      return text;
  }
};

const inlinesHtml = (nodes: InlineNode[]): string => nodes.map(inlineHtml).join('');

const blockHtml = (block: BlockNode): string => {
  switch (block.type) {
    case 'heading':
      return `<h${block.level}>${inlinesHtml(block.inlines)}</h${block.level}>`;
    case 'quote':
      return `<blockquote>${inlinesHtml(block.inlines)}</blockquote>`;
    case 'code':
      return `<pre><code>${escapeHtml(block.text)}</code></pre>`;
    case 'list': {
      const tag = block.ordered ? 'ol' : 'ul';

      return `<${tag}>${block.items.map((item) => `<li>${inlinesHtml(item)}</li>`).join('')}</${tag}>`;
    }
    default:
      return `<p>${inlinesHtml(block.inlines)}</p>`;
  }
};

export const markdownToHtml = (markdown: string): string =>
  parseMarkdown(markdown).map(blockHtml).join('\n');

const lineHtml = (line: HtmlExportLine, speakers: string[]): string => {
  const hue = SPEAKER_HUES[Math.max(0, speakers.indexOf(line.speaker ?? '')) % SPEAKER_HUES.length];
  const who =
    line.speaker === null
      ? ''
      : `<span class="who" style="color:hsl(${hue} 55% 45%)">${escapeHtml(line.speaker)}:</span>`;

  return `<div class="line"><span class="time">${clock(line.start)}</span><p style="margin:0">${who}${escapeHtml(line.text)}</p></div>`;
};

export const renderHtml = ({ title, meta, summaryMarkdown, lines }: HtmlExportInput): string => {
  const speakers = [
    ...new Set(lines.flatMap((line) => (line.speaker === null ? [] : [line.speaker])))
  ];
  const summary =
    summaryMarkdown === null || summaryMarkdown.trim() === ''
      ? ''
      : `<h2 class="section">Summary</h2>\n<div class="summary">${markdownToHtml(summaryMarkdown)}</div>`;
  const transcript =
    lines.length === 0
      ? ''
      : `<h2 class="section">Transcript</h2>\n<div>${lines.map((line) => lineHtml(line, speakers)).join('\n')}</div>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>${STYLE}</style>
</head>
<body>
<main>
<h1>${escapeHtml(title)}</h1>
<p class="meta">${escapeHtml(meta)}</p>
${summary}
${transcript}
</main>
</body>
</html>
`;
};
