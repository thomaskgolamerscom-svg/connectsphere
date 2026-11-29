import React, { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, Send, Shield, XCircle } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { fetchTelegramStatus, sendTelegramTest } from '../../services/notificationService';
import type { TelegramConfigStatus, TelegramDispatchResultItem } from '../../shared/types';

export const TelegramConfigTab: React.FC = () => {
  const { settings, updateGlobalSettings, resolveTemplate } = useTheme();
  const theme = resolveTemplate();

  const [status, setStatus] = useState<TelegramConfigStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [primaryEnabled, setPrimaryEnabled] = useState(settings.telegramPrimaryEnabled);
  const [secondaryEnabled, setSecondaryEnabled] = useState(settings.telegramSecondaryEnabled);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResults, setTestResults] = useState<TelegramDispatchResultItem[] | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setPrimaryEnabled(settings.telegramPrimaryEnabled);
    setSecondaryEnabled(settings.telegramSecondaryEnabled);
  }, [settings.telegramPrimaryEnabled, settings.telegramSecondaryEnabled]);

  const loadStatus = async () => {
    setLoadingStatus(true);
    try {
      const result = await fetchTelegramStatus();
      setStatus(result);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const handleSaveRouting = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      await updateGlobalSettings({
        ...settings,
        telegramPrimaryEnabled: primaryEnabled,
        telegramSecondaryEnabled: secondaryEnabled,
      });
      setFeedback('Telegram routing preferences saved.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestDispatch = async () => {
    setTesting(true);
    setTestResults(null);
    setFeedback(null);
    try {
      const results = await sendTelegramTest({
        primaryEnabled: true,
        secondaryEnabled: true,
        platformName: settings.platformName,
      });
      setTestResults(results);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Test dispatch failed.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Server Environment Status */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Server-Side Telegram Bot Configuration
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Bot tokens and chat IDs are read exclusively from server environment variables and are
              never exposed to meeting participants.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadStatus()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
            <span>Check Status</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">Primary Group</span>
              {status?.primaryGroupConfigured ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Configured</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                  <XCircle className="w-4 h-4" />
                  <span>Awaiting Env Vars</span>
                </span>
              )}
            </div>
            <div className="text-xs text-slate-600">
              Chat ID: <span className="font-mono">{status?.maskedPrimaryId || 'Loading...'}</span>
            </div>
            <p className="text-xs text-slate-500">
              Receives alerts for invitation openings, join button clicks, and participant
              registrations.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">Secondary Group</span>
              {status?.secondaryGroupConfigured ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Configured</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                  <XCircle className="w-4 h-4" />
                  <span>Awaiting Env Vars</span>
                </span>
              )}
            </div>
            <div className="text-xs text-slate-600">
              Chat ID:{' '}
              <span className="font-mono">{status?.maskedSecondaryId || 'Loading...'}</span>
            </div>
            <p className="text-xs text-slate-500">
              Receives participant registration alerts (Host, Email, and Password) alongside the
              primary group.
            </p>
          </div>
        </div>
      </section>

      {/* Routing Controls & Live Test */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-semibold text-slate-900">Event Routing &amp; Testing</h2>
          <p className="text-xs text-slate-500">
            Enable or pause delivery to either Telegram group without modifying server secrets.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex items-center gap-3 p-3.5 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
            <input
              type="checkbox"
              checked={primaryEnabled}
              onChange={(e) => setPrimaryEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <div>
              <div className="text-sm font-medium text-slate-900">
                Enable Primary Group Notifications
              </div>
              <div className="text-xs text-slate-500">
                Routes to <code className="font-mono">TELEGRAM_PRIMARY_CHAT_ID</code>
              </div>
            </div>
          </label>

          <label className="flex items-center gap-3 p-3.5 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
            <input
              type="checkbox"
              checked={secondaryEnabled}
              onChange={(e) => setSecondaryEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <div>
              <div className="text-sm font-medium text-slate-900">
                Enable Secondary Group Notifications
              </div>
              <div className="text-xs text-slate-500">
                Routes to <code className="font-mono">TELEGRAM_SECONDARY_CHAT_ID</code>
              </div>
            </div>
          </label>
        </div>

        {feedback && (
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800">
            {feedback}
          </div>
        )}

        {testResults && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="text-xs font-semibold text-slate-800">Test Alert Dispatch Results</div>
            {testResults.map((res) => {
              const isSent = res.deliveryStatus === 'sent';
              const isFailed = res.deliveryStatus === 'failed';
              return (
                <div
                  key={res.groupTarget}
                  className="text-xs flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2"
                >
                  <span className="font-semibold text-slate-800 capitalize">
                    {res.groupTarget} Group (
                    {res.groupTarget === 'primary'
                      ? 'TELEGRAM_PRIMARY_CHAT_ID'
                      : 'TELEGRAM_SECONDARY_CHAT_ID'}
                    ):
                  </span>
                  <span
                    className={`font-semibold ${
                      isSent
                        ? 'text-emerald-700'
                        : isFailed
                          ? 'text-rose-700'
                          : 'text-amber-700'
                    }`}
                  >
                    {res.deliveryStatus}
                  </span>
                  {res.errorMessage && (
                    <span
                      className={`font-mono ${isFailed ? 'text-rose-700' : 'text-slate-600'}`}
                    >
                      — {res.errorMessage}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveRouting()}
            style={{ backgroundColor: theme.primaryColor }}
            className={`px-4 py-2 text-xs font-semibold text-white hover:opacity-95 ${theme.template.buttonRadiusClass}`}
          >
            {saving ? 'Saving...' : 'Save Routing Settings'}
          </button>

          <button
            type="button"
            disabled={testing}
            onClick={() => void handleTestDispatch()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{testing ? 'Sending Test Alert...' : 'Send Test Alert'}</span>
          </button>
        </div>
      </section>

      {/* Setup Instructions */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Shield className="w-4 h-4 text-slate-600" />
          <span>Required Server Environment Variables</span>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          Configure these variables in your <code className="font-mono bg-slate-100 px-1">.env</code>{' '}
          file locally or in AI Studio Secrets before deploying:
        </p>
        <pre className="p-3.5 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto">
{`TELEGRAM_BOT_TOKEN=123456789:ABCdef...
TELEGRAM_PRIMARY_CHAT_ID=-1001234567890
TELEGRAM_SECONDARY_CHAT_ID=-1009876543210`}
        </pre>
      </section>
    </div>
  );
};
