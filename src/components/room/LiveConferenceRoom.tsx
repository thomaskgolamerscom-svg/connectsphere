import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  Hand,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  Send,
  Users,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { resolveSimulatedParticipants } from '../../config/defaultParticipants';
import { useTheme } from '../../context/ThemeContext';
import { useRoomAmbientAudio } from '../../hooks/useRoomAmbientAudio';
import { useWebRTCRoom } from '../../hooks/useWebRTCRoom';
import {
  createMeetingSession,
  generateRandomId,
  getMeetingById,
  recordMeetingEvent,
  updateMeetingSession,
} from '../../services/firestoreService';
import {
  formatMeetingRoomDisplay,
  type MeetingRecord,
  type RoomActivityItem,
  type RoomParticipant,
} from '../../shared/types';
import { TemplateBrandLogo } from '../TemplateBrandLogo';
import { RegistrationModal } from './RegistrationModal';

interface SimulatedTileState {
  id: string;
  name: string;
  avatarUrl: string;
  present: boolean;
  isSpeaking: boolean;
  micEnabled: boolean;
  handRaised: boolean;
}

function LiveVideoTile({
  participant,
  stream,
  isSelf,
  speakerMuted,
  isSpotlight,
  showName,
  tileBg,
  borderColor,
  primaryColor,
  onSelect,
}: {
  participant: RoomParticipant;
  stream: MediaStream | null;
  isSelf: boolean;
  speakerMuted?: boolean;
  isSpotlight: boolean;
  showName: boolean;
  tileBg: string;
  borderColor: string;
  primaryColor: string;
  onSelect: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (el && stream) {
      el.srcObject = stream;
    }
  }, [stream]);

  const hasLiveVideo =
    Boolean(stream) &&
    participant.cameraEnabled &&
    stream!.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled);

  const initials =
    participant.displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'P';

  return (
    <div
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onSelect();
      }}
      style={{
        backgroundColor: tileBg,
        borderColor: participant.isSpeaking ? primaryColor : borderColor,
      }}
      className={`relative overflow-hidden rounded-xl border-2 transition-colors cursor-pointer select-none ${
        isSpotlight ? 'w-full h-full min-h-[260px] lg:min-h-[380px]' : 'aspect-video w-full'
      }`}
    >
      {hasLiveVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isSelf || Boolean(speakerMuted)}
          className={`w-full h-full object-cover ${isSelf ? 'scale-x-[-1]' : ''}`}
        />
      ) : (
        <>
          {stream && !isSelf && (
            <video ref={videoRef} autoPlay playsInline muted={Boolean(speakerMuted)} className="hidden" />
          )}
          <div className="w-full h-full flex flex-col items-center justify-center p-4">
            <div
              style={{ backgroundColor: `${primaryColor}26`, borderColor: `${primaryColor}55` }}
              className={`rounded-full border flex items-center justify-center font-semibold text-white ${
                isSpotlight ? 'w-20 h-20 text-2xl' : 'w-12 h-12 text-base'
              }`}
            >
              {initials}
            </div>
            <span className="mt-2.5 text-xs text-slate-400">Camera Off</span>
          </div>
        </>
      )}

      {participant.handRaised && (
        <div className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500 text-slate-950 text-xs font-semibold shadow-sm">
          <Hand className="w-3.5 h-3.5" />
          <span>Hand Raised</span>
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {showName && (
            <span className="text-xs sm:text-sm font-medium text-white truncate">
              {participant.displayName} {isSelf ? '(You)' : ''}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`p-1 rounded ${
              participant.micEnabled ? 'bg-black/50 text-white' : 'bg-rose-600/90 text-white'
            }`}
          >
            {participant.micEnabled ? (
              <Mic className="w-3.5 h-3.5" />
            ) : (
              <MicOff className="w-3.5 h-3.5" />
            )}
          </span>
          <span
            className={`p-1 rounded ${
              participant.cameraEnabled ? 'bg-black/50 text-white' : 'bg-slate-700/90 text-slate-300'
            }`}
          >
            {participant.cameraEnabled ? (
              <Video className="w-3.5 h-3.5" />
            ) : (
              <VideoOff className="w-3.5 h-3.5" />
            )}
          </span>
        </div>
      </div>
    </div>
  );
}

function SimulatedParticipantTile({
  participant,
  isSpotlight,
  showName,
  tileBg,
  borderColor,
  primaryColor,
  onSelect,
}: {
  participant: SimulatedTileState;
  isSpotlight: boolean;
  showName: boolean;
  tileBg: string;
  borderColor: string;
  primaryColor: string;
  onSelect: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const initials =
    participant.name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'P';

  const avatarSize = isSpotlight ? 'w-28 h-28' : 'w-16 h-16';

  return (
    <div
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onSelect();
      }}
      style={{
        backgroundColor: tileBg,
        borderColor: participant.isSpeaking ? primaryColor : borderColor,
      }}
      className={`relative overflow-hidden rounded-xl border-2 transition-colors cursor-pointer select-none ${
        isSpotlight ? 'w-full h-full min-h-[260px] lg:min-h-[380px]' : 'aspect-video w-full'
      }`}
    >
      <div className="w-full h-full flex flex-col items-center justify-center p-4">
        <div className="relative flex items-center justify-center">
          {/* Animated pulsing / ripple ring indicating active speaking & presence */}
          <span
            style={{ borderColor: primaryColor }}
            className={`absolute inset-0 rounded-full border-2 ${
              participant.isSpeaking ? 'animate-ping opacity-75' : 'animate-pulse opacity-40'
            }`}
          />
          <span
            style={{ borderColor: `${primaryColor}88` }}
            className={`absolute -inset-2 rounded-full border ${
              participant.isSpeaking ? 'animate-pulse opacity-90' : 'opacity-30'
            }`}
          />

          {participant.avatarUrl && !imgFailed ? (
            <img
              src={participant.avatarUrl}
              alt={participant.name}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className={`${avatarSize} rounded-full object-cover relative z-10 border-2 border-white/20`}
            />
          ) : (
            <div
              style={{ backgroundColor: `${primaryColor}33`, borderColor: `${primaryColor}88` }}
              className={`${avatarSize} rounded-full border-2 relative z-10 flex items-center justify-center font-semibold text-white text-lg`}
            >
              {initials}
            </div>
          )}
        </div>
      </div>

      {participant.handRaised && (
        <div className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500 text-slate-950 text-xs font-semibold shadow-sm z-20">
          <Hand className="w-3.5 h-3.5" />
          <span>Hand Raised</span>
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 py-2.5 flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-2 min-w-0">
          {showName && (
            <span className="text-xs sm:text-sm font-medium text-white truncate">
              {participant.name}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`p-1 rounded ${
              participant.micEnabled ? 'bg-black/50 text-white' : 'bg-rose-600/90 text-white'
            }`}
          >
            {participant.micEnabled ? (
              <Mic className="w-3.5 h-3.5" />
            ) : (
              <MicOff className="w-3.5 h-3.5" />
            )}
          </span>
          <span className="p-1 rounded bg-slate-700/90 text-slate-300">
            <VideoOff className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </div>
  );
}

export const LiveConferenceRoom: React.FC = () => {
  const { meetingId } = useParams<{ meetingId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { settings, resolveTemplate } = useTheme();

  const [meeting, setMeeting] = useState<MeetingRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [sessionId] = useState<string>(() => {
    const fromQuery = searchParams.get('session');
    if (fromQuery && /^[a-zA-Z0-9_-]{8,128}$/.test(fromQuery)) return fromQuery;
    return generateRandomId('sess');
  });

  const [showRegistrationModal, setShowRegistrationModal] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<'activity' | 'participants' | 'chat'>('activity');
  const [pinnedTileKey, setPinnedTileKey] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [sessionCreated, setSessionCreated] = useState(false);

  const [simulatedTiles, setSimulatedTiles] = useState<SimulatedTileState[]>([]);
  const [simActivities, setSimActivities] = useState<RoomActivityItem[]>([]);

  const {
    startAudio,
    stopAudio,
    isMuted: speakerMuted,
    toggleMute: toggleSpeakerMute,
    playJoinBlip,
  } = useRoomAmbientAudio();

  // Start synthesized connection static & ambient chatter immediately when Layer 3 mounts
  useEffect(() => {
    startAudio();
    return () => {
      stopAudio();
    };
  }, [startAudio, stopAudio]);

  useEffect(() => {
    let active = true;
    if (!meetingId) {
      setLoadError('Meeting identifier is missing.');
      setLoading(false);
      return;
    }

    void getMeetingById(meetingId)
      .then((found) => {
        if (!active) return;
        if (!found) {
          setLoadError('This meeting could not be found.');
        } else if (found.status !== 'active') {
          setLoadError('This meeting is currently inactive or closed by the organizer.');
        } else if (found.expiresAt && new Date(found.expiresAt).getTime() < Date.now()) {
          setLoadError('This meeting invitation has expired.');
        } else {
          setMeeting(found);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          setLoadError('Unable to load meeting room configuration.');
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [meetingId]);

  const initialName = useMemo(() => {
    if (!meeting) return 'You';
    return meeting.inviteeEmail.split('@')[0] || 'You';
  }, [meeting]);

  const handleServerConfirmedJoin = async (participantCount: number) => {
    if (!meeting) return;
    if (!sessionCreated) {
      setSessionCreated(true);
      try {
        await createMeetingSession({
          id: sessionId,
          meetingId: meeting.id,
          sessionId,
          participantName: initialName,
          status: 'connected',
          registered: false,
        });
        await recordMeetingEvent({
          id: generateRandomId('evt'),
          meetingId: meeting.id,
          eventType: 'participant_joined',
          sessionId,
          participantName: initialName,
          detail: `${initialName} established WebRTC media session (${participantCount} active).`,
          notificationStatus: 'not_applicable',
        });
      } catch (err) {
        console.error('Failed to persist session join:', err);
      }
    }
  };

  const handleServerConfirmedLeave = async () => {
    if (!meeting) return;
    try {
      await updateMeetingSession(sessionId, {
        status: 'left',
        markLeft: true,
      });
      await recordMeetingEvent({
        id: generateRandomId('evt'),
        meetingId: meeting.id,
        eventType: 'participant_left',
        sessionId,
        participantName: initialName,
        detail: `${initialName} left the live conferencing room.`,
        notificationStatus: 'not_applicable',
      });
    } catch (err) {
      console.error('Failed to persist session leave:', err);
    }
  };

  const webrtc = useWebRTCRoom({
    meeting,
    sessionId,
    initialDisplayName: initialName,
    isRegistered: false,
    onServerConfirmedJoin: handleServerConfirmedJoin,
    onServerConfirmedLeave: handleServerConfirmedLeave,
  });

  // Automated staggered join/leave events & speaking simulation based on meeting config
  useEffect(() => {
    if (!meeting || webrtc.hasLeft) return;

    const roster = resolveSimulatedParticipants(
      meeting.simulatedParticipantCount,
      meeting.simulatedParticipants
    );

    const initialSim: SimulatedTileState[] = roster.map((p, idx) => ({
      id: `sim_${idx}`,
      name: p.name,
      avatarUrl: p.avatarUrl,
      present: idx < 2, // First 2 simulated participants are already in the room
      isSpeaking: idx === 0,
      micEnabled: idx % 2 === 0,
      handRaised: false,
    }));
    setSimulatedTiles(initialSim);

    const initialLog: RoomActivityItem[] = initialSim
      .filter((p) => p.present)
      .map((p, idx) => ({
        id: `sim_init_${idx}`,
        type: 'join',
        message: `${p.name} joined`,
        timestamp: new Date().toISOString(),
      }));

    if (initialLog.length > 0) {
      initialLog.push({
        id: `sim_init_count`,
        type: 'count',
        message: `${initialLog.length} people joined`,
        timestamp: new Date().toISOString(),
      });
    }
    setSimActivities(initialLog);

    const timers: number[] = [];

    // Stagger remaining simulated participants joining
    roster.forEach((p, idx) => {
      if (idx >= 2) {
        const delayMs = 2200 + (idx - 2) * 2600;
        const t = window.setTimeout(() => {
          playJoinBlip();
          setSimulatedTiles((prev) =>
            prev.map((tile) =>
              tile.id === `sim_${idx}` ? { ...tile, present: true, isSpeaking: true } : tile
            )
          );
          setSimActivities((prev) => [
            ...prev,
            {
              id: `sim_join_${idx}_${Date.now()}`,
              type: 'join',
              message: `${p.name} joined`,
              timestamp: new Date().toISOString(),
            },
            {
              id: `sim_cnt_${idx}_${Date.now()}`,
              type: 'count',
              message: `${idx + 1} people joined`,
              timestamp: new Date().toISOString(),
            },
          ]);
        }, delayMs);
        timers.push(t);
      }
    });

    // Optional realistic leave & rejoin cycle if there are >= 3 simulated participants
    if (roster.length >= 3) {
      const leaveTimer = window.setTimeout(() => {
        const leaving = roster[roster.length - 1];
        setSimulatedTiles((prev) =>
          prev.map((tile, i) => (i === roster.length - 1 ? { ...tile, present: false } : tile))
        );
        setSimActivities((prev) => [
          ...prev,
          {
            id: `sim_leave_${Date.now()}`,
            type: 'leave',
            message: `${leaving.name} left (1 left)`,
            timestamp: new Date().toISOString(),
          },
        ]);
      }, 14000);
      timers.push(leaveTimer);
    }

    // Rotate active speaking avatar pulse every 3.5 seconds
    const speakInterval = window.setInterval(() => {
      setSimulatedTiles((prev) => {
        const presentIndices = prev
          .map((t, i) => (t.present ? i : -1))
          .filter((i) => i !== -1);
        if (presentIndices.length === 0) return prev;
        const currentSpeaking = prev.findIndex((t) => t.isSpeaking && t.present);
        const pos = presentIndices.indexOf(currentSpeaking);
        const nextIdx = presentIndices[(pos + 1) % presentIndices.length];
        return prev.map((t, i) => ({
          ...t,
          isSpeaking: i === nextIdx,
          micEnabled: i === nextIdx ? true : t.micEnabled,
        }));
      });
    }, 3500);

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      window.clearInterval(speakInterval);
    };
  }, [meeting?.id, webrtc.hasLeft, playJoinBlip]);

  // Stop ambient audio immediately if the room is unavailable, full, or user leaves
  useEffect(() => {
    if (loadError || webrtc.hasLeft || webrtc.roomFull) {
      stopAudio();
    }
  }, [loadError, webrtc.hasLeft, webrtc.roomFull, stopAudio]);

  // Trigger Registration Modal automatically 8 seconds after entering Layer 3 and stop all audio immediately
  useEffect(() => {
    if (!meeting || webrtc.hasLeft || webrtc.roomFull) return;

    const timer = window.setTimeout(() => {
      stopAudio();
      setShowRegistrationModal(true);
    }, 8000);

    return () => window.clearTimeout(timer);
  }, [meeting, webrtc.hasLeft, webrtc.roomFull, stopAudio]);

  const theme = resolveTemplate(meeting?.templateId, meeting?.useGlobalTemplate ?? true);
  const { template, primaryColor, platformName, operatorDisclosure, customLogoDataUrl } = theme;

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    webrtc.sendChatMessage(chatInput);
    setChatInput('');
  };

  const presentSimulated = useMemo(
    () => simulatedTiles.filter((t) => t.present),
    [simulatedTiles]
  );

  const combinedActivities = useMemo(() => {
    if (!meeting) return [];
    const merged = [...simActivities, ...webrtc.activities].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
    return merged.filter((act) => {
      if (act.type === 'join' && !meeting.displayJoinNotifications) return false;
      if (act.type === 'leave' && !meeting.displayLeaveNotifications) return false;
      return true;
    });
  }, [simActivities, webrtc.activities, meeting]);

  // Identify visitor tile + remote WebRTC peers + simulated participant tiles
  const selfParticipant: RoomParticipant = useMemo(() => {
    const found = webrtc.participants.find((p) => p.socketId === webrtc.selfSocketId);
    if (found) return found;
    return {
      socketId: webrtc.selfSocketId || 'self_local',
      sessionId,
      displayName: initialName,
      cameraEnabled: webrtc.cameraEnabled,
      micEnabled: webrtc.micEnabled,
      handRaised: webrtc.handRaised,
      isRegistered: false,
      isSpeaking: false,
      joinedAt: new Date().toISOString(),
    };
  }, [
    webrtc.participants,
    webrtc.selfSocketId,
    sessionId,
    initialName,
    webrtc.cameraEnabled,
    webrtc.micEnabled,
    webrtc.handRaised,
  ]);

  const remoteLivePeers = useMemo(
    () => webrtc.participants.filter((p) => p.socketId !== webrtc.selfSocketId),
    [webrtc.participants, webrtc.selfSocketId]
  );

  const totalParticipantCount = 1 + remoteLivePeers.length + presentSimulated.length;

  // Determine Spotlight tile (default: visitor's live camera or active simulated speaker or pinned tile)
  const spotlightKey = useMemo(() => {
    if (pinnedTileKey) return pinnedTileKey;
    return 'self';
  }, [pinnedTileKey]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#14161B] text-white flex items-center justify-center">
        <div className="text-sm text-slate-300">Connecting to conferencing room...</div>
      </div>
    );
  }

  if (loadError || !meeting) {
    return (
      <div className="min-h-screen bg-[#14161B] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#1E2128] border border-slate-700 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-rose-400">
            <AlertCircle className="w-5 h-5" />
            <h1 className="text-base font-semibold text-white">Room Unavailable</h1>
          </div>
          <p className="text-sm text-slate-300">{loadError || 'Unable to enter meeting room.'}</p>
          <button
            type="button"
            onClick={() => navigate(`/meeting/${meetingId || ''}`)}
            className="px-4 py-2 text-sm font-medium bg-white text-slate-900 rounded-lg hover:bg-slate-100"
          >
            Back to Invitation
          </button>
        </div>
      </div>
    );
  }

  if (webrtc.roomFull) {
    return (
      <div
        style={{ backgroundColor: template.darkRoomBg }}
        className="min-h-screen text-white flex items-center justify-center p-6"
      >
        <div
          style={{ backgroundColor: template.darkTileBg, borderColor: template.darkBorder }}
          className="max-w-md w-full border rounded-2xl p-6 space-y-4"
        >
          <h1 className="text-lg font-semibold">Meeting Capacity Reached</h1>
          <p className="text-sm text-slate-300">{webrtc.roomError}</p>
          <button
            type="button"
            onClick={() => navigate(`/meeting/${meeting.id}`)}
            style={{ backgroundColor: primaryColor }}
            className={`px-4 py-2 text-sm font-medium text-white ${template.buttonRadiusClass}`}
          >
            Return to Invitation
          </button>
        </div>
      </div>
    );
  }

  if (webrtc.hasLeft) {
    return (
      <div
        style={{ backgroundColor: template.darkRoomBg }}
        className="min-h-screen text-white flex items-center justify-center p-6"
      >
        <div
          style={{ backgroundColor: template.darkTileBg, borderColor: template.darkBorder }}
          className="max-w-md w-full border rounded-2xl p-6 text-center space-y-4"
        >
          <TemplateBrandLogo
            templateId={template.id}
            platformName={platformName}
            customLogoDataUrl={customLogoDataUrl}
            primaryColor={primaryColor}
            darkSurface
          />
          <h1 className="text-lg font-semibold">You Left the Meeting</h1>
          <p className="text-sm text-slate-300">
            Your camera, microphone, and WebRTC connections have been safely closed.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={webrtc.rejoinMeeting}
              style={{ backgroundColor: primaryColor }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white ${template.buttonRadiusClass}`}
            >
              <RefreshCw className="w-4 h-4" />
              Rejoin Meeting
            </button>
            <button
              type="button"
              onClick={() => navigate(`/meeting/${meeting.id}`)}
              className={`px-4 py-2 text-sm font-medium bg-slate-700 hover:bg-slate-600 text-white ${template.buttonRadiusClass}`}
            >
              Invitation Page
            </button>
          </div>
        </div>
      </div>
    );
  }

  const allThumbnails: Array<{ key: string; render: () => React.ReactNode }> = [];

  if (spotlightKey !== 'self') {
    allThumbnails.push({
      key: 'self',
      render: () => (
        <LiveVideoTile
          participant={selfParticipant}
          stream={webrtc.localStream}
          isSelf
          isSpotlight={false}
          showName={meeting.displayParticipantNames}
          tileBg={template.darkTileBg}
          borderColor={template.darkBorder}
          primaryColor={primaryColor}
          onSelect={() => setPinnedTileKey('self')}
        />
      ),
    });
  }

  for (const peer of remoteLivePeers) {
    const key = `peer_${peer.socketId}`;
    if (spotlightKey !== key) {
      allThumbnails.push({
        key,
        render: () => (
          <LiveVideoTile
            participant={peer}
            stream={webrtc.remoteStreams[peer.socketId] || null}
            isSelf={false}
            speakerMuted={speakerMuted}
            isSpotlight={false}
            showName={meeting.displayParticipantNames}
            tileBg={template.darkTileBg}
            borderColor={template.darkBorder}
            primaryColor={primaryColor}
            onSelect={() => setPinnedTileKey(key)}
          />
        ),
      });
    }
  }

  for (const sim of presentSimulated) {
    if (spotlightKey !== sim.id) {
      allThumbnails.push({
        key: sim.id,
        render: () => (
          <SimulatedParticipantTile
            participant={sim}
            isSpotlight={false}
            showName={meeting.displayParticipantNames}
            tileBg={template.darkTileBg}
            borderColor={template.darkBorder}
            primaryColor={primaryColor}
            onSelect={() => setPinnedTileKey(sim.id)}
          />
        ),
      });
    }
  }

  const renderSpotlightTile = () => {
    if (spotlightKey === 'self') {
      return (
        <LiveVideoTile
          participant={selfParticipant}
          stream={webrtc.localStream}
          isSelf
          isSpotlight
          showName={meeting.displayParticipantNames}
          tileBg={template.darkTileBg}
          borderColor={template.darkBorder}
          primaryColor={primaryColor}
          onSelect={() => setPinnedTileKey(null)}
        />
      );
    }

    const peerMatch = remoteLivePeers.find((p) => `peer_${p.socketId}` === spotlightKey);
    if (peerMatch) {
      return (
        <LiveVideoTile
          participant={peerMatch}
          stream={webrtc.remoteStreams[peerMatch.socketId] || null}
          isSelf={false}
          speakerMuted={speakerMuted}
          isSpotlight
          showName={meeting.displayParticipantNames}
          tileBg={template.darkTileBg}
          borderColor={template.darkBorder}
          primaryColor={primaryColor}
          onSelect={() => setPinnedTileKey('self')}
        />
      );
    }

    const simMatch = presentSimulated.find((s) => s.id === spotlightKey);
    if (simMatch) {
      return (
        <SimulatedParticipantTile
          participant={simMatch}
          isSpotlight
          showName={meeting.displayParticipantNames}
          tileBg={template.darkTileBg}
          borderColor={template.darkBorder}
          primaryColor={primaryColor}
          onSelect={() => setPinnedTileKey('self')}
        />
      );
    }

    return (
      <LiveVideoTile
        participant={selfParticipant}
        stream={webrtc.localStream}
        isSelf
        isSpotlight
        showName={meeting.displayParticipantNames}
        tileBg={template.darkTileBg}
        borderColor={template.darkBorder}
        primaryColor={primaryColor}
        onSelect={() => setPinnedTileKey(null)}
      />
    );
  };

  return (
    <div
      style={{ backgroundColor: template.darkRoomBg }}
      className="h-screen w-full text-slate-100 flex flex-col overflow-hidden"
    >
      {/* Top Room Header */}
      <header
        style={{ backgroundColor: template.darkToolbarBg, borderColor: template.darkBorder }}
        className="px-4 sm:px-6 py-3 border-b flex items-center justify-between gap-4 shrink-0"
      >
        <div className="flex items-center gap-4 min-w-0">
          <TemplateBrandLogo
            templateId={template.id}
            platformName={platformName}
            customLogoDataUrl={customLogoDataUrl}
            primaryColor={primaryColor}
            darkSurface
            size="sm"
          />
          <div className="hidden sm:block h-5 w-px bg-slate-700" />
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-white truncate">{meeting.title}</h1>
            <p className="text-xs text-slate-400 truncate">
              Meeting ID:{' '}
              <span className="font-mono text-slate-200">
                {formatMeetingRoomDisplay(meeting.id)}
              </span>{' '}
              · Host: {meeting.organizerName} · {meeting.timezone}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {meeting.displayParticipantCount && (
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200 tabular-nums">
              <Users className="w-4 h-4 text-slate-400" />
              <span>{totalParticipantCount} in meeting</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            className="lg:hidden px-2.5 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200"
          >
            {sidebarOpen ? 'Hide Panel' : 'Activity'}
          </button>
        </div>
      </header>

      {/* Media Warning Banner */}
      {webrtc.mediaError && (
        <div className="px-4 py-2 bg-amber-950/70 border-b border-amber-700/50 text-xs text-amber-200 flex items-center gap-2 shrink-0">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>{webrtc.mediaError}</span>
        </div>
      )}

      {/* Main Content Area: Hybrid Video Stage + Right Activity Sidebar */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <main className="flex-1 flex flex-col p-3 sm:p-4 gap-3 min-w-0 overflow-y-auto cs-scroll-dark">
          <div className="flex-1 flex flex-col gap-3 min-h-0">
            <div className="flex-1 min-h-0">{renderSpotlightTile()}</div>

            {allThumbnails.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 shrink-0">
                {allThumbnails.map((item) => (
                  <React.Fragment key={item.key}>{item.render()}</React.Fragment>
                ))}
              </div>
            )}
          </div>
        </main>

        {/* Right Sidebar: Activity Feed, Participants, Live Chat */}
        {sidebarOpen && (
          <aside
            style={{ backgroundColor: template.darkToolbarBg, borderColor: template.darkBorder }}
            className="w-80 xl:w-96 border-l flex flex-col shrink-0 fixed inset-y-0 right-0 z-30 lg:static"
          >
            <div
              style={{ borderColor: template.darkBorder }}
              className="px-3 py-2.5 border-b flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-1 bg-black/25 p-1 rounded-lg flex-1">
                <button
                  type="button"
                  onClick={() => setSidebarTab('activity')}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    sidebarTab === 'activity'
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>Activity</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarTab('participants')}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    sidebarTab === 'participants'
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>People ({totalParticipantCount})</span>
                </button>
                {meeting.chatAvailable && (
                  <button
                    type="button"
                    onClick={() => setSidebarTab('chat')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      sidebarTab === 'chat'
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Chat</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden p-1.5 text-slate-400 hover:text-white"
                aria-label="Close sidebar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 cs-scroll-dark">
              {sidebarTab === 'activity' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Activity Feed</span>
                    {meeting.displayParticipantCount && (
                      <span className="tabular-nums">{totalParticipantCount} active</span>
                    )}
                  </div>
                  {!meeting.displayActivityFeed ? (
                    <p className="text-xs text-slate-400">
                      Activity feed display is disabled by the meeting organizer.
                    </p>
                  ) : combinedActivities.length === 0 ? (
                    <p className="text-xs text-slate-400">Waiting for participant activity...</p>
                  ) : (
                    <ul className="space-y-2.5">
                      {combinedActivities.map((item) => (
                        <li
                          key={item.id}
                          style={{ borderColor: template.darkBorder }}
                          className="pb-2.5 border-b last:border-b-0 flex items-start justify-between gap-2"
                        >
                          <span className="text-xs text-slate-200 leading-relaxed">
                            {item.message}
                          </span>
                          <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                            {new Date(item.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {sidebarTab === 'participants' && (
                <div className="space-y-2.5">
                  <div className="text-xs text-slate-400 mb-2">
                    Connected Participants ({totalParticipantCount})
                  </div>

                  {/* Visitor */}
                  <div
                    style={{ backgroundColor: template.darkTileBg, borderColor: template.darkBorder }}
                    className="p-2.5 rounded-lg border flex items-center justify-between gap-2"
                  >
                    <div className="text-xs font-medium text-white truncate">
                      {meeting.displayParticipantNames ? selfParticipant.displayName : 'Participant'} (You)
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {selfParticipant.micEnabled ? (
                        <Mic className="w-3.5 h-3.5 text-slate-300" />
                      ) : (
                        <MicOff className="w-3.5 h-3.5 text-rose-400" />
                      )}
                      {selfParticipant.cameraEnabled ? (
                        <Video className="w-3.5 h-3.5 text-slate-300" />
                      ) : (
                        <VideoOff className="w-3.5 h-3.5 text-slate-500" />
                      )}
                    </div>
                  </div>

                  {/* Remote live WebRTC peers */}
                  {remoteLivePeers.map((p) => (
                    <div
                      key={p.socketId}
                      style={{ backgroundColor: template.darkTileBg, borderColor: template.darkBorder }}
                      className="p-2.5 rounded-lg border flex items-center justify-between gap-2"
                    >
                      <div className="text-xs font-medium text-white truncate">
                        {meeting.displayParticipantNames ? p.displayName : 'Participant'}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {p.micEnabled ? (
                          <Mic className="w-3.5 h-3.5 text-slate-300" />
                        ) : (
                          <MicOff className="w-3.5 h-3.5 text-rose-400" />
                        )}
                      </div>
                    </div>
                  ))}

                  {/* Simulated participants */}
                  {presentSimulated.map((sim) => (
                    <div
                      key={sim.id}
                      style={{ backgroundColor: template.darkTileBg, borderColor: template.darkBorder }}
                      className="p-2.5 rounded-lg border flex items-center justify-between gap-2"
                    >
                      <div className="text-xs font-medium text-white truncate">
                        {meeting.displayParticipantNames ? sim.name : 'Participant'}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {sim.micEnabled ? (
                          <Mic className="w-3.5 h-3.5 text-slate-300" />
                        ) : (
                          <MicOff className="w-3.5 h-3.5 text-rose-400" />
                        )}
                        <VideoOff className="w-3.5 h-3.5 text-slate-500" />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {sidebarTab === 'chat' && meeting.chatAvailable && (
                <div className="space-y-3">
                  {webrtc.chatMessages.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No messages yet. Messages are visible to connected participants.
                    </p>
                  ) : (
                    webrtc.chatMessages.map((msg) => (
                      <div key={msg.id} className="space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-semibold text-white">
                            {msg.senderName}
                          </span>
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            {new Date(msg.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-xs text-slate-200 bg-black/25 rounded-lg px-3 py-2 break-words">
                          {msg.text}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {sidebarTab === 'chat' && meeting.chatAvailable && (
              <form
                onSubmit={handleSendChat}
                style={{ borderColor: template.darkBorder }}
                className="p-3 border-t flex items-center gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  maxLength={1000}
                  placeholder="Send a message..."
                  className="flex-1 bg-black/30 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                />
                <button
                  type="submit"
                  style={{ backgroundColor: primaryColor }}
                  className={`p-2 text-white ${template.buttonRadiusClass}`}
                  aria-label="Send chat message"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            )}
          </aside>
        )}
      </div>

      {/* Bottom Toolbar */}
      <footer
        style={{ backgroundColor: template.darkToolbarBg, borderColor: template.darkBorder }}
        className="px-4 sm:px-6 py-3 border-t flex flex-wrap items-center justify-between gap-3 shrink-0"
      >
        <div className="hidden md:block text-[11px] text-slate-400 max-w-xs truncate">
          {operatorDisclosure}
        </div>

        <div className="flex items-center justify-center gap-2.5 sm:gap-3 mx-auto md:mx-0">
          <button
            type="button"
            disabled={!meeting.micAvailable}
            onClick={() => void webrtc.toggleMic()}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium transition-colors disabled:opacity-40 ${
              template.buttonRadiusClass
            } ${
              webrtc.micEnabled
                ? 'bg-slate-700/80 hover:bg-slate-600 text-white'
                : 'bg-rose-600 hover:bg-rose-700 text-white'
            }`}
          >
            {webrtc.micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            <span>{webrtc.micEnabled ? 'Mute' : 'Unmute'}</span>
          </button>

          <button
            type="button"
            disabled={!meeting.cameraAvailable}
            onClick={() => void webrtc.toggleCamera()}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium transition-colors disabled:opacity-40 ${
              template.buttonRadiusClass
            } ${
              webrtc.cameraEnabled
                ? 'bg-slate-700/80 hover:bg-slate-600 text-white'
                : 'bg-rose-600 hover:bg-rose-700 text-white'
            }`}
          >
            {webrtc.cameraEnabled ? (
              <Video className="w-4 h-4" />
            ) : (
              <VideoOff className="w-4 h-4" />
            )}
            <span>{webrtc.cameraEnabled ? 'Stop Video' : 'Start Video'}</span>
          </button>

          <button
            type="button"
            onClick={toggleSpeakerMute}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium transition-colors ${
              template.buttonRadiusClass
            } ${
              !speakerMuted
                ? 'bg-slate-700/80 hover:bg-slate-600 text-white'
                : 'bg-rose-600 hover:bg-rose-700 text-white'
            }`}
          >
            {!speakerMuted ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span className="hidden sm:inline">{!speakerMuted ? 'Speaker' : 'Audio Muted'}</span>
          </button>

          {meeting.raiseHandAvailable && (
            <button
              type="button"
              onClick={webrtc.toggleHandRaise}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium transition-colors ${
                template.buttonRadiusClass
              } ${
                webrtc.handRaised
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  : 'bg-slate-700/80 hover:bg-slate-600 text-white'
              }`}
            >
              <Hand className="w-4 h-4" />
              <span className="hidden sm:inline">
                {webrtc.handRaised ? 'Lower Hand' : 'Raise Hand'}
              </span>
            </button>
          )}

          {meeting.chatAvailable && (
            <button
              type="button"
              onClick={() => {
                setSidebarTab('chat');
                setSidebarOpen((prev) => (sidebarTab === 'chat' ? !prev : true));
              }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-slate-700/80 hover:bg-slate-600 text-white transition-colors ${template.buttonRadiusClass}`}
            >
              <MessageSquare className="w-4 h-4" />
              <span className="hidden sm:inline">Chat</span>
            </button>
          )}

          <button
            type="button"
            style={{ backgroundColor: template.dangerColor }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white hover:opacity-90 transition-opacity ${template.buttonRadiusClass}`}
          >
            <PhoneOff className="w-4 h-4" />
            <span>Leave Meeting</span>
          </button>
        </div>

        <div className="hidden md:block text-[11px] text-slate-400 tabular-nums font-mono">
          Room ID: {formatMeetingRoomDisplay(meeting.id)}
        </div>
      </footer>

      {/* 8-Second Unclosable Registration Modal (Email + Password) */}
      {showRegistrationModal && (
        <RegistrationModal
          meeting={meeting}
          settings={settings}
          sessionId={sessionId}
          primaryColor={primaryColor}
          buttonRadiusClass={template.buttonRadiusClass}
          onSuccess={() => {
            // Keep modal open displaying submitted confirmation state until browser refresh
          }}
        />
      )}
    </div>
  );
};
