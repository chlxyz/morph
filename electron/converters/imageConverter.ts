import fs from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import { ConverterAdapter, normalizeExt } from './types';

const IMAGE_SOURCE_EXTS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'avif',
  'gif',
  'bmp',
  'tiff',
  'tif',
  'svg',
]);

const IMAGE_TARGET_EXTS = ['png', 'jpg', 'webp', 'avif', 'tiff', 'pdf'] as const;

function canonicalImageExt(ext: string): string {
  const norm = normalizeExt(ext);
  if (norm === 'jpeg') return 'jpg';
  if (norm === 'tif') return 'tiff';
  return norm;
}

export const imageConverter: ConverterAdapter = {
  name: 'image-sharp',
  category: 'image',
  concurrency: 'parallel',

  supports(fromExt: string, toExt: string): boolean {
    const src = normalizeExt(fromExt);
    const dst = normalizeExt(toExt);
    if (!IMAGE_SOURCE_EXTS.has(src)) {
      return false;
    }
    const canonDst = canonicalImageExt(dst);
    if (!(IMAGE_TARGET_EXTS as readonly string[]).includes(canonDst)) {
      return false;
    }
    return canonicalImageExt(src) !== canonDst;
  },

  getTargets(fromExt: string): string[] {
    const src = normalizeExt(fromExt);
    if (!IMAGE_SOURCE_EXTS.has(src)) {
      return [];
    }
    const canonSrc = canonicalImageExt(src);
    return IMAGE_TARGET_EXTS.filter((target) => target !== canonSrc);
  },

  async convert(
    inputPath: string,
    outputPath: string,
    options?: { fromExt: string; toExt: string }
  ): Promise<void> {
    const fromExt = normalizeExt(options?.fromExt ?? path.extname(inputPath));
    const toExt = canonicalImageExt(options?.toExt ?? path.extname(outputPath));

    if (!this.supports(fromExt, toExt)) {
      throw new Error(`Unsupported image conversion: ${fromExt} -> ${toExt}`);
    }

    if (toExt === 'pdf') {
      const pipeline = sharp(inputPath).rotate();
      const metadata = await pipeline.metadata();
      const hasAlpha = Boolean(metadata.hasAlpha);

      const { data, info } = hasAlpha
        ? await pipeline.png({ compressionLevel: 8 }).toBuffer({ resolveWithObject: true })
        : await pipeline.jpeg({ quality: 92, mozjpeg: true }).toBuffer({ resolveWithObject: true });

      const pdfDoc = await PDFDocument.create();
      const embeddedImage = hasAlpha
        ? await pdfDoc.embedPng(data)
        : await pdfDoc.embedJpg(data);

      const width = info.width || embeddedImage.width;
      const height = info.height || embeddedImage.height;
      const page = pdfDoc.addPage([width, height]);
      page.drawImage(embeddedImage, {
        x: 0,
        y: 0,
        width,
        height,
      });

      const pdfBytes = await pdfDoc.save();
      await fs.writeFile(outputPath, pdfBytes);
      return;
    }

    const pipeline = sharp(inputPath).rotate();

    switch (toExt) {
      case 'jpg':
        await pipeline.jpeg({ quality: 92, mozjpeg: true }).toFile(outputPath);
        break;
      case 'webp':
        await pipeline.webp({ quality: 90 }).toFile(outputPath);
        break;
      case 'avif':
        await pipeline.avif({ quality: 80 }).toFile(outputPath);
        break;
      case 'png':
        await pipeline.png({ compressionLevel: 8 }).toFile(outputPath);
        break;
      case 'tiff':
        await pipeline.tiff({ quality: 90 }).toFile(outputPath);
        break;
      default:
        throw new Error(`Unsupported image target format: ${toExt}`);
    }
  },
};
