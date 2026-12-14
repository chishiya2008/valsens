import React from 'react';
import { AppTab } from '../types/sensitivity';

interface TopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onStartTest: () => void;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string }> = [
  { id: 'profil', label: 'Profils' },
  { id: 'calibration', label: 'Calibration' },
  { id: 'analyse', label: 'Analyse IA' },
  { id: 'convertisseur', label: 'Convertisseur' },
];

export const TopBar: React.FC<TopBarProps> = ({ activeTab, onSelectTab, onStartTest }) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0B0F17]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
        <button
          type="button"
          onClick={() => onSelectTab('profil')}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF4655] rounded-sm"
        >
          ValSens
        </button>

        <nav aria-label="Navigation principale" className="flex items-center gap-6 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF4655] rounded-sm ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#FF4655]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onStartTest}
            className="rounded-lg bg-[#FF4655] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#E13847] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF4655]"
          >
            Lancer un test
          </button>
        </div>
      </div>
    </header>
  );
};
