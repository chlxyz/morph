import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron';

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

const morphAPI: MorphAPI = {
  listDir: (dirPath: string) => ipcRenderer.invoke('fs:listDir', dirPath),
  getQuickAccess: () => ipcRenderer.invoke('fs:getQuickAccess'),
  openInExplorer: (targetPath: string) => ipcRenderer.invoke('fs:openInExplorer', targetPath),
  getSupportedFormats: (ext: string) => ipcRenderer.invoke('convert:getSupportedFormats', ext),
  enqueueConversions: (inputPaths: string[], targetExt: string) =>
    ipcRenderer.invoke('convert:enqueue', inputPaths, targetExt),
  getJobs: () => ipcRenderer.invoke('convert:getJobs'),
  clearCompletedJobs: () => ipcRenderer.invoke('convert:clearCompleted'),
  getEngineStatus: () => ipcRenderer.invoke('system:getEngineStatus'),
  setContextMenu: (enabled: boolean) => ipcRenderer.invoke('system:setContextMenu', enabled),
  getOutputDir: () => ipcRenderer.invoke('settings:getOutputDir'),
  setOutputDir: (dir: string | null) => ipcRenderer.invoke('settings:setOutputDir', dir),
  pickOutputDir: () => ipcRenderer.invoke('settings:pickOutputDir'),
  onJobUpdate: (callback: (job: ConversionJob) => void) => {
    const listener = (_event: IpcRendererEvent, job: ConversionJob) => {
      callback(job);
    };
    ipcRenderer.on('job-update', listener);
    return () => {
      ipcRenderer.removeListener('job-update', listener);
    };
  },
  onQuickConvert: (callback: (files: FileEntry[]) => void) => {
    const listener = (_event: IpcRendererEvent, files: FileEntry[]) => {
      callback(files);
    };
    ipcRenderer.on('quick-convert', listener);
    return () => {
      ipcRenderer.removeListener('quick-convert', listener);
    };
  },
};

contextBridge.exposeInMainWorld('morphAPI', morphAPI);
