import fs from 'node:fs/promises';
import path from 'node:path';
import { marked } from 'marked';
import { ConverterAdapter, normalizeExt } from './types';

const MARKUP_SOURCE_EXTS = new Set(['md', 'markdown']);
const MARKUP_TARGET_EXTS = ['html', 'txt'] as const;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrapHtmlDocument(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    :root { color-scheme: light dark; }
    body {
      max-width: 780px;
      margin: 2.5rem auto;
      padding: 0 1.25rem;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      line-height: 1.65;
      color: #1f2937;
      background: #ffffff;
    }
    @media (prefers-color-scheme: dark) {
      body { color: #e5e7eb; background: #111827; }
      code, pre { background: #1f2937; }
      blockquote { border-color: #374151; color: #9ca3af; }
    }
    h1, h2, h3, h4 { line-height: 1.3; margin-top: 1.75em; }
    pre {
      padding: 1rem;
      border-radius: 8px;
      overflow-x: auto;
      background: #f3f4f6;
    }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.9em;
      padding: 0.15em 0.35em;
      border-radius: 4px;
      background: #f3f4f6;
    }
    pre code { padding: 0; background: transparent; }
    blockquote {
      margin: 1.25rem 0;
      padding-left: 1rem;
      border-left: 3px solid #d1d5db;
      color: #4b5563;
    }
    img { max-width: 100%; height: auto; }
    table { border-collapse: collapse; width: 100%; margin: 1.25rem 0; }
    th, td { border: 1px solid #d1d5db; padding: 0.5rem 0.75rem; text-align: left; }
  </style>
</head>
<body>
${bodyHtml}
</body>
</html>
`;
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|tr|blockquote|pre)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export const markupConverter: ConverterAdapter = {
  name: 'markup-marked',
  category: 'document',
  concurrency: 'parallel',

  supports(fromExt: string, toExt: string): boolean {
    const src = normalizeExt(fromExt);
    const dst = normalizeExt(toExt);
    return (
      MARKUP_SOURCE_EXTS.has(src) &&
      (MARKUP_TARGET_EXTS as readonly string[]).includes(dst)
    );
  },

  getTargets(fromExt: string): string[] {
    const src = normalizeExt(fromExt);
    if (!MARKUP_SOURCE_EXTS.has(src)) {
      return [];
    }
    return [...MARKUP_TARGET_EXTS];
  },

  async convert(
    inputPath: string,
    outputPath: string,
    options?: { fromExt: string; toExt: string }
  ): Promise<void> {
    const fromExt = normalizeExt(options?.fromExt ?? path.extname(inputPath));
    const toExt = normalizeExt(options?.toExt ?? path.extname(outputPath));

    if (!this.supports(fromExt, toExt)) {
      throw new Error(`Unsupported markup conversion: ${fromExt} -> ${toExt}`);
    }

    const markdown = await fs.readFile(inputPath, 'utf8');
    const renderedHtml = await marked.parse(markdown);

    if (toExt === 'html') {
      const title = path.parse(inputPath).name;
      const fullHtml = wrapHtmlDocument(title, renderedHtml);
      await fs.writeFile(outputPath, fullHtml, 'utf8');
      return;
    }

    const plainText = htmlToPlainText(renderedHtml);
    await fs.writeFile(outputPath, plainText, 'utf8');
  },
};
