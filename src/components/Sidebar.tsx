import React from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Bug,
  Camera,
  Database,
  FileSpreadsheet,
  FileText,
  GitCompare,
  HeartPulse,
  Home,
  Layers,
  Lightbulb,
  Sprout,
  TrendingUp,
  X,
} from 'lucide-react';
import type { NavigationTab } from '../types/agriculture';

interface SidebarProps {
  activeTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavGroup {
  label: string;
  items: Array<{
    id: NavigationTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview & Data',
    items: [
      { id: 'home', label: 'Home Dashboard', icon: Home },
      { id: 'dataset', label: 'Dataset Upload & Cleaning', icon: Database },
      { id: 'analysis', label: 'Data Analysis', icon: BarChart3 },
    ],
  },
  {
    label: 'XGBoost Yield Prediction',
    items: [
      { id: 'prediction', label: 'Crop Yield Prediction', icon: TrendingUp },
      { id: 'batch-prediction', label: 'Batch Yield Prediction', icon: FileSpreadsheet },
      { id: 'performance', label: 'Model Performance', icon: Activity },
      { id: 'importance', label: 'Feature Importance', icon: Layers },
    ],
  },
  {
    label: 'Crop Vision & Pathology',
    items: [
      { id: 'image-hub', label: 'Crop Image Analysis', icon: Camera },
      { id: 'crop-identification', label: 'Crop Identification', icon: Sprout },
      { id: 'disease-detection', label: 'Disease Detection', icon: Bug },
      { id: 'crop-health', label: 'Crop Health Analysis', icon: HeartPulse },
    ],
  },
  {
    label: 'Comparison & Reporting',
    items: [
      { id: 'comparison', label: 'Dataset Comparison', icon: GitCompare },
      { id: 'insights', label: 'Agricultural Insights', icon: Lightbulb },
      { id: 'reports', label: 'Reports', icon: FileText },
      { id: 'about', label: 'About Project', icon: BookOpen },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
}) => {
  const handlePick = (id: NavigationTab) => {
    onSelectTab(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="cy-grain relative flex h-full flex-col overflow-hidden rounded-[1.75rem] bg-gradient-to-b from-[#0b2a1f] via-[#06180f] to-[#04110b] text-emerald-50 shadow-[0_30px_60px_-30px_rgba(6,24,15,0.8)] ring-1 ring-white/10">
      <div className="flex items-center justify-between px-5 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#c6f432] to-[#10b981] text-[#06180f] shadow-[0_0_24px_rgba(198,244,50,0.45)]">
            <Sprout className="h-5 w-5" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
            CropYield AI
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-md p-1.5 text-emerald-200 hover:bg-emerald-900/60 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Primary Navigation" className="flex-1 overflow-y-auto px-3 pb-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-wide text-[#c6f432]/70">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handlePick(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`relative flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13.5px] font-medium transition-colors whitespace-nowrap ${
                        active ? 'text-[#06180f]' : 'text-emerald-100/80 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="cy-nav-pill"
                          className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#c6f432] to-[#7ff0b0] shadow-[0_0_24px_rgba(198,244,50,0.35)]"
                          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        />
                      )}
                      <Icon
                        className={`relative h-4 w-4 shrink-0 ${
                          active ? 'text-[#06180f]' : 'text-emerald-300/80'
                        }`}
                      />
                      <span className="relative truncate">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mx-3 mb-3 rounded-2xl bg-white/5 px-4 py-3 text-xs text-emerald-200/75 ring-1 ring-white/10">
        <p className="font-medium text-emerald-100">XGBoost + Vision Suite</p>
        <p className="mt-0.5 leading-relaxed">
          Tabular yield regression and TensorFlow.js crop image inference
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-72 lg:shrink-0">
        <div className="sticky top-0 h-screen p-3">{navContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};
