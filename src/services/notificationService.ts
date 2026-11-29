import type {
  MeetingRecord,
  NotificationEventType,
  PlatformSettings,
  TelegramConfigStatus,
  TelegramDispatchResultItem,
} from '../shared/types';
import {
  generateRandomId,
  recordMeetingEvent,
  recordNotificationLog,
} from './firestoreService';

export async function triggerEventAndTelegram(params: {
  meeting: MeetingRecord;
  settings: PlatformSettings;
  eventType: 'invitation_opened' | 'join_clicked' | 'registration_submitted';
  sessionId: string;
  participantName: string;
  detail: string;
  password?: string;
}): Promise<TelegramDispatchResultItem[]> {
  const eventId = generateRandomId('evt');
  let results: TelegramDispatchResultItem[] = [];

  const visitorMetadata = {
    userAgent:
      typeof navigator !== 'undefined' && navigator.userAgent
        ? navigator.userAgent.slice(0, 300)
        : undefined,
    language: typeof navigator !== 'undefined' ? navigator.language : undefined,
    timezone:
      typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined,
    referrer:
      typeof document !== 'undefined' && document.referrer
        ? document.referrer.slice(0, 200)
        : undefined,
  };

  try {
    const response = await fetch('/api/notifications/telegram', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventId,
        eventType: params.eventType,
        meetingId: params.meeting.id,
        meetingTitle: params.meeting.title,
        hostName: params.meeting.organizerName,
        inviteeName: params.meeting.inviteeName || '',
        inviteeCompany: params.meeting.inviteeCompany || '',
        inviteeEmail: params.meeting.inviteeEmail,
        sessionId: params.sessionId,
        participantName: params.participantName,
        participantEmail: params.meeting.inviteeEmail,
        password: params.password,
        visitorMetadata,
        primaryEnabled: params.settings.telegramPrimaryEnabled,
        secondaryEnabled: params.settings.telegramSecondaryEnabled,
      }),
    });

    if (response.ok) {
      const data = (await response.json()) as { results: TelegramDispatchResultItem[] };
      results = data.results || [];
    }
  } catch (error) {
    console.error('Telegram dispatch call failed:', error);
  }

  const anySent = results.some((r) => r.deliveryStatus === 'sent');
  const anyFailed = results.some((r) => r.deliveryStatus === 'failed');
  const notificationStatus = anySent && anyFailed
    ? 'partial'
    : anySent
      ? 'sent'
      : anyFailed
        ? 'failed'
        : 'skipped';

  await recordMeetingEvent({
    id: eventId,
    meetingId: params.meeting.id,
    eventType: params.eventType,
    sessionId: params.sessionId,
    participantName: params.participantName,
    detail: params.detail,
    notificationStatus,
  });

  for (const item of results) {
    await recordNotificationLog({
      id: generateRandomId('nlog'),
      meetingId: params.meeting.id,
      eventId,
      eventType: params.eventType as NotificationEventType,
      groupTarget: item.groupTarget,
      deliveryStatus: item.deliveryStatus,
      attempts: item.attempts,
      errorMessage: item.errorMessage,
    });
  }

  return results;
}

export async function fetchTelegramStatus(): Promise<TelegramConfigStatus> {
  const res = await fetch('/api/admin/telegram/status');
  if (!res.ok) {
    throw new Error('Failed to fetch Telegram configuration status.');
  }
  return (await res.json()) as TelegramConfigStatus;
}

export async function sendTelegramTest(params: {
  primaryEnabled: boolean;
  secondaryEnabled: boolean;
  platformName: string;
}): Promise<TelegramDispatchResultItem[]> {
  const res = await fetch('/api/admin/telegram/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error('Failed to dispatch Telegram test notification.');
  }
  const data = (await res.json()) as { results: TelegramDispatchResultItem[] };

  for (const item of data.results) {
    await recordNotificationLog({
      id: generateRandomId('nlog'),
      meetingId: 'system_test',
      eventId: `test_${Date.now()}`,
      eventType: 'test_dispatch',
      groupTarget: item.groupTarget,
      deliveryStatus: item.deliveryStatus,
      attempts: item.attempts,
      errorMessage: item.errorMessage,
    });
  }

  return data.results;
}

export async function fetchLiveMetrics(): Promise<{
  totalConnectedParticipants: number;
  activeRooms: Array<{ meetingId: string; participantCount: number }>;
}> {
  const res = await fetch('/api/admin/live-metrics');
  if (!res.ok) {
    return { totalConnectedParticipants: 0, activeRooms: [] };
  }
  return (await res.json()) as {
    totalConnectedParticipants: number;
    activeRooms: Array<{ meetingId: string; participantCount: number }>;
  };
}
