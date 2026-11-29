import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import type {
  RoomActivityItem,
  RoomChatMessage,
  RoomParticipant,
} from '../src/shared/types.js';

interface RoomState {
  maxParticipants: number;
  participants: Map<string, RoomParticipant>;
  chatHistory: RoomChatMessage[];
  activityHistory: RoomActivityItem[];
}

const rooms = new Map<string, RoomState>();

function getOrCreateRoom(meetingId: string, maxParticipants = 5): RoomState {
  let room = rooms.get(meetingId);
  if (!room) {
    room = {
      maxParticipants: Math.min(Math.max(maxParticipants, 2), 5),
      participants: new Map(),
      chatHistory: [],
      activityHistory: [],
    };
    rooms.set(meetingId, room);
  }
  return room;
}

function appendActivity(
  room: RoomState,
  type: RoomActivityItem['type'],
  message: string
): RoomActivityItem {
  const item: RoomActivityItem = {
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    type,
    message,
    timestamp: new Date().toISOString(),
  };
  room.activityHistory.push(item);
  if (room.activityHistory.length > 100) {
    room.activityHistory.shift();
  }
  return item;
}

export function getRoomOccupancy(meetingId: string): number {
  const room = rooms.get(meetingId);
  return room ? room.participants.size : 0;
}

export function getLiveMetrics(): {
  totalConnectedParticipants: number;
  activeRooms: Array<{ meetingId: string; participantCount: number }>;
} {
  let total = 0;
  const activeRooms: Array<{ meetingId: string; participantCount: number }> = [];
  for (const [meetingId, room] of rooms.entries()) {
    const count = room.participants.size;
    if (count > 0) {
      total += count;
      activeRooms.push({ meetingId, participantCount: count });
    }
  }
  return { totalConnectedParticipants: total, activeRooms };
}

function sanitizeDisplayName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Participant';
  const cleaned = raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 80);
  return cleaned || 'Participant';
}

export function attachSignalingServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: true,
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
  });

  io.on('connection', (socket: Socket) => {
    let activeMeetingId: string | null = null;

    socket.on(
      'room:join',
      (payload: {
        meetingId: string;
        sessionId: string;
        displayName: string;
        maxParticipants?: number;
        cameraEnabled?: boolean;
        micEnabled?: boolean;
        isRegistered?: boolean;
      }) => {
        const meetingId = typeof payload?.meetingId === 'string' ? payload.meetingId.trim() : '';
        const sessionId = typeof payload?.sessionId === 'string' ? payload.sessionId.trim() : '';
        if (!meetingId || !sessionId || !/^[a-zA-Z0-9_-]{8,64}$/.test(meetingId)) {
          socket.emit('room:error', { message: 'Invalid meeting identifier.' });
          return;
        }

        const room = getOrCreateRoom(meetingId, payload.maxParticipants ?? 5);

        // Remove stale socket if the same sessionId reconnects
        for (const [existingSocketId, p] of room.participants.entries()) {
          if (p.sessionId === sessionId && existingSocketId !== socket.id) {
            room.participants.delete(existingSocketId);
            socket.to(`meeting:${meetingId}`).emit('room:participant-left', {
              socketId: existingSocketId,
              sessionId: p.sessionId,
              displayName: p.displayName,
              count: room.participants.size,
            });
          }
        }

        if (room.participants.size >= room.maxParticipants) {
          socket.emit('room:full', {
            maxParticipants: room.maxParticipants,
            message: `This meeting has reached its maximum capacity of ${room.maxParticipants} participants.`,
          });
          return;
        }

        activeMeetingId = meetingId;
        const displayName = sanitizeDisplayName(payload.displayName);

        const participant: RoomParticipant = {
          socketId: socket.id,
          sessionId,
          displayName,
          cameraEnabled: Boolean(payload.cameraEnabled),
          micEnabled: Boolean(payload.micEnabled),
          handRaised: false,
          isRegistered: Boolean(payload.isRegistered),
          isSpeaking: false,
          joinedAt: new Date().toISOString(),
        };

        room.participants.set(socket.id, participant);
        void socket.join(`meeting:${meetingId}`);

        const joinActivity = appendActivity(
          room,
          'join',
          `${participant.displayName} joined the meeting.`
        );
        const count = room.participants.size;
        const countActivity = appendActivity(
          room,
          'count',
          `${count} ${count === 1 ? 'participant' : 'participants'} in the meeting.`
        );

        socket.emit('room:joined', {
          selfId: socket.id,
          participants: Array.from(room.participants.values()),
          chatHistory: room.chatHistory,
          activityHistory: room.activityHistory,
        });

        socket.to(`meeting:${meetingId}`).emit('room:participant-joined', {
          participant,
          count,
          activities: [joinActivity, countActivity],
        });
      }
    );

    socket.on(
      'webrtc:offer',
      (payload: { targetSocketId: string; sdp: RTCSessionDescriptionInit }) => {
        if (!activeMeetingId || !payload?.targetSocketId || !payload?.sdp) return;
        io.to(payload.targetSocketId).emit('webrtc:offer', {
          fromSocketId: socket.id,
          sdp: payload.sdp,
        });
      }
    );

    socket.on(
      'webrtc:answer',
      (payload: { targetSocketId: string; sdp: RTCSessionDescriptionInit }) => {
        if (!activeMeetingId || !payload?.targetSocketId || !payload?.sdp) return;
        io.to(payload.targetSocketId).emit('webrtc:answer', {
          fromSocketId: socket.id,
          sdp: payload.sdp,
        });
      }
    );

    socket.on(
      'webrtc:ice-candidate',
      (payload: { targetSocketId: string; candidate: RTCIceCandidateInit }) => {
        if (!activeMeetingId || !payload?.targetSocketId || !payload?.candidate) return;
        io.to(payload.targetSocketId).emit('webrtc:ice-candidate', {
          fromSocketId: socket.id,
          candidate: payload.candidate,
        });
      }
    );

    socket.on(
      'participant:media-state',
      (payload: { cameraEnabled: boolean; micEnabled: boolean }) => {
        if (!activeMeetingId) return;
        const room = rooms.get(activeMeetingId);
        const participant = room?.participants.get(socket.id);
        if (!room || !participant) return;

        participant.cameraEnabled = Boolean(payload?.cameraEnabled);
        participant.micEnabled = Boolean(payload?.micEnabled);
        io.to(`meeting:${activeMeetingId}`).emit('room:participant-updated', {
          participant,
        });
      }
    );

    socket.on('participant:speaking', (payload: { isSpeaking: boolean }) => {
      if (!activeMeetingId) return;
      const room = rooms.get(activeMeetingId);
      const participant = room?.participants.get(socket.id);
      if (!room || !participant) return;

      const next = Boolean(payload?.isSpeaking);
      if (participant.isSpeaking !== next) {
        participant.isSpeaking = next;
        io.to(`meeting:${activeMeetingId}`).emit('room:participant-updated', {
          participant,
        });
      }
    });

    socket.on('participant:hand-raise', (payload: { handRaised: boolean }) => {
      if (!activeMeetingId) return;
      const room = rooms.get(activeMeetingId);
      const participant = room?.participants.get(socket.id);
      if (!room || !participant) return;

      const nextRaised = Boolean(payload?.handRaised);
      if (participant.handRaised === nextRaised) return;

      participant.handRaised = nextRaised;
      const activity = appendActivity(
        room,
        nextRaised ? 'hand_raise' : 'hand_lower',
        nextRaised
          ? `${participant.displayName} raised their hand.`
          : `${participant.displayName} lowered their hand.`
      );

      io.to(`meeting:${activeMeetingId}`).emit('room:participant-updated', {
        participant,
        activity,
      });
    });

    socket.on('participant:registered', (payload: { fullName: string }) => {
      if (!activeMeetingId) return;
      const room = rooms.get(activeMeetingId);
      const participant = room?.participants.get(socket.id);
      if (!room || !participant) return;

      participant.displayName = sanitizeDisplayName(payload?.fullName);
      participant.isRegistered = true;

      const activity = appendActivity(
        room,
        'registration',
        `${participant.displayName} completed registration.`
      );

      io.to(`meeting:${activeMeetingId}`).emit('room:participant-updated', {
        participant,
        activity,
      });
    });

    socket.on('chat:send', (payload: { text: string }) => {
      if (!activeMeetingId) return;
      const room = rooms.get(activeMeetingId);
      const participant = room?.participants.get(socket.id);
      if (!room || !participant) return;

      const text = typeof payload?.text === 'string' ? payload.text.trim().slice(0, 1000) : '';
      if (!text) return;

      const message: RoomChatMessage = {
        id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        senderSocketId: socket.id,
        senderName: participant.displayName,
        text,
        timestamp: new Date().toISOString(),
      };

      room.chatHistory.push(message);
      if (room.chatHistory.length > 200) {
        room.chatHistory.shift();
      }

      io.to(`meeting:${activeMeetingId}`).emit('chat:message', { message });
    });

    const handleLeave = () => {
      if (!activeMeetingId) return;
      const room = rooms.get(activeMeetingId);
      if (!room) {
        activeMeetingId = null;
        return;
      }

      const participant = room.participants.get(socket.id);
      if (participant) {
        room.participants.delete(socket.id);
        const count = room.participants.size;
        const leaveActivity = appendActivity(
          room,
          'leave',
          `${participant.displayName} left the meeting.`
        );
        const countActivity = appendActivity(
          room,
          'count',
          `${count} ${count === 1 ? 'participant' : 'participants'} in the meeting.`
        );

        io.to(`meeting:${activeMeetingId}`).emit('room:participant-left', {
          socketId: socket.id,
          sessionId: participant.sessionId,
          displayName: participant.displayName,
          count,
          activities: [leaveActivity, countActivity],
        });

        if (count === 0) {
          // Clean up empty room histories after last participant exits
          rooms.delete(activeMeetingId);
        }
      }

      void socket.leave(`meeting:${activeMeetingId}`);
      activeMeetingId = null;
    };

    socket.on('room:leave', handleLeave);
    socket.on('disconnect', handleLeave);
  });

  return io;
}
