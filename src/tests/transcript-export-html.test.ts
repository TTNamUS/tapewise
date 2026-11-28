import { describe, expect, it } from 'vitest';
import { exportFileName } from '../utils/transcript-export';
import { escapeHtml, markdownToHtml, renderHtml } from '../utils/transcript-export-html';

const lines = [
  { start: 0, speaker: 'Alex', text: 'Hello <team> & friends' },
  { start: 75, speaker: 'Priya', text: 'Ship it' }
];

describe('escapeHtml', () => {
  it('escapes markup characters', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;'
    );
  });
});

describe('markdownToHtml', () => {
  it('renders headings, lists, emphasis, links and timestamps', () => {
    const html = markdownToHtml(
      '## Decisions\n\n- **Ship** it [1:05]\n- see [docs](https://example.com/a?b=1&c=2)'
    );

    expect(html).toContain('<h2>Decisions</h2>');
    expect(html).toContain('<li><strong>Ship</strong> it <span class="time">[1:05]</span></li>');
    expect(html).toContain('href="https://example.com/a?b=1&amp;c=2"');
  });

  it('escapes raw html in the summary', () => {
    expect(markdownToHtml('<script>alert(1)</script>')).not.toContain('<script>');
  });
});

describe('renderHtml', () => {
  it('builds a self-contained page with title, summary and transcript', () => {
    const html = renderHtml({
      title: 'Sync <1>',
      meta: 'Nov 28 · 42:00',
      summaryMarkdown: '## Recap\n\nAll good.',
      lines
    });

    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('<title>Sync &lt;1&gt;</title>');
    expect(html).toContain('<p class="meta">Nov 28 · 42:00</p>');
    expect(html).toContain('<h2>Recap</h2>');
    expect(html).toContain('Hello &lt;team&gt; &amp; friends');
    expect(html).toContain('<span class="time">1:15</span>');
    expect(html).not.toContain('src=');
    expect(html).not.toContain('<link');
  });

  it('omits the summary and transcript sections when empty', () => {
    const html = renderHtml({ title: 'Empty', meta: '', summaryMarkdown: null, lines: [] });

    expect(html).not.toContain('Summary</h2>');
    expect(html).not.toContain('Transcript</h2>');
  });
});

describe('exportFileName with html', () => {
  it('uses the html extension', () => {
    expect(exportFileName('Weekly sync', 'html')).toBe('Weekly sync.html');
  });
});
