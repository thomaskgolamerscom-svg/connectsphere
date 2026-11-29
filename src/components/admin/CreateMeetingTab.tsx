import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, PowerOff, RotateCcw, Save } from 'lucide-react';
import { DEFAULT_SIMULATED_PARTICIPANTS } from '../../config/defaultParticipants';
import { TEMPLATE_LIST } from '../../config/templates';
import { useTheme } from '../../context/ThemeContext';
import {
  createMeeting,
  generateSecureMeetingId,
  hashMeetingPassword,
  updateMeeting,
  updateMeetingStatus,
} from '../../services/firestoreService';
import {
  FIELD_LIMITS,
  formatMeetingRoomDisplay,
  type MeetingAccessStatus,
  type MeetingRecord,
  type MeetingStatus,
  type SimulatedParticipantConfig,
  type TemplateId,
} from '../../shared/types';

interface CreateMeetingTabProps {
  editingMeeting: MeetingRecord | null;
  onClearEditing: () => void;
  onSaved: (meeting: MeetingRecord) => void;
}

const TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
];

function defaultDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function defaultExpiration(): string {
  const dt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return dt.toISOString().slice(0, 16);
}

function buildEmptySimulatedRows(count: number): SimulatedParticipantConfig[] {
  return Array.from({ length: count }, () => ({ name: '', avatarUrl: '' }));
}

export const CreateMeetingTab: React.FC<CreateMeetingTabProps> = ({
  editingMeeting,
  onClearEditing,
  onSaved,
}) => {
  const { settings, resolveTemplate } = useTheme();
  const theme = resolveTemplate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [organizerName, setOrganizerName] = useState('');
  const [organizerEmail, setOrganizerEmail] = useState('');
  const [inviteeName, setInviteeName] = useState('');
  const [inviteeCompany, setInviteeCompany] = useState('');
  const [inviteeEmail, setInviteeEmail] = useState('');
  const [meetingDate, setMeetingDate] = useState(defaultDate());
  const [startTime, setStartTime] = useState('10:00');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [timezone, setTimezone] = useState('America/New_York');
  const [password, setPassword] = useState('');
  const [clearPassword, setClearPassword] = useState(false);
  const [accessStatus, setAccessStatus] = useState<MeetingAccessStatus>('open');

  // Section B: Meeting Settings
  const [maxParticipants, setMaxParticipants] = useState(5);
  const [templateId, setTemplateId] = useState<TemplateId>(settings.selectedTemplate);
  const [useGlobalTemplate, setUseGlobalTemplate] = useState(true);
  const [cameraAvailable, setCameraAvailable] = useState(true);
  const [micAvailable, setMicAvailable] = useState(true);
  const [chatAvailable, setChatAvailable] = useState(true);
  const [raiseHandAvailable, setRaiseHandAvailable] = useState(true);
  const [registrationRequired, setRegistrationRequired] = useState(true);
  const [expiresAt, setExpiresAt] = useState(defaultExpiration());
  const [status, setStatus] = useState<MeetingStatus>('active');

  // Section C: Participant Activity Configuration
  const [displayParticipantNames, setDisplayParticipantNames] = useState(true);
  const [displayParticipantCount, setDisplayParticipantCount] = useState(true);
  const [displayJoinNotifications, setDisplayJoinNotifications] = useState(true);
  const [displayLeaveNotifications, setDisplayLeaveNotifications] = useState(true);
  const [displayActivityFeed, setDisplayActivityFeed] = useState(true);

  // Section D: Simulated Participants (Optional)
  const [simulatedCount, setSimulatedCount] = useState(4);
  const [simulatedRows, setSimulatedRows] = useState<SimulatedParticipantConfig[]>(
    buildEmptySimulatedRows(4)
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedMeeting, setGeneratedMeeting] = useState<MeetingRecord | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (editingMeeting) {
      setTitle(editingMeeting.title);
      setDescription(editingMeeting.description);
      setOrganizerName(editingMeeting.organizerName);
      setOrganizerEmail(editingMeeting.organizerEmail);
      setInviteeName(editingMeeting.inviteeName || '');
      setInviteeCompany(editingMeeting.inviteeCompany || '');
      setInviteeEmail(editingMeeting.inviteeEmail);
      setMeetingDate(editingMeeting.meetingDate);
      setStartTime(editingMeeting.startTime);
      setDurationMinutes(editingMeeting.durationMinutes);
      setTimezone(editingMeeting.timezone);
      setPassword('');
      setClearPassword(false);
      setAccessStatus(editingMeeting.accessStatus);
      setMaxParticipants(editingMeeting.maxParticipants);
      setTemplateId(editingMeeting.templateId);
      setUseGlobalTemplate(editingMeeting.useGlobalTemplate);
      setCameraAvailable(editingMeeting.cameraAvailable);
      setMicAvailable(editingMeeting.micAvailable);
      setChatAvailable(editingMeeting.chatAvailable);
      setRaiseHandAvailable(editingMeeting.raiseHandAvailable);
      setRegistrationRequired(editingMeeting.registrationRequired);
      setExpiresAt(editingMeeting.expiresAt ? editingMeeting.expiresAt.slice(0, 16) : '');
      setStatus(editingMeeting.status);
      setDisplayParticipantNames(editingMeeting.displayParticipantNames);
      setDisplayParticipantCount(editingMeeting.displayParticipantCount);
      setDisplayJoinNotifications(editingMeeting.displayJoinNotifications);
      setDisplayLeaveNotifications(editingMeeting.displayLeaveNotifications);
      setDisplayActivityFeed(editingMeeting.displayActivityFeed);

      const count = Math.min(Math.max(editingMeeting.simulatedParticipantCount ?? 4, 1), 8);
      setSimulatedCount(count);
      const existingSim = editingMeeting.simulatedParticipants || [];
      setSimulatedRows(
        Array.from({ length: count }, (_, idx) => ({
          name: existingSim[idx]?.name || '',
          avatarUrl: existingSim[idx]?.avatarUrl || '',
        }))
      );
      setGeneratedMeeting(editingMeeting);
    } else {
      setTemplateId(settings.selectedTemplate);
    }
  }, [editingMeeting, settings.selectedTemplate]);

  const handleSimulatedCountChange = (nextRaw: number) => {
    const nextCount = Math.min(Math.max(nextRaw || 1, 1), 8);
    setSimulatedCount(nextCount);
    setSimulatedRows((prev) =>
      Array.from({ length: nextCount }, (_, idx) => prev[idx] || { name: '', avatarUrl: '' })
    );
  };

  const handleSimulatedRowChange = (
    index: number,
    field: 'name' | 'avatarUrl',
    value: string
  ) => {
    setSimulatedRows((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const handlePopulateDefaults = () => {
    setSimulatedRows(
      Array.from({ length: simulatedCount }, (_, idx) => {
        const def = DEFAULT_SIMULATED_PARTICIPANTS[idx % DEFAULT_SIMULATED_PARTICIPANTS.length];
        return { name: def.name, avatarUrl: def.avatarUrl };
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim() || !organizerName.trim() || !organizerEmail.trim() || !inviteeEmail.trim()) {
      setError('Please complete all required meeting information fields.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(organizerEmail.trim()) || !emailRegex.test(inviteeEmail.trim())) {
      setError('Please enter valid organizer and invitee email passwordes.');
      return;
    }

    setSaving(true);
    try {
      const targetId = editingMeeting ? editingMeeting.id : generateSecureMeetingId();

      let hasPassword = editingMeeting ? editingMeeting.hasPassword : false;
      let passwordHash = editingMeeting ? editingMeeting.passwordHash : '';

      if (clearPassword) {
        hasPassword = false;
        passwordHash = '';
      } else if (password.trim()) {
        hasPassword = true;
        passwordHash = await hashMeetingPassword(targetId, password.trim());
      }

      // Automatically populate built-in defaults for any blank simulated participant rows
      const resolvedSimulated: SimulatedParticipantConfig[] = Array.from(
        { length: simulatedCount },
        (_, idx) => {
          const row = simulatedRows[idx];
          const fallback =
            DEFAULT_SIMULATED_PARTICIPANTS[idx % DEFAULT_SIMULATED_PARTICIPANTS.length];
          const name = row?.name?.trim() || fallback.name;
          const avatarUrl = row?.avatarUrl?.trim() || fallback.avatarUrl;
          return { name, avatarUrl };
        }
      );

      const payload: Omit<MeetingRecord, 'createdAt' | 'updatedAt'> = {
        id: targetId,
        title: title.trim().slice(0, FIELD_LIMITS.TITLE_MAX),
        description: description.trim().slice(0, FIELD_LIMITS.DESCRIPTION_MAX),
        organizerName: organizerName.trim().slice(0, FIELD_LIMITS.NAME_MAX),
        organizerEmail: organizerEmail.trim().slice(0, FIELD_LIMITS.EMAIL_MAX),
        inviteeName: inviteeName.trim().slice(0, FIELD_LIMITS.NAME_MAX),
        inviteeCompany: inviteeCompany.trim().slice(0, FIELD_LIMITS.COMPANY_MAX),
        inviteeEmail: inviteeEmail.trim().slice(0, FIELD_LIMITS.EMAIL_MAX),
        meetingDate,
        startTime,
        durationMinutes: Math.min(Math.max(Number(durationMinutes) || 30, 5), 480),
        timezone,
        hasPassword,
        passwordHash,
        accessStatus,
        status,
        templateId,
        useGlobalTemplate,
        maxParticipants: Math.min(Math.max(Number(maxParticipants) || 5, 2), 5),
        cameraAvailable,
        micAvailable,
        chatAvailable,
        raiseHandAvailable,
        registrationRequired,
        displayParticipantNames,
        displayParticipantCount,
        displayJoinNotifications,
        displayLeaveNotifications,
        displayActivityFeed,
        simulatedParticipantCount: simulatedCount,
        simulatedParticipants: resolvedSimulated,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : '',
        createdBy: editingMeeting ? editingMeeting.createdBy : 'operator',
      };

      if (editingMeeting) {
        await updateMeeting(targetId, payload);
      } else {
        await createMeeting(payload);
      }

      setSimulatedRows(resolvedSimulated);
      setGeneratedMeeting(payload);
      onSaved(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save meeting.');
    } finally {
      setSaving(false);
    }
  };

  const invitationUrl = generatedMeeting
    ? `${window.location.origin}/meeting/${generatedMeeting.id}`
    : '';

  const handleCopy = async () => {
    if (!invitationUrl) return;
    await navigator.clipboard.writeText(invitationUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDeactivate = async () => {
    if (!generatedMeeting) return;
    const nextStatus: MeetingStatus = generatedMeeting.status === 'active' ? 'inactive' : 'active';
    await updateMeetingStatus(generatedMeeting, nextStatus);
    const updated = { ...generatedMeeting, status: nextStatus };
    setGeneratedMeeting(updated);
    setStatus(nextStatus);
  };

  const handleResetForm = () => {
    onClearEditing();
    setGeneratedMeeting(null);
    setTitle('');
    setDescription('');
    setInviteeName('');
    setInviteeCompany('');
    setInviteeEmail('');
    setPassword('');
    setClearPassword(false);
    setStatus('active');
    setAccessStatus('open');
    setSimulatedCount(4);
    setSimulatedRows(buildEmptySimulatedRows(4));
  };

  return (
    <div className="space-y-6">
      {/* Generated Meeting Result Banner */}
      {generatedMeeting && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-emerald-700">
                Meeting Saved &amp; Ready
              </div>
              <h2 className="text-base font-bold text-slate-900 mt-0.5">
                {generatedMeeting.title}
              </h2>
            </div>
            <div className="text-xs text-slate-500">
              Meeting ID:{' '}
              <span className="font-mono font-semibold text-slate-800">
                {formatMeetingRoomDisplay(generatedMeeting.id)}
              </span>{' '}
              · Status: <strong className="text-slate-900">{generatedMeeting.status}</strong>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-lg p-3">
            <input
              type="text"
              readOnly
              value={invitationUrl}
              className="flex-1 bg-transparent text-xs font-mono text-slate-800 focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopy()}
                style={{ backgroundColor: theme.primaryColor }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white ${theme.template.buttonRadiusClass}`}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Link'}</span>
              </button>
              <a
                href={`/meeting/${generatedMeeting.id}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-lg"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Preview</span>
              </a>
              <button
                type="button"
                onClick={() => void handleDeactivate()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-lg"
              >
                <PowerOff className="w-3.5 h-3.5" />
                <span>{generatedMeeting.status === 'active' ? 'Deactivate' : 'Reactivate'}</span>
              </button>
              <button
                type="button"
                onClick={handleResetForm}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Create Another
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Meeting Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700 font-medium">
            {error}
          </div>
        )}

        {/* Section A: Meeting Information */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">A. Meeting Information</h2>
              <p className="text-xs text-slate-500">
                Core meeting schedule, organizer details, and locked invitee email.
              </p>
            </div>
            {editingMeeting && (
              <button
                type="button"
                onClick={handleResetForm}
                className="text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Meeting Title <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.TITLE_MAX}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Quarterly Executive Review"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Meeting Description
              </label>
              <textarea
                rows={3}
                maxLength={FIELD_LIMITS.DESCRIPTION_MAX}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Agenda, briefing context, and expectations for attendees..."
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Organizer Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.NAME_MAX}
                value={organizerName}
                onChange={(e) => setOrganizerName(e.target.value)}
                placeholder="e.g. Alex Morgan"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Organizer Email <span className="text-rose-600">*</span>
              </label>
              <input
                type="email"
                required
                maxLength={FIELD_LIMITS.EMAIL_MAX}
                value={organizerEmail}
                onChange={(e) => setOrganizerEmail(e.target.value)}
                placeholder="organizer@company.com"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Invitee Name
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.NAME_MAX}
                value={inviteeName}
                onChange={(e) => setInviteeName(e.target.value)}
                placeholder="e.g. Jordan Taylor"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Invitee Company
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.COMPANY_MAX}
                value={inviteeCompany}
                onChange={(e) => setInviteeCompany(e.target.value)}
                placeholder="e.g. Acme Financial Group"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Invitee Email (Pre-populated &amp; Locked in Registration){' '}
                <span className="text-rose-600">*</span>
              </label>
              <input
                type="email"
                required
                maxLength={FIELD_LIMITS.EMAIL_MAX}
                value={inviteeEmail}
                onChange={(e) => setInviteeEmail(e.target.value)}
                placeholder="invitee@partnercorp.com"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Meeting Date</label>
              <input
                type="date"
                required
                value={meetingDate}
                onChange={(e) => setMeetingDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Start Time</label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Duration (Minutes)
              </label>
              <input
                type="number"
                min={5}
                max={480}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Timezone</label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Optional Meeting Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setClearPassword(false);
                }}
                placeholder={
                  editingMeeting?.hasPassword
                    ? 'Leave blank to keep existing password'
                    : 'Leave blank for no passcode'
                }
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
              {editingMeeting?.hasPassword && (
                <label className="inline-flex items-center gap-2 mt-1.5 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clearPassword}
                    onChange={(e) => setClearPassword(e.target.checked)}
                  />
                  <span>Remove existing meeting password</span>
                </label>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Meeting Access Status
              </label>
              <select
                value={accessStatus}
                onChange={(e) => setAccessStatus(e.target.value as MeetingAccessStatus)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="open">Open to Invitation Holder</option>
                <option value="restricted">Restricted (Registration Enforced)</option>
                <option value="locked">Locked (Temporarily Closed)</option>
              </select>
            </div>
          </div>
        </section>

        {/* Section B: Meeting Settings */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">B. Meeting Settings</h2>
            <p className="text-xs text-slate-500">
              Capacity, visual template binding, room capabilities, and expiration controls.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Maximum Participants (2–5)
              </label>
              <input
                type="number"
                min={2}
                max={5}
                value={maxParticipants}
                onChange={(e) => setMaxParticipants(Number(e.target.value))}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Conferencing Template
              </label>
              <select
                value={templateId}
                disabled={useGlobalTemplate}
                onChange={(e) => setTemplateId(e.target.value as TemplateId)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
              >
                {TEMPLATE_LIST.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.shortLabel}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-2 mt-1.5 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useGlobalTemplate}
                  onChange={(e) => setUseGlobalTemplate(e.target.checked)}
                />
                <span>Use Global Platform Template ({theme.template.shortLabel})</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Meeting Expiration
              </label>
              <input
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Meeting Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as MeetingStatus)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
            {[
              { label: 'Camera Availability', checked: cameraAvailable, set: setCameraAvailable },
              { label: 'Microphone Availability', checked: micAvailable, set: setMicAvailable },
              { label: 'Live Chat Availability', checked: chatAvailable, set: setChatAvailable },
              { label: 'Raise-Hand Availability', checked: raiseHandAvailable, set: setRaiseHandAvailable },
              {
                label: 'Mandatory Registration Modal',
                checked: registrationRequired,
                set: setRegistrationRequired,
              },
            ].map((toggle) => (
              <label
                key={toggle.label}
                className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={toggle.checked}
                  onChange={(e) => toggle.set(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span className="text-xs font-medium text-slate-800">{toggle.label}</span>
              </label>
            ))}
          </div>
        </section>

        {/* Section C: Participant Activity Configuration */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              C. Participant Activity Configuration
            </h2>
            <p className="text-xs text-slate-500">
              Configure how participant names, counts, and activity feed events display in Layer 3.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              {
                label: 'Display Participant Names',
                checked: displayParticipantNames,
                set: setDisplayParticipantNames,
              },
              {
                label: 'Display Participant Count',
                checked: displayParticipantCount,
                set: setDisplayParticipantCount,
              },
              {
                label: 'Display Join Notifications',
                checked: displayJoinNotifications,
                set: setDisplayJoinNotifications,
              },
              {
                label: 'Display Leave Notifications',
                checked: displayLeaveNotifications,
                set: setDisplayLeaveNotifications,
              },
              {
                label: 'Display Real-Time Activity Feed',
                checked: displayActivityFeed,
                set: setDisplayActivityFeed,
              },
            ].map((toggle) => (
              <label
                key={toggle.label}
                className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={toggle.checked}
                  onChange={(e) => toggle.set(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span className="text-xs font-medium text-slate-800">{toggle.label}</span>
              </label>
            ))}
          </div>
        </section>

        {/* Section D: Optional Simulated Participants */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                D. Simulated Participants (Optional)
              </h2>
              <p className="text-xs text-slate-500">
                Specify 1–8 participant tiles and names/avatars for Layer 3. Any blank rows
                automatically use the built-in default roster and studio avatars.
              </p>
            </div>
            <button
              type="button"
              onClick={handlePopulateDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Fill Default Roster</span>
            </button>
          </div>

          <div className="max-w-xs">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Number of Simulated Participants (1–8)
            </label>
            <input
              type="number"
              min={1}
              max={8}
              value={simulatedCount}
              onChange={(e) => handleSimulatedCountChange(Number(e.target.value))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {simulatedRows.map((row, idx) => {
              const fallback =
                DEFAULT_SIMULATED_PARTICIPANTS[idx % DEFAULT_SIMULATED_PARTICIPANTS.length];
              return (
                <div
                  key={idx}
                  className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/60 space-y-2.5"
                >
                  <div className="text-xs font-semibold text-slate-700">
                    Participant {idx + 1}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.NAME_MAX}
                      value={row.name}
                      onChange={(e) => handleSimulatedRowChange(idx, 'name', e.target.value)}
                      placeholder={`Default: ${fallback.name}`}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    />
                    <input
                      type="url"
                      maxLength={500}
                      value={row.avatarUrl}
                      onChange={(e) => handleSimulatedRowChange(idx, 'avatarUrl', e.target.value)}
                      placeholder="Optional profile image URL"
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Submit Action */}
        <div className="flex items-center justify-end gap-3">
          <button
            type="submit"
            disabled={saving}
            style={{ backgroundColor: theme.primaryColor }}
            className={`inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:opacity-95 transition-opacity disabled:opacity-60 ${theme.template.buttonRadiusClass}`}
          >
            <Save className="w-4 h-4" />
            <span>
              {saving
                ? 'Saving...'
                : editingMeeting
                  ? 'Update Meeting'
                  : 'Generate Meeting'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
