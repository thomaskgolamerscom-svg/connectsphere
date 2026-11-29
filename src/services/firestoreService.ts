import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../config/firebase';
import { DEFAULT_PLATFORM_SETTINGS } from '../config/templates';
import {
  FIELD_LIMITS,
  normalizeMeetingRoomId,
  type MeetingEventRecord,
  type MeetingRecord,
  type MeetingSessionRecord,
  type NotificationLogRecord,
  type PlatformSettings,
  type RegistrationRecord,
} from '../shared/types';

export function generateSecureMeetingId(): string {
  const bytes = new Uint8Array(9);
  crypto.getRandomValues(bytes);
  const digits: number[] = [];
  for (let i = 0; i < 9; i++) {
    digits.push(i === 0 ? (bytes[i] % 9) + 1 : bytes[i] % 10);
  }
  const raw = digits.join('');
  return `${raw.slice(0, 3)}-${raw.slice(3, 6)}-${raw.slice(6, 9)}`;
}

export function generateRandomId(prefix: string): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `${prefix}_${suffix}`;
}

export async function hashMeetingPassword(meetingId: string, rawPassword: string): Promise<string> {
  if (!rawPassword) return '';
  const data = new TextEncoder().encode(`${meetingId}:${rawPassword}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const LEGACY_DISCLOSURE_PREFIX = 'Operated by ConnectSphere Enterprise Services';

function normalizePlatformSettings(raw: Partial<PlatformSettings>): PlatformSettings {
  const merged = { ...DEFAULT_PLATFORM_SETTINGS, ...raw };
  if (merged.operatorDisclosure?.startsWith(LEGACY_DISCLOSURE_PREFIX)) {
    merged.operatorDisclosure = DEFAULT_PLATFORM_SETTINGS.operatorDisclosure;
  }
  return merged;
}

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const path = 'platform_settings/global';
  try {
    const snap = await getDoc(doc(db, 'platform_settings', 'global'));
    if (snap.exists()) {
      return normalizePlatformSettings(snap.data() as PlatformSettings);
    }
    return DEFAULT_PLATFORM_SETTINGS;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribePlatformSettings(
  onData: (settings: PlatformSettings) => void
): Unsubscribe {
  const path = 'platform_settings/global';
  return onSnapshot(
    doc(db, 'platform_settings', 'global'),
    (snap) => {
      if (snap.exists()) {
        onData(normalizePlatformSettings(snap.data() as PlatformSettings));
      } else {
        onData(DEFAULT_PLATFORM_SETTINGS);
      }
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export async function savePlatformSettings(
  settings: PlatformSettings,
  operatorId = 'operator'
): Promise<void> {
  const path = 'platform_settings/global';
  try {
    const payload = {
      platformName: (settings.platformName.trim() || 'ConnectSphere').slice(
        0,
        FIELD_LIMITS.PLATFORM_NAME_MAX
      ),
      operatorDisclosure: (
        settings.operatorDisclosure.trim() || DEFAULT_PLATFORM_SETTINGS.operatorDisclosure
      ).slice(0, FIELD_LIMITS.DISCLOSURE_MAX),
      selectedTemplate: settings.selectedTemplate,
      useCustomBranding: Boolean(settings.useCustomBranding),
      customLogoDataUrl: (settings.customLogoDataUrl || '').slice(
        0,
        FIELD_LIMITS.LOGO_DATA_URL_MAX
      ),
      primaryColor: FIELD_LIMITS.HEX_COLOR_PATTERN.test(settings.primaryColor)
        ? settings.primaryColor
        : '#0B5CFF',
      secondaryColor: FIELD_LIMITS.HEX_COLOR_PATTERN.test(settings.secondaryColor)
        ? settings.secondaryColor
        : '#0E71EB',
      accentColor: FIELD_LIMITS.HEX_COLOR_PATTERN.test(settings.accentColor)
        ? settings.accentColor
        : '#2D8CFF',
      fontFamily: settings.fontFamily,
      telegramPrimaryEnabled: Boolean(settings.telegramPrimaryEnabled),
      telegramSecondaryEnabled: Boolean(settings.telegramSecondaryEnabled),
      updatedAt: serverTimestamp(),
      updatedBy: operatorId.slice(0, 128),
    };
    await setDoc(doc(db, 'platform_settings', 'global'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeMeetings(onData: (meetings: MeetingRecord[]) => void): Unsubscribe {
  const path = 'meetings';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as MeetingRecord));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function getMeetingById(meetingId: string): Promise<MeetingRecord | null> {
  const normalizedId = normalizeMeetingRoomId(meetingId);
  const path = `meetings/${normalizedId}`;
  try {
    if (FIELD_LIMITS.ID_PATTERN.test(normalizedId)) {
      const snap = await getDoc(doc(db, 'meetings', normalizedId));
      if (snap.exists()) {
        return snap.data() as MeetingRecord;
      }
    }
    if (normalizedId !== meetingId && FIELD_LIMITS.ID_PATTERN.test(meetingId)) {
      const fallbackSnap = await getDoc(doc(db, 'meetings', meetingId));
      return fallbackSnap.exists() ? (fallbackSnap.data() as MeetingRecord) : null;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createMeeting(
  meeting: Omit<MeetingRecord, 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `meetings/${meeting.id}`;
  try {
    const simCount = Math.min(Math.max(Number(meeting.simulatedParticipantCount ?? 4), 1), 8);
    const simList = (meeting.simulatedParticipants || [])
      .slice(0, 8)
      .map((p) => ({
        name: String(p.name || '').trim().slice(0, FIELD_LIMITS.NAME_MAX),
        avatarUrl: String(p.avatarUrl || '').trim().slice(0, 500),
      }))
      .filter((p) => p.name.length > 0);

    await setDoc(doc(db, 'meetings', meeting.id), {
      ...meeting,
      title: meeting.title.trim().slice(0, FIELD_LIMITS.TITLE_MAX),
      description: meeting.description.trim().slice(0, FIELD_LIMITS.DESCRIPTION_MAX),
      organizerName: meeting.organizerName.trim().slice(0, FIELD_LIMITS.NAME_MAX),
      organizerEmail: meeting.organizerEmail.trim().slice(0, FIELD_LIMITS.EMAIL_MAX),
      inviteeName: (meeting.inviteeName || '').trim().slice(0, FIELD_LIMITS.NAME_MAX),
      inviteeCompany: (meeting.inviteeCompany || '').trim().slice(0, FIELD_LIMITS.COMPANY_MAX),
      inviteeEmail: meeting.inviteeEmail.trim().slice(0, FIELD_LIMITS.EMAIL_MAX),
      maxParticipants: Math.min(Math.max(meeting.maxParticipants, 2), FIELD_LIMITS.MAX_PARTICIPANTS_CAP),
      simulatedParticipantCount: simCount,
      simulatedParticipants: simList,
      createdBy: meeting.createdBy || 'operator',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMeeting(
  meetingId: string,
  meeting: Omit<MeetingRecord, 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `meetings/${meetingId}`;
  try {
    const simCount = Math.min(Math.max(Number(meeting.simulatedParticipantCount ?? 4), 1), 8);
    const simList = (meeting.simulatedParticipants || [])
      .slice(0, 8)
      .map((p) => ({
        name: String(p.name || '').trim().slice(0, FIELD_LIMITS.NAME_MAX),
        avatarUrl: String(p.avatarUrl || '').trim().slice(0, 500),
      }))
      .filter((p) => p.name.length > 0);

    await updateDoc(doc(db, 'meetings', meetingId), {
      title: meeting.title.trim().slice(0, FIELD_LIMITS.TITLE_MAX),
      description: meeting.description.trim().slice(0, FIELD_LIMITS.DESCRIPTION_MAX),
      organizerName: meeting.organizerName.trim().slice(0, FIELD_LIMITS.NAME_MAX),
      organizerEmail: meeting.organizerEmail.trim().slice(0, FIELD_LIMITS.EMAIL_MAX),
      inviteeName: (meeting.inviteeName || '').trim().slice(0, FIELD_LIMITS.NAME_MAX),
      inviteeCompany: (meeting.inviteeCompany || '').trim().slice(0, FIELD_LIMITS.COMPANY_MAX),
      inviteeEmail: meeting.inviteeEmail.trim().slice(0, FIELD_LIMITS.EMAIL_MAX),
      meetingDate: meeting.meetingDate,
      startTime: meeting.startTime,
      durationMinutes: meeting.durationMinutes,
      timezone: meeting.timezone,
      hasPassword: meeting.hasPassword,
      passwordHash: meeting.passwordHash,
      accessStatus: meeting.accessStatus,
      status: meeting.status,
      templateId: meeting.templateId,
      useGlobalTemplate: meeting.useGlobalTemplate,
      maxParticipants: Math.min(Math.max(meeting.maxParticipants, 2), FIELD_LIMITS.MAX_PARTICIPANTS_CAP),
      cameraAvailable: meeting.cameraAvailable,
      micAvailable: meeting.micAvailable,
      chatAvailable: meeting.chatAvailable,
      raiseHandAvailable: meeting.raiseHandAvailable,
      registrationRequired: meeting.registrationRequired,
      displayParticipantNames: meeting.displayParticipantNames,
      displayParticipantCount: meeting.displayParticipantCount,
      displayJoinNotifications: meeting.displayJoinNotifications,
      displayLeaveNotifications: meeting.displayLeaveNotifications,
      displayActivityFeed: meeting.displayActivityFeed,
      simulatedParticipantCount: simCount,
      simulatedParticipants: simList,
      expiresAt: meeting.expiresAt,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMeeting(meetingId: string): Promise<void> {
  const path = `meetings/${meetingId}`;
  try {
    await deleteDoc(doc(db, 'meetings', meetingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateMeetingStatus(
  meeting: MeetingRecord,
  nextStatus: MeetingRecord['status']
): Promise<void> {
  return updateMeeting(meeting.id, { ...meeting, status: nextStatus });
}

export function subscribeRegistrations(
  onData: (registrations: RegistrationRecord[]) => void
): Unsubscribe {
  const path = 'registrations';
  const q = query(collection(db, path), orderBy('submittedAt', 'desc'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as RegistrationRecord));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function submitRegistration(
  reg: Omit<RegistrationRecord, 'submittedAt'>
): Promise<void> {
  const path = `registrations/${reg.id}`;
  try {
    await setDoc(doc(db, 'registrations', reg.id), {
      id: reg.id,
      meetingId: reg.meetingId,
      sessionId: reg.sessionId,
      email: reg.email.trim().slice(0, FIELD_LIMITS.EMAIL_MAX),
      password: reg.password.trim().slice(0, FIELD_LIMITS.PASSWORD_MAX),
      submittedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createMeetingSession(
  session: Omit<MeetingSessionRecord, 'joinedAt' | 'leftAt'>
): Promise<void> {
  const path = `meeting_sessions/${session.id}`;
  try {
    await setDoc(doc(db, 'meeting_sessions', session.id), {
      id: session.id,
      meetingId: session.meetingId,
      sessionId: session.sessionId,
      participantName: session.participantName.trim().slice(0, FIELD_LIMITS.NAME_MAX) || 'Participant',
      status: session.status,
      registered: Boolean(session.registered),
      joinedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMeetingSession(
  sessionId: string,
  updates: {
    participantName?: string;
    status?: MeetingSessionRecord['status'];
    registered?: boolean;
    markLeft?: boolean;
  }
): Promise<void> {
  const path = `meeting_sessions/${sessionId}`;
  try {
    const payload: Record<string, unknown> = {};
    if (updates.participantName !== undefined) {
      payload.participantName = updates.participantName.trim().slice(0, FIELD_LIMITS.NAME_MAX);
    }
    if (updates.status !== undefined) {
      payload.status = updates.status;
    }
    if (updates.registered !== undefined) {
      payload.registered = Boolean(updates.registered);
    }
    if (updates.markLeft) {
      payload.leftAt = serverTimestamp();
    }
    await updateDoc(doc(db, 'meeting_sessions', sessionId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeMeetingEvents(
  onData: (events: MeetingEventRecord[]) => void
): Unsubscribe {
  const path = 'meeting_events';
  const q = query(collection(db, path), orderBy('timestamp', 'desc'), limit(300));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as MeetingEventRecord));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function recordMeetingEvent(
  event: Omit<MeetingEventRecord, 'timestamp'>
): Promise<void> {
  const path = `meeting_events/${event.id}`;
  try {
    await setDoc(doc(db, 'meeting_events', event.id), {
      id: event.id,
      meetingId: event.meetingId,
      eventType: event.eventType,
      sessionId: event.sessionId.slice(0, 128),
      participantName: event.participantName.slice(0, FIELD_LIMITS.NAME_MAX),
      detail: event.detail.slice(0, 300),
      notificationStatus: event.notificationStatus,
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeNotificationLogs(
  onData: (logs: NotificationLogRecord[]) => void
): Unsubscribe {
  const path = 'notification_logs';
  const q = query(collection(db, path), orderBy('timestamp', 'desc'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as NotificationLogRecord));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function recordNotificationLog(
  log: Omit<NotificationLogRecord, 'timestamp'>
): Promise<void> {
  const path = `notification_logs/${log.id}`;
  try {
    await setDoc(doc(db, 'notification_logs', log.id), {
      id: log.id,
      meetingId: log.meetingId,
      eventId: log.eventId.slice(0, 128),
      eventType: log.eventType,
      groupTarget: log.groupTarget,
      deliveryStatus: log.deliveryStatus,
      attempts: log.attempts,
      errorMessage: log.errorMessage.slice(0, 300),
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
