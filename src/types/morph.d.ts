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

export interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  modifiedAt: number;
  ext: string;
  category?: FormatCategory;
  supportedTargets: string[];
}

export interface QuickAccessItem {
  label: string;
  path: string;
  kind: 'folder' | 'drive';
}

export interface EngineStatus {
  wordCom: boolean;
  excelCom: boolean;
  powerpointCom: boolean;
  sharp: boolean;
  contextMenuEnabled: boolean;
}

export interface MorphAPI {
  listDir: (dirPath: string) => Promise<{ path: string; parent: string | null; entries: FileEntry[] }>;
  getQuickAccess: () => Promise<QuickAccessItem[]>;
  openInExplorer: (targetPath: string) => Promise<void>;
  getSupportedFormats: (ext: string) => Promise<string[]>;
  enqueueConversions: (inputPaths: string[], targetExt: string) => Promise<ConversionJob[]>;
  getJobs: () => Promise<ConversionJob[]>;
  clearCompletedJobs: () => Promise<void>;
  getEngineStatus: () => Promise<EngineStatus>;
  setContextMenu: (enabled: boolean) => Promise<{ enabled: boolean; error?: string }>;
  getOutputDir: () => Promise<string | null>;
  setOutputDir: (dir: string | null) => Promise<string | null>;
  pickOutputDir: () => Promise<string | null>;
  onJobUpdate: (callback: (job: ConversionJob) => void) => () => void;
  onQuickConvert: (callback: (files: FileEntry[]) => void) => () => void;
}

declare global {
  interface Window {
    morphAPI: MorphAPI;
  }
}
