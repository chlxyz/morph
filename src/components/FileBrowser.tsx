import React, { useMemo, useState } from 'react';
import {
  ArrowUp,
  ChevronRight,
  Folder,
  FileText,
  Image as ImageIcon,
  File as FileIcon,
  Search,
  CheckSquare,
  UploadCloud,
  Check,
  Loader2,
} from 'lucide-react';
import type { FileEntry } from '../types/morph';

type CategoryFilter = 'all' | 'document' | 'image';

interface FileBrowserProps {
  currentPath: string;
  parentPath: string | null;
  entries: FileEntry[];
  loading: boolean;
  error: string | null;
  selectedPaths: Set<string>;
  onNavigate: (dirPath: string) => void;
  onToggleSelect: (entry: FileEntry) => void;
  onSelectAllConvertible: (convertibleEntries: FileEntry[]) => void;
  onDropFiles: (filePaths: string[]) => void;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, i);
  return `${val.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function formatDate(timestamp: number): string {
  if (!timestamp) return '—';
  const d = new Date(timestamp);
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function buildBreadcrumbs(fullPath: string): { label: string; path: string }[] {
  if (!fullPath) return [];
  const normalized = fullPath.replace(/\//g, '\\');
  const parts = normalized.split('\\').filter(Boolean);
  const crumbs: { label: string; path: string }[] = [];
  let acc = '';
  parts.forEach((part, idx) => {
    if (idx === 0 && part.endsWith(':')) {
      acc = `${part}\\`;
      crumbs.push({ label: part, path: acc });
    } else {
      acc = acc.endsWith('\\') ? `${acc}${part}` : `${acc}\\${part}`;
      crumbs.push({ label: part, path: acc });
    }
  });
  return crumbs;
}

function getFileIcon(entry: FileEntry) {
  if (entry.isDirectory) {
    return <Folder className="w-4 h-4 text-amber-400 shrink-0" />;
  }
  if (entry.category === 'document') {
    return <FileText className="w-4 h-4 text-sky-400 shrink-0" />;
  }
  if (entry.category === 'image') {
    return <ImageIcon className="w-4 h-4 text-emerald-400 shrink-0" />;
  }
  return <FileIcon className="w-4 h-4 text-zinc-500 shrink-0" />;
}

export const FileBrowser: React.FC<FileBrowserProps> = ({
  currentPath,
  parentPath,
  entries,
  loading,
  error,
  selectedPaths,
  onNavigate,
  onToggleSelect,
  onSelectAllConvertible,
  onDropFiles,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [isDragging, setIsDragging] = useState(false);

  const breadcrumbs = useMemo(() => buildBreadcrumbs(currentPath), [currentPath]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (q && !entry.name.toLowerCase().includes(q)) {
        return false;
      }
      if (category === 'all') return true;
      if (entry.isDirectory) return true;
      return entry.category === category;
    });
  }, [entries, search, category]);

  const convertibleInView = useMemo(
    () =>
      filteredEntries.filter(
        (e) => !e.isDirectory && e.supportedTargets.length > 0,
      ),
    [filteredEntries],
  );

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const droppedPaths: string[] = [];
    const files = Array.from(e.dataTransfer.files);
    for (const f of files) {
      const electronFile = f as File & { path?: string };
      if (electronFile.path) {
        droppedPaths.push(electronFile.path);
      }
    }
    if (droppedPaths.length > 0) {
      onDropFiles(droppedPaths);
    }
  };

  return (
    <div
      className="relative flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-zinc-950"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Top Toolbar */}
      <div className="shrink-0 border-b border-zinc-800/80 bg-zinc-950/90 px-4 py-3 space-y-2.5">
        {/* Row 1: Up button + Breadcrumbs */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            disabled={!parentPath}
            onClick={() => parentPath && onNavigate(parentPath)}
            title="Up one level"
            className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
          >
            <ArrowUp className="w-4 h-4" />
          </button>

          <div className="flex-1 flex items-center gap-1 overflow-x-auto bg-zinc-900/70 border border-zinc-800/80 rounded-lg px-2.5 py-1.5 min-w-0">
            {breadcrumbs.length === 0 ? (
              <span className="text-xs text-zinc-500">Select a folder</span>
            ) : (
              breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={crumb.path}>
                  {idx > 0 && (
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate(crumb.path)}
                    className={`text-xs px-1.5 py-0.5 rounded hover:bg-zinc-800 transition-colors truncate max-w-[180px] ${
                      idx === breadcrumbs.length - 1
                        ? 'text-zinc-100 font-medium'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {crumb.label}
                  </button>
                </React.Fragment>
              ))
            )}
          </div>
        </div>

        {/* Row 2: Search + Category Pills + Select All Convertible */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-1 min-w-[200px] max-w-sm">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter files..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500/70 transition-colors"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Category Filter Pills */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-900 border border-zinc-800">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'document', label: 'Documents' },
                  { id: 'image', label: 'Images' },
                ] as { id: CategoryFilter; label: string }[]
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setCategory(pill.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    category === pill.id
                      ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* Select All Convertible */}
            <button
              type="button"
              disabled={convertibleInView.length === 0}
              onClick={() => onSelectAllConvertible(convertibleInView)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <CheckSquare className="w-3.5 h-3.5 text-indigo-400" />
              <span>Select All Convertible ({convertibleInView.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* File Table */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="h-full flex items-center justify-center text-zinc-400 gap-2 text-sm">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
            <span>Loading folder...</span>
          </div>
        ) : error ? (
          <div className="p-6 text-center text-sm text-rose-400">{error}</div>
        ) : filteredEntries.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-zinc-500 p-6">
            <Folder className="w-10 h-10 mb-2 opacity-30" />
            <p className="text-sm font-medium text-zinc-400">No files found</p>
            <p className="text-xs mt-1">
              Try a different folder, search term, or drop files here to convert.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-zinc-950/95 backdrop-blur border-b border-zinc-800/80 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="w-10 py-2.5 pl-4 pr-2" />
                <th className="py-2.5 px-2">Name</th>
                <th className="py-2.5 px-3 w-32">Status</th>
                <th className="py-2.5 px-3 w-24 text-right">Size</th>
                <th className="py-2.5 pl-3 pr-4 w-32 text-right">Modified</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900/80 text-sm">
              {filteredEntries.map((entry) => {
                const isConvertible =
                  !entry.isDirectory && entry.supportedTargets.length > 0;
                const isSelected = selectedPaths.has(entry.path);

                return (
                  <tr
                    key={entry.path}
                    onClick={() => {
                      if (!entry.isDirectory) {
                        onToggleSelect(entry);
                      }
                    }}
                    onDoubleClick={() => {
                      if (entry.isDirectory) {
                        onNavigate(entry.path);
                      }
                    }}
                    className={`group transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-500/10 hover:bg-indigo-500/15'
                        : 'hover:bg-zinc-900/70'
                    }`}
                  >
                    {/* Checkbox */}
                    <td className="py-2.5 pl-4 pr-2">
                      {!entry.isDirectory ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleSelect(entry);
                          }}
                          className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                            isSelected
                              ? 'bg-indigo-500 border-indigo-500 text-white'
                              : 'border-zinc-700 bg-zinc-900 group-hover:border-zinc-500'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                        </button>
                      ) : (
                        <div className="w-4 h-4" />
                      )}
                    </td>

                    {/* Name & Icon */}
                    <td className="py-2.5 px-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {getFileIcon(entry)}
                        <span
                          className={`truncate ${
                            entry.isDirectory
                              ? 'text-zinc-200 font-medium'
                              : isSelected
                                ? 'text-indigo-200 font-medium'
                                : 'text-zinc-300'
                          }`}
                          title={entry.name}
                        >
                          {entry.name}
                        </span>
                      </div>
                    </td>

                    {/* Convertible Badge */}
                    <td className="py-2.5 px-3">
                      {entry.isDirectory ? (
                        <span className="text-xs text-zinc-600">Folder</span>
                      ) : isConvertible ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                          Convertible
                        </span>
                      ) : (
                        <span className="text-xs text-zinc-600">—</span>
                      )}
                    </td>

                    {/* Size */}
                    <td className="py-2.5 px-3 text-right text-xs text-zinc-400 tabular-nums">
                      {entry.isDirectory ? '—' : formatBytes(entry.size)}
                    </td>

                    {/* Modified */}
                    <td className="py-2.5 pl-3 pr-4 text-right text-xs text-zinc-500 tabular-nums">
                      {formatDate(entry.modifiedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Drag & Drop Overlay */}
      {isDragging && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-zinc-950/85 backdrop-blur-sm border-2 border-dashed border-indigo-500 m-3 rounded-2xl pointer-events-none">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto">
              <UploadCloud className="w-6 h-6" />
            </div>
            <p className="text-base font-semibold text-zinc-100">
              Drop files to Quick Convert
            </p>
            <p className="text-xs text-zinc-400">
              Converted files are saved to <code className="font-mono">./converted/</code>
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
