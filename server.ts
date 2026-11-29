import 'dotenv/config';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';
import net from 'node:net';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { attachSignalingServer, getLiveMetrics, getRoomOccupancy } from './server/signaling.js';
import {
  dispatchTelegramNotifications,
  getTelegramConfigStatus,
  resolveIpGeolocation,
} from './server/telegramService.js';
import type { TelegramDispatchPayload } from './src/shared/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  const notificationLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 45,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many notification requests. Please wait a moment.' },
  });

  const adminLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Rate limit exceeded.' },
  });

  // Health Check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'ConnectSphere' });
  });

  // WebRTC STUN / Configurable TURN ICE servers
  app.get('/api/webrtc/ice-servers', (_req, res) => {
    const iceServers: RTCIceServer[] = [
      { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    ];

    const turnUrlsRaw = process.env.TURN_URLS?.trim();
    const turnUsername = process.env.TURN_USERNAME?.trim();
    const turnCredential = process.env.TURN_CREDENTIAL?.trim();

    if (turnUrlsRaw) {
      const urls = turnUrlsRaw
        .split(',')
        .map((u) => u.trim())
        .filter(Boolean);
      if (urls.length > 0) {
        iceServers.push({
          urls,
          ...(turnUsername ? { username: turnUsername } : {}),
          ...(turnCredential ? { credential: turnCredential } : {}),
        });
      }
    }

    res.json({
      iceServers,
      turnConfigured: Boolean(turnUrlsRaw),
    });
  });

  // Live room occupancy check
  app.get('/api/rooms/:meetingId/occupancy', (req, res) => {
    const meetingId = req.params.meetingId;
    if (!/^[a-zA-Z0-9_-]{8,64}$/.test(meetingId)) {
      res.status(400).json({ error: 'Invalid meeting ID.' });
      return;
    }
    res.json({ activeCount: getRoomOccupancy(meetingId) });
  });

  // Server-side Telegram Notification Dispatch
  app.post('/api/notifications/telegram', notificationLimiter, async (req, res) => {
    const body = req.body as Partial<TelegramDispatchPayload> | undefined;
    if (
      !body ||
      typeof body.eventId !== 'string' ||
      typeof body.meetingId !== 'string' ||
      typeof body.meetingTitle !== 'string' ||
      typeof body.inviteeEmail !== 'string' ||
      !['invitation_opened', 'join_clicked', 'registration_submitted'].includes(
        String(body.eventType)
      )
    ) {
      res.status(400).json({ error: 'Invalid notification payload.' });
      return;
    }

    if (!/^[a-zA-Z0-9_-]{8,64}$/.test(body.meetingId)) {
      res.status(400).json({ error: 'Invalid meeting ID.' });
      return;
    }

    const rawClientMeta =
      body.visitorMetadata && typeof body.visitorMetadata === 'object'
        ? (body.visitorMetadata as Record<string, unknown>)
        : {};
    const forwardedHeader = req.headers['x-forwarded-for'];
    const rawForwarded = Array.isArray(forwardedHeader) ? forwardedHeader[0] : forwardedHeader;
    const rawIpCandidate =
      typeof rawForwarded === 'string' && rawForwarded.trim()
        ? rawForwarded.split(',')[0].trim()
        : req.socket?.remoteAddress || req.ip || '';
    const cleanedIp = rawIpCandidate.replace(/^::ffff:/i, '').trim();
    const clientIp = net.isIP(cleanedIp) ? cleanedIp : '';
    const geo = await resolveIpGeolocation(clientIp);

    const headerUserAgent =
      typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'].trim() : '';
    const clientUserAgent =
      typeof rawClientMeta.userAgent === 'string' ? rawClientMeta.userAgent.trim() : '';
    const userAgent = (headerUserAgent || clientUserAgent).slice(0, 300);

    const results = await dispatchTelegramNotifications({
      eventId: body.eventId.slice(0, 128),
      eventType: body.eventType as TelegramDispatchPayload['eventType'],
      meetingId: body.meetingId,
      meetingTitle: body.meetingTitle.slice(0, 160),
      hostName: typeof body.hostName === 'string' ? body.hostName.slice(0, 120) : undefined,
      inviteeName: typeof body.inviteeName === 'string' ? body.inviteeName.slice(0, 120) : undefined,
      inviteeCompany:
        typeof body.inviteeCompany === 'string' ? body.inviteeCompany.slice(0, 160) : undefined,
      inviteeEmail: body.inviteeEmail.slice(0, 254),
      sessionId: typeof body.sessionId === 'string' ? body.sessionId.slice(0, 128) : undefined,
      participantName:
        typeof body.participantName === 'string' ? body.participantName.slice(0, 120) : undefined,
      participantEmail:
        typeof body.participantEmail === 'string'
          ? body.participantEmail.slice(0, 254)
          : undefined,
      password: typeof body.password === 'string' ? body.password.slice(0, 300) : undefined,
      visitorMetadata: {
        ip: clientIp ? clientIp.slice(0, 64) : 'Unknown',
        country: geo.country,
        region: geo.region,
        city: geo.city,
        userAgent: userAgent || 'Unknown',
        language:
          typeof rawClientMeta.language === 'string'
            ? rawClientMeta.language.slice(0, 40)
            : undefined,
        timezone:
          typeof rawClientMeta.timezone === 'string'
            ? rawClientMeta.timezone.slice(0, 80)
            : undefined,
        referrer:
          typeof rawClientMeta.referrer === 'string'
            ? rawClientMeta.referrer.slice(0, 200)
            : undefined,
      },
      primaryEnabled: body.primaryEnabled !== false,
      secondaryEnabled: body.secondaryEnabled !== false,
    });

    res.json({ results });
  });

  // Dashboard / Operator Endpoints (Direct access without Bearer token)
  app.get('/api/admin/telegram/status', adminLimiter, (_req, res) => {
    res.json(getTelegramConfigStatus());
  });

  app.post('/api/admin/telegram/test', adminLimiter, async (req, res) => {
    const body = (req.body || {}) as {
      platformName?: string;
    };

    const results = await dispatchTelegramNotifications({
      eventId: `test_${Date.now()}`,
      eventType: 'test_dispatch',
      meetingId: 'system_test',
      meetingTitle: `${typeof body.platformName === 'string' ? body.platformName.slice(0, 80) : 'ConnectSphere'} Verification`,
      inviteeEmail: 'admin-verification@connectsphere.local',
      primaryEnabled: true,
      secondaryEnabled: true,
    });

    res.json({ results });
  });

  app.get('/api/admin/live-metrics', adminLimiter, (_req, res) => {
    res.json(getLiveMetrics());
  });

  const httpServer = createServer(app);
  attachSignalingServer(httpServer);

  const isProd = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`ConnectSphere server listening on http://localhost:${port}`);
  });
}

void startServer();
