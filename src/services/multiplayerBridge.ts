/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EnvironmentType, MultiplayerMode, TeamColorId, TeamId } from '../types';
import { VehicleDesignId } from '../game/vehicles';

export const INVITE_TTL_MS = 5 * 60 * 1000; // Exact 5-minute expiration
export const MAX_MULTIPLAYER_PLAYERS = 12;
export const MAX_GUEST_SLOTS = 11;

export type MultiplayerRole = 'host' | 'guest';

export interface QrInvitePayload {
  app: 'heroes_race_p2p';
  version: 2;
  sessionId: string;
  token: string;
  roomCode: string;
  hostName: string;
  mpMode: MultiplayerMode;
  createdAt: number;
  expiresAt: number;
}

export type QrValidationResult =
  | { valid: true; invite: QrInvitePayload }
  | { valid: false; reason: 'invalid_format' | 'wrong_app' | 'expired' };

export interface LobbyParticipant {
  playerId: string;
  endpointId?: string;
  name: string;
  role: MultiplayerRole;
  slotIndex: number; // 0..11
  vehicleId: VehicleDesignId;
  unlockedVehicles: VehicleDesignId[];
  ready: boolean;
  connected: boolean;
  teamId?: TeamId;
}

export interface RaceRosterEntry {
  playerId: string;
  name: string;
  role: MultiplayerRole;
  slotIndex: number; // 0..11 grid slot
  vehicleId: VehicleDesignId;
  teamId?: TeamId;
}

export interface SyncedCarSnapshot {
  id: string;
  d: number;
  x: number;
  v: number;
  h: number;
  l: number;
  bl: number;
  bt: number;
  ft: number;
  fl: boolean;
  fn: boolean;
  ftime: number | null;
  rk: number | null;
  disc?: boolean;
  br?: number | null;
  sh?: number;
  es?: number;
  am?: number;
}

export type P2PMessage =
  | {
      type: 'guest_hello';
      playerId: string;
      name: string;
      vehicleId: VehicleDesignId;
      unlockedVehicles: VehicleDesignId[];
      totalCoins: number;
      progressionSeal: string;
      ready: boolean;
    }
  | {
      type: 'guest_update';
      playerId: string;
      name: string;
      vehicleId: VehicleDesignId;
      unlockedVehicles: VehicleDesignId[];
      totalCoins: number;
      progressionSeal: string;
      ready: boolean;
    }
  | {
      type: 'lobby_state';
      mpMode: MultiplayerMode;
      teamTargetSize: number;
      env: EnvironmentType;
      teamAColorId: TeamColorId;
      teamBColorId: TeamColorId;
      showPlayerNames: boolean;
      locked: boolean;
      players: LobbyParticipant[];
    }
  | {
      type: 'join_rejected';
      reason: 'ROOM_FULL' | 'RACE_STARTED' | 'DUPLICATE_PLAYER' | 'ODD_TEAM_SIZE';
      message: string;
    }
  | {
      type: 'race_start';
      mpMode: MultiplayerMode;
      env: EnvironmentType;
      seed: number;
      showPlayerNames: boolean;
      teamAColorId: TeamColorId;
      teamBColorId: TeamColorId;
      roster: RaceRosterEntry[];
      countdownSeconds: number;
    }
  | {
      type: 'race_go';
      serverTime: number;
    }
  | {
      type: 'car_state';
      playerId: string;
      d: number;
      x: number;
      v: number;
      h: number;
      l: number;
      bl: number;
      bt: number;
      ft: number;
      fl: boolean;
      fn: boolean;
      ftime: number | null;
      br?: number | null;
      sh?: number;
      es?: number;
      am?: number;
    }
  | {
      type: 'world_snapshot';
      t: number;
      cars: SyncedCarSnapshot[];
    }
  | {
      type: 'turbo_claim';
      powerUpId: string;
      claimantId: string;
    }
  | {
      type: 'turbo_ack';
      powerUpId: string;
      ownerId: string;
      replacement?: {
        id: string;
        distance: number;
        xNorm: number;
      };
    }
  | {
      type: 'pickup_claim';
      pickupId: string;
      pickupType: 'ammo' | 'shield' | 'electric_shield';
      claimantId: string;
    }
  | {
      type: 'pickup_ack';
      pickupId: string;
      pickupType: 'ammo' | 'shield' | 'electric_shield';
      ownerId: string;
    }
  | {
      type: 'weapon_fire';
      playerId: string;
    }
  | {
      type: 'rematch';
    };

export interface NearbyConnectionEvent {
  connected: boolean;
  endpointId?: string;
  endpointName?: string;
  endpointIds?: string[];
  disconnectedEndpointId?: string;
  peerCount?: number;
  role?: MultiplayerRole;
  reason?: string;
}

export interface NearbyMessageEvent {
  endpointId: string;
  payload: string;
}

interface PluginListenerHandle {
  remove: () => Promise<void>;
}

interface NearbyPluginInterface {
  checkPermissionsState(): Promise<{ camera: string; nearby: string }>;
  requestNearbyPermissions(): Promise<{ granted: boolean }>;
  requestCameraAccess(): Promise<{ granted: boolean }>;
  openAppSettings(): Promise<void>;
  startAdvertising(opts: {
    roomCode: string;
    playerName: string;
    maxGuests?: number;
  }): Promise<{ advertising: boolean }>;
  startDiscovery(opts: { roomCode: string; playerName: string }): Promise<{ discovering: boolean }>;
  setRoomLocked(opts: { locked: boolean }): Promise<{ locked: boolean }>;
  kickEndpoint(opts: { endpointId: string }): Promise<void>;
  sendMessage(opts: { payload: string; targetEndpointId?: string }): Promise<void>;
  disconnect(): Promise<void>;
  addListener(
    eventName: 'connectionState',
    cb: (data: NearbyConnectionEvent) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'messageReceived',
    cb: (data: NearbyMessageEvent) => void
  ): Promise<PluginListenerHandle>;
}

function randomAlphaNum(length: number): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function createQrInvite(
  hostName = 'المضيف',
  mpMode: MultiplayerMode = 'FFA',
  nowMs = Date.now()
): QrInvitePayload {
  return {
    app: 'heroes_race_p2p',
    version: 2,
    sessionId: `HR-${randomAlphaNum(8)}`,
    token: randomAlphaNum(16),
    roomCode: randomAlphaNum(6),
    hostName,
    mpMode,
    createdAt: nowMs,
    expiresAt: nowMs + INVITE_TTL_MS,
  };
}

export function validateQrInvite(raw: string, nowMs = Date.now()): QrValidationResult {
  try {
    const parsed = JSON.parse(raw) as Partial<QrInvitePayload>;
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, reason: 'invalid_format' };
    }
    if (parsed.app !== 'heroes_race_p2p') {
      return { valid: false, reason: 'wrong_app' };
    }
    if (
      typeof parsed.sessionId !== 'string' ||
      typeof parsed.token !== 'string' ||
      typeof parsed.roomCode !== 'string' ||
      typeof parsed.createdAt !== 'number' ||
      typeof parsed.expiresAt !== 'number' ||
      !parsed.sessionId ||
      !parsed.token ||
      !parsed.roomCode
    ) {
      return { valid: false, reason: 'invalid_format' };
    }
    if (nowMs > parsed.expiresAt) {
      return { valid: false, reason: 'expired' };
    }
    return {
      valid: true,
      invite: {
        ...parsed,
        version: 2,
        mpMode: parsed.mpMode === 'TEAM' ? 'TEAM' : 'FFA',
        hostName: typeof parsed.hostName === 'string' && parsed.hostName ? parsed.hostName : 'المضيف',
      } as QrInvitePayload,
    };
  } catch {
    return { valid: false, reason: 'invalid_format' };
  }
}

export function formatCountdownMmSs(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function getNearbyPlugin(): NearbyPluginInterface | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      Plugins?: { NearbyConnections?: NearbyPluginInterface };
    };
  }).Capacitor;
  if (cap?.Plugins?.NearbyConnections) {
    return cap.Plugins.NearbyConnections;
  }
  return null;
}

export function isNativeNearbyAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      Plugins?: { NearbyConnections?: NearbyPluginInterface };
    };
  }).Capacitor;
  return Boolean(cap?.isNativePlatform?.() && cap?.Plugins?.NearbyConnections);
}

class MultiplayerBridge {
  async checkPermissionsState(): Promise<{ camera: string; nearby: string }> {
    const plugin = getNearbyPlugin();
    if (!plugin) return { camera: 'prompt', nearby: 'unavailable' };
    return plugin.checkPermissionsState();
  }

  async requestNearbyPermissions(): Promise<boolean> {
    const plugin = getNearbyPlugin();
    if (!plugin) return false;
    const res = await plugin.requestNearbyPermissions();
    return Boolean(res?.granted);
  }

  async requestCameraAccess(): Promise<boolean> {
    const plugin = getNearbyPlugin();
    if (!plugin) return true;
    const res = await plugin.requestCameraAccess();
    return Boolean(res?.granted);
  }

  async openAppSettings(): Promise<void> {
    const plugin = getNearbyPlugin();
    if (!plugin) return;
    await plugin.openAppSettings();
  }

  async startAdvertising(
    roomCode: string,
    playerName: string,
    maxGuests: number = MAX_GUEST_SLOTS
  ): Promise<void> {
    const plugin = getNearbyPlugin();
    if (!plugin) {
      throw new Error('NEARBY_UNAVAILABLE_WEB');
    }
    await plugin.startAdvertising({ roomCode, playerName, maxGuests });
  }

  async startDiscovery(roomCode: string, playerName: string): Promise<void> {
    const plugin = getNearbyPlugin();
    if (!plugin) {
      throw new Error('NEARBY_UNAVAILABLE_WEB');
    }
    await plugin.startDiscovery({ roomCode, playerName });
  }

  async setRoomLocked(locked: boolean): Promise<void> {
    const plugin = getNearbyPlugin();
    if (!plugin || typeof plugin.setRoomLocked !== 'function') return;
    try {
      await plugin.setRoomLocked({ locked });
    } catch {
      // Ignore if already torn down
    }
  }

  async kickEndpoint(endpointId: string): Promise<void> {
    const plugin = getNearbyPlugin();
    if (!plugin || typeof plugin.kickEndpoint !== 'function') return;
    try {
      await plugin.kickEndpoint({ endpointId });
    } catch {
      // Ignore
    }
  }

  async sendMessage(msg: P2PMessage, targetEndpointId?: string): Promise<void> {
    const plugin = getNearbyPlugin();
    if (!plugin) return;
    await plugin.sendMessage({
      payload: JSON.stringify(msg),
      ...(targetEndpointId ? { targetEndpointId } : {}),
    });
  }

  async disconnect(): Promise<void> {
    const plugin = getNearbyPlugin();
    if (!plugin) return;
    try {
      await plugin.disconnect();
    } catch {
      // Ignore cleanup failures
    }
  }

  onConnectionState(cb: (evt: NearbyConnectionEvent) => void): () => void {
    const plugin = getNearbyPlugin();
    if (!plugin) return () => {};
    let handle: PluginListenerHandle | null = null;
    let active = true;
    plugin
      .addListener('connectionState', (ev) => {
        if (active) cb(ev);
      })
      .then((h) => {
        if (!active) {
          h.remove().catch(() => {});
        } else {
          handle = h;
        }
      });
    return () => {
      active = false;
      handle?.remove().catch(() => {});
    };
  }

  onRawMessage(cb: (msg: P2PMessage, endpointId: string) => void): () => void {
    const plugin = getNearbyPlugin();
    if (!plugin) return () => {};
    let handle: PluginListenerHandle | null = null;
    let active = true;
    plugin
      .addListener('messageReceived', (ev) => {
        if (!active || !ev?.payload) return;
        try {
          const parsed = JSON.parse(ev.payload) as P2PMessage;
          if (parsed && typeof parsed.type === 'string') {
            cb(parsed, ev.endpointId || '');
          }
        } catch {
          // Ignore malformed payloads
        }
      })
      .then((h) => {
        if (!active) {
          h.remove().catch(() => {});
        } else {
          handle = h;
        }
      });
    return () => {
      active = false;
      handle?.remove().catch(() => {});
    };
  }

  onMessage(cb: (msg: P2PMessage) => void): () => void {
    return this.onRawMessage((msg) => cb(msg));
  }
}

export const multiplayerBridge = new MultiplayerBridge();
