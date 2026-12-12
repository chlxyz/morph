import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  File as FileIcon,
  FolderOutput,
  Sparkles,
  X,
} from 'lucide-react';
import type { FileEntry } from '../types/morph';

interface QuickConvertModalProps {
  files: FileEntry[];
  onClose: () => void;
  onConvert: (inputPaths: string[], targetExt: string) => void;
}

export const QuickConvertModal: React.FC<QuickConvertModalProps> = ({
  files,
  onClose,
  onConvert,
}) => {
  const convertibleFiles = useMemo(
    () => files.filter((f) => !f.isDirectory && f.supportedTargets.length > 0),
    [files],
  );

  const targets = useMemo(() => {
    if (convertibleFiles.length === 0) return [] as string[];
    const intersection = convertibleFiles[0].supportedTargets.filter((fmt) =>
      convertibleFiles.every((f) => f.supportedTargets.includes(fmt)),
    );
    if (intersection.length > 0) return intersection;
    const union = new Set<string>();
    convertibleFiles.forEach((f) => f.supportedTargets.forEach((t) => union.add(t)));
    return Array.from(union);
  }, [convertibleFiles]);

  const [selectedTarget, setSelectedTarget] = useState<string>('');

  useEffect(() => {
    if (targets.length === 0) {
      setSelectedTarget('');
    } else if (!targets.includes(selectedTarget)) {
      setSelectedTarget(targets[0]);
    }
  }, [targets, selectedTarget]);

  if (files.length === 0) return null;

  const compatibleFiles = selectedTarget
    ? convertibleFiles.filter((f) => f.supportedTargets.includes(selectedTarget))
    : [];

  const handleConvert = () => {
    if (!selectedTarget || compatibleFiles.length === 0) return;
    onConvert(
      compatibleFiles.map((f) => f.path),
      selectedTarget,
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">Quick Convert</h2>
              <p className="text-xs text-zinc-400">
                {files.length} {files.length === 1 ? 'file' : 'files'} ready
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* File List */}
        <div className="p-5 space-y-5">
          <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
            {files.map((file) => {
              const canConvert = file.supportedTargets.length > 0;
              return (
                <div
                  key={file.path}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-zinc-950/70 border border-zinc-800/70"
                >
                  {file.category === 'image' ? (
                    <ImageIcon className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : file.category === 'document' ? (
                    <FileText className="w-4 h-4 text-sky-400 shrink-0" />
                  ) : (
                    <FileIcon className="w-4 h-4 text-zinc-500 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-zinc-200 truncate">
                      {file.name}
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate">
                      {file.path}
                    </div>
                  </div>
                  {!canConvert && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 shrink-0">
                      Unsupported
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Target Format Buttons */}
          {targets.length > 0 ? (
            <div>
              <div className="text-xs font-medium text-zinc-400 mb-2">
                Convert to format
              </div>
              <div className="flex flex-wrap gap-2">
                {targets.map((fmt) => {
                  const active = selectedTarget === fmt;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setSelectedTarget(fmt)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wide transition-all ${
                        active
                          ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/25'
                          : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white'
                      }`}
                    >
                      {fmt}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-zinc-950 border border-zinc-800 px-3.5 py-3 text-xs text-zinc-400">
              No supported conversion formats found for the provided file(s).
            </div>
          )}

          {/* Destination Hint */}
          <div className="flex items-center gap-2 text-xs text-zinc-400 bg-zinc-950/60 border border-zinc-800/70 rounded-lg px-3 py-2">
            <FolderOutput className="w-4 h-4 text-zinc-500 shrink-0" />
            <span>
              Output saved to <code className="text-zinc-300 font-mono">&lt;sourceDir&gt;/converted/</code>
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-800 bg-zinc-950/50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg text-sm font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!selectedTarget || compatibleFiles.length === 0}
            onClick={handleConvert}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-lg shadow-indigo-500/20 transition-all"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              Convert {compatibleFiles.length}{' '}
              {compatibleFiles.length === 1 ? 'file' : 'files'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
