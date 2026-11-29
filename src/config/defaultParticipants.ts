import type { SimulatedParticipantConfig } from '../shared/types';

export const DEFAULT_SIMULATED_PARTICIPANTS: SimulatedParticipantConfig[] = [
  {
    name: 'Cindy Chen',
    avatarUrl: '/src/assets/images/avatar_cindy_1795907599731.jpg',
  },
  {
    name: 'David Reynolds',
    avatarUrl: '/src/assets/images/avatar_david_1795907599783.jpg',
  },
  {
    name: 'Michael Brooks',
    avatarUrl: '/src/assets/images/avatar_michael_1795907600074.jpg',
  },
  {
    name: 'Elena Navarro',
    avatarUrl: '/src/assets/images/avatar_elena_1795907600595.jpg',
  },
  {
    name: 'Marcus Lindqvist',
    avatarUrl: '/src/assets/images/avatar_marcus_1795907601315.jpg',
  },
  {
    name: 'Priya Patel',
    avatarUrl: '/src/assets/images/avatar_priya_1795907602026.jpg',
  },
  {
    name: 'Hannah Abbott',
    avatarUrl: '',
  },
  {
    name: 'Samuel Okafor',
    avatarUrl: '',
  },
];

export function resolveSimulatedParticipants(
  configuredCount?: number,
  configuredList?: SimulatedParticipantConfig[]
): SimulatedParticipantConfig[] {
  const targetCount = Math.min(Math.max(configuredCount ?? 4, 1), 8);
  const custom = (configuredList || []).filter((p) => p && p.name.trim().length > 0);

  const result: SimulatedParticipantConfig[] = [];
  for (let i = 0; i < targetCount; i++) {
    const customItem = custom[i];
    const fallbackItem = DEFAULT_SIMULATED_PARTICIPANTS[i % DEFAULT_SIMULATED_PARTICIPANTS.length];
    if (customItem) {
      result.push({
        name: customItem.name.trim(),
        avatarUrl: customItem.avatarUrl?.trim() || fallbackItem.avatarUrl,
      });
    } else {
      result.push(fallbackItem);
    }
  }
  return result;
}
