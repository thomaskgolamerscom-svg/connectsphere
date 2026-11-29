export interface IceServersResponse {
  iceServers: RTCIceServer[];
  turnConfigured: boolean;
}

export async function fetchIceServers(): Promise<IceServersResponse> {
  try {
    const res = await fetch('/api/webrtc/ice-servers');
    if (res.ok) {
      return (await res.json()) as IceServersResponse;
    }
  } catch (error) {
    console.warn('Falling back to default STUN configuration:', error);
  }
  return {
    iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }],
    turnConfigured: false,
  };
}

export async function fetchRoomOccupancy(meetingId: string): Promise<number> {
  try {
    const res = await fetch(`/api/rooms/${encodeURIComponent(meetingId)}/occupancy`);
    if (res.ok) {
      const data = (await res.json()) as { activeCount: number };
      return data.activeCount;
    }
  } catch {
    // ignore transient error
  }
  return 0;
}
