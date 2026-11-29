import React, { useEffect, useState } from 'react';
import { Check, RotateCcw, Save, Upload } from 'lucide-react';
import {
  DEFAULT_PLATFORM_SETTINGS,
  FONT_OPTIONS,
  TEMPLATE_LIST,
} from '../../config/templates';
import { useTheme } from '../../context/ThemeContext';
import {
  FIELD_LIMITS,
  type FontFamilyOption,
  type TemplateId,
} from '../../shared/types';
import { TemplateBrandLogo } from '../TemplateBrandLogo';

export const BrandingTemplatesTab: React.FC = () => {
  const { settings, updateGlobalSettings, resolveTemplate } = useTheme();
  const theme = resolveTemplate();

  const [selectedTemplate, setSelectedTemplate] = useState<TemplateId>(settings.selectedTemplate);
  const [useCustomBranding, setUseCustomBranding] = useState(settings.useCustomBranding);
  const [platformName, setPlatformName] = useState(settings.platformName);
  const [operatorDisclosure, setOperatorDisclosure] = useState(settings.operatorDisclosure);
  const [customLogoDataUrl, setCustomLogoDataUrl] = useState(settings.customLogoDataUrl);
  const [primaryColor, setPrimaryColor] = useState(settings.primaryColor);
  const [secondaryColor, setSecondaryColor] = useState(settings.secondaryColor);
  const [accentColor, setAccentColor] = useState(settings.accentColor);
  const [fontFamily, setFontFamily] = useState<FontFamilyOption>(settings.fontFamily);

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedTemplate(settings.selectedTemplate);
    setUseCustomBranding(settings.useCustomBranding);
    setPlatformName(settings.platformName);
    setOperatorDisclosure(settings.operatorDisclosure);
    setCustomLogoDataUrl(settings.customLogoDataUrl);
    setPrimaryColor(settings.primaryColor);
    setSecondaryColor(settings.secondaryColor);
    setAccentColor(settings.accentColor);
    setFontFamily(settings.fontFamily);
  }, [settings]);

  const handleTemplateSelect = async (tplId: TemplateId) => {
    setSelectedTemplate(tplId);
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      await updateGlobalSettings({
        ...settings,
        selectedTemplate: tplId,
        platformName,
        operatorDisclosure,
        useCustomBranding,
        customLogoDataUrl,
        primaryColor,
        secondaryColor,
        accentColor,
        fontFamily,
      });
      setMessage(`Global template updated across all layers.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update global template.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 220 * 1024) {
      setError('Logo image must be under 220 KB for fast invitation loading.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomLogoDataUrl(reader.result);
        setUseCustomBranding(true);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      await updateGlobalSettings({
        ...settings,
        selectedTemplate,
        useCustomBranding,
        platformName: platformName.trim() || 'ConnectSphere',
        operatorDisclosure:
          operatorDisclosure.trim() || DEFAULT_PLATFORM_SETTINGS.operatorDisclosure,
        customLogoDataUrl,
        primaryColor,
        secondaryColor,
        accentColor,
        fontFamily,
      });
      setMessage('Branding and template preferences persisted to Firestore.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save branding.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Global 4-Template Selector */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-semibold text-slate-900">
            Global Conferencing Template Selector
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Select a visual template below. The entire platform—Admin Dashboard, Invitation Pages,
            and Live Conferencing Rooms—updates immediately without altering the underlying WebRTC
            engine.
          </p>
        </div>

        {message && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
            {message}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {TEMPLATE_LIST.map((tpl) => {
            const isSelected = selectedTemplate === tpl.id;
            return (
              <div
                key={tpl.id}
                style={{
                  borderColor: isSelected ? tpl.primaryColor : '#E2E8F0',
                }}
                className={`p-5 rounded-xl border-2 transition-colors flex flex-col justify-between gap-4 ${
                  isSelected ? 'bg-slate-50/70' : 'bg-white'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <TemplateBrandLogo
                      templateId={tpl.id}
                      platformName={platformName || 'ConnectSphere'}
                      primaryColor={tpl.primaryColor}
                    />
                    {isSelected && (
                      <span
                        style={{ color: tpl.primaryColor }}
                        className="inline-flex items-center gap-1 text-xs font-semibold"
                      >
                        <Check className="w-4 h-4" />
                        <span>Active</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{tpl.tagline}</p>
                  <div className="flex items-center gap-2 pt-1">
                    <span
                      style={{ backgroundColor: tpl.primaryColor }}
                      className="w-5 h-5 rounded border border-black/10"
                      title={`Primary ${tpl.primaryColor}`}
                    />
                    <span
                      style={{ backgroundColor: tpl.secondaryColor }}
                      className="w-5 h-5 rounded border border-black/10"
                      title={`Secondary ${tpl.secondaryColor}`}
                    />
                    <span
                      style={{ backgroundColor: tpl.darkRoomBg }}
                      className="w-5 h-5 rounded border border-black/10"
                      title={`Room Dark ${tpl.darkRoomBg}`}
                    />
                    <span className="text-[11px] text-slate-500 ml-1">
                      Font: {tpl.fontFamily}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-[11px] text-slate-500 truncate max-w-[230px]">
                    {tpl.disclosureNote}
                  </span>
                  <button
                    type="button"
                    disabled={saving || isSelected}
                    onClick={() => void handleTemplateSelect(tpl.id)}
                    style={{
                      backgroundColor: isSelected ? '#E2E8F0' : tpl.primaryColor,
                      color: isSelected ? '#475569' : '#FFFFFF',
                    }}
                    className={`px-3.5 py-1.5 text-xs font-semibold shrink-0 disabled:cursor-default ${tpl.buttonRadiusClass}`}
                  >
                    {isSelected ? 'Selected' : 'Apply Template'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Custom Branding & Operator Disclosure */}
      <form
        onSubmit={handleSaveCustom}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Platform Identity &amp; Custom Branding Override
            </h2>
            <p className="text-xs text-slate-500">
              Configure your platform name, operator disclosure, custom logo asset, palette, and
              typography.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={useCustomBranding}
              onChange={(e) => setUseCustomBranding(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>Enable Custom Brand Override</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Platform Name
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.PLATFORM_NAME_MAX}
              value={platformName}
              onChange={(e) => setPlatformName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Typography Pairing
            </label>
            <select
              value={fontFamily}
              onChange={(e) => setFontFamily(e.target.value as FontFamilyOption)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Platform Operator Disclosure
            </label>
            <textarea
              rows={2}
              maxLength={FIELD_LIMITS.DISCLOSURE_MAX}
              value={operatorDisclosure}
              onChange={(e) => setOperatorDisclosure(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Custom Logo Upload (PNG / SVG / JPG)
            </label>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Upload Logo</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
              {customLogoDataUrl && (
                <button
                  type="button"
                  onClick={() => setCustomLogoDataUrl('')}
                  className="inline-flex items-center gap-1 text-xs text-rose-600 hover:underline"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clear Logo</span>
                </button>
              )}
            </div>
            {customLogoDataUrl && (
              <div className="mt-3 p-3 border border-slate-200 rounded-lg bg-slate-50 inline-block">
                <img
                  src={customLogoDataUrl}
                  alt="Custom brand logo preview"
                  referrerPolicy="no-referrer"
                  className="h-9 w-auto object-contain"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Primary</label>
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="w-full h-10 p-1 rounded border border-slate-300 cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Secondary</label>
              <input
                type="color"
                value={secondaryColor}
                onChange={(e) => setSecondaryColor(e.target.value)}
                className="w-full h-10 p-1 rounded border border-slate-300 cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Accent</label>
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="w-full h-10 p-1 rounded border border-slate-300 cursor-pointer"
              />
            </div>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            style={{ backgroundColor: theme.primaryColor }}
            className={`inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white hover:opacity-95 ${theme.template.buttonRadiusClass}`}
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Branding Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
