import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  X,
  RefreshCw,
  Cpu,
  MousePointerClick,
  FolderOutput,
  RotateCcw,
} from 'lucide-react';
import type { EngineStatus } from '../types/morph';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  outputDir: string | null;
  onPickOutputDir: () => void;
  onResetOutputDir: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  outputDir,
  onPickOutputDir,
  onResetOutputDir,
}) => {
  const [status, setStatus] = useState<EngineStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await window.morphAPI.getEngineStatus();
      setStatus(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load engine status');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      void loadStatus();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleToggleContextMenu = async () => {
    if (!status || toggling) return;
    setToggling(true);
    setError(null);
    try {
      const next = !status.contextMenuEnabled;
      const res = await window.morphAPI.setContextMenu(next);
      setStatus((prev) =>
        prev ? { ...prev, contextMenuEnabled: res.enabled } : prev,
      );
      if (res.error) {
        setError(res.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update context menu');
    } finally {
      setToggling(false);
    }
  };

  const engines = [
    {
      label: 'Microsoft Word COM',
      desc: 'DOCX / DOC / RTF / ODT ↔ PDF',
      available: status?.wordCom ?? false,
    },
    {
      label: 'Microsoft Excel COM',
      desc: 'XLSX / XLS / CSV → PDF',
      available: status?.excelCom ?? false,
    },
    {
      label: 'Microsoft PowerPoint COM',
      desc: 'PPTX / PPT → PDF',
      available: status?.powerpointCom ?? false,
    },
    {
      label: 'Sharp Image Engine',
      desc: 'PNG / JPG / WEBP / AVIF / TIFF / BMP',
      available: status?.sharp ?? false,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
          <h2 className="text-base font-semibold text-zinc-100">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* Output Folder */}
          <div className="rounded-xl bg-zinc-950/70 border border-zinc-800/80 p-4 space-y-3">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-indigo-500/15 text-indigo-400 mt-0.5">
                <FolderOutput className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-medium text-zinc-100">Output Folder</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Defaults to a <code className="text-zinc-300 font-mono">converted/</code> subfolder next to each source file.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-300 truncate">
                {outputDir ?? 'Default (./converted/ next to source file)'}
              </div>
              <button
                type="button"
                onClick={onPickOutputDir}
                className="px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-medium transition-colors shrink-0"
              >
                Choose...
              </button>
              {outputDir && (
                <button
                  type="button"
                  onClick={onResetOutputDir}
                  title="Reset to default (./converted/)"
                  className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Windows Context Menu */}
          <div className="rounded-xl bg-zinc-950/70 border border-zinc-800/80 p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-indigo-500/15 text-indigo-400 mt-0.5">
                  <MousePointerClick className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-medium text-zinc-100">
                    Windows File Explorer Right-Click Menu
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1">
                    Adds &ldquo;Convert with Morph...&rdquo; to the Windows Explorer
                    context menu for instant 1-click conversions.
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={status?.contextMenuEnabled ?? false}
                disabled={loading || toggling || !status}
                onClick={handleToggleContextMenu}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none disabled:opacity-50 ${
                  status?.contextMenuEnabled ? 'bg-indigo-500' : 'bg-zinc-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                    status?.contextMenuEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
            {error && (
              <p className="mt-3 text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
                {error}
              </p>
            )}
          </div>

          {/* Engine Status */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <Cpu className="w-3.5 h-3.5" />
                <span>Conversion Engines</span>
              </div>
              <button
                type="button"
                onClick={() => void loadStatus()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            <div className="space-y-2">
              {engines.map((eng) => (
                <div
                  key={eng.label}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-zinc-950/60 border border-zinc-800/70"
                >
                  <div>
                    <div className="text-sm font-medium text-zinc-200">
                      {eng.label}
                    </div>
                    <div className="text-xs text-zinc-500">{eng.desc}</div>
                  </div>
                  {status ? (
                    eng.available ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Ready
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-zinc-800 text-zinc-400">
                        <XCircle className="w-3.5 h-3.5" />
                        Unavailable
                      </span>
                    )
                  ) : (
                    <span className="text-xs text-zinc-500">Checking...</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-800 bg-zinc-950/50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-sm font-medium transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
