import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ConverterAdapter, normalizeExt } from './types';

type OfficeAppType = 'word' | 'excel' | 'powerpoint';

const WORD_SOURCE_EXTS = new Set(['docx', 'doc', 'rtf', 'txt', 'html', 'htm']);
const WORD_TARGET_CODES: Record<string, number> = {
  pdf: 17,
  docx: 16,
  rtf: 6,
  txt: 2,
  html: 8,
};

const PDF_REFLOW_TARGETS = ['docx', 'rtf', 'txt'] as const;
const EXCEL_SOURCE_EXTS = new Set(['xlsx', 'xls']);
const POWERPOINT_SOURCE_EXTS = new Set(['pptx', 'ppt']);

const OFFICE_EXEC_TIMEOUT_MS = 90_000;

function canonicalExt(ext: string): string {
  const norm = normalizeExt(ext);
  if (norm === 'htm') return 'html';
  return norm;
}

function getOfficeConversionSpec(
  fromExt: string,
  toExt: string
): { appType: OfficeAppType; formatCode: number } | null {
  const src = normalizeExt(fromExt);
  const dst = normalizeExt(toExt);

  if (!src || !dst || canonicalExt(src) === canonicalExt(dst)) {
    return null;
  }

  if (WORD_SOURCE_EXTS.has(src) && dst in WORD_TARGET_CODES) {
    return { appType: 'word', formatCode: WORD_TARGET_CODES[dst] };
  }

  if (src === 'pdf' && (PDF_REFLOW_TARGETS as readonly string[]).includes(dst)) {
    return { appType: 'word', formatCode: WORD_TARGET_CODES[dst] };
  }

  if (EXCEL_SOURCE_EXTS.has(src) && dst === 'pdf') {
    return { appType: 'excel', formatCode: 0 };
  }

  if (POWERPOINT_SOURCE_EXTS.has(src) && dst === 'pdf') {
    return { appType: 'powerpoint', formatCode: 32 };
  }

  return null;
}

function resolveScriptPath(scriptName: string): string {
  const candidates = [
    path.join(process.resourcesPath ?? '', 'scripts', scriptName),
    path.join(__dirname, '../../electron/scripts', scriptName),
    path.join(__dirname, '../scripts', scriptName),
    path.join(process.cwd(), 'electron', 'scripts', scriptName),
  ];

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(`Could not locate ${scriptName} script.`);
}

async function convertPdfToDocxViaPython(
  inputPath: string,
  outputPath: string
): Promise<boolean> {
  let scriptPath: string;
  try {
    scriptPath = resolveScriptPath('pdf-to-docx.py');
  } catch {
    return false;
  }

  return new Promise<boolean>((resolve) => {
    execFile(
      'python',
      [scriptPath, inputPath, outputPath],
      { timeout: OFFICE_EXEC_TIMEOUT_MS, windowsHide: true },
      (error) => {
        if (error || !fs.existsSync(outputPath)) {
          resolve(false);
          return;
        }
        resolve(true);
      }
    );
  });
}

function findOfficeExecutable(exeName: string): boolean {
  const programFilesRoots = [
    process.env['ProgramFiles'],
    process.env['ProgramFiles(x86)'],
  ].filter((root): root is string => Boolean(root));

  const subDirs = [
    path.join('Microsoft Office', 'root', 'Office16'),
    path.join('Microsoft Office', 'Office16'),
    path.join('Microsoft Office', 'Office15'),
    path.join('Microsoft Office', 'Office14'),
  ];

  for (const root of programFilesRoots) {
    for (const subDir of subDirs) {
      if (fs.existsSync(path.join(root, subDir, exeName))) {
        return true;
      }
    }
  }

  return false;
}

export function detectOfficeEngines(): {
  wordCom: boolean;
  excelCom: boolean;
  powerpointCom: boolean;
} {
  return {
    wordCom: findOfficeExecutable('WINWORD.EXE'),
    excelCom: findOfficeExecutable('EXCEL.EXE'),
    powerpointCom: findOfficeExecutable('POWERPNT.EXE'),
  };
}

export const officeConverter: ConverterAdapter = {
  name: 'office-com',
  category: 'document',
  concurrency: 'serial',

  supports(fromExt: string, toExt: string): boolean {
    return getOfficeConversionSpec(fromExt, toExt) !== null;
  },

  getTargets(fromExt: string): string[] {
    const src = normalizeExt(fromExt);
    const canonSrc = canonicalExt(src);

    if (WORD_SOURCE_EXTS.has(src)) {
      return Object.keys(WORD_TARGET_CODES).filter((t) => canonicalExt(t) !== canonSrc);
    }

    if (src === 'pdf') {
      return [...PDF_REFLOW_TARGETS];
    }

    if (EXCEL_SOURCE_EXTS.has(src) || POWERPOINT_SOURCE_EXTS.has(src)) {
      return ['pdf'];
    }

    return [];
  },

  async convert(
    inputPath: string,
    outputPath: string,
    options?: { fromExt: string; toExt: string }
  ): Promise<void> {
    const fromExt = normalizeExt(options?.fromExt ?? path.extname(inputPath));
    const toExt = normalizeExt(options?.toExt ?? path.extname(outputPath));
    const spec = getOfficeConversionSpec(fromExt, toExt);

    if (!spec) {
      throw new Error(`Unsupported Office conversion: ${fromExt} -> ${toExt}`);
    }

    // Prefer headless Python pdf2docx for PDF -> DOCX (fast, accurate, no hidden Word dialogs)
    if (fromExt === 'pdf' && toExt === 'docx') {
      const ok = await convertPdfToDocxViaPython(inputPath, outputPath);
      if (ok) {
        return;
      }
    }

    const scriptPath = resolveScriptPath('office-convert.ps1');

    await new Promise<void>((resolve, reject) => {
      execFile(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-ExecutionPolicy',
          'Bypass',
          '-File',
          scriptPath,
          '-InputPath',
          inputPath,
          '-OutputPath',
          outputPath,
          '-AppType',
          spec.appType,
          '-FormatCode',
          String(spec.formatCode),
        ],
        {
          timeout: OFFICE_EXEC_TIMEOUT_MS,
          windowsHide: true,
        },
        (error, _stdout, stderr) => {
          if (error) {
            const detail = stderr?.trim() || error.message;
            reject(new Error(`Office conversion failed: ${detail}`));
            return;
          }
          resolve();
        }
      );
    });
  },
};
