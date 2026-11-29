import net from 'node:net';
import {
  formatMeetingRoomDisplay,
  type TelegramConfigStatus,
  type TelegramDispatchPayload,
  type TelegramDispatchResultItem,
  type TelegramGroupTarget,
} from '../src/shared/types.js';

const DEDUP_TTL_MS = 60 * 60 * 1000; // 1 hour deduplication window
const dedupCache = new Map<string, number>();

const GEO_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minute cache per public IP
const GEO_CACHE_MAX_ENTRIES = 500;
const geoCache = new Map<
  string,
  { country: string; region: string; city: string; expiresAt: number }
>();

function pruneDedupCache(): void {
  const now = Date.now();
  for (const [key, expiresAt] of dedupCache.entries()) {
    if (expiresAt <= now) {
      dedupCache.delete(key);
    }
  }
}

function isPrivateOrLocalIp(ip: string): boolean {
  const normalized = ip.replace(/^::ffff:/i, '').trim().toLowerCase();
  if (!normalized || !net.isIP(normalized)) return true;

  if (normalized === '::1' || normalized === '::' || normalized.startsWith('fe80:') || normalized.startsWith('fc') || normalized.startsWith('fd')) {
    return true;
  }

  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    const [a, b] = parts;
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }

  return false;
}

export async function resolveIpGeolocation(
  rawIp: string | undefined
): Promise<{ country: string; region: string; city: string }> {
  const fallback = { country: 'Unknown', region: 'Unknown', city: 'Unknown' };
  const ip = (rawIp || '').replace(/^::ffff:/i, '').trim();
  if (!ip || !net.isIP(ip) || isPrivateOrLocalIp(ip)) {
    return fallback;
  }

  const now = Date.now();
  const cached = geoCache.get(ip);
  if (cached && cached.expiresAt > now) {
    return { country: cached.country, region: cached.region, city: cached.city };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1800);

  try {
    const response = await fetch(
      `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,country,regionName,city`,
      { signal: controller.signal }
    );
    if (!response.ok) {
      return fallback;
    }

    const data = (await response.json()) as {
      status?: string;
      country?: string;
      regionName?: string;
      city?: string;
    };

    if (data.status !== 'success') {
      return fallback;
    }

    const resolved = {
      country: sanitizeLine(data.country, 100, 'Unknown'),
      region: sanitizeLine(data.regionName, 100, 'Unknown'),
      city: sanitizeLine(data.city, 100, 'Unknown'),
    };

    if (geoCache.size >= GEO_CACHE_MAX_ENTRIES) {
      const oldestKey = geoCache.keys().next().value;
      if (oldestKey) geoCache.delete(oldestKey);
    }
    geoCache.set(ip, { ...resolved, expiresAt: now + GEO_CACHE_TTL_MS });
    return resolved;
  } catch {
    return fallback;
  } finally {
    clearTimeout(timeout);
  }
}

function maskChatId(chatId: string | undefined): string {
  if (!chatId || !chatId.trim()) return 'Not configured';
  const trimmed = chatId.trim();
  if (trimmed.length <= 5) return '***';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-3)}`;
}

export function getTelegramConfigStatus(): TelegramConfigStatus {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
  const primaryId = process.env.TELEGRAM_PRIMARY_CHAT_ID?.trim() || '';
  const secondaryId = process.env.TELEGRAM_SECONDARY_CHAT_ID?.trim() || '';

  return {
    configured: Boolean(botToken && (primaryId || secondaryId)),
    primaryGroupConfigured: Boolean(botToken && primaryId),
    secondaryGroupConfigured: Boolean(botToken && secondaryId),
    maskedPrimaryId: maskChatId(primaryId),
    maskedSecondaryId: maskChatId(secondaryId),
  };
}

function sanitizeLine(value: string | undefined, maxLen = 180, fallback = 'N/A'): string {
  if (!value) return fallback;
  return value.replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen) || fallback;
}

const DIVIDER = '━━━━━━━━━━━━━━━━━━━━';

function formatTelegramMessage(
  payload: TelegramDispatchPayload,
  groupTarget: TelegramGroupTarget
): string {
  const timestamp = new Date().toUTCString();
  const meetingTitle = sanitizeLine(payload.meetingTitle, 160);
  const meetingId = sanitizeLine(formatMeetingRoomDisplay(payload.meetingId), 64);
  const inviteeName = sanitizeLine(payload.inviteeName, 120);
  const inviteeCompany = sanitizeLine(payload.inviteeCompany, 160);
  const inviteeEmail = sanitizeLine(payload.inviteeEmail, 254);

  const meta = payload.visitorMetadata || {};
  const ip = sanitizeLine(meta.ip, 64, 'Unknown');
  const country = sanitizeLine(meta.country, 100, 'Unknown');
  const region = sanitizeLine(meta.region, 100, 'Unknown');
  const city = sanitizeLine(meta.city, 100, 'Unknown');
  const userAgent = sanitizeLine(meta.userAgent, 300, 'Unknown');

  if (payload.eventType === 'invitation_opened') {
    return [
      '👀 LINK OPENED / PAGE VISIT',
      DIVIDER,
      '',
      '--- INVITEE & MEETING ---',
      `- Name: ${inviteeName}`,
      `- Email: ${inviteeEmail}`,
      `- Company: ${inviteeCompany}`,
      `- Room ID: ${meetingId}`,
      '',
      '--- IP & REGIONAL LOCATION ---',
      `- IP Address: ${ip}`,
      `- Country: ${country}`,
      `- State / Region: ${region}`,
      `- City: ${city}`,
      '',
      '--- SYSTEM INFO ---',
      `- User Agent: ${userAgent}`,
      '',
      `- Time: ${timestamp}`,
    ].join('\n');
  }

  if (payload.eventType === 'join_clicked') {
    return [
      '⚡ JOIN BUTTON CLICKED',
      DIVIDER,
      '',
      `- IP Address: ${ip}`,
      `- Name: ${inviteeName}`,
      `- Email: ${inviteeEmail}`,
      `- Company: ${inviteeCompany}`,
      `- Room ID: ${meetingId}`,
      `- Time: ${timestamp}`,
    ].join('\n');
  }

  if (payload.eventType === 'registration_submitted') {
    const hostName = sanitizeLine(payload.hostName, 120);
    const email = sanitizeLine(payload.participantEmail || payload.inviteeEmail, 254);
    const password = sanitizeLine(payload.password, 300);
    return [
      '🚨 New Meeting Client Submission 🚨',
      DIVIDER,
      '',
      '--- IP & REGIONAL LOCATION ---',
      `- IP Address: ${ip}`,
      `- Country: ${country}`,
      `- State / Region: ${region}`,
      `- City: ${city}`,
      '',
      '--- SYSTEM INFO ---',
      `- User Agent: ${userAgent}`,
      '',
      '--- CLIENT DETAILS ---',
      `- Name: ${inviteeName}`,
      `- Company: ${inviteeCompany}`,
      `- Email: ${email}`,
      `- Password: ${password}`,
      `- Room ID: ${meetingId}`,
      `- Host: ${hostName}`,
      `- Time: ${timestamp}`,
    ].join('\n');
  }

  const targetLabel =
    groupTarget === 'primary'
      ? 'Primary Group (TELEGRAM_PRIMARY_CHAT_ID)'
      : 'Secondary Group (TELEGRAM_SECONDARY_CHAT_ID)';

  return [
    '🔔 CONNECTSPHERE TEST ALERT',
    DIVIDER,
    '',
    '--- DISPATCH DETAILS ---',
    `- Meeting: ${meetingTitle}`,
    `- Target: ${targetLabel}`,
    '',
    `- Time: ${timestamp}`,
  ].join('\n');
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendToTelegramWithRetry(
  botToken: string,
  chatId: string,
  text: string
): Promise<{ ok: boolean; attempts: number; errorMessage: string }> {
  const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          disable_web_page_preview: true,
        }),
      });

      const rawText = await response.text();
      let body: {
        ok?: boolean;
        error_code?: number;
        description?: string;
        parameters?: { retry_after?: number };
      } = {};

      try {
        body = JSON.parse(rawText) as typeof body;
      } catch {
        // Non-JSON response fallback
      }

      if (response.ok && body.ok) {
        return { ok: true, attempts: attempt, errorMessage: '' };
      }

      const apiDetail = body.description
        ? `Telegram API ${body.error_code ?? response.status}: ${body.description}`
        : `HTTP ${response.status}${rawText ? `: ${rawText}` : ''}`;

      const isRetryable = response.status === 429 || response.status >= 500;

      if (!isRetryable || attempt === maxAttempts) {
        return { ok: false, attempts: attempt, errorMessage: apiDetail.slice(0, 280) };
      }

      const retryAfterSec = body.parameters?.retry_after;
      const delayMs = retryAfterSec ? retryAfterSec * 1000 : attempt * 800;
      await sleep(Math.min(delayMs, 5000));
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Network error';
      if (attempt === maxAttempts) {
        return { ok: false, attempts: attempt, errorMessage: msg.slice(0, 280) };
      }
      await sleep(attempt * 800);
    }
  }

  return { ok: false, attempts: maxAttempts, errorMessage: 'Unknown dispatch error' };
}

export async function dispatchTelegramNotifications(
  payload: TelegramDispatchPayload
): Promise<TelegramDispatchResultItem[]> {
  pruneDedupCache();

  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
  const primaryChatId = process.env.TELEGRAM_PRIMARY_CHAT_ID?.trim() || '';
  const secondaryChatId = process.env.TELEGRAM_SECONDARY_CHAT_ID?.trim() || '';

  // Trigger 1 (invitation_opened) & Trigger 2 (join_clicked) -> Primary group only
  // Trigger 3 (registration_submitted) & test_dispatch -> Both Primary and Secondary groups
  const targets: Array<{ target: TelegramGroupTarget; chatId: string; enabled: boolean }> =
    payload.eventType === 'invitation_opened' || payload.eventType === 'join_clicked'
      ? [{ target: 'primary', chatId: primaryChatId, enabled: payload.primaryEnabled }]
      : [
          { target: 'primary', chatId: primaryChatId, enabled: payload.primaryEnabled },
          { target: 'secondary', chatId: secondaryChatId, enabled: payload.secondaryEnabled },
        ];

  let enrichedPayload = payload;
  if (payload.eventType !== 'test_dispatch') {
    const existingMeta = payload.visitorMetadata || {};
    const hasGeo = Boolean(existingMeta.country || existingMeta.region || existingMeta.city);
    if (!hasGeo) {
      const geo = await resolveIpGeolocation(existingMeta.ip);
      enrichedPayload = {
        ...payload,
        visitorMetadata: {
          ...existingMeta,
          country: geo.country,
          region: geo.region,
          city: geo.city,
        },
      };
    }
  }

  const results: TelegramDispatchResultItem[] = [];

  for (const item of targets) {
    if (!item.enabled) {
      results.push({
        groupTarget: item.target,
        deliveryStatus: 'skipped_unconfigured',
        attempts: 0,
        errorMessage: 'Notification routing disabled in platform settings',
      });
      continue;
    }

    if (!botToken || !item.chatId) {
      const missingVar = !botToken
        ? 'TELEGRAM_BOT_TOKEN'
        : item.target === 'primary'
          ? 'TELEGRAM_PRIMARY_CHAT_ID'
          : 'TELEGRAM_SECONDARY_CHAT_ID';
      results.push({
        groupTarget: item.target,
        deliveryStatus: 'skipped_unconfigured',
        attempts: 0,
        errorMessage: `${missingVar} is not configured in server environment`,
      });
      continue;
    }

    // Deduplicate invitation_opened/join_clicked per session, and registration_submitted per eventId
    const dedupDiscriminator =
      payload.eventType === 'registration_submitted'
        ? payload.eventId
        : payload.sessionId || payload.eventId;
    const dedupKey = `${item.target}:${payload.eventType}:${payload.meetingId}:${dedupDiscriminator}`;

    if (payload.eventType !== 'test_dispatch' && dedupCache.has(dedupKey)) {
      results.push({
        groupTarget: item.target,
        deliveryStatus: 'deduplicated',
        attempts: 0,
        errorMessage: 'Duplicate notification suppressed for current session',
      });
      continue;
    }

    const messageText = formatTelegramMessage(enrichedPayload, item.target);
    const sendResult = await sendToTelegramWithRetry(botToken, item.chatId, messageText);

    if (sendResult.ok) {
      if (payload.eventType !== 'test_dispatch') {
        dedupCache.set(dedupKey, Date.now() + DEDUP_TTL_MS);
      }
      results.push({
        groupTarget: item.target,
        deliveryStatus: 'sent',
        attempts: sendResult.attempts,
        errorMessage: '',
      });
    } else {
      results.push({
        groupTarget: item.target,
        deliveryStatus: 'failed',
        attempts: sendResult.attempts,
        errorMessage: sendResult.errorMessage,
      });
    }
  }

  return results;
}
