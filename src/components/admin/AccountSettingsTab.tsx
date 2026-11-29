import React, { useEffect, useState } from 'react';
import { Globe, Radio, Server } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { fetchIceServers } from '../../services/webrtcService';

export const AccountSettingsTab: React.FC = () => {
  const { settings, resolveTemplate } = useTheme();
  const theme = resolveTemplate();

  const [turnConfigured, setTurnConfigured] = useState(false);

  useEffect(() => {
    void fetchIceServers().then((res) => setTurnConfigured(res.turnConfigured));
  }, []);

  return (
    <div className="space-y-6">
      {/* Platform Overview */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Globe className="w-5 h-5 text-slate-700" />
          <h2 className="text-base font-semibold text-slate-900">Platform Workspace</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div>
            <div className="text-xs text-slate-500">Platform Name</div>
            <div className="font-semibold text-slate-900">{settings.platformName}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Active Visual Template</div>
            <div className="font-semibold text-slate-900">{theme.template.name}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Dashboard Access Mode</div>
            <div className="font-semibold text-slate-900">Direct Workspace (No Login Gate)</div>
          </div>
        </div>
      </section>

      {/* WebRTC Infrastructure Status */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2.5">
          <Radio className="w-5 h-5 text-slate-700" />
          <h2 className="text-base font-semibold text-slate-900">WebRTC NAT Traversal</h2>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          STUN Configuration: <strong className="text-emerald-700">Active (Google STUN)</strong> ·
          TURN Relay Server:{' '}
          <strong className={turnConfigured ? 'text-emerald-700' : 'text-amber-700'}>
            {turnConfigured
              ? 'Configured via TURN_URLS'
              : 'Optional — configure TURN_URLS, TURN_USERNAME, TURN_CREDENTIAL in .env for restrictive corporate firewalls'}
          </strong>
        </p>
      </section>

      {/* Signaling & Database Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2.5">
          <Server className="w-5 h-5 text-slate-700" />
          <h2 className="text-base font-semibold text-slate-900">Realtime &amp; Persistence</h2>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          Meetings, participant registrations, activity events, and template preferences are stored
          in Cloud Firestore with field-level schema validation. Live video rooms use Socket.IO
          signaling and a 5-participant WebRTC peer-to-peer mesh.
        </p>
      </section>
    </div>
  );
};
