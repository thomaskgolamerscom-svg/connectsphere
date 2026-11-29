import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  Clock,
  Globe,
  Lock,
  Shield,
  User,
  Users,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  generateRandomId,
  getMeetingById,
  hashMeetingPassword,
} from '../../services/firestoreService';
import { triggerEventAndTelegram } from '../../services/notificationService';
import { fetchRoomOccupancy } from '../../services/webrtcService';
import {
  formatMeetingRoomDisplay,
  normalizeMeetingRoomId,
  type MeetingRecord,
} from '../../shared/types';
import { TemplateBrandLogo } from '../TemplateBrandLogo';

export const MeetingInvitationPage: React.FC = () => {
  const { meetingId } = useParams<{ meetingId: string }>();
  const navigate = useNavigate();
  const { settings, isLoaded, resolveTemplate } = useTheme();

  const [meeting, setMeeting] = useState<MeetingRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [occupancy, setOccupancy] = useState<number>(0);

  const openTrackedRef = useRef(false);

  const sessionId = useMemo(() => {
    const key = `cs_session_${meetingId || 'default'}`;
    const existing = sessionStorage.getItem(key);
    if (existing) return existing;
    const generated = generateRandomId('sess');
    sessionStorage.setItem(key, generated);
    return generated;
  }, [meetingId]);

  useEffect(() => {
    let active = true;
    if (!meetingId) {
      setError('Invalid meeting invitation link.');
      setLoading(false);
      return;
    }

    void getMeetingById(meetingId)
      .then((found) => {
        if (!active) return;
        if (!found) {
          setError('This meeting invitation does not exist or has been removed.');
        } else {
          setMeeting(found);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          setError('Unable to load meeting invitation.');
          setLoading(false);
        }
      });

    void fetchRoomOccupancy(normalizeMeetingRoomId(meetingId)).then((count) => {
      if (active) setOccupancy(count);
    });

    return () => {
      active = false;
    };
  }, [meetingId]);

  // Record invitation_opened once per session when meeting and settings are loaded
  useEffect(() => {
    if (!meeting || !isLoaded || openTrackedRef.current) return;
    const openedFlagKey = `cs_opened_${meeting.id}_${sessionId}`;
    if (sessionStorage.getItem(openedFlagKey) === '1') {
      openTrackedRef.current = true;
      return;
    }

    openTrackedRef.current = true;
    sessionStorage.setItem(openedFlagKey, '1');

    void triggerEventAndTelegram({
      meeting,
      settings,
      eventType: 'invitation_opened',
      sessionId,
      participantName: meeting.inviteeEmail,
      detail: `Invitation link opened for ${meeting.inviteeEmail}.`,
    }).catch((err) => {
      console.error('Failed to record invitation_opened:', err);
    });
  }, [meeting, isLoaded, settings, sessionId]);

  const theme = resolveTemplate(meeting?.templateId, meeting?.useGlobalTemplate ?? true);
  const { template, primaryColor, platformName, operatorDisclosure, customLogoDataUrl } = theme;

  const isExpired = useMemo(() => {
    if (!meeting?.expiresAt) return false;
    return new Date(meeting.expiresAt).getTime() < Date.now();
  }, [meeting]);

  const canJoin = Boolean(meeting && meeting.status === 'active' && !isExpired && meeting.accessStatus !== 'locked');

  const handleJoinClick = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meeting || !canJoin) return;
    setPasswordError(null);

    if (meeting.hasPassword) {
      if (!passwordInput.trim()) {
        setPasswordError('Please enter the meeting password.');
        return;
      }
      const hashed = await hashMeetingPassword(meeting.id, passwordInput.trim());
      if (hashed !== meeting.passwordHash) {
        setPasswordError('Incorrect meeting password.');
        return;
      }
    }

    setJoining(true);
    try {
      await triggerEventAndTelegram({
        meeting,
        settings,
        eventType: 'join_clicked',
        sessionId,
        participantName: meeting.inviteeEmail,
        detail: `Join Meeting button clicked by ${meeting.inviteeEmail}.`,
      });
    } catch (err) {
      console.error('Failed to record join_clicked:', err);
    } finally {
      setJoining(false);
      navigate(`/room/${meeting.id}?session=${encodeURIComponent(sessionId)}`);
    }
  };

  if (loading) {
    return (
      <div
        style={{ backgroundColor: template.lightSurfaceBg }}
        className="min-h-screen flex items-center justify-center p-6"
      >
        <div className="text-sm text-slate-600">Loading meeting invitation...</div>
      </div>
    );
  }

  if (error || !meeting) {
    return (
      <div
        style={{ backgroundColor: template.lightSurfaceBg }}
        className="min-h-screen flex items-center justify-center p-6"
      >
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-rose-600">
            <AlertTriangle className="w-5 h-5" />
            <h1 className="text-base font-semibold text-slate-900">Invitation Unavailable</h1>
          </div>
          <p className="text-sm text-slate-600">{error || 'Meeting not found.'}</p>
        </div>
      </div>
    );
  }

  const inviteeName = meeting.inviteeName?.trim() || '';
  const inviteeCompany = meeting.inviteeCompany?.trim() || '';

  return (
    <div
      style={{ backgroundColor: template.lightSurfaceBg }}
      className="min-h-screen flex flex-col justify-between"
    >
      {/* Top Bar */}
      <header className="w-full bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-6">
          <TemplateBrandLogo
            templateId={template.id}
            platformName={platformName}
            customLogoDataUrl={customLogoDataUrl}
            primaryColor={primaryColor}
          />
          <div className="text-xs text-slate-500 hidden sm:block">
            Meeting ID:{' '}
            <span className="font-mono font-semibold text-slate-800">
              {formatMeetingRoomDisplay(meeting.id)}
            </span>
          </div>
        </div>
      </header>

      {/* Main Invitation Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:py-14">
        <div
          className={`w-full max-w-2xl bg-white border border-slate-200 shadow-sm overflow-hidden ${template.cardRadiusClass}`}
        >
          <div className="p-6 sm:p-10 space-y-8">
            {/* Title & Status */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-medium text-slate-700">{template.name}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Status:{' '}
                  <strong
                    className={
                      canJoin ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'
                    }
                  >
                    {isExpired
                      ? 'Expired'
                      : meeting.status === 'active'
                        ? meeting.accessStatus === 'locked'
                          ? 'Locked'
                          : 'Active'
                        : 'Inactive'}
                  </strong>
                </span>
                {meeting.displayParticipantCount && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {occupancy} / {meeting.maxParticipants} currently in room
                    </span>
                  </>
                )}
              </div>

              {inviteeName && (
                <p
                  style={{ color: primaryColor }}
                  className="text-sm font-semibold tracking-tight"
                >
                  Welcome, {inviteeName}
                </p>
              )}

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                {meeting.title}
              </h1>

              {meeting.description && (
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  {meeting.description}
                </p>
              )}
            </div>

            {/* Prepared For (Name & Company only — email intentionally excluded) */}
            {(inviteeName || inviteeCompany) && (
              <div
                style={{ borderLeftColor: primaryColor }}
                className="rounded-xl border border-slate-200 border-l-4 bg-slate-50/80 px-4 py-3.5 space-y-2.5"
              >
                <div
                  style={{ color: primaryColor }}
                  className="text-[11px] font-semibold uppercase tracking-wider"
                >
                  Prepared For
                </div>
                <div
                  className={`grid grid-cols-1 ${
                    inviteeName && inviteeCompany ? 'sm:grid-cols-2' : ''
                  } gap-3`}
                >
                  {inviteeName && (
                    <div className="flex items-start gap-2.5">
                      <User className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                      <div>
                        <div className="text-xs text-slate-500">Name</div>
                        <div className="text-sm font-semibold text-slate-900">{inviteeName}</div>
                      </div>
                    </div>
                  )}
                  {inviteeCompany && (
                    <div className="flex items-start gap-2.5">
                      <Building2 className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                      <div>
                        <div className="text-xs text-slate-500">Company</div>
                        <div className="text-sm font-semibold text-slate-900">{inviteeCompany}</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Schedule & Organizer Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-6 border-y border-slate-200">
              <div className="flex items-start gap-3">
                <User className="w-4 h-4 text-slate-400 mt-1 shrink-0" />
                <div>
                  <div className="text-xs text-slate-500">Organizer</div>
                  <div className="text-sm font-semibold text-slate-900">
                    {meeting.organizerName}
                  </div>
                  <div className="text-xs text-slate-500">{meeting.organizerEmail}</div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Calendar className="w-4 h-4 text-slate-400 mt-1 shrink-0" />
                <div>
                  <div className="text-xs text-slate-500">Date &amp; Time</div>
                  <div className="text-sm font-semibold text-slate-900 tabular-nums">
                    {meeting.meetingDate} at {meeting.startTime}
                  </div>
                  <div className="text-xs text-slate-500 inline-flex items-center gap-1">
                    <Globe className="w-3 h-3" />
                    <span>{meeting.timezone}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-slate-400 mt-1 shrink-0" />
                <div>
                  <div className="text-xs text-slate-500">Scheduled Duration</div>
                  <div className="text-sm font-semibold text-slate-900 tabular-nums">
                    {meeting.durationMinutes} minutes
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Users className="w-4 h-4 text-slate-400 mt-1 shrink-0" />
                <div>
                  <div className="text-xs text-slate-500">Capacity &amp; Registration</div>
                  <div className="text-sm font-semibold text-slate-900 tabular-nums">
                    Up to {meeting.maxParticipants} participants
                  </div>
                  <div className="text-xs text-slate-500">
                    {meeting.registrationRequired
                      ? 'Participant registration required'
                      : 'Optional participant registration'}
                  </div>
                </div>
              </div>
            </div>

            {/* Join Form / CTA */}
            {!canJoin ? (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
                This meeting is not currently accepting attendees (
                {isExpired ? 'invitation expired' : `status: ${meeting.status}`}). Please contact{' '}
                {meeting.organizerName} for an updated link.
              </div>
            ) : (
              <form onSubmit={handleJoinClick} className="space-y-4">
                {meeting.hasPassword && (
                  <div>
                    <label
                      htmlFor="meeting-password"
                      className="block text-sm font-medium text-slate-700 mb-1"
                    >
                      Meeting Passcode
                    </label>
                    <div className="relative max-w-sm">
                      <input
                        id="meeting-password"
                        type="password"
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder="Enter passcode provided by organizer"
                        className="w-full pl-3.5 pr-10 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600"
                      />
                      <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    </div>
                    {passwordError && (
                      <p className="text-xs text-rose-600 mt-1.5 font-medium">{passwordError}</p>
                    )}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-2 text-xs text-slate-500">
                    <Shield className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                    <span>
                      Camera and microphone permissions will be requested after joining.
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={joining}
                    style={{ backgroundColor: primaryColor }}
                    className={`inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 transition-opacity disabled:opacity-60 whitespace-nowrap shrink-0 ${template.buttonRadiusClass}`}
                  >
                    <span>{joining ? 'Joining...' : 'Join Meeting'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </main>

      {/* Footer Disclosure */}
      <footer className="px-6 py-5 border-t border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 text-center sm:text-left">
          <span>{operatorDisclosure}</span>
          <span className="shrink-0">{template.disclosureNote}</span>
        </div>
      </footer>
    </div>
  );
};
