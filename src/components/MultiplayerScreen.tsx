/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  Eye,
  EyeOff,
  Lock,
  Play,
  QrCode,
  RefreshCw,
  ScanLine,
  Settings,
  Shield,
  ShieldAlert,
  Trees,
  Snowflake,
  Sun,
  Building2,
  Flame,
  Waves,
  User,
  Users,
  WifiOff,
} from 'lucide-react';
import { EnvironmentType, MultiplayerMode, TeamColorId } from '../types';
import { VEHICLES, VehicleDesignId, getVehicleById } from '../game/vehicles';
import {
  SUPPORTED_TEAM_SIZES,
  TEAM_COLORS,
  areTeamColorsTooSimilar,
  assignBalancedTeams,
  getTeamColorById,
  isValidEvenTeamSize,
  pickSafeOpposingColor,
} from '../game/teams';
import {
  DEFAULT_STARTER_VEHICLE_ID,
  computeProgressionSeal,
  getTotalCoins,
  validateParticipantVehicleSelection,
} from '../utils/storage';
import { VehiclePreview } from './VehiclePreview';
import {
  INVITE_TTL_MS,
  LobbyParticipant,
  MAX_GUEST_SLOTS,
  MAX_MULTIPLAYER_PLAYERS,
  MultiplayerRole,
  P2PMessage,
  QrInvitePayload,
  RaceRosterEntry,
  createQrInvite,
  formatCountdownMmSs,
  isNativeNearbyAvailable,
  multiplayerBridge,
  validateQrInvite,
} from '../services/multiplayerBridge';
import { DESIGN_TOKENS } from '../ui/designTokens';
import { soundManager } from '../audio/soundManager';

type MultiplayerStep = 'CHOICE' | 'GUEST_SCAN' | 'LOBBY';

export interface ActiveMultiplayerConfig {
  role: MultiplayerRole;
  mpMode: MultiplayerMode;
  env: EnvironmentType;
  localPlayerId: string;
  seed: number;
  teamAColorId: TeamColorId;
  teamBColorId: TeamColorId;
  showPlayerNames: boolean;
  roster: RaceRosterEntry[];
}

interface MultiplayerScreenProps {
  initialVehicleId: VehicleDesignId;
  unlockedVehicles: VehicleDesignId[];
  initialEnv: EnvironmentType;
  initialMpMode: MultiplayerMode;
  playerId: string;
  playerName: string;
  onChangePlayerName: (name: string) => void;
  onStartSyncedRace: (config: ActiveMultiplayerConfig) => void;
  onBack: () => void;
  connectionNotice?: string | null;
}

export const MultiplayerScreen: React.FC<MultiplayerScreenProps> = ({
  initialVehicleId,
  unlockedVehicles,
  initialEnv,
  initialMpMode,
  playerId,
  playerName,
  onChangePlayerName,
  onStartSyncedRace,
  onBack,
  connectionNotice,
}) => {
  const safeInitialVehicle = unlockedVehicles.includes(initialVehicleId)
    ? initialVehicleId
    : unlockedVehicles[0] || DEFAULT_STARTER_VEHICLE_ID;

  const [step, setStep] = useState<MultiplayerStep>('CHOICE');
  const [role, setRole] = useState<MultiplayerRole>('host');
  const [mpMode, setMpMode] = useState<MultiplayerMode>(initialMpMode);
  const [teamTargetSize, setTeamTargetSize] = useState<number>(4);
  const [teamAColorId, setTeamAColorId] = useState<TeamColorId>('crimson');
  const [teamBColorId, setTeamBColorId] = useState<TeamColorId>('cobalt');
  const [showPlayerNames, setShowPlayerNames] = useState<boolean>(true);
  const [showQrModalInLobby, setShowQrModalInLobby] = useState<boolean>(true);

  const [invite, setInvite] = useState<QrInvitePayload>(() =>
    createQrInvite(playerName || 'المضيف', initialMpMode)
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [remainingMs, setRemainingMs] = useState<number>(INVITE_TTL_MS);

  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(connectionNotice || null);
  const [permissionBlocked, setPermissionBlocked] = useState<boolean>(false);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [scannedInvite, setScannedInvite] = useState<QrInvitePayload | null>(null);

  const [myVehicleId, setMyVehicleId] = useState<VehicleDesignId>(safeInitialVehicle);
  const [lobbyEnv, setLobbyEnv] = useState<EnvironmentType>(initialEnv);
  const [myReady, setMyReady] = useState<boolean>(false);
  const [guestConnectedToHost, setGuestConnectedToHost] = useState<boolean>(false);
  const [participants, setParticipants] = useState<LobbyParticipant[]>([]);

  const participantsRef = useRef<LobbyParticipant[]>([]);
  participantsRef.current = participants;
  const raceLockedRef = useRef<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const scanLoopRef = useRef<number | null>(null);
  const nativeSupported = isNativeNearbyAvailable();

  const stopCameraScanner = useCallback(() => {
    if (scanLoopRef.current !== null) {
      cancelAnimationFrame(scanLoopRef.current);
      scanLoopRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const leaveMultiplayerSession = useCallback(async () => {
    stopCameraScanner();
    raceLockedRef.current = false;
    await multiplayerBridge.disconnect();
    setGuestConnectedToHost(false);
    setMyReady(false);
    setScannedInvite(null);
    setParticipants([]);
  }, [stopCameraScanner]);

  useEffect(() => {
    return () => {
      stopCameraScanner();
      multiplayerBridge.disconnect();
    };
  }, [stopCameraScanner]);

  const buildNormalizedParticipants = useCallback(
    (rawList: LobbyParticipant[], targetMode: MultiplayerMode): LobbyParticipant[] => {
      const reindexed = rawList.slice(0, MAX_MULTIPLAYER_PLAYERS).map((p, idx) => ({
        ...p,
        slotIndex: idx,
      }));
      if (targetMode !== 'TEAM') {
        return reindexed.map((p) => ({ ...p, teamId: undefined }));
      }
      return assignBalancedTeams(reindexed);
    },
    []
  );

  const broadcastLobbyStateFromHost = useCallback(
    (nextList: LobbyParticipant[], locked = raceLockedRef.current) => {
      if (role !== 'host') return;
      const normalized = buildNormalizedParticipants(nextList, mpMode);
      setParticipants(normalized);
      multiplayerBridge
        .sendMessage({
          type: 'lobby_state',
          mpMode,
          teamTargetSize,
          env: lobbyEnv,
          teamAColorId,
          teamBColorId,
          showPlayerNames,
          locked,
          players: normalized,
        })
        .catch(() => {});
    },
    [role, buildNormalizedParticipants, mpMode, teamTargetSize, lobbyEnv, teamAColorId, teamBColorId, showPlayerNames]
  );

  // Sync Host local edits into Host's own slot & broadcast
  useEffect(() => {
    if (step !== 'LOBBY' || role !== 'host') return;
    const current = participantsRef.current;
    const hostEntry: LobbyParticipant = {
      playerId,
      name: (playerName || 'المضيف').trim().slice(0, 16) || 'المضيف',
      role: 'host',
      slotIndex: 0,
      vehicleId: myVehicleId,
      unlockedVehicles,
      ready: myReady,
      connected: true,
    };
    const withoutHost = current.filter((p) => p.playerId !== playerId && p.role !== 'host');
    broadcastLobbyStateFromHost([hostEntry, ...withoutHost]);
  }, [
    step,
    role,
    playerId,
    playerName,
    myVehicleId,
    unlockedVehicles,
    myReady,
    mpMode,
    teamTargetSize,
    lobbyEnv,
    teamAColorId,
    teamBColorId,
    showPlayerNames,
    broadcastLobbyStateFromHost,
  ]);

  // Send Guest local updates to Host
  useEffect(() => {
    if (step !== 'LOBBY' || role !== 'guest' || !guestConnectedToHost) return;
    const coins = getTotalCoins();
    const seal = computeProgressionSeal(playerId, unlockedVehicles, coins);
    multiplayerBridge
      .sendMessage({
        type: 'guest_update',
        playerId,
        name: (playerName || 'متسابق').trim().slice(0, 16) || 'متسابق',
        vehicleId: myVehicleId,
        unlockedVehicles,
        totalCoins: coins,
        progressionSeal: seal,
        ready: myReady,
      })
      .catch(() => {});
  }, [step, role, guestConnectedToHost, playerId, playerName, myVehicleId, unlockedVehicles, myReady]);

  // Listen to Nearby connection & P2P Lobby messages
  useEffect(() => {
    const unsubConn = multiplayerBridge.onConnectionState((evt) => {
      if (role === 'guest') {
        if (evt.connected) {
          setGuestConnectedToHost(true);
          setErrorMessage(null);
          setStatusMessage('تم الاتصال بالمضيف بنجاح! جاري مزامنة غرفة السباق...');
          stopCameraScanner();
          setStep('LOBBY');
          const coins = getTotalCoins();
          const seal = computeProgressionSeal(playerId, unlockedVehicles, coins);
          multiplayerBridge
            .sendMessage({
              type: 'guest_hello',
              playerId,
              name: (playerName || 'متسابق').trim().slice(0, 16) || 'متسابق',
              vehicleId: myVehicleId,
              unlockedVehicles,
              totalCoins: coins,
              progressionSeal: seal,
              ready: myReady,
            })
            .catch(() => {});
        } else {
          setGuestConnectedToHost(false);
          if (evt.reason) {
            setErrorMessage('انقطع الاتصال بالمضيف أو تم رفض الانضمام.');
            setStep('CHOICE');
          }
        }
      } else if (role === 'host') {
        if (!evt.connected && evt.disconnectedEndpointId) {
          const remaining = participantsRef.current.filter(
            (p) => p.endpointId !== evt.disconnectedEndpointId
          );
          broadcastLobbyStateFromHost(remaining);
        }
      }
    });

    const unsubMsg = multiplayerBridge.onRawMessage((msg: P2PMessage, senderEndpointId: string) => {
      if (role === 'host' && (msg.type === 'guest_hello' || msg.type === 'guest_update')) {
        if (raceLockedRef.current) {
          if (senderEndpointId) {
            multiplayerBridge
              .sendMessage(
                {
                  type: 'join_rejected',
                  reason: 'RACE_STARTED',
                  message: 'بدأ السباق بالفعل — لا يمكن الانضمام متأخراً.',
                },
                senderEndpointId
              )
              .catch(() => {});
            multiplayerBridge.kickEndpoint(senderEndpointId).catch(() => {});
          }
          return;
        }

        const existingByPlayer = participantsRef.current.find(
          (p) => p.playerId === msg.playerId && p.endpointId !== senderEndpointId
        );
        if (existingByPlayer && msg.type === 'guest_hello') {
          if (senderEndpointId) {
            multiplayerBridge
              .sendMessage(
                {
                  type: 'join_rejected',
                  reason: 'DUPLICATE_PLAYER',
                  message: 'هذا اللاعب موجود بالفعل في الغرفة.',
                },
                senderEndpointId
              )
              .catch(() => {});
            multiplayerBridge.kickEndpoint(senderEndpointId).catch(() => {});
          }
          return;
        }

        const alreadyIn = participantsRef.current.some(
          (p) => p.playerId === msg.playerId || (senderEndpointId && p.endpointId === senderEndpointId)
        );
        if (!alreadyIn && participantsRef.current.length >= MAX_MULTIPLAYER_PLAYERS) {
          if (senderEndpointId) {
            multiplayerBridge
              .sendMessage(
                {
                  type: 'join_rejected',
                  reason: 'ROOM_FULL',
                  message: 'الغرفة ممتلئة (١٢ لاعباً كحد أقصى).',
                },
                senderEndpointId
              )
              .catch(() => {});
            multiplayerBridge.kickEndpoint(senderEndpointId).catch(() => {});
          }
          return;
        }

        // Strict Host-Authoritative Vehicle Ownership Validation
        const check = validateParticipantVehicleSelection(
          msg.playerId,
          msg.vehicleId,
          msg.unlockedVehicles,
          msg.totalCoins,
          msg.progressionSeal
        );

        const cleanName = (msg.name || 'متسابق').trim().slice(0, 16) || 'متسابق';
        const updatedGuest: LobbyParticipant = {
          playerId: msg.playerId,
          endpointId: senderEndpointId || undefined,
          name: cleanName,
          role: 'guest',
          slotIndex: 0,
          vehicleId: check.approvedVehicleId,
          unlockedVehicles: check.valid ? msg.unlockedVehicles : [DEFAULT_STARTER_VEHICLE_ID],
          ready: Boolean(msg.ready),
          connected: true,
        };

        const filtered = participantsRef.current.filter(
          (p) => p.playerId !== msg.playerId && (!senderEndpointId || p.endpointId !== senderEndpointId)
        );
        broadcastLobbyStateFromHost([...filtered, updatedGuest]);
      } else if (role === 'guest') {
        if (msg.type === 'lobby_state') {
          setMpMode(msg.mpMode);
          setTeamTargetSize(msg.teamTargetSize);
          setLobbyEnv(msg.env);
          setTeamAColorId(msg.teamAColorId);
          setTeamBColorId(msg.teamBColorId);
          setShowPlayerNames(msg.showPlayerNames);
          setParticipants(msg.players);
        } else if (msg.type === 'join_rejected') {
          setErrorMessage(msg.message);
          multiplayerBridge.disconnect();
          setGuestConnectedToHost(false);
          setStep('CHOICE');
        } else if (msg.type === 'race_start') {
          onStartSyncedRace({
            role: 'guest',
            mpMode: msg.mpMode,
            env: msg.env,
            localPlayerId: playerId,
            seed: msg.seed,
            teamAColorId: msg.teamAColorId,
            teamBColorId: msg.teamBColorId,
            showPlayerNames: msg.showPlayerNames,
            roster: msg.roster,
          });
        }
      }
    });

    return () => {
      unsubConn();
      unsubMsg();
    };
  }, [
    role,
    playerId,
    playerName,
    myVehicleId,
    unlockedVehicles,
    myReady,
    broadcastLobbyStateFromHost,
    onStartSyncedRace,
    stopCameraScanner,
  ]);

  // Generate QR data URL whenever invite changes while in Host Lobby
  useEffect(() => {
    if (step !== 'LOBBY' || role !== 'host') return;
    let cancelled = false;
    QRCode.toDataURL(JSON.stringify(invite), {
      width: 220,
      margin: 2,
      color: { dark: '#1b0b44', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setErrorMessage('تعذر توليد رمز QR.');
      });
    return () => {
      cancelled = true;
    };
  }, [step, role, invite]);

  const startHostAdvertising = useCallback(
    async (targetInvite: QrInvitePayload) => {
      if (!nativeSupported) {
        setStatusMessage('تم فتح الغرفة وتوليد QR (مطلوب أجهزة أندرويد فعلية للاتصال القريب).');
        return;
      }
      const granted = await multiplayerBridge.requestNearbyPermissions();
      if (!granted) {
        setPermissionBlocked(true);
        setErrorMessage('يتطلب البث المحلي أذونات الشبكة القريبة / البلوتوث والموقع.');
        return;
      }
      setPermissionBlocked(false);
      setErrorMessage(null);
      setStatusMessage(`بانتظار انضمام اللاعبين عبر QR (حتى ${MAX_MULTIPLAYER_PLAYERS} لاعباً)...`);
      try {
        await multiplayerBridge.startAdvertising(
          targetInvite.roomCode,
          playerName || 'المضيف',
          MAX_GUEST_SLOTS
        );
      } catch {
        setErrorMessage('تعذر تفعيل البث المحلي. تأكد من تشغيل البلوتوث والواي فاي.');
      }
    },
    [nativeSupported, playerName]
  );

  // Auto-rotate Host QR every 5 minutes while room is open
  useEffect(() => {
    if (step !== 'LOBBY' || role !== 'host') return;
    const interval = setInterval(() => {
      const rem = invite.expiresAt - Date.now();
      if (rem <= 0) {
        const refreshed = createQrInvite(playerName || 'المضيف', mpMode);
        setInvite(refreshed);
        setRemainingMs(INVITE_TTL_MS);
        startHostAdvertising(refreshed);
      } else {
        setRemainingMs(rem);
      }
    }, 500);
    return () => clearInterval(interval);
  }, [step, role, invite, playerName, mpMode, startHostAdvertising]);

  const handleEnterHost = async () => {
    soundManager.playClick();
    await leaveMultiplayerSession();
    setRole('host');
    setShowQrModalInLobby(true);
    const freshInvite = createQrInvite(playerName || 'المضيف', mpMode);
    setInvite(freshInvite);
    setRemainingMs(INVITE_TTL_MS);
    setErrorMessage(null);
    const hostSelf: LobbyParticipant = {
      playerId,
      name: (playerName || 'المضيف').trim().slice(0, 16) || 'المضيف',
      role: 'host',
      slotIndex: 0,
      vehicleId: myVehicleId,
      unlockedVehicles,
      ready: false,
      connected: true,
      teamId: mpMode === 'TEAM' ? 'A' : undefined,
    };
    setParticipants([hostSelf]);
    setStep('LOBBY');
    await startHostAdvertising(freshInvite);
  };

  const handleManualRotateQr = async () => {
    soundManager.playClick();
    const freshInvite = createQrInvite(playerName || 'المضيف', mpMode);
    setInvite(freshInvite);
    setRemainingMs(INVITE_TTL_MS);
    await startHostAdvertising(freshInvite);
  };

  const handleScannedPayload = useCallback(
    async (rawText: string) => {
      const validation = validateQrInvite(rawText);
      if (!validation.valid) {
        if (validation.reason === 'expired') {
          setErrorMessage('انتهت صلاحية رمز QR (أكثر من ٥ دقائق). اطلب من المضيف تحديث الرمز.');
        } else if (validation.reason === 'wrong_app') {
          setErrorMessage('رمز QR غير مخصص للعبة سباق الأبطال.');
        } else {
          setErrorMessage('رمز QR غير صالح. حاول توجيه الكاميرا بوضوح.');
        }
        return;
      }

      stopCameraScanner();
      setScannedInvite(validation.invite);
      setMpMode(validation.invite.mpMode);
      setErrorMessage(null);

      if (!nativeSupported) {
        setStatusMessage(
          `تم قراءة الدعوة (${validation.invite.roomCode}) بنجاح! الاتصال المباشر يتطلب تشغيل الـ APK على أجهزة أندرويد.`
        );
        return;
      }

      setStatusMessage('تم التحقق من الرمز! جاري طلب أذونات الاتصال القريب...');
      const nearbyGranted = await multiplayerBridge.requestNearbyPermissions();
      if (!nearbyGranted) {
        setPermissionBlocked(true);
        setErrorMessage('أذونات البلوتوث / الشبكة القريبة مطلوبة للاتصال بالمضيف.');
        return;
      }

      setStatusMessage(`جاري الاتصال بغرفة ${validation.invite.roomCode}...`);
      try {
        await multiplayerBridge.startDiscovery(
          validation.invite.roomCode,
          playerName || 'متسابق'
        );
      } catch {
        setErrorMessage('فشل بدء البحث عن المضيف. تأكد من تشغيل البلوتوث والموقع.');
      }
    },
    [nativeSupported, playerName, stopCameraScanner]
  );

  const startGuestCameraScan = useCallback(async () => {
    setErrorMessage(null);
    setPermissionBlocked(false);
    setScannedInvite(null);

    const nativeCamOk = await multiplayerBridge.requestCameraAccess();
    if (!nativeCamOk) {
      setPermissionBlocked(true);
      setErrorMessage('تم رفض إذن الكاميرا. الكاميرا مطلوبة فقط لمسح رمز QR.');
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMessage('كاميرا المتصفح غير مدعومة على هذا الجهاز.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      mediaStreamRef.current = stream;
      setCameraActive(true);
      setStatusMessage('وجّه الكاميرا نحو رمز QR الظاهر على شاشة المضيف');

      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });

      const scanFrame = () => {
        const video = videoRef.current;
        const canvas = scanCanvasRef.current;
        if (video && canvas && video.readyState >= 2 && video.videoWidth > 0) {
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imgData.data, imgData.width, imgData.height, {
              inversionAttempts: 'dontInvert',
            });
            if (code && code.data) {
              soundManager.playClick();
              handleScannedPayload(code.data);
              return;
            }
          }
        }
        scanLoopRef.current = requestAnimationFrame(scanFrame);
      };
      scanLoopRef.current = requestAnimationFrame(scanFrame);
    } catch {
      setPermissionBlocked(true);
      setErrorMessage('تعذر فتح الكاميرا أو تم رفض الإذن. يمكنك منحه من إعدادات التطبيق.');
    }
  }, [handleScannedPayload]);

  const handleEnterGuest = async () => {
    soundManager.playClick();
    await leaveMultiplayerSession();
    setRole('guest');
    setErrorMessage(null);
    setStatusMessage('يلزم إذن الكاميرا لمسح رمز QR الخاص بالمضيف، وأذونات الشبكة القريبة للاتصال.');
    setStep('GUEST_SCAN');
  };

  const connectedPlayers = useMemo(
    () => participants.filter((p) => p.connected),
    [participants]
  );
  const allReady = connectedPlayers.length >= 2 && connectedPlayers.every((p) => p.ready);
  const teamCountMatchesTarget =
    mpMode === 'FFA' ||
    (isValidEvenTeamSize(connectedPlayers.length) && connectedPlayers.length === teamTargetSize);
  const colorsSafe =
    mpMode === 'FFA' || !areTeamColorsTooSimilar(teamAColorId, teamBColorId);

  const canHostLaunch =
    role === 'host' &&
    connectedPlayers.length >= 2 &&
    connectedPlayers.length <= MAX_MULTIPLAYER_PLAYERS &&
    allReady &&
    teamCountMatchesTarget &&
    colorsSafe;

  const hostLaunchDisabledReason = useMemo(() => {
    if (connectedPlayers.length < 2) return 'بانتظار انضمام لاعب واحد على الأقل';
    if (mpMode === 'TEAM') {
      if (!isValidEvenTeamSize(connectedPlayers.length)) {
        return `سباق الفرق يتطلب عدداً زوجياً (المتصل الآن: ${connectedPlayers.length})`;
      }
      if (connectedPlayers.length !== teamTargetSize) {
        return `العدد المتصل (${connectedPlayers.length}) لا يطابق حجم المواجهة (${teamTargetSize})`;
      }
      if (!colorsSafe) return 'اختر ألوان فرق متباينة بوضوح';
    }
    if (!allReady) return 'بانتظار تأكيد الجاهزية من جميع اللاعبين';
    return '';
  }, [connectedPlayers.length, mpMode, teamTargetSize, colorsSafe, allReady]);

  const handleHostLaunchRace = async () => {
    if (!canHostLaunch) return;
    soundManager.playClick();
    raceLockedRef.current = true;
    await multiplayerBridge.setRoomLocked(true);

    const normalized = buildNormalizedParticipants(connectedPlayers, mpMode);
    const seed = Math.floor(Math.random() * 999999) + 1;
    const roster: RaceRosterEntry[] = normalized.map((p, idx) => ({
      playerId: p.playerId,
      name: p.name,
      role: p.role,
      slotIndex: idx,
      vehicleId: p.vehicleId,
      teamId: mpMode === 'TEAM' ? p.teamId : undefined,
    }));

    await multiplayerBridge.sendMessage({
      type: 'race_start',
      mpMode,
      env: lobbyEnv,
      seed,
      showPlayerNames,
      teamAColorId,
      teamBColorId,
      roster,
      countdownSeconds: 5,
    });

    onStartSyncedRace({
      role: 'host',
      mpMode,
      env: lobbyEnv,
      localPlayerId: playerId,
      seed,
      teamAColorId,
      teamBColorId,
      showPlayerNames,
      roster,
    });
  };

  const teamAColor = getTeamColorById(teamAColorId);
  const teamBColor = getTeamColorById(teamBColorId);
  const myParticipant = participants.find((p) => p.playerId === playerId);
  const myTeamColorObj =
    mpMode === 'TEAM' && myParticipant?.teamId
      ? myParticipant.teamId === 'A'
        ? teamAColor
        : teamBColor
      : undefined;
  const mySpec = getVehicleById(myVehicleId);

  return (
    <div className={`${DESIGN_TOKENS.screen.shell} justify-between z-30`}>
      {/* Top Bar */}
      <div className="w-full max-w-6xl mx-auto flex items-center justify-between gap-2 shrink-0">
        <button
          onClick={async () => {
            soundManager.playClick();
            await leaveMultiplayerSession();
            if (step === 'CHOICE') onBack();
            else setStep('CHOICE');
          }}
          className={DESIGN_TOKENS.buttons.back}
        >
          <ArrowRight className="w-4 h-4" />
          <span>{step === 'CHOICE' ? 'العودة' : 'مغادرة الغرفة'}</span>
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <WifiOff className="w-4 h-4 text-sky-400 shrink-0" />
          <h2 className="text-[clamp(0.85rem,3dvh,1.3rem)] font-black text-white leading-[1.3] truncate">
            {mpMode === 'TEAM' ? 'سباق الفرق المحلي (١ضد١ – ٦ضد٦)' : 'سباق جماعي محلي (٢ – ١٢ لاعباً)'}
          </h2>
        </div>

        <span className="px-2.5 py-1 rounded-xl bg-[#2a1062] border border-[#ffd23f]/35 text-[#ffd23f] font-racing text-[11px] shrink-0">
          {step === 'LOBBY' ? `${connectedPlayers.length}/${MAX_MULTIPLAYER_PLAYERS}` : 'P2P QR'}
        </span>
      </div>

      {/* Main Workspace */}
      <div className="w-full max-w-6xl mx-auto my-auto flex flex-col gap-[clamp(6px,1.4dvh,14px)] py-1">
        {errorMessage && (
          <div className="w-full px-3.5 py-2 rounded-2xl bg-rose-950/85 border border-rose-400/50 text-rose-100 text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            {permissionBlocked && nativeSupported && (
              <button
                onClick={() => multiplayerBridge.openAppSettings()}
                className="shrink-0 min-h-[38px] px-3 py-1 rounded-xl bg-rose-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>الإعدادات</span>
              </button>
            )}
          </div>
        )}

        {!nativeSupported && (
          <div className="w-full px-3.5 py-2 rounded-2xl bg-amber-950/80 border border-amber-400/45 text-amber-100 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              ملاحظة تقنية: الاتصال اللاسلكي المباشر (Google Nearby Connections) يعمل حالياً بين هواتف <strong>Android ↔ Android</strong> عبر تطبيق الأندرويد. على الكمبيوتر والمتصفح يمكنك توليد رمز QR ومعاينة الغرفة، بينما يتطلب الربط عبر Windows/Web شبكة LAN/WebRTC مستقبلاً.
            </span>
          </div>
        )}

        {/* STEP 1: HOST OR JOIN + MODE SWITCH + PLAYER NAME */}
        {step === 'CHOICE' && (
          <div className="flex flex-col gap-[clamp(8px,1.6dvh,16px)]">
            <div className="moto-surface toon-modal border border-white/12 rounded-2xl p-[clamp(8px,1.5dvh,14px)] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-slate-300">نوع الغرفة:</span>
                <button
                  onClick={() => {
                    soundManager.playClick();
                    setMpMode('FFA');
                  }}
                  className={`min-h-[40px] px-3 py-1 rounded-xl text-xs font-black border flex items-center gap-1.5 cursor-pointer ${
                    mpMode === 'FFA'
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-[#2a1062] border-white/12 text-slate-400'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>الكل للكل (٢–١٢)</span>
                </button>
                <button
                  onClick={() => {
                    soundManager.playClick();
                    setMpMode('TEAM');
                  }}
                  className={`min-h-[40px] px-3 py-1 rounded-xl text-xs font-black border flex items-center gap-1.5 cursor-pointer ${
                    mpMode === 'TEAM'
                      ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                      : 'bg-[#2a1062] border-white/12 text-slate-400'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>سباق الفرق (١ضد١–٦ضد٦)</span>
                </button>
              </div>

              <label className="min-h-[40px] px-3 py-1 rounded-xl bg-[#1b0b44] border border-white/14 flex items-center gap-2 text-xs">
                <User className="w-3.5 h-3.5 text-[#ffd23f]" />
                <span className="text-slate-400 font-bold">اسمك:</span>
                <input
                  type="text"
                  maxLength={16}
                  value={playerName}
                  onChange={(e) => onChangePlayerName(e.target.value)}
                  className="w-[clamp(90px,14dvw,140px)] bg-transparent text-white font-bold outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-[clamp(8px,1.8dvw,18px)] items-stretch">
              <button
                onClick={handleEnterHost}
                className="min-h-[clamp(132px,38dvh,220px)] p-[clamp(12px,2dvh,22px)] rounded-[var(--ui-radius-card)] moto-surface toon-modal border border-[#ffd23f]/45 hover:border-[#ffd23f] text-right flex flex-col justify-between gap-2 moto-action cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-2xl bg-[#ffd23f]/15 border border-[#ffd23f]/50 flex items-center justify-center text-[#ffd23f]">
                    <QrCode className="w-5 h-5" />
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[#ffd23f]/15 text-[#ffd23f] font-racing text-[11px]">
                    HOST ROOM (MAX 12)
                  </span>
                </div>
                <div>
                  <h3 className="text-[clamp(0.9rem,2.8dvh,1.25rem)] font-black text-white mb-0.5">إنشاء غرفة — رمز QR</h3>
                  <p className="text-[clamp(0.65rem,1.9dvh,0.78rem)] text-slate-300 leading-relaxed">
                    أنشئ غرفة تستوعب حتى ١٢ لاعباً حقيقياً بالشبكة القريبة مع توزيع فرق أوتوماتيكي.
                  </p>
                </div>
                <span className="text-xs font-black text-[#ffd23f]">فتح الغرفة وتوليد QR ⟵</span>
              </button>

              <button
                onClick={handleEnterGuest}
                className="min-h-[clamp(132px,38dvh,220px)] p-[clamp(12px,2dvh,22px)] rounded-[var(--ui-radius-card)] moto-surface toon-modal border border-sky-400/45 hover:border-sky-300 text-right flex flex-col justify-between gap-2 moto-action cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-2xl bg-sky-400/15 border border-sky-400/50 flex items-center justify-center text-sky-300">
                    <ScanLine className="w-5 h-5" />
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-sky-400/15 text-sky-300 font-racing text-[11px]">
                    JOIN ROOM
                  </span>
                </div>
                <div>
                  <h3 className="text-[clamp(0.9rem,2.8dvh,1.25rem)] font-black text-white mb-0.5">الانضمام لغرفة — مسح QR</h3>
                  <p className="text-[clamp(0.65rem,1.9dvh,0.78rem)] text-slate-300 leading-relaxed">
                    امسح رمز QR من هاتف المضيف للدخول مباشرة بسيارتك ضمن الغرفة الجماعية.
                  </p>
                </div>
                <span className="text-xs font-black text-sky-300">فتح ماسح الكاميرا ⟵</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: GUEST CAMERA SCANNER */}
        {step === 'GUEST_SCAN' && (
          <div className="grid grid-cols-12 gap-[clamp(10px,2dvw,20px)] items-center moto-surface toon-modal border border-white/14 rounded-[var(--ui-radius-card)] p-[clamp(10px,2dvh,20px)]">
            <div className="col-span-6 flex flex-col items-center justify-center">
              <div className="relative w-full max-w-[clamp(190px,36dvw,320px)] max-h-[54dvh] aspect-[4/3] rounded-2xl bg-[#1b0b44] border border-sky-400/50 overflow-hidden flex items-center justify-center">
                {cameraActive ? (
                  <>
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-5 border-2 border-[#ffd23f] rounded-xl pointer-events-none shadow-[0_0_0_9999px_rgba(2,6,23,0.45)]" />
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-2 p-3 text-center">
                    <Camera className="w-9 h-9 text-sky-400" />
                    <span className="text-xs text-slate-300">الكاميرا جاهزة لمسح رمز المضيف</span>
                  </div>
                )}
              </div>
              <canvas ref={scanCanvasRef} className="hidden" />
            </div>

            <div className="col-span-6 flex flex-col gap-2.5 text-right">
              <div className="bg-[#1b0b44]/80 border border-white/10 rounded-2xl p-3 space-y-1">
                <div className="flex items-center gap-2 text-sky-300 font-black text-xs sm:text-sm">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>إذن الكاميرا والشبكة القريبة</span>
                </div>
                <p className="text-[clamp(0.66rem,1.9dvh,0.8rem)] text-slate-300 leading-relaxed">{statusMessage}</p>
                {scannedInvite && (
                  <p className="text-xs font-bold text-emerald-300">
                    تم التحقق من الغرفة #{scannedInvite.roomCode}
                  </p>
                )}
              </div>

              <button
                onClick={startGuestCameraScan}
                className={`w-full ${DESIGN_TOKENS.buttons.primary} text-xs sm:text-sm`}
              >
                <Camera className="w-4 h-4" />
                <span>{cameraActive ? 'إعادة تشغيل الماسح' : 'منح الإذن وتشغيل الكاميرا'}</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: LIVE 12-SLOT SYNCHRONIZED LOBBY (+ Inline Host QR Drawer) */}
        {step === 'LOBBY' && (
          <div className="grid grid-cols-12 gap-[clamp(6px,1.2dvw,14px)] items-stretch moto-surface toon-modal border border-white/14 rounded-[var(--ui-radius-card)] p-[clamp(8px,1.5dvh,16px)] max-h-[clamp(220px,74dvh,640px)]">
            {/* Column 1: Local Player Profile, Vehicle Picker & Ready */}
            <div className="col-span-4 bg-[#1b0b44]/85 border border-[#ffd23f]/40 rounded-2xl p-[clamp(6px,1.3dvh,14px)] flex flex-col justify-between gap-1.5 min-h-0">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-black text-[#ffd23f] shrink-0">
                  {role === 'host' ? 'أنت (المضيف)' : 'أنت (لاعب)'}
                </span>
                <input
                  type="text"
                  maxLength={16}
                  value={playerName}
                  onChange={(e) => onChangePlayerName(e.target.value)}
                  aria-label="اسم اللاعب"
                  className="w-[clamp(70px,10dvw,112px)] px-2 py-0.5 rounded-lg bg-[#2a1062] border border-white/15 text-[11px] text-white font-bold outline-none focus:border-[#ffd23f]"
                />
              </div>

              <div className="flex items-center gap-2 min-h-0">
                <VehiclePreview
                  vehicleId={myVehicleId}
                  teamColorHex={myTeamColorObj?.primaryHex}
                  teamSecondaryHex={myTeamColorObj?.secondaryHex}
                  teamLightHex={myTeamColorObj?.lightHex}
                  scale={0.74}
                  className="h-[clamp(48px,15dvh,84px)] w-auto shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] text-slate-300 font-bold mb-1 truncate">
                    سياراتك ({unlockedVehicles.length}/{VEHICLES.length}):
                  </div>
                  <div className="grid grid-cols-4 gap-1 max-h-[clamp(58px,18dvh,124px)] scroll-pan-y pr-0.5">
                    {VEHICLES.map((v) => {
                      const isOwned = unlockedVehicles.includes(v.id);
                      return (
                        <button
                          key={v.id}
                          disabled={!isOwned}
                          onClick={() => {
                            if (!isOwned) return;
                            soundManager.playClick();
                            setMyVehicleId(v.id);
                            setMyReady(false);
                          }}
                          title={isOwned ? v.name : `${v.name} (مقفلة)`}
                          className={`min-h-[28px] py-1 rounded-lg text-[10px] font-telemetry font-bold border flex items-center justify-center gap-0.5 ${
                            !isOwned
                              ? 'border-white/5 bg-[#090c12] text-slate-600 cursor-not-allowed'
                              : v.id === myVehicleId
                              ? 'border-[#ffd23f] bg-[#ffd23f]/20 text-[#ffe58a] cursor-pointer'
                              : 'border-white/10 bg-[#2a1062] text-slate-300 cursor-pointer'
                          }`}
                        >
                          {!isOwned && <Lock className="w-2.5 h-2.5" />}
                          <span>#{v.number}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-300 px-1">
                <span className="font-racing font-bold text-white truncate">{mySpec.name}</span>
                <span dir="ltr" className="font-telemetry text-sky-300 shrink-0">
                  {mySpec.maxSpeed} km/h
                </span>
              </div>

              <button
                onClick={() => {
                  soundManager.playClick();
                  setMyReady((r) => !r);
                }}
                className={`min-h-[42px] rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 border cursor-pointer ${
                  myReady
                    ? 'bg-emerald-600 border-emerald-300 text-white'
                    : 'bg-[#34177a] border-white/15 text-slate-200'
                }`}
              >
                <Check className="w-4 h-4" />
                <span>{myReady ? 'جاهز للانطلاق ✓' : 'تأكيد الجاهزية'}</span>
              </button>
            </div>

            {/* Column 2: Match Configuration (Biome + Team Mode Settings + Nameplate Toggle + Launch) */}
            <div className="col-span-3 bg-[#1b0b44]/75 border border-white/12 rounded-2xl p-[clamp(6px,1.3dvh,14px)] flex flex-col justify-between gap-1.5 scroll-pan-y max-h-[clamp(200px,68dvh,580px)]">
              {/* Biome */}
              <div className="flex gap-1">
                {(
                  [
                    { id: 'FOREST', label: 'الغابة', icon: <Trees className="w-3 h-3" /> },
                    { id: 'FROZEN', label: 'الجليد', icon: <Snowflake className="w-3 h-3" /> },
                    { id: 'DESERT', label: 'الصحراء', icon: <Sun className="w-3 h-3" /> },
                    { id: 'CITY', label: 'المدينة', icon: <Building2 className="w-3 h-3" /> },
                    { id: 'VOLCANO', label: 'البركان', icon: <Flame className="w-3 h-3" /> },
                    { id: 'COAST', label: 'الساحل', icon: <Waves className="w-3 h-3" /> },
                  ] as const
                ).map((b) => (
                  <button
                    key={b.id}
                    disabled={role !== 'host'}
                    onClick={() => {
                      soundManager.playClick();
                      setLobbyEnv(b.id);
                    }}
                    className={`flex-1 min-h-[34px] px-1 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 border ${
                      lobbyEnv === b.id
                        ? 'bg-sky-500/20 border-sky-400 text-white'
                        : 'bg-[#2a1062] border-white/10 text-slate-400'
                    } ${role === 'host' ? 'cursor-pointer' : 'opacity-80'}`}
                  >
                    {b.icon}
                    <span>{b.label}</span>
                  </button>
                ))}
              </div>

              {/* Team Size & Color Settings when in TEAM mode */}
              {mpMode === 'TEAM' && (
                <div className="space-y-1.5 border-t border-white/10 pt-1.5">
                  <div className="flex items-center justify-between text-[10px] text-slate-300">
                    <span>حجم المواجهة (زوجي):</span>
                    <span className="font-telemetry text-[#ffd23f]">
                      {teamTargetSize / 2}v{teamTargetSize / 2}
                    </span>
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    {SUPPORTED_TEAM_SIZES.map((sz) => (
                      <button
                        key={sz}
                        disabled={role !== 'host'}
                        onClick={() => {
                          soundManager.playClick();
                          setTeamTargetSize(sz);
                        }}
                        className={`min-h-[28px] py-1 rounded-md text-[10px] font-telemetry font-bold border ${
                          teamTargetSize === sz
                            ? 'bg-[#ffd23f]/20 border-[#ffd23f] text-[#ffe58a]'
                            : 'bg-[#2a1062] border-white/10 text-slate-400'
                        } ${role === 'host' ? 'cursor-pointer' : 'opacity-75'}`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>

                  {/* Team Color Pickers */}
                  <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                    <div>
                      <span className="text-slate-400 block mb-0.5">لون فريق أ:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {TEAM_COLORS.map((c) => (
                          <button
                            key={c.id}
                            disabled={role !== 'host'}
                            onClick={() => {
                              soundManager.playClick();
                              setTeamAColorId(c.id);
                              if (areTeamColorsTooSimilar(c.id, teamBColorId)) {
                                setTeamBColorId(pickSafeOpposingColor(c.id));
                              }
                            }}
                            style={{ backgroundColor: c.primaryHex }}
                            className={`w-5 h-5 rounded-full border ${
                              teamAColorId === c.id ? 'border-white scale-110 ring-1 ring-white' : 'border-black/60 opacity-70'
                            } ${role === 'host' ? 'cursor-pointer' : ''}`}
                            title={c.arabicName}
                          />
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-400 block mb-0.5">لون فريق ب:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {TEAM_COLORS.map((c) => {
                          const conflict = areTeamColorsTooSimilar(teamAColorId, c.id);
                          return (
                            <button
                              key={c.id}
                              disabled={role !== 'host' || conflict}
                              onClick={() => {
                                soundManager.playClick();
                                setTeamBColorId(c.id);
                              }}
                              style={{ backgroundColor: c.primaryHex }}
                              className={`w-5 h-5 rounded-full border ${
                                teamBColorId === c.id
                                  ? 'border-white scale-110 ring-1 ring-white'
                                  : conflict
                                  ? 'border-black opacity-20 cursor-not-allowed'
                                  : 'border-black/60 opacity-70'
                              } ${role === 'host' && !conflict ? 'cursor-pointer' : ''}`}
                              title={c.arabicName}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Toggle Nameplates Visibility */}
              <button
                disabled={role !== 'host'}
                onClick={() => {
                  soundManager.playClick();
                  setShowPlayerNames((s) => !s);
                }}
                className={`min-h-[34px] px-2 rounded-lg border text-[10px] font-bold flex items-center justify-between ${
                  showPlayerNames
                    ? 'bg-emerald-950/50 border-emerald-400/40 text-emerald-200'
                    : 'bg-[#2a1062] border-white/10 text-slate-400'
                } ${role === 'host' ? 'cursor-pointer' : ''}`}
              >
                <span className="truncate">أسماء اللاعبين فوق السيارات</span>
                {showPlayerNames ? <Eye className="w-3.5 h-3.5 shrink-0" /> : <EyeOff className="w-3.5 h-3.5 shrink-0" />}
              </button>

              {role === 'host' && (
                <button
                  onClick={() => {
                    soundManager.playClick();
                    setShowQrModalInLobby((v) => !v);
                  }}
                  className="min-h-[34px] px-2 rounded-lg border border-sky-400/40 bg-sky-950/40 text-sky-200 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5 shrink-0" />
                  <span>{showQrModalInLobby ? 'إخفاء رمز الدعوة QR' : 'عرض رمز الدعوة QR'}</span>
                </button>
              )}

              {/* Launch Button / Guard Status */}
              {role === 'host' ? (
                <div className="space-y-1">
                  <button
                    disabled={!canHostLaunch}
                    onClick={handleHostLaunchRace}
                    className={`w-full min-h-[42px] rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 border ${
                      canHostLaunch
                        ? 'bg-[#ffd23f] text-[#1b0b44] border-[#ffe58a] cursor-pointer'
                        : 'bg-[#34177a] text-slate-500 border-white/10 cursor-not-allowed'
                    }`}
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>انطلاق السباق</span>
                  </button>
                  {!canHostLaunch && hostLaunchDisabledReason && (
                    <p className="text-[10px] text-amber-300 text-center leading-tight">
                      {hostLaunchDisabledReason}
                    </p>
                  )}
                </div>
              ) : (
                <div className="min-h-[42px] rounded-xl bg-[#2a1062] border border-white/10 text-[11px] text-[#ffd23f] font-bold flex items-center justify-center text-center px-2">
                  بانتظار بدء المضيف...
                </div>
              )}
            </div>

            {/* Column 3: 12-Slot Connected Player Grid OR Host QR Invite Card */}
            <div className="col-span-5 bg-[#1b0b44]/85 border border-sky-400/35 rounded-2xl p-[clamp(6px,1.3dvh,14px)] flex flex-col gap-2 min-h-0">
              {role === 'host' && showQrModalInLobby ? (
                <div className="flex items-center gap-2.5 h-full">
                  <div className="flex flex-col items-center gap-1 shrink-0">
                    <div className="bg-white p-1.5 rounded-xl border-2 border-[#ffd23f]">
                      {qrDataUrl ? (
                        <img
                          src={qrDataUrl}
                          alt="رمز QR"
                          className="w-[clamp(84px,24dvh,152px)] h-[clamp(84px,24dvh,152px)] block"
                        />
                      ) : (
                        <div className="w-[clamp(84px,24dvh,152px)] h-[clamp(84px,24dvh,152px)] flex items-center justify-center text-slate-900 text-[10px]">
                          ...
                        </div>
                      )}
                    </div>
                    <span dir="ltr" className="font-telemetry text-[10px] text-[#ffd23f]">
                      #{invite.roomCode} • {formatCountdownMmSs(remainingMs)}
                    </span>
                  </div>

                  <div className="flex-1 flex flex-col justify-between gap-1.5 h-full text-right min-w-0">
                    <div className="space-y-0.5">
                      <span className="text-xs font-black text-white block">
                        دعوة اللاعبين ({connectedPlayers.length}/{MAX_MULTIPLAYER_PLAYERS})
                      </span>
                      <p className="text-[10px] text-sky-300 leading-snug">{statusMessage}</p>
                      {!nativeSupported && (
                        <p className="text-[9px] text-amber-300">
                          الربط الفعلي متاح عند التشغيل عبر أجهزة أندرويد.
                        </p>
                      )}
                    </div>

                    <div className="flex gap-1.5">
                      <button
                        onClick={handleManualRotateQr}
                        className="flex-1 min-h-[38px] px-2 rounded-lg bg-[#34177a] border border-white/15 text-[10px] font-bold text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3 text-[#ffd23f]" />
                        <span>تحديث QR</span>
                      </button>
                      <button
                        onClick={() => setShowQrModalInLobby(false)}
                        className="flex-1 min-h-[38px] px-2 rounded-lg bg-sky-500/20 border border-sky-400/50 text-[10px] font-bold text-sky-200 cursor-pointer"
                      >
                        القائمة ({connectedPlayers.length})
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs font-black shrink-0">
                    <span className="text-sky-300">
                      قائمة المتسابقين ({connectedPlayers.length}/{MAX_MULTIPLAYER_PLAYERS})
                    </span>
                    {mpMode === 'TEAM' && (
                      <div className="flex items-center gap-2 text-[10px]">
                        <span style={{ color: teamAColor.lightHex }}>● {teamAColor.arabicName}</span>
                        <span style={{ color: teamBColor.lightHex }}>● {teamBColor.arabicName}</span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 max-h-[clamp(145px,52dvh,480px)] scroll-pan-y pr-0.5">
                    {Array.from({ length: MAX_MULTIPLAYER_PLAYERS }, (_, slotIdx) => {
                      const p = connectedPlayers[slotIdx];
                      if (!p) {
                        return (
                          <div
                            key={`empty-${slotIdx}`}
                            className="px-2 py-1.5 rounded-xl border border-dashed border-white/10 bg-[#2a1062]/50 flex items-center justify-between text-[10px] text-slate-600"
                          >
                            <span>مقعد #{slotIdx + 1}</span>
                            <span>فارغ</span>
                          </div>
                        );
                      }

                      const pTeamColor =
                        mpMode === 'TEAM' && p.teamId
                          ? p.teamId === 'A'
                            ? teamAColor
                            : teamBColor
                          : undefined;
                      const pSpec = getVehicleById(p.vehicleId);

                      return (
                        <div
                          key={p.playerId}
                          className="px-2 py-1 rounded-xl border bg-[#2a1062]/90 flex items-center gap-1.5"
                          style={{
                            borderColor: pTeamColor
                              ? pTeamColor.primaryHex
                              : p.playerId === playerId
                              ? '#ffd23f'
                              : 'rgba(255,255,255,0.12)',
                          }}
                        >
                          <VehiclePreview
                            vehicleId={p.vehicleId}
                            teamColorHex={pTeamColor?.primaryHex}
                            teamSecondaryHex={pTeamColor?.secondaryHex}
                            teamLightHex={pTeamColor?.lightHex}
                            scale={0.44}
                            className="h-8 w-auto shrink-0"
                          />
                          <div className="min-w-0 flex-1 text-right">
                            <div className="text-[10px] font-black text-white truncate">
                              {p.name} {p.role === 'host' ? '👑' : ''}
                            </div>
                            <div className="text-[9px] text-slate-400 truncate">
                              {pSpec.name}
                              {pTeamColor ? ` • فريق ${p.teamId === 'A' ? 'أ' : 'ب'}` : ''}
                            </div>
                          </div>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                              p.ready ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {p.ready ? '✓' : '…'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="h-0.5 shrink-0" />
    </div>
  );
};

