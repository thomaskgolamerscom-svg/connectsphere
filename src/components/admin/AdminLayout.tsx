import React, { useState } from 'react';
import {
  CalendarPlus,
  FolderKanban,
  Menu,
  Palette,
  Radio,
  Send,
  Settings,
  X,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { TemplateBrandLogo } from '../TemplateBrandLogo';

export type AdminTabId =
  | 'create'
  | 'all-meetings'
  | 'active-meetings'
  | 'telegram'
  | 'branding'
  | 'account';

interface AdminLayoutProps {
  activeTab: AdminTabId;
  onSelectTab: (tab: AdminTabId) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: AdminTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'create', label: 'Create Meeting', icon: CalendarPlus },
  { id: 'all-meetings', label: 'All Meetings', icon: FolderKanban },
  { id: 'active-meetings', label: 'Active Meetings', icon: Radio },
  { id: 'telegram', label: 'Telegram Config', icon: Send },
  { id: 'branding', label: 'Branding & Templates', icon: Palette },
  { id: 'account', label: 'Platform Settings', icon: Settings },
];

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  activeTab,
  onSelectTab,
  children,
}) => {
  const { resolveTemplate } = useTheme();
  const theme = resolveTemplate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const activeNav = NAV_ITEMS.find((item) => item.id === activeTab) || NAV_ITEMS[0];

  const handleSelect = (id: AdminTabId) => {
    onSelectTab(id);
    setMobileNavOpen(false);
  };

  return (
    <div
      style={{ backgroundColor: theme.template.lightSurfaceBg }}
      className="min-h-screen flex text-slate-900"
    >
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 bg-white border-r border-slate-200 shrink-0">
        <div className="px-5 py-4 border-b border-slate-200">
          <TemplateBrandLogo
            templateId={theme.template.id}
            platformName={theme.platformName}
            customLogoDataUrl={theme.customLogoDataUrl}
            primaryColor={theme.primaryColor}
            size="sm"
          />
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto cs-scroll-light">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                style={
                  isActive
                    ? { backgroundColor: `${theme.primaryColor}12`, color: theme.primaryColor }
                    : undefined
                }
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  isActive
                    ? 'font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200">
          <div className="text-xs font-semibold text-slate-900 truncate">{theme.platformName}</div>
          <div className="text-xs text-slate-500 mt-0.5 truncate">
            {theme.template.shortLabel} Workspace
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <TemplateBrandLogo
                templateId={theme.template.id}
                platformName={theme.platformName}
                customLogoDataUrl={theme.customLogoDataUrl}
                primaryColor={theme.primaryColor}
                size="sm"
              />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    style={
                      isActive
                        ? { backgroundColor: `${theme.primaryColor}12`, color: theme.primaryColor }
                        : undefined
                    }
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                      isActive ? 'font-semibold' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-xs text-slate-500">
                {theme.platformName} · {theme.template.shortLabel} Template
              </div>
              <h1 className="text-lg font-bold text-slate-900 truncate">{activeNav.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeTab !== 'create' && (
              <button
                type="button"
                onClick={() => onSelectTab('create')}
                style={{ backgroundColor: theme.primaryColor }}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:opacity-95 transition-opacity whitespace-nowrap ${theme.template.buttonRadiusClass}`}
              >
                <CalendarPlus className="w-4 h-4" />
                <span>New Meeting</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
