import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  CONFERENCING_TEMPLATES,
  DEFAULT_PLATFORM_SETTINGS,
  type ConferencingTemplateConfig,
} from '../config/templates';
import {
  savePlatformSettings,
  subscribePlatformSettings,
} from '../services/firestoreService';
import type { PlatformSettings, TemplateId } from '../shared/types';

interface ThemeContextValue {
  settings: PlatformSettings;
  isLoaded: boolean;
  resolveTemplate: (overrideTemplateId?: TemplateId, useGlobal?: boolean) => {
    template: ConferencingTemplateConfig;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    fontFamily: string;
    platformName: string;
    operatorDisclosure: string;
    customLogoDataUrl: string;
  };
  updateGlobalSettings: (next: PlatformSettings) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const unsub = subscribePlatformSettings((next) => {
      setSettings(next);
      setIsLoaded(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const base = CONFERENCING_TEMPLATES[settings.selectedTemplate] || CONFERENCING_TEMPLATES.zoom;
    const primary = settings.useCustomBranding ? settings.primaryColor : base.primaryColor;
    const secondary = settings.useCustomBranding ? settings.secondaryColor : base.secondaryColor;
    const accent = settings.useCustomBranding ? settings.accentColor : base.accentColor;
    const font = settings.useCustomBranding ? settings.fontFamily : base.fontFamily;

    const root = document.documentElement;
    root.style.setProperty('--cs-primary', primary);
    root.style.setProperty('--cs-secondary', secondary);
    root.style.setProperty('--cs-accent', accent);
    root.style.setProperty(
      '--cs-font-family',
      `"${font}", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`
    );
  }, [settings]);

  const value = useMemo<ThemeContextValue>(() => {
    const resolveTemplate = (overrideTemplateId?: TemplateId, useGlobal = true) => {
      const activeId: TemplateId =
        !useGlobal && overrideTemplateId ? overrideTemplateId : settings.selectedTemplate;
      const template = CONFERENCING_TEMPLATES[activeId] || CONFERENCING_TEMPLATES.zoom;

      const primaryColor = settings.useCustomBranding ? settings.primaryColor : template.primaryColor;
      const secondaryColor = settings.useCustomBranding
        ? settings.secondaryColor
        : template.secondaryColor;
      const accentColor = settings.useCustomBranding ? settings.accentColor : template.accentColor;
      const fontFamily = settings.useCustomBranding ? settings.fontFamily : template.fontFamily;

      return {
        template,
        primaryColor,
        secondaryColor,
        accentColor,
        fontFamily,
        platformName: settings.platformName || 'ConnectSphere',
        operatorDisclosure:
          settings.operatorDisclosure || DEFAULT_PLATFORM_SETTINGS.operatorDisclosure,
        customLogoDataUrl: settings.useCustomBranding ? settings.customLogoDataUrl : '',
      };
    };

    const updateGlobalSettings = async (next: PlatformSettings) => {
      await savePlatformSettings(next, 'operator');
      setSettings(next);
    };

    return {
      settings,
      isLoaded,
      resolveTemplate,
      updateGlobalSettings,
    };
  }, [settings, isLoaded]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
