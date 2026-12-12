import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, FolderOutput, Sparkles, X } from 'lucide-react';
import type { FileEntry } from '../types/morph';

interface ConvertBarProps {
  selectedFiles: FileEntry[];
  outputDir: string | null;
  onPickOutputDir: () => void;
  onResetOutputDir: () => void;
  onConvert: (targetExt: string) => void;
  onClearSelection: () => void;
}

export const ConvertBar: React.FC<ConvertBarProps> = ({
  selectedFiles,
  outputDir,
  onPickOutputDir,
  onResetOutputDir,
  onConvert,
  onClearSelection,
}) => {
  const convertibleFiles = useMemo(
    () => selectedFiles.filter((f) => !f.isDirectory && f.supportedTargets.length > 0),
    [selectedFiles],
  );

  // Compute intersection of supported targets; fallback to union if intersection is empty
  const { targets, isIntersection } = useMemo(() => {
    if (convertibleFiles.length === 0) {
      return { targets: [] as string[], isIntersection: true };
    }
    const intersection = convertibleFiles[0].supportedTargets.filter((fmt) =>
      convertibleFiles.every((f) => f.supportedTargets.includes(fmt)),
    );
    if (intersection.length > 0) {
      return { targets: intersection, isIntersection: true };
    }
    const unionSet = new Set<string>();
    convertibleFiles.forEach((f) => f.supportedTargets.forEach((t) => unionSet.add(t)));
    return { targets: Array.from(unionSet), isIntersection: false };
  }, [convertibleFiles]);

  const [selectedTarget, setSelectedTarget] = useState<string>('');

  useEffect(() => {
    if (targets.length === 0) {
      setSelectedTarget('');
    } else if (!targets.includes(selectedTarget)) {
      setSelectedTarget(targets[0]);
    }
  }, [targets, selectedTarget]);

  const destinationControl = (
    <div className="hidden sm:flex items-center gap-1.5 text-xs text-zinc-400">
      <button
        type="button"
        onClick={onPickOutputDir}
        title={outputDir ? `Output folder: ${outputDir} (click to change)` : 'Default: ./converted/ next to source file (click to change)'}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-zinc-800/70 hover:bg-zinc-800 border border-zinc-700/60 text-zinc-300 transition-colors max-w-[260px]"
      >
        <FolderOutput className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
        <span className="truncate font-mono">
          {outputDir ?? './converted/'}
        </span>
      </button>
      {outputDir && (
        <button
          type="button"
          onClick={onResetOutputDir}
          title="Reset to default (./converted/)"
          className="p-1 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );

  if (convertibleFiles.length === 0) {
    return (
      <div className="shrink-0 border-t border-zinc-800 bg-zinc-900/90 px-5 py-3 text-xs text-zinc-400 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
          <span>
            {selectedFiles.length > 0
              ? 'Selected item(s) are not convertible yet. Select a document or image.'
              : 'Select one or more documents or images above to convert.'}
          </span>
        </div>
        {destinationControl}
      </div>
    );
  }

  const compatibleCount = selectedTarget
    ? convertibleFiles.filter((f) => f.supportedTargets.includes(selectedTarget)).length
    : 0;

  return (
    <div className="shrink-0 border-t border-zinc-800 bg-zinc-900/95 backdrop-blur px-5 py-3.5 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Left: Selection summary & Format pills */}
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-md bg-indigo-500/20 text-indigo-300 text-xs font-semibold">
              {convertibleFiles.length} selected
            </span>
            <button
              type="button"
              onClick={onClearSelection}
              title="Clear selection"
              className="p-1 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <ArrowRight className="w-4 h-4 text-zinc-600 shrink-0" />

          <div className="flex flex-wrap items-center gap-1.5">
            {targets.map((fmt) => {
              const active = selectedTarget === fmt;
              return (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setSelectedTarget(fmt)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold uppercase tracking-wide transition-all ${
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

          {!isIntersection && selectedTarget && (
            <span className="text-xs text-amber-400/90">
              ({compatibleCount} of {convertibleFiles.length} support .{selectedTarget})
            </span>
          )}
        </div>

        {/* Right: Destination hint + Convert button */}
        <div className="flex items-center gap-4 ml-auto">
          {destinationControl}

          <button
            type="button"
            disabled={!selectedTarget || compatibleCount === 0}
            onClick={() => selectedTarget && onConvert(selectedTarget)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-lg shadow-indigo-500/20 transition-all"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              Convert {compatibleCount} {compatibleCount === 1 ? 'file' : 'files'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
