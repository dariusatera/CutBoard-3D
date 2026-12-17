'use client';

import { Box, Calculator } from 'lucide-react';
import { cn } from '@/lib/utils';

export type WorkspaceTab = 'cabinet3d' | 'cutlist';

export interface WorkspaceTabsProps {
  activeTab: WorkspaceTab;
  onChange: (tab: WorkspaceTab) => void;
}

const TABS: ReadonlyArray<{
  id: WorkspaceTab;
  label: string;
  icon: typeof Box;
}> = [
  { id: 'cabinet3d', label: '1. Desain Kabinet 3D', icon: Box },
  { id: 'cutlist', label: '2. Kalkulator Potong Triplek', icon: Calculator },
];

export function WorkspaceTabs({ activeTab, onChange }: WorkspaceTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Mode aplikasi"
      className="flex items-center gap-1 sm:gap-2 overflow-x-auto"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const active = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              'inline-flex items-center gap-2 h-11 px-3 sm:px-4 text-sm font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer',
              active
                ? 'border-blue-700 text-blue-800'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
