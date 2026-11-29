import React, { useMemo, useState } from 'react';
import { Check, Copy, Edit3, ExternalLink, Power, PowerOff, Search, Trash2 } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { deleteMeeting, updateMeetingStatus } from '../../services/firestoreService';
import { formatMeetingRoomDisplay, type MeetingRecord } from '../../shared/types';

interface MeetingsListTabProps {
  mode: 'all' | 'active';
  meetings: MeetingRecord[];
  onEditMeeting: (meeting: MeetingRecord) => void;
}

export const MeetingsListTab: React.FC<MeetingsListTabProps> = ({
  mode,
  meetings,
  onEditMeeting,
}) => {
  const { resolveTemplate } = useTheme();
  const theme = resolveTemplate();

  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const now = Date.now();
    return meetings.filter((m) => {
      const expired = Boolean(m.expiresAt && new Date(m.expiresAt).getTime() < now);
      if (mode === 'active' && (m.status !== 'active' || expired)) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const qDigits = q.replace(/[\s-]+/g, '');
      const formattedId = formatMeetingRoomDisplay(m.id).toLowerCase();
      return (
        m.title.toLowerCase().includes(q) ||
        m.inviteeEmail.toLowerCase().includes(q) ||
        formattedId.includes(q) ||
        (qDigits.length > 0 && m.id.replace(/[\s-]+/g, '').toLowerCase().includes(qDigits))
      );
    });
  }, [meetings, mode, searchQuery]);

  const copyLink = async (meetingId: string) => {
    await navigator.clipboard.writeText(`${window.location.origin}/meeting/${meetingId}`);
    setCopiedId(meetingId);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const toggleStatus = async (m: MeetingRecord) => {
    const next = m.status === 'active' ? 'inactive' : 'active';
    await updateMeetingStatus(m, next);
  };

  const handleDelete = async (meetingId: string) => {
    await deleteMeeting(meetingId);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by meeting title, invitee email, or room number..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <div className="text-xs text-slate-500 tabular-nums">
          Showing {filtered.length} {filtered.length === 1 ? 'meeting' : 'meetings'}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No meetings match the current view or search filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Meeting</th>
                  <th className="py-3 px-4">Invitee</th>
                  <th className="py-3 px-4">Schedule</th>
                  <th className="py-3 px-4">Template</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((m) => {
                  const expired = Boolean(m.expiresAt && new Date(m.expiresAt).getTime() < Date.now());
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{m.title}</div>
                        <div className="text-xs font-mono text-slate-500">
                          Room ID: {formatMeetingRoomDisplay(m.id)}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">{m.inviteeEmail}</td>
                      <td className="py-3 px-4 text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {m.meetingDate} {m.startTime} ({m.durationMinutes}m)
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {m.useGlobalTemplate ? `Global (${theme.template.shortLabel})` : m.templateId}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium">
                        <span
                          className={
                            expired
                              ? 'text-amber-700'
                              : m.status === 'active'
                                ? 'text-emerald-700'
                                : 'text-slate-500'
                          }
                        >
                          {expired ? 'Expired' : m.status === 'active' ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void copyLink(m.id)}
                            title="Copy invitation URL"
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          >
                            {copiedId === m.id ? (
                              <Check className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                          <a
                            href={`/meeting/${m.id}`}
                            target="_blank"
                            rel="noreferrer"
                            title="Preview invitation"
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                          <button
                            type="button"
                            onClick={() => onEditMeeting(m)}
                            title="Edit meeting"
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggleStatus(m)}
                            title={m.status === 'active' ? 'Deactivate meeting' : 'Reactivate meeting'}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          >
                            {m.status === 'active' ? (
                              <PowerOff className="w-4 h-4 text-rose-600" />
                            ) : (
                              <Power className="w-4 h-4 text-emerald-600" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(m.id)}
                            title="Delete meeting"
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
