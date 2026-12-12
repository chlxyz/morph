import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import sharp from 'sharp';
import { resolveOutputPath, normalizeExt } from '../electron/converters/types';
import { imageConverter } from '../electron/converters/imageConverter';
import { markupConverter } from '../electron/converters/markupConverter';
import { officeConverter, detectOfficeEngines } from '../electron/converters/officeConverter';
import { getSupportedTargets, findAdapter } from '../electron/converters/registry';
import { ConversionQueue } from '../electron/converters/queue';

describe('Morph Conversion Engine', () => {
  let tmpDir: string;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'morph-test-'));
  });

  afterAll(() => {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
    } catch {
      // Ignore brief Windows Defender / Word handle release delay in temp dir
    }
  });

  it('normalizes extensions and resolves collision-safe converted/ paths', () => {
    expect(normalizeExt('.DOCX')).toBe('docx');
    expect(normalizeExt('png')).toBe('png');

    const sampleInput = path.join(tmpDir, 'report.docx');
    fs.writeFileSync(sampleInput, 'dummy');

    const out1 = resolveOutputPath(sampleInput, 'pdf');
    expect(out1).toBe(path.join(tmpDir, 'converted', 'report.pdf'));
    expect(fs.existsSync(path.join(tmpDir, 'converted'))).toBe(true);

    // Simulate existing file to test collision numbering
    fs.writeFileSync(out1, 'existing');
    const out2 = resolveOutputPath(sampleInput, 'pdf');
    expect(out2).toBe(path.join(tmpDir, 'converted', 'report (1).pdf'));
  });

  it('registers supported targets for documents and images', () => {
    expect(getSupportedTargets('docx')).toContain('pdf');
    expect(getSupportedTargets('pdf')).toContain('docx');
    expect(getSupportedTargets('png')).toContain('webp');
    expect(getSupportedTargets('png')).toContain('pdf');
    expect(getSupportedTargets('md')).toContain('html');
    expect(findAdapter('png', 'jpg')).toBeDefined();
    expect(findAdapter('docx', 'pdf')).toBeDefined();
  });

  it('converts PNG to JPG, WEBP, and PDF accurately', async () => {
    const pngPath = path.join(tmpDir, 'sample.png');
    await sharp({
      create: {
        width: 120,
        height: 80,
        channels: 4,
        background: { r: 79, g: 70, b: 229, alpha: 1 },
      },
    })
      .png()
      .toFile(pngPath);

    const jpgOut = resolveOutputPath(pngPath, 'jpg');
    await imageConverter.convert(pngPath, jpgOut, { fromExt: 'png', toExt: 'jpg' });
    expect(fs.existsSync(jpgOut)).toBe(true);
    const jpgMeta = await sharp(jpgOut).metadata();
    expect(jpgMeta.format).toBe('jpeg');
    expect(jpgMeta.width).toBe(120);

    const webpOut = resolveOutputPath(pngPath, 'webp');
    await imageConverter.convert(pngPath, webpOut, { fromExt: 'png', toExt: 'webp' });
    expect((await sharp(webpOut).metadata()).format).toBe('webp');

    const pdfOut = resolveOutputPath(pngPath, 'pdf');
    await imageConverter.convert(pngPath, pdfOut, { fromExt: 'png', toExt: 'pdf' });
    const pdfBytes = fs.readFileSync(pdfOut);
    expect(pdfBytes.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });

  it('converts Markdown to styled HTML and plain TXT', async () => {
    const mdPath = path.join(tmpDir, 'notes.md');
    fs.writeFileSync(mdPath, '# Hello Morph\n\nThis is **bold** text.');

    const htmlOut = resolveOutputPath(mdPath, 'html');
    await markupConverter.convert(mdPath, htmlOut, { fromExt: 'md', toExt: 'html' });
    const html = fs.readFileSync(htmlOut, 'utf8');
    expect(html).toContain('<h1>Hello Morph</h1>');
    expect(html).toContain('<strong>bold</strong>');

    const txtOut = resolveOutputPath(mdPath, 'txt');
    await markupConverter.convert(mdPath, txtOut, { fromExt: 'md', toExt: 'txt' });
    expect(fs.readFileSync(txtOut, 'utf8')).toContain('Hello Morph');
  });

  it('converts RTF -> PDF -> DOCX via Microsoft Word COM when installed', async () => {
    const engines = detectOfficeEngines();
    if (!engines.wordCom) {
      return;
    }

    const rtfPath = path.join(tmpDir, 'office-sample.rtf');
    fs.writeFileSync(
      rtfPath,
      '{\\rtf1\\ansi\\deff0 {\\fonttbl {\\f0 Calibri;}}\\f0\\fs24 Morph Office COM Conversion Test\\par Second line.}'
    );

    const pdfOut = resolveOutputPath(rtfPath, 'pdf');
    await officeConverter.convert(rtfPath, pdfOut, { fromExt: 'rtf', toExt: 'pdf' });
    expect(fs.existsSync(pdfOut)).toBe(true);
    expect(fs.readFileSync(pdfOut).subarray(0, 5).toString('ascii')).toBe('%PDF-');

    const docxOut = resolveOutputPath(pdfOut, 'docx');
    await officeConverter.convert(pdfOut, docxOut, { fromExt: 'pdf', toExt: 'docx' });
    expect(fs.existsSync(docxOut)).toBe(true);
    // DOCX is a ZIP archive starting with PK
    expect(fs.readFileSync(docxOut).subarray(0, 2).toString('ascii')).toBe('PK');
  }, 60000);

  it('runs jobs through ConversionQueue and emits done status', async () => {
    const pngPath = path.join(tmpDir, 'queue-sample.png');
    await sharp({
      create: { width: 32, height: 32, channels: 3, background: { r: 16, g: 185, b: 129 } },
    })
      .png()
      .toFile(pngPath);

    const queue = new ConversionQueue();
    const donePromise = new Promise<void>((resolve, reject) => {
      queue.on('update', (job) => {
        if (job.status === 'done') resolve();
        if (job.status === 'error') reject(new Error(job.error));
      });
    });

    const jobs = queue.enqueue([pngPath], 'webp');
    expect(jobs.length).toBe(1);
    await donePromise;
    expect(queue.getJobs()[0].status).toBe('done');
    expect(fs.existsSync(queue.getJobs()[0].outputPath!)).toBe(true);
  });
});
