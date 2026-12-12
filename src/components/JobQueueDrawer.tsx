import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  FolderOpen,
  Trash2,
  ChevronRight,
  ChevronLeft,
  Layers,
} from 'lucide-react';
import type { ConversionJob } from '../types/morph';

interface JobQueueDrawerProps {
  jobs: ConversionJob[];
  isOpen: boolean;
  onToggle: () => void;
  onClearDone: () => void;
  onOpenOutput: (outputPath: string) => void;
}

export const JobQueueDrawer: React.FC<JobQueueDrawerProps> = ({
  jobs,
  isOpen,
  onToggle,
  onClearDone,
  onOpenOutput,
}) => {
  const activeCount = jobs.filter(
    (j) => j.status === 'queued' || j.status === 'running',
  ).length;
  const doneCount = jobs.filter(
    (j) => j.status === 'done' || j.status === 'error',
  ).length;

  if (!isOpen) {
    return (
      <div className="fixed bottom-5 right-5 z-30">
        <button
          type="button"
          onClick={onToggle}
          className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 shadow-2xl text-sm font-medium text-zinc-200 transition-all"
        >
          {activeCount > 0 ? (
            <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" />
          ) : (
            <Layers className="w-4 h-4 text-zinc-400" />
          )}
          <span>Jobs</span>
          {jobs.length > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-md text-xs font-semibold ${
                activeCount > 0
                  ? 'bg-indigo-500/20 text-indigo-300'
                  : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              {jobs.length}
            </span>
          )}
          <ChevronLeft className="w-4 h-4 text-zinc-500" />
        </button>
      </div>
    );
  }

  return (
    <aside className="w-80 shrink-0 bg-zinc-950 border-l border-zinc-800/80 flex flex-col h-full">
      {/* Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-zinc-800/80">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-indigo-400" />
          <h2 className="text-sm font-semibold text-zinc-100">Conversion Queue</h2>
          {jobs.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-zinc-800 text-zinc-300 text-xs font-medium">
              {jobs.length}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {doneCount > 0 && (
            <button
              type="button"
              onClick={onClearDone}
              title="Clear completed jobs"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear done</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggle}
            title="Collapse queue"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Job List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {jobs.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 text-zinc-500">
            <Layers className="w-8 h-8 mb-2 opacity-40" />
            <p className="text-sm font-medium text-zinc-400">No conversions yet</p>
            <p className="text-xs mt-1">
              Select files and pick a target format to start converting.
            </p>
          </div>
        ) : (
          jobs.map((job) => (
            <div
              key={job.id}
              className="rounded-xl bg-zinc-900/80 border border-zinc-800/80 p-3 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-zinc-200 truncate" title={job.fileName}>
                    {job.fileName}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 text-[11px] text-zinc-400">
                    <span className="uppercase font-mono">{job.sourceExt.replace(/^\./, '')}</span>
                    <span>→</span>
                    <span className="uppercase font-mono text-indigo-300 font-semibold">
                      {job.targetExt.replace(/^\./, '')}
                    </span>
                  </div>
                </div>

                {/* Status Icon */}
                <div className="shrink-0 mt-0.5">
                  {job.status === 'queued' && (
                    <span title="Queued">
                      <Clock className="w-4 h-4 text-zinc-400" />
                    </span>
                  )}
                  {job.status === 'running' && (
                    <span title="Converting...">
                      <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" />
                    </span>
                  )}
                  {job.status === 'done' && (
                    <span title="Completed">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    </span>
                  )}
                  {job.status === 'error' && (
                    <span title="Failed">
                      <AlertCircle className="w-4 h-4 text-rose-400" />
                    </span>
                  )}
                </div>
              </div>

              {job.status === 'error' && job.error && (
                <div className="text-[11px] text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-2.5 py-1.5 break-words">
                  {job.error}
                </div>
              )}

              {job.status === 'done' && job.outputPath && (
                <div className="flex items-center justify-end pt-0.5">
                  <button
                    type="button"
                    onClick={() => onOpenOutput(job.outputPath!)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 transition-colors"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Open folder</span>
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </aside>
  );
};
