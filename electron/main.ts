import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import { ConversionQueue } from './converters/queue';
import { getCategoryForExt, getSupportedTargets } from './converters/registry';
import { detectOfficeEngines } from './converters/officeConverter';
import {
  disableContextMenu,
  enableContextMenu,
  isContextMenuEnabled,
} from './system/contextMenu';
import type { EngineStatus, FileEntry, QuickAccessItem } from './preload';

let mainWindow: BrowserWindow | null = null;
let pendingQuickConvertFiles: FileEntry[] = [];

const conversionQueue = new ConversionQueue();
conversionQueue.on('update', (job) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('job-update', job);
  }
});

function buildFileEntry(filePath: string): FileEntry | null {
  try {
    const resolved = path.resolve(filePath);
    const stats = fs.statSync(resolved);
    const isDirectory = stats.isDirectory();
    const ext = isDirectory ? '' : path.extname(resolved).toLowerCase();
    return {
      name: path.basename(resolved),
      path: resolved,
      isDirectory,
      size: isDirectory ? 0 : stats.size,
      modifiedAt: stats.mtimeMs,
      ext,
      category: isDirectory ? undefined : getCategoryForExt(ext),
      supportedTargets: isDirectory ? [] : getSupportedTargets(ext),
    };
  } catch {
    return null;
  }
}

function extractConvertFiles(argv: string[]): FileEntry[] {
  const filePaths: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--convert' && i + 1 < argv.length) {
      filePaths.push(argv[i + 1]);
      i++;
    } else if (arg.startsWith('--convert=')) {
      const value = arg.slice('--convert='.length).trim();
      if (value) {
        filePaths.push(value);
      }
    }
  }

  const entries: FileEntry[] = [];
  for (const filePath of filePaths) {
    const entry = buildFileEntry(filePath);
    if (entry && !entry.isDirectory) {
      entries.push(entry);
    }
  }
  return entries;
}

function sendQuickConvert(files: FileEntry[]): void {
  if (files.length === 0) return;
  if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isLoading()) {
    mainWindow.webContents.send('quick-convert', files);
  } else {
    pendingQuickConvertFiles = files;
  }
}

function focusMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1120,
    height: 740,
    minWidth: 860,
    minHeight: 560,
    backgroundColor: '#09090b',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.webContents.on('did-finish-load', () => {
    if (pendingQuickConvertFiles.length > 0 && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('quick-convert', pendingQuickConvertFiles);
      pendingQuickConvertFiles = [];
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  if (!app.isPackaged) {
    const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
    void mainWindow.loadURL(devUrl);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('fs:listDir', async (_event, dirPath: string) => {
    const resolved = path.resolve(dirPath);
    const parentCandidate = path.dirname(resolved);
    const parent = parentCandidate !== resolved ? parentCandidate : null;

    const dirents = await fs.promises.readdir(resolved, { withFileTypes: true });
    const entries: FileEntry[] = [];

    for (const dirent of dirents) {
      const fullPath = path.join(resolved, dirent.name);
      try {
        const stats = await fs.promises.stat(fullPath);
        const isDirectory = stats.isDirectory();
        const ext = isDirectory ? '' : path.extname(dirent.name).toLowerCase();
        entries.push({
          name: dirent.name,
          path: fullPath,
          isDirectory,
          size: isDirectory ? 0 : stats.size,
          modifiedAt: stats.mtimeMs,
          ext,
          category: isDirectory ? undefined : getCategoryForExt(ext),
          supportedTargets: isDirectory ? [] : getSupportedTargets(ext),
        });
      } catch {
        // Skip unreadable or system-locked entries
      }
    }

    entries.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) {
        return a.isDirectory ? -1 : 1;
      }
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });

    return { path: resolved, parent, entries };
  });

  ipcMain.handle('fs:getQuickAccess', async (): Promise<QuickAccessItem[]> => {
    const items: QuickAccessItem[] = [];
    const folderSpecs: Array<{ label: string; key: 'desktop' | 'documents' | 'downloads' | 'pictures' }> = [
      { label: 'Desktop', key: 'desktop' },
      { label: 'Documents', key: 'documents' },
      { label: 'Downloads', key: 'downloads' },
      { label: 'Pictures', key: 'pictures' },
    ];

    for (const spec of folderSpecs) {
      try {
        const folderPath = app.getPath(spec.key);
        if (folderPath && fs.existsSync(folderPath)) {
          items.push({ label: spec.label, path: folderPath, kind: 'folder' });
        }
      } catch {
        // Ignore unavailable special folders
      }
    }

    if (process.platform === 'win32') {
      for (let code = 65; code <= 90; code++) {
        const letter = String.fromCharCode(code);
        const drivePath = `${letter}:\\`;
        try {
          if (fs.existsSync(drivePath)) {
            items.push({ label: `${letter}:`, path: drivePath, kind: 'drive' });
          }
        } catch {
          // Ignore inaccessible drives
        }
      }
    }

    return items;
  });

  ipcMain.handle('fs:openInExplorer', async (_event, targetPath: string): Promise<void> => {
    try {
      if (!fs.existsSync(targetPath)) {
        return;
      }
      const stats = fs.statSync(targetPath);
      if (stats.isDirectory()) {
        await shell.openPath(targetPath);
      } else {
        shell.showItemInFolder(targetPath);
      }
    } catch {
      // Ignore shell open failures
    }
  });

  ipcMain.handle('convert:getSupportedFormats', (_event, ext: string): string[] => {
    return getSupportedTargets(ext);
  });

  ipcMain.handle('convert:enqueue', (_event, inputPaths: string[], targetExt: string) => {
    return conversionQueue.enqueue(inputPaths, targetExt);
  });

  ipcMain.handle('convert:getJobs', () => {
    return conversionQueue.getJobs();
  });

  ipcMain.handle('convert:clearCompleted', () => {
    conversionQueue.clearCompleted();
  });

  ipcMain.handle('system:getEngineStatus', async (): Promise<EngineStatus> => {
    const [office, contextMenuEnabled] = await Promise.all([
      detectOfficeEngines(),
      isContextMenuEnabled(),
    ]);

    let sharpAvailable = false;
    try {
      require.resolve('sharp');
      sharpAvailable = true;
    } catch {
      sharpAvailable = false;
    }

    return {
      wordCom: office.wordCom,
      excelCom: office.excelCom,
      powerpointCom: office.powerpointCom,
      sharp: sharpAvailable,
      contextMenuEnabled,
    };
  });

  ipcMain.handle('system:setContextMenu', async (_event, enabled: boolean) => {
    return enabled ? enableContextMenu() : disableContextMenu();
  });

  const getSettingsPath = () => path.join(app.getPath('userData'), 'settings.json');

  const saveOutputDir = (dir: string | null): string | null => {
    const normalized = dir?.trim() ? dir.trim() : null;
    conversionQueue.setOutputDir(normalized);
    try {
      fs.writeFileSync(getSettingsPath(), JSON.stringify({ outputDir: normalized }, null, 2), 'utf8');
    } catch {
      // Ignore write errors
    }
    return conversionQueue.getOutputDir();
  };

  try {
    const raw = fs.readFileSync(getSettingsPath(), 'utf8');
    const parsed = JSON.parse(raw) as { outputDir?: string | null };
    if (typeof parsed.outputDir === 'string' && parsed.outputDir.trim()) {
      conversionQueue.setOutputDir(parsed.outputDir.trim());
    }
  } catch {
    // No saved settings yet; default to ./converted/
  }

  ipcMain.handle('settings:getOutputDir', () => {
    return conversionQueue.getOutputDir();
  });

  ipcMain.handle('settings:setOutputDir', (_event, dir: string | null) => {
    return saveOutputDir(dir);
  });

  ipcMain.handle('settings:pickOutputDir', async () => {
    const result = await dialog.showOpenDialog(mainWindow ?? undefined!, {
      title: 'Choose Output Folder for Converted Files',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return conversionQueue.getOutputDir();
    }
    return saveOutputDir(result.filePaths[0]);
  });
}

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  pendingQuickConvertFiles = extractConvertFiles(process.argv);

  app.on('second-instance', (_event, commandLine) => {
    focusMainWindow();
    const files = extractConvertFiles(commandLine);
    if (files.length > 0) {
      sendQuickConvert(files);
    }
  });

  app.whenReady().then(() => {
    registerIpcHandlers();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
