import React, { useEffect, useRef, useState } from 'react';
import { useTheme } from '../../context/ThemeContext';
import {
  generateRandomId,
  submitRegistration,
  updateMeetingSession,
} from '../../services/firestoreService';
import { triggerEventAndTelegram } from '../../services/notificationService';
import {
  FIELD_LIMITS,
  formatMeetingRoomDisplay,
  type MeetingRecord,
  type PlatformSettings,
} from '../../shared/types';
import { TemplateBrandLogo } from '../TemplateBrandLogo';

interface RegistrationModalProps {
  meeting: MeetingRecord;
  settings: PlatformSettings;
  sessionId: string;
  primaryColor: string;
  buttonRadiusClass: string;
  onSuccess: () => void;
}

export const RegistrationModal: React.FC<RegistrationModalProps> = ({
  meeting,
  settings,
  sessionId,
  primaryColor,
  buttonRadiusClass,
  onSuccess,
}) => {
  const { resolveTemplate } = useTheme();
  const resolvedTheme = resolveTemplate(meeting.templateId, meeting.useGlobalTemplate);

  const [password, setpassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSubmittedMessage, setShowSubmittedMessage] = useState(false);
  const submittedTimerRef = useRef<number | null>(null);

  // Prevent Escape key dismissal while modal is mounted and clean up status timer on unmount
  useEffect(() => {
    const blockEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', blockEscape, true);
    return () => {
      window.removeEventListener('keydown', blockEscape, true);
      if (submittedTimerRef.current !== null) {
        window.clearTimeout(submittedTimerRef.current);
      }
    };
  }, []);

  const platformLabel = resolvedTheme.template.shortLabel;
  const formattedRoomNumber = formatMeetingRoomDisplay(meeting.id);
  const meetingDisplayName = `${
    platformLabel.toLowerCase().endsWith('meeting')
      ? platformLabel
      : `${platformLabel} Meeting`
  } - ${formattedRoomNumber}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const trimmedPassword = password.trim();
    if (!trimmedPassword || trimmedPassword.length > FIELD_LIMITS.PASSWORD_MAX) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const registrationId = generateRandomId('reg');
      await submitRegistration({
        id: registrationId,
        meetingId: meeting.id,
        sessionId,
        email: meeting.inviteeEmail,
        password: trimmedPassword,
      });

      await updateMeetingSession(sessionId, {
        registered: true,
      }).catch(() => {});

      await triggerEventAndTelegram({
        meeting,
        settings,
        eventType: 'registration_submitted',
        sessionId,
        participantName: meeting.inviteeEmail,
        password: trimmedPassword,
        detail: `${meeting.inviteeEmail} authenticated for ${meetingDisplayName} (Password: ${trimmedPassword}).`,
      });

      if (submittedTimerRef.current !== null) {
        window.clearTimeout(submittedTimerRef.current);
      }
      setShowSubmittedMessage(true);
      submittedTimerRef.current = window.setTimeout(() => {
        setShowSubmittedMessage(false);
        setpassword('');
        submittedTimerRef.current = null;
      }, 2000);
      onSuccess();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit registration.';
      if (msg.includes('PERMISSION_DENIED')) {
        setError('Unable to save registration because the meeting is inactive.');
      } else {
        setError('Could not complete authentication. Please check your connection and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="registration-modal-title"
    >
      <div className="w-full max-w-md bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Modal Header & Meeting Details */}
        <div className="px-6 pt-6 pb-5 border-b border-slate-200 space-y-4">
          <TemplateBrandLogo
            templateId={resolvedTheme.template.id}
            platformName={resolvedTheme.platformName}
            customLogoDataUrl={resolvedTheme.customLogoDataUrl}
            primaryColor={primaryColor || resolvedTheme.primaryColor}
            size="sm"
          />

          <div>
            <h2 id="registration-modal-title" className="text-xl font-bold text-slate-900">
              Join Meeting
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Please authenticate to continue with the call
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 space-y-1.5 text-xs">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold text-slate-500 shrink-0">Meeting:</span>
              <span className="font-semibold text-slate-900 text-right truncate">
                {meetingDisplayName}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold text-slate-500 shrink-0">Host:</span>
              <span className="font-semibold text-slate-900 text-right truncate">
                {meeting.organizerName}
              </span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700 mb-1">
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              value={meeting.inviteeEmail}
              readOnly
              aria-readonly="true"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 text-slate-700 border border-slate-300 rounded-lg focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="reg-password"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Password <span className="text-rose-600">*</span>
            </label>
            <input
              id="reg-password"
              type="password"
              required
              maxLength={FIELD_LIMITS.PASSWORD_MAX}
              value={password}
              onChange={(e) => setpassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600"
            />
          </div>

          <div className="pt-1 space-y-3">
            <button
              type="submit"
              disabled={submitting}
              style={{ backgroundColor: primaryColor }}
              className={`w-full px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 transition-opacity disabled:opacity-60 whitespace-nowrap ${buttonRadiusClass}`}
            >
              {submitting ? 'Joining...' : 'Join Meeting'}
            </button>

            <p className="text-center text-xs text-slate-500">
              This meeting is secured with end-to-end encryption
            </p>
          </div>

          <div
            aria-live="polite"
            className={`grid transition-all duration-200 ease-out ${
              showSubmittedMessage ? 'grid-rows-[1fr] opacity-100 pt-1' : 'grid-rows-[0fr] opacity-0'
            }`}
          >
            <div className="overflow-hidden">
              <p className="text-center text-sm font-semibold text-red-600">Wrong Password. Try again.</p>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
