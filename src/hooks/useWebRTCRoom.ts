import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { fetchIceServers } from '../services/webrtcService';
import type {
  MeetingRecord,
  RoomActivityItem,
  RoomChatMessage,
  RoomParticipant,
} from '../shared/types';

export interface RemotePeerState {
  socketId: string;
  stream: MediaStream | null;
  connectionState: RTCPeerConnectionState;
}

interface UseWebRTCRoomOptions {
  meeting: MeetingRecord | null;
  sessionId: string;
  initialDisplayName: string;
  isRegistered: boolean;
  onServerConfirmedJoin?: (participantCount: number) => void;
  onServerConfirmedLeave?: () => void;
}

export function useWebRTCRoom({
  meeting,
  sessionId,
  initialDisplayName,
  isRegistered,
  onServerConfirmedJoin,
  onServerConfirmedLeave,
}: UseWebRTCRoomOptions) {
  const [socketConnected, setSocketConnected] = useState(false);
  const [selfSocketId, setSelfSocketId] = useState<string>('');
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [connectionStates, setConnectionStates] = useState<Record<string, RTCPeerConnectionState>>({});
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [roomFull, setRoomFull] = useState(false);
  const [chatMessages, setChatMessages] = useState<RoomChatMessage[]>([]);
  const [activities, setActivities] = useState<RoomActivityItem[]>([]);
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);
  const [hasLeft, setHasLeft] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const iceServersRef = useRef<RTCIceServer[]>([
    { urls: ['stun:stun.l.google.com:19302'] },
  ]);
  const selfIdRef = useRef<string>('');
  const joinConfirmedRef = useRef(false);
  const pendingCandidatesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

  const cleanupMediaAndPeers = useCallback(() => {
    for (const [, pc] of peersRef.current.entries()) {
      try {
        pc.onicecandidate = null;
        pc.ontrack = null;
        pc.onconnectionstatechange = null;
        pc.close();
      } catch {
        // ignore close error
      }
    }
    peersRef.current.clear();
    pendingCandidatesRef.current.clear();

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
    setLocalStream(null);
    setRemoteStreams({});
    setConnectionStates({});
  }, []);

  const createPeerConnection = useCallback(
    (targetSocketId: string, socket: Socket): RTCPeerConnection => {
      const existing = peersRef.current.get(targetSocketId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({
        iceServers: iceServersRef.current,
      });

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socket.emit('webrtc:ice-candidate', {
            targetSocketId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (event) => {
        const [stream] = event.streams;
        if (stream) {
          setRemoteStreams((prev) => ({
            ...prev,
            [targetSocketId]: stream,
          }));
        }
      };

      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        setConnectionStates((prev) => ({ ...prev, [targetSocketId]: state }));
        if (state === 'failed') {
          pc.restartIce();
        }
      };

      peersRef.current.set(targetSocketId, pc);
      return pc;
    },
    []
  );

  const flushPendingCandidates = useCallback(async (targetSocketId: string, pc: RTCPeerConnection) => {
    const queued = pendingCandidatesRef.current.get(targetSocketId);
    if (!queued || queued.length === 0) return;
    pendingCandidatesRef.current.delete(targetSocketId);
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.warn('Error adding queued ICE candidate:', err);
      }
    }
  }, []);

  const requestLocalMedia = useCallback(
    async (wantVideo: boolean, wantAudio: boolean): Promise<MediaStream | null> => {
      if (!wantVideo && !wantAudio) return null;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setMediaError(
          'Camera and microphone APIs require HTTPS or localhost. Media devices are unavailable in this browser context.'
        );
        return null;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: wantVideo
            ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }
            : false,
          audio: wantAudio
            ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
            : false,
        });
        setMediaError(null);
        return stream;
      } catch (err) {
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setMediaError(
            'Camera or microphone permission was denied. Allow media access in your browser address bar and click the camera/mic buttons to retry.'
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setMediaError(
            'No camera or microphone hardware was detected on this device. You can still participate via chat and audio/video reception.'
          );
        } else {
          setMediaError(
            'Unable to access camera or microphone. Check if another application is currently using your media devices.'
          );
        }
        return null;
      }
    },
    []
  );

  // Initialize room connection + WebRTC signaling
  useEffect(() => {
    if (!meeting || hasLeft) return;

    let cancelled = false;
    joinConfirmedRef.current = false;

    const init = async () => {
      const iceResponse = await fetchIceServers();
      if (cancelled) return;
      iceServersRef.current = iceResponse.iceServers;

      // Attempt initial media capture according to meeting settings
      let initialStream: MediaStream | null = null;
      if (meeting.cameraAvailable || meeting.micAvailable) {
        initialStream = await requestLocalMedia(meeting.cameraAvailable, meeting.micAvailable);
        if (cancelled) {
          initialStream?.getTracks().forEach((t) => t.stop());
          return;
        }
        if (initialStream) {
          localStreamRef.current = initialStream;
          setLocalStream(initialStream);
          setCameraEnabled(initialStream.getVideoTracks().some((t) => t.enabled));
          setMicEnabled(initialStream.getAudioTracks().some((t) => t.enabled));
        }
      }

      const socket = io({
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 10,
      });
      socketRef.current = socket;

      socket.on('connect', () => {
        setSocketConnected(true);
        setRoomError(null);
        socket.emit('room:join', {
          meetingId: meeting.id,
          sessionId,
          displayName: initialDisplayName,
          maxParticipants: meeting.maxParticipants,
          cameraEnabled: Boolean(
            localStreamRef.current?.getVideoTracks().some((t) => t.enabled)
          ),
          micEnabled: Boolean(localStreamRef.current?.getAudioTracks().some((t) => t.enabled)),
          isRegistered,
        });
      });

      socket.on('disconnect', () => {
        setSocketConnected(false);
      });

      socket.on('room:full', (data: { message: string }) => {
        setRoomFull(true);
        setRoomError(data.message);
      });

      socket.on('room:error', (data: { message: string }) => {
        setRoomError(data.message);
      });

      socket.on(
        'room:joined',
        async (data: {
          selfId: string;
          participants: RoomParticipant[];
          chatHistory: RoomChatMessage[];
          activityHistory: RoomActivityItem[];
        }) => {
          selfIdRef.current = data.selfId;
          setSelfSocketId(data.selfId);
          setParticipants(data.participants);
          setChatMessages(data.chatHistory || []);
          setActivities(data.activityHistory || []);

          if (!joinConfirmedRef.current) {
            joinConfirmedRef.current = true;
            onServerConfirmedJoin?.(data.participants.length);
          }

          // Initiate WebRTC offers from newly joined peer to all existing peers (prevents glare)
          for (const peer of data.participants) {
            if (peer.socketId !== data.selfId) {
              const pc = createPeerConnection(peer.socketId, socket);
              try {
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                socket.emit('webrtc:offer', {
                  targetSocketId: peer.socketId,
                  sdp: pc.localDescription,
                });
              } catch (err) {
                console.error('Error creating WebRTC offer:', err);
              }
            }
          }
        }
      );

      socket.on(
        'room:participant-joined',
        (data: {
          participant: RoomParticipant;
          count: number;
          activities: RoomActivityItem[];
        }) => {
          setParticipants((prev) => {
            const exists = prev.some((p) => p.socketId === data.participant.socketId);
            if (exists) {
              return prev.map((p) =>
                p.socketId === data.participant.socketId ? data.participant : p
              );
            }
            return [...prev, data.participant];
          });
          if (data.activities?.length) {
            setActivities((prev) => [...prev, ...data.activities]);
          }
        }
      );

      socket.on(
        'room:participant-updated',
        (data: { participant: RoomParticipant; activity?: RoomActivityItem }) => {
          setParticipants((prev) =>
            prev.map((p) => (p.socketId === data.participant.socketId ? data.participant : p))
          );
          if (data.activity) {
            setActivities((prev) => [...prev, data.activity!]);
          }
        }
      );

      socket.on(
        'room:participant-left',
        (data: {
          socketId: string;
          sessionId: string;
          displayName: string;
          count: number;
          activities?: RoomActivityItem[];
        }) => {
          const pc = peersRef.current.get(data.socketId);
          if (pc) {
            pc.close();
            peersRef.current.delete(data.socketId);
          }
          setRemoteStreams((prev) => {
            const copy = { ...prev };
            delete copy[data.socketId];
            return copy;
          });
          setConnectionStates((prev) => {
            const copy = { ...prev };
            delete copy[data.socketId];
            return copy;
          });
          setParticipants((prev) => prev.filter((p) => p.socketId !== data.socketId));
          if (data.activities?.length) {
            setActivities((prev) => [...prev, ...data.activities!]);
          }
        }
      );

      socket.on(
        'webrtc:offer',
        async (data: { fromSocketId: string; sdp: RTCSessionDescriptionInit }) => {
          const pc = createPeerConnection(data.fromSocketId, socket);
          try {
            // Polite handling if collision occurs during renegotiation
            if (pc.signalingState !== 'stable') {
              await pc.setLocalDescription({ type: 'rollback' });
            }
            await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
            await flushPendingCandidates(data.fromSocketId, pc);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            socket.emit('webrtc:answer', {
              targetSocketId: data.fromSocketId,
              sdp: pc.localDescription,
            });
          } catch (err) {
            console.error('Error handling WebRTC offer:', err);
          }
        }
      );

      socket.on(
        'webrtc:answer',
        async (data: { fromSocketId: string; sdp: RTCSessionDescriptionInit }) => {
          const pc = peersRef.current.get(data.fromSocketId);
          if (!pc) return;
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
            await flushPendingCandidates(data.fromSocketId, pc);
          } catch (err) {
            console.error('Error handling WebRTC answer:', err);
          }
        }
      );

      socket.on(
        'webrtc:ice-candidate',
        async (data: { fromSocketId: string; candidate: RTCIceCandidateInit }) => {
          const pc = peersRef.current.get(data.fromSocketId);
          if (!pc || !pc.remoteDescription) {
            const existingQueue = pendingCandidatesRef.current.get(data.fromSocketId) || [];
            existingQueue.push(data.candidate);
            pendingCandidatesRef.current.set(data.fromSocketId, existingQueue);
            return;
          }
          try {
            await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
          } catch (err) {
            console.warn('Error adding ICE candidate:', err);
          }
        }
      );

      socket.on('chat:message', (data: { message: RoomChatMessage }) => {
        setChatMessages((prev) => {
          if (prev.some((m) => m.id === data.message.id)) return prev;
          return [...prev, data.message];
        });
      });
    };

    void init();

    return () => {
      cancelled = true;
      if (socketRef.current) {
        socketRef.current.emit('room:leave');
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      cleanupMediaAndPeers();
    };
  }, [
    meeting?.id,
    hasLeft,
    sessionId,
    cleanupMediaAndPeers,
    createPeerConnection,
    flushPendingCandidates,
    requestLocalMedia,
  ]);

  // Real Web Audio API active speaker detection across local & remote audio tracks
  useEffect(() => {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    let audioCtx: AudioContext | null = null;
    try {
      audioCtx = new AudioCtx();
    } catch {
      return;
    }

    const analysers = new Map<string, { analyser: AnalyserNode; source: MediaStreamAudioSourceNode }>();

    const attachStream = (id: string, stream: MediaStream | null) => {
      if (!audioCtx || !stream || stream.getAudioTracks().length === 0) return;
      try {
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        analysers.set(id, { analyser, source });
      } catch {
        // ignore audio context attachment error
      }
    };

    if (selfSocketId && localStream && micEnabled) {
      attachStream(selfSocketId, localStream);
    }
    for (const [peerId, stream] of Object.entries(remoteStreams)) {
      attachStream(peerId, stream);
    }

    const dataArray = new Uint8Array(128);
    let lastLocalSpeaking = false;

    const interval = window.setInterval(() => {
      let loudestId: string | null = null;
      let highestEnergy = 16; // threshold to avoid background noise flickering

      for (const [id, entry] of analysers.entries()) {
        entry.analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const avg = sum / dataArray.length;
        if (avg > highestEnergy) {
          highestEnergy = avg;
          loudestId = id;
        }
      }

      if (loudestId) {
        setActiveSpeakerId(loudestId);
      }

      const localNowSpeaking = loudestId === selfSocketId && micEnabled;
      if (localNowSpeaking !== lastLocalSpeaking) {
        lastLocalSpeaking = localNowSpeaking;
        socketRef.current?.emit('participant:speaking', { isSpeaking: localNowSpeaking });
      }
    }, 400);

    return () => {
      window.clearInterval(interval);
      for (const entry of analysers.values()) {
        try {
          entry.source.disconnect();
        } catch {
          // ignore
        }
      }
      void audioCtx?.close().catch(() => {});
    };
  }, [selfSocketId, localStream, micEnabled, remoteStreams]);

  const renegotiateAllPeers = useCallback(async () => {
    const socket = socketRef.current;
    if (!socket) return;
    for (const [peerId, pc] of peersRef.current.entries()) {
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('webrtc:offer', {
          targetSocketId: peerId,
          sdp: pc.localDescription,
        });
      } catch (err) {
        console.warn('Renegotiation failed:', err);
      }
    }
  }, []);

  const toggleCamera = useCallback(async () => {
    if (!meeting?.cameraAvailable) return;
    const currentStream = localStreamRef.current;
    const videoTracks = currentStream?.getVideoTracks() || [];

    if (videoTracks.length > 0) {
      const next = !videoTracks[0].enabled;
      videoTracks.forEach((t) => {
        t.enabled = next;
      });
      setCameraEnabled(next);
      socketRef.current?.emit('participant:media-state', {
        cameraEnabled: next,
        micEnabled,
      });
      return;
    }

    // Attempt to acquire camera if permission wasn't granted yet
    const newStream = await requestLocalMedia(true, false);
    if (newStream && newStream.getVideoTracks().length > 0) {
      const track = newStream.getVideoTracks()[0];
      if (!localStreamRef.current) {
        localStreamRef.current = new MediaStream([track]);
      } else {
        localStreamRef.current.addTrack(track);
      }
      setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      for (const [, pc] of peersRef.current.entries()) {
        pc.addTrack(track, localStreamRef.current);
      }
      await renegotiateAllPeers();
      setCameraEnabled(true);
      socketRef.current?.emit('participant:media-state', {
        cameraEnabled: true,
        micEnabled,
      });
    }
  }, [meeting?.cameraAvailable, micEnabled, renegotiateAllPeers, requestLocalMedia]);

  const toggleMic = useCallback(async () => {
    if (!meeting?.micAvailable) return;
    const currentStream = localStreamRef.current;
    const audioTracks = currentStream?.getAudioTracks() || [];

    if (audioTracks.length > 0) {
      const next = !audioTracks[0].enabled;
      audioTracks.forEach((t) => {
        t.enabled = next;
      });
      setMicEnabled(next);
      socketRef.current?.emit('participant:media-state', {
        cameraEnabled,
        micEnabled: next,
      });
      return;
    }

    const newStream = await requestLocalMedia(false, true);
    if (newStream && newStream.getAudioTracks().length > 0) {
      const track = newStream.getAudioTracks()[0];
      if (!localStreamRef.current) {
        localStreamRef.current = new MediaStream([track]);
      } else {
        localStreamRef.current.addTrack(track);
      }
      setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      for (const [, pc] of peersRef.current.entries()) {
        pc.addTrack(track, localStreamRef.current);
      }
      await renegotiateAllPeers();
      setMicEnabled(true);
      socketRef.current?.emit('participant:media-state', {
        cameraEnabled,
        micEnabled: true,
      });
    }
  }, [meeting?.micAvailable, cameraEnabled, renegotiateAllPeers, requestLocalMedia]);

  const toggleHandRaise = useCallback(() => {
    if (!meeting?.raiseHandAvailable) return;
    const next = !handRaised;
    setHandRaised(next);
    socketRef.current?.emit('participant:hand-raise', { handRaised: next });
  }, [handRaised, meeting?.raiseHandAvailable]);

  const sendChatMessage = useCallback(
    (text: string) => {
      if (!meeting?.chatAvailable) return;
      const trimmed = text.trim();
      if (!trimmed) return;
      socketRef.current?.emit('chat:send', { text: trimmed });
    },
    [meeting?.chatAvailable]
  );

  const notifyRegistered = useCallback((fullName: string) => {
    socketRef.current?.emit('participant:registered', { fullName });
  }, []);

  const leaveMeeting = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.emit('room:leave');
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    cleanupMediaAndPeers();
    setHasLeft(true);
    onServerConfirmedLeave?.();
  }, [cleanupMediaAndPeers, onServerConfirmedLeave]);

  const rejoinMeeting = useCallback(() => {
    setRoomError(null);
    setRoomFull(false);
    setHasLeft(false);
  }, []);

  return {
    socketConnected,
    selfSocketId,
    participants,
    remoteStreams,
    connectionStates,
    localStream,
    cameraEnabled,
    micEnabled,
    handRaised,
    mediaError,
    roomError,
    roomFull,
    chatMessages,
    activities,
    activeSpeakerId,
    hasLeft,
    toggleCamera,
    toggleMic,
    toggleHandRaise,
    sendChatMessage,
    notifyRegistered,
    leaveMeeting,
    rejoinMeeting,
  };
}
