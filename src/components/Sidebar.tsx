import React from 'react';
import {
  Folder,
  HardDrive,
  Settings,
  Sparkles,
  Download,
  FileText,
  Image as ImageIcon,
  Monitor,
} from 'lucide-react';
import type { QuickAccessItem } from '../types/morph';

interface SidebarProps {
  items: QuickAccessItem[];
  currentPath: string;
  onNavigate: (dirPath: string) => void;
  onOpenSettings: () => void;
}

function getQuickAccessIcon(item: QuickAccessItem) {
  if (item.kind === 'drive') {
    return <HardDrive className="w-4 h-4 shrink-0" />;
  }
  const label = item.label.toLowerCase();
  if (label.includes('desktop')) return <Monitor className="w-4 h-4 shrink-0" />;
  if (label.includes('download')) return <Download className="w-4 h-4 shrink-0" />;
  if (label.includes('document')) return <FileText className="w-4 h-4 shrink-0" />;
  if (label.includes('picture') || label.includes('photo')) {
    return <ImageIcon className="w-4 h-4 shrink-0" />;
  }
  return <Folder className="w-4 h-4 shrink-0" />;
}

function normalizePath(p: string): string {
  return p.replace(/[\\/]+$/, '').toLowerCase();
}

export const Sidebar: React.FC<SidebarProps> = ({
  items,
  currentPath,
  onNavigate,
  onOpenSettings,
}) => {
  const folders = items.filter((i) => i.kind === 'folder');
  const drives = items.filter((i) => i.kind === 'drive');
  const normalizedCurrent = normalizePath(currentPath);

  return (
    <aside className="w-60 shrink-0 bg-zinc-950 border-r border-zinc-800/80 flex flex-col h-full">
      {/* App Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-zinc-800/80">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-zinc-100 leading-none">
              Morph
            </h1>
            <span className="text-[11px] text-zinc-500 font-medium">
              Offline Converter
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          title="Settings"
          className="p-2 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 transition-colors"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* Quick Access */}
        <div>
          <div className="px-2 mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            Quick Access
          </div>
          <ul className="space-y-0.5">
            {folders.map((item) => {
              const active = normalizedCurrent === normalizePath(item.path);
              return (
                <li key={item.path}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.path)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors text-left ${
                      active
                        ? 'bg-indigo-500/15 text-indigo-300 font-medium'
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900'
                    }`}
                  >
                    <span className={active ? 'text-indigo-400' : 'text-zinc-500'}>
                      {getQuickAccessIcon(item)}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Drives */}
        <div>
          <div className="px-2 mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            Drives
          </div>
          <ul className="space-y-0.5">
            {drives.map((item) => {
              const active = normalizedCurrent === normalizePath(item.path);
              return (
                <li key={item.path}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.path)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors text-left ${
                      active
                        ? 'bg-indigo-500/15 text-indigo-300 font-medium'
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900'
                    }`}
                  >
                    <span className={active ? 'text-indigo-400' : 'text-zinc-500'}>
                      {getQuickAccessIcon(item)}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      {/* Footer Hint */}
      <div className="p-3 border-t border-zinc-800/80 text-[11px] text-zinc-500">
        100% local &amp; offline processing
      </div>
    </aside>
  );
};
