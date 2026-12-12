import fs from 'node:fs';
import path from 'node:path';

export type FormatCategory = 'document' | 'image' | 'media' | 'data';

export type JobStatus = 'queued' | 'running' | 'done' | 'error';

export interface ConversionJob {
  id: string;
  inputPath: string;
  fileName: string;
  sourceExt: string;
  targetExt: string;
  outputPath?: string;
  status: JobStatus;
  error?: string;
  startedAt?: number;
  finishedAt?: number;
}

export interface ConverterAdapter {
  name: string;
  category: FormatCategory;
  concurrency: 'parallel' | 'serial';
  supports(fromExt: string, toExt: string): boolean;
  getTargets(fromExt: string): string[];
  convert(
    inputPath: string,
    outputPath: string,
    options?: { fromExt: string; toExt: string }
  ): Promise<void>;
}

export function normalizeExt(ext: string): string {
  return ext.trim().replace(/^\.+/, '').toLowerCase();
}

export function resolveOutputPath(
  inputPath: string,
  targetExt: string,
  customOutputDir?: string | null
): string {
  const normalizedTarget = normalizeExt(targetExt);
  const inputDir = path.dirname(inputPath);
  const trimmedCustom = customOutputDir?.trim();
  const outputDir = trimmedCustom ? path.resolve(trimmedCustom) : path.join(inputDir, 'converted');

  fs.mkdirSync(outputDir, { recursive: true });

  const parsed = path.parse(inputPath);
  const baseName = parsed.name;

  let candidate = path.join(outputDir, `${baseName}.${normalizedTarget}`);
  let counter = 1;

  while (fs.existsSync(candidate)) {
    candidate = path.join(outputDir, `${baseName} (${counter}).${normalizedTarget}`);
    counter += 1;
  }

  return candidate;
}
