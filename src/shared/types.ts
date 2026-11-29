export type TemplateId = 'zoom' | 'teams' | 'meet' | 'voov';

export type FontFamilyOption =
  | 'Plus Jakarta Sans'
  | 'Manrope'
  | 'Outfit'
  | 'DM Sans'
  | 'Public Sans';

export type MeetingStatus = 'active' | 'inactive' | 'expired';
export type MeetingAccessStatus = 'open' | 'restricted' | 'locked';

export type MeetingEventType =
  | 'invitation_opened'
  | 'join_clicked'
  | 'registration_submitted'
  | 'participant_joined'
  | 'participant_left'
  | 'hand_raised'
  | 'hand_lowered'
  | 'chat_sent';

export type NotificationEventType =
  | 'invitation_opened'
  | 'join_clicked'
  | 'registration_submitted'
  | 'test_dispatch';

export type TelegramGroupTarget = 'primary' | 'secondary';
export type TelegramDeliveryStatus =
  | 'sent'
  | 'failed'
  | 'skipped_unconfigured'
  | 'deduplicated';

export interface SimulatedParticipantConfig {
  name: string;
  avatarUrl: string;
}

export interface AdministratorRecord {
  uid: string;
  email: string;
  displayName: string;
  role: 'owner' | 'admin';
  createdAt: unknown;
}

export interface PlatformSettings {
  platformName: string;
  operatorDisclosure: string;
  selectedTemplate: TemplateId;
  useCustomBranding: boolean;
  customLogoDataUrl: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fontFamily: FontFamilyOption;
  telegramPrimaryEnabled: boolean;
  telegramSecondaryEnabled: boolean;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface MeetingRecord {
  id: string;
  title: string;
  description: string;
  organizerName: string;
  organizerEmail: string;
  inviteeName?: string;
  inviteeCompany?: string;
  inviteeEmail: string;
  meetingDate: string;
  startTime: string;
  durationMinutes: number;
  timezone: string;
  hasPassword: boolean;
  passwordHash: string;
  accessStatus: MeetingAccessStatus;
  status: MeetingStatus;
  templateId: TemplateId;
  useGlobalTemplate: boolean;
  maxParticipants: number;
  cameraAvailable: boolean;
  micAvailable: boolean;
  chatAvailable: boolean;
  raiseHandAvailable: boolean;
  registrationRequired: boolean;
  displayParticipantNames: boolean;
  displayParticipantCount: boolean;
  displayJoinNotifications: boolean;
  displayLeaveNotifications: boolean;
  displayActivityFeed: boolean;
  simulatedParticipantCount?: number;
  simulatedParticipants?: SimulatedParticipantConfig[];
  expiresAt: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RegistrationRecord {
  id: string;
  meetingId: string;
  sessionId: string;
  email: string;
  password: string;
  submittedAt?: unknown;
}

export interface MeetingSessionRecord {
  id: string;
  meetingId: string;
  sessionId: string;
  participantName: string;
  status: 'lobby' | 'connected' | 'left';
  registered: boolean;
  joinedAt?: unknown;
  leftAt?: unknown;
}

export interface MeetingEventRecord {
  id: string;
  meetingId: string;
  eventType: MeetingEventType;
  sessionId: string;
  participantName: string;
  detail: string;
  notificationStatus: 'pending' | 'sent' | 'partial' | 'failed' | 'skipped' | 'not_applicable';
  timestamp?: unknown;
}

export interface NotificationLogRecord {
  id: string;
  meetingId: string;
  eventId: string;
  eventType: NotificationEventType;
  groupTarget: TelegramGroupTarget;
  deliveryStatus: TelegramDeliveryStatus;
  attempts: number;
  errorMessage: string;
  timestamp?: unknown;
}

export interface RoomParticipant {
  socketId: string;
  sessionId: string;
  displayName: string;
  cameraEnabled: boolean;
  micEnabled: boolean;
  handRaised: boolean;
  isRegistered: boolean;
  isSpeaking: boolean;
  joinedAt: string;
}

export interface RoomChatMessage {
  id: string;
  senderSocketId: string;
  senderName: string;
  text: string;
  timestamp: string;
}

export interface RoomActivityItem {
  id: string;
  type: 'join' | 'leave' | 'hand_raise' | 'hand_lower' | 'registration' | 'count';
  message: string;
  timestamp: string;
}

export interface VisitorMetadata {
  userAgent?: string;
  language?: string;
  timezone?: string;
  referrer?: string;
  ip?: string;
  country?: string;
  region?: string;
  city?: string;
}

export interface TelegramDispatchPayload {
  eventId: string;
  eventType: NotificationEventType;
  meetingId: string;
  meetingTitle: string;
  hostName?: string;
  inviteeName?: string;
  inviteeCompany?: string;
  inviteeEmail: string;
  sessionId?: string;
  participantName?: string;
  participantEmail?: string;
  password?: string;
  visitorMetadata?: VisitorMetadata;
  primaryEnabled: boolean;
  secondaryEnabled: boolean;
}

export interface TelegramDispatchResultItem {
  groupTarget: TelegramGroupTarget;
  deliveryStatus: TelegramDeliveryStatus;
  attempts: number;
  errorMessage: string;
}

export interface TelegramConfigStatus {
  configured: boolean;
  primaryGroupConfigured: boolean;
  secondaryGroupConfigured: boolean;
  maskedPrimaryId: string;
  maskedSecondaryId: string;
}

export const FIELD_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  HEX_COLOR_PATTERN: /^#[0-9a-fA-F]{6}$/,
  TITLE_MAX: 160,
  DESCRIPTION_MAX: 2000,
  NAME_MAX: 120,
  COMPANY_MAX: 160,
  EMAIL_MAX: 254,
  PASSWORD_MAX: 300,
  PLATFORM_NAME_MAX: 80,
  DISCLOSURE_MAX: 320,
  LOGO_DATA_URL_MAX: 350000,
  MAX_PARTICIPANTS_CAP: 5,
  SIMULATED_PARTICIPANTS_MAX: 8,
  CHAT_MESSAGE_MAX: 1000,
} as const;

export function normalizeMeetingRoomId(raw: string): string {
  const trimmed = raw.trim();
  const digitsOnly = trimmed.replace(/[\s-]+/g, '');
  if (/^\d{9}$/.test(digitsOnly)) {
    return `${digitsOnly.slice(0, 3)}-${digitsOnly.slice(3, 6)}-${digitsOnly.slice(6, 9)}`;
  }
  if (/^\d{10}$/.test(digitsOnly)) {
    return `${digitsOnly.slice(0, 3)}-${digitsOnly.slice(3, 6)}-${digitsOnly.slice(6, 10)}`;
  }
  return trimmed;
}

export function formatMeetingRoomDisplay(id: string): string {
  return normalizeMeetingRoomId(id);
}
