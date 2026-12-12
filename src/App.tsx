import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { FileBrowser } from './components/FileBrowser';
import { ConvertBar } from './components/ConvertBar';
import { JobQueueDrawer } from './components/JobQueueDrawer';
import { QuickConvertModal } from './components/QuickConvertModal';
import { SettingsModal } from './components/SettingsModal';
import type {
  ConversionJob,
  FileEntry,
  QuickAccessItem,
} from './types/morph';

export function App() {
  const [quickAccess, setQuickAccess] = useState<QuickAccessItem[]>([]);
  const [currentPath, setCurrentPath] = useState<string>('');
  const [parentPath, setParentPath] = useState<string | null>(null);
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [loadingDir, setLoadingDir] = useState<boolean>(false);
  const [dirError, setDirError] = useState<string | null>(null);

  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [jobs, setJobs] = useState<ConversionJob[]>([]);
  const [isQueueOpen, setIsQueueOpen] = useState<boolean>(false);
  const [quickConvertFiles, setQuickConvertFiles] = useState<FileEntry[]>([]);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [outputDir, setOutputDir] = useState<string | null>(null);

  const navigateTo = useCallback(async (dirPath: string) => {
    setLoadingDir(true);
    setDirError(null);
    try {
      const res = await window.morphAPI.listDir(dirPath);
      setCurrentPath(res.path);
      setParentPath(res.parent);
      setEntries(res.entries);
      setSelectedPaths(new Set());
    } catch (err) {
      setDirError(err instanceof Error ? err.message : 'Unable to read folder');
    } finally {
      setLoadingDir(false);
    }
  }, []);

  // Initial load: Quick Access + Jobs + Subscriptions
  useEffect(() => {
    let active = true;

    const init = async () => {
      try {
        const [qa, initialJobs, savedOutputDir] = await Promise.all([
          window.morphAPI.getQuickAccess(),
          window.morphAPI.getJobs(),
          window.morphAPI.getOutputDir(),
        ]);
        if (!active) return;
        setQuickAccess(qa);
        setJobs(initialJobs);
        setOutputDir(savedOutputDir);
        if (qa.length > 0) {
          void navigateTo(qa[0].path);
        }
      } catch (err) {
        if (active) {
          setDirError(err instanceof Error ? err.message : 'Initialization failed');
        }
      }
    };

    void init();

    const unsubJob = window.morphAPI.onJobUpdate((updatedJob) => {
      setJobs((prev) => {
        const idx = prev.findIndex((j) => j.id === updatedJob.id);
        if (idx === -1) return [updatedJob, ...prev];
        const next = [...prev];
        next[idx] = updatedJob;
        return next;
      });
    });

    const unsubQuick = window.morphAPI.onQuickConvert((files) => {
      setQuickConvertFiles(files);
    });

    return () => {
      active = false;
      unsubJob();
      unsubQuick();
    };
  }, [navigateTo]);

  const selectedFiles = useMemo(
    () => entries.filter((e) => selectedPaths.has(e.path)),
    [entries, selectedPaths],
  );

  const handleToggleSelect = useCallback((entry: FileEntry) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(entry.path)) {
        next.delete(entry.path);
      } else {
        next.add(entry.path);
      }
      return next;
    });
  }, []);

  const handleSelectAllConvertible = useCallback((convertible: FileEntry[]) => {
    setSelectedPaths((prev) => {
      const allSelected =
        convertible.length > 0 && convertible.every((e) => prev.has(e.path));
      if (allSelected) {
        return new Set();
      }
      return new Set(convertible.map((e) => e.path));
    });
  }, []);

  const handleConvertPaths = useCallback(
    async (inputPaths: string[], targetExt: string) => {
      if (inputPaths.length === 0) return;
      try {
        const created = await window.morphAPI.enqueueConversions(
          inputPaths,
          targetExt,
        );
        setJobs((prev) => {
          const existingIds = new Set(prev.map((j) => j.id));
          const fresh = created.filter((j) => !existingIds.has(j.id));
          return [...fresh, ...prev];
        });
        setIsQueueOpen(true);
      } catch (err) {
        console.error('Failed to enqueue conversions:', err);
      }
    },
    [],
  );

  const handleConvertSelected = useCallback(
    (targetExt: string) => {
      const compatiblePaths = selectedFiles
        .filter((f) => !f.isDirectory && f.supportedTargets.includes(targetExt))
        .map((f) => f.path);
      void handleConvertPaths(compatiblePaths, targetExt);
      setSelectedPaths(new Set());
    },
    [selectedFiles, handleConvertPaths],
  );

  const handleDropFiles = useCallback(async (filePaths: string[]) => {
    const builtEntries: FileEntry[] = await Promise.all(
      filePaths.map(async (p) => {
        const parts = p.split(/[\\/]/);
        const name = parts[parts.length - 1] || p;
        const dotIdx = name.lastIndexOf('.');
        const ext = dotIdx >= 0 ? name.slice(dotIdx).toLowerCase() : '';
        const supportedTargets = ext
          ? await window.morphAPI.getSupportedFormats(ext)
          : [];
        return {
          name,
          path: p,
          isDirectory: false,
          size: 0,
          modifiedAt: Date.now(),
          ext,
          supportedTargets,
        };
      }),
    );
    setQuickConvertFiles(builtEntries);
  }, []);

  const handleClearDoneJobs = useCallback(async () => {
    await window.morphAPI.clearCompletedJobs();
    setJobs((prev) =>
      prev.filter((j) => j.status === 'queued' || j.status === 'running'),
    );
  }, []);

  const handlePickOutputDir = useCallback(async () => {
    const chosen = await window.morphAPI.pickOutputDir();
    setOutputDir(chosen);
  }, []);

  const handleResetOutputDir = useCallback(async () => {
    const updated = await window.morphAPI.setOutputDir(null);
    setOutputDir(updated);
  }, []);

  const handleOpenOutput = useCallback((outputPath: string) => {
    void window.morphAPI.openInExplorer(outputPath);
  }, []);

  return (
    <div className="h-screen w-screen flex bg-zinc-950 text-zinc-100 overflow-hidden">
      {/* Left Sidebar */}
      <Sidebar
        items={quickAccess}
        currentPath={currentPath}
        onNavigate={(p) => void navigateTo(p)}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden">
        <FileBrowser
          currentPath={currentPath}
          parentPath={parentPath}
          entries={entries}
          loading={loadingDir}
          error={dirError}
          selectedPaths={selectedPaths}
          onNavigate={(p) => void navigateTo(p)}
          onToggleSelect={handleToggleSelect}
          onSelectAllConvertible={handleSelectAllConvertible}
          onDropFiles={(paths) => void handleDropFiles(paths)}
        />

        <ConvertBar
          selectedFiles={selectedFiles}
          outputDir={outputDir}
          onPickOutputDir={() => void handlePickOutputDir()}
          onResetOutputDir={() => void handleResetOutputDir()}
          onConvert={handleConvertSelected}
          onClearSelection={() => setSelectedPaths(new Set())}
        />
      </main>

      {/* Right Job Queue Drawer (or Floating Badge) */}
      <JobQueueDrawer
        jobs={jobs}
        isOpen={isQueueOpen}
        onToggle={() => setIsQueueOpen((o) => !o)}
        onClearDone={() => void handleClearDoneJobs()}
        onOpenOutput={handleOpenOutput}
      />

      {/* Quick Convert Modal */}
      <QuickConvertModal
        files={quickConvertFiles}
        onClose={() => setQuickConvertFiles([])}
        onConvert={(paths, ext) => void handleConvertPaths(paths, ext)}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        outputDir={outputDir}
        onPickOutputDir={() => void handlePickOutputDir()}
        onResetOutputDir={() => void handleResetOutputDir()}
      />
    </div>
  );
}

export default App;
