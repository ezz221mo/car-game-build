/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  CameraMode,
  ControlMode,
  EnvironmentType,
  GameState,
  MultiplayerMode,
  RaceFormat,
  TeamRaceOutcome,
  TrackScenery,
} from './types';
import {
  BOOST_CONFIG,
  createInitialCars,
  createMultiplayerCars,
  createSeededRng,
  generateCoins,
  generateHazards,
  generateObstacles,
  generatePowerUps,
  generateScenery,
  getEffectiveMaxSpeed,
  getLiveRank,
  getPodiumReward,
  RaceState,
  RemotePeerStatePatch,
  spawnReplacementTurboPickup,
  spawnWeaponProjectile,
  TRACK_TOTAL_DISTANCE,
  updateRacePhysics,
  SKILL,
} from './game/raceEngine';
import { generateBranchZones } from './game/track';
import {
  VehicleDesignId,
  getTrackDistanceForSpeed,
  getVehicleById,
} from './game/vehicles';
import { getWeaponForVehicle, ProjectilePool } from './game/weapons';
import { calculateTeamRaceStandings, getTeamColorById } from './game/teams';
import {
  DEFAULT_STARTER_VEHICLE_ID,
  PlayerProfile,
  addCoinsToBalance,
  getPlayerProfile,
  getTotalCoins,
  getUnlockedVehicles,
  savePlayerName,
  unlockVehicleWithCoins,
} from './utils/storage';
import { soundManager } from './audio/soundManager';
import { GameCanvas } from './components/GameCanvas';
import { Controls } from './components/Controls';
import { HUD } from './components/HUD';
import { MainMenuV2 } from './components/MainMenuV2';
import { MainMenuV3 } from './components/MainMenuV3';
const MainMenu = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('menu') === 'v3' ? MainMenuV3 : MainMenuV2;
import { Garage } from './components/Garage';
import { GarageV2 } from './components/GarageV2';
import { CarSelectionV2 } from './components/CarSelectionV2';
import { ResultsScreenV2 } from './components/ResultsScreenV2';
import { ModeSelectionV2 } from './components/ModeSelectionV2';
import { EnvSelectionV2 } from './components/EnvSelectionV2';
import { Records } from './components/Records';
import {
  SpecialMode,
  MODE_INFO,
  getSpecialMode,
  setSpecialMode,
  getModeRules,
  getBestTime,
  applyRaceExtras,
  recordRace,
  recordBestTime,
  markGo,
  checkPerfectLaunch,
  addPerfectStart,
} from './game/extras';
import { ModeSelection } from './components/ModeSelection';
import { applyRaceRating, addContractProgress, type RankUpdate } from './game/progression';
import { resetHighlight } from './game/highlight';
import { InstructionsModal } from './components/InstructionsModal';
import { ResultsScreen } from './components/ResultsScreen';
import { CarSelection } from './components/CarSelection';
import { EnvSelection } from './components/EnvSelection';
import { ActiveMultiplayerConfig, MultiplayerScreen } from './components/MultiplayerScreen';
import {
  multiplayerBridge,
  P2PMessage,
  SyncedCarSnapshot,
} from './services/multiplayerBridge';
import { SettingsModal } from './components/SettingsModal';
import {
  PlatformTarget,
  UiProfile,
  detectPlatformTarget,
  detectUiProfile,
  getDesktopBridge,
} from './platform/platformConfig';
import {
  DisplaySettings,
  GraphicsSettings,
  KeyBindings,
  loadDisplaySettings,
  loadGraphicsSettings,
  loadKeyBindings,
  saveDisplaySettings,
  saveGraphicsSettings,
  saveKeyBindings,
} from './utils/settingsStorage';
import {
  ActiveInputDevice,
  pollBrowserGamepad,
  resolveKeyboardAction,
} from './input/pcInputManager';

const GARAGE_V2 = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('garage') === 'v2';
const CARS_V2 = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('cars') === 'v2';
const MODES_V2 = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('modes') === 'v2';
const ENV_V2 = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('env') === 'v2';
const RESULTS_V2 = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('results') === 'v2';

export default function App() {
  const [gameState, setGameState] = useState<GameState>('MENU');
  const [isInstructionsOpen, setIsInstructionsOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  // Multiplatform & Configurable PC Settings
  const platformTarget = useMemo<PlatformTarget>(() => detectPlatformTarget(), []);
  const [uiProfile, setUiProfile] = useState<UiProfile>(() =>
    detectUiProfile(platformTarget)
  );
  const [graphicsSettings, setGraphicsSettings] = useState<GraphicsSettings>(() =>
    loadGraphicsSettings(platformTarget)
  );
  const [displaySettings, setDisplaySettings] = useState<DisplaySettings>(() =>
    loadDisplaySettings()
  );
  const [keyBindings, setKeyBindings] = useState<KeyBindings>(() => loadKeyBindings());
  const [connectedGamepadName, setConnectedGamepadName] = useState<string>('');
  const [activeInputDevice, setActiveInputDevice] = useState<ActiveInputDevice>(() =>
    uiProfile === 'pc' ? 'keyboard' : 'touch'
  );

  // Persistent Player Profile, Unlocked Vehicles & Coin Economy
  const [playerProfile] = useState<PlayerProfile>(() => getPlayerProfile());
  const [playerName, setPlayerName] = useState<string>(() => playerProfile.playerName);
  const [unlockedVehicles, setUnlockedVehicles] = useState<VehicleDesignId[]>(() =>
    getUnlockedVehicles()
  );
  const [totalCoins, setTotalCoins] = useState<number>(() => getTotalCoins());
  const [lastPodiumReward, setLastPodiumReward] = useState<number>(0);
  const [lastBestTime, setLastBestTime] = useState<{ isNew: boolean; time: number | null }>({
    isNew: false,
    time: null,
  });
  const [lastRankUpdate, setLastRankUpdate] = useState<RankUpdate | null>(null);

  // Mode, Format & Selections (One-Handed Mode preserved identically)
  const [controlMode, setControlMode] = useState<ControlMode>('STANDARD');
  const [raceFormat, setRaceFormat] = useState<RaceFormat>('FULL_RACE');
  const [mpMode, setMpMode] = useState<MultiplayerMode>('FFA');
  const [selectedVehicleId, setSelectedVehicleId] = useState<VehicleDesignId>(
    DEFAULT_STARTER_VEHICLE_ID
  );
  const [selectedEnv, setSelectedEnv] = useState<EnvironmentType>('FOREST');
  const [specialMode, setSpecialModeState] = useState<SpecialMode>(() => getSpecialMode());
  const [menuPage, setMenuPage] = useState<'menu' | 'garage' | 'records'>('menu');
  const handleSelectSpecialMode = useCallback((m: SpecialMode) => {
    setSpecialMode(m);
    setSpecialModeState(m);
    soundManager.playClick();
  }, []);
  const tryPerfectLaunch = useCallback(() => {
    if (checkPerfectLaunch()) {
      SKILL.boostTimer = Math.max(SKILL.boostTimer, 1.6);
      SKILL.boostMax = Math.max(SKILL.boostMax, 1.6);
      addPerfectStart();
    }
  }, []);
  const cameraMode: CameraMode = 'COCKPIT';
  const [showPlayerNames, setShowPlayerNames] = useState<boolean>(true);

  // Offline QR Multiplayer session tracking (up to 12 real human players, FFA & Team Racing)
  const [multiplayerConfig, setMultiplayerConfig] = useState<ActiveMultiplayerConfig | null>(null);
  const [multiplayerNotice, setMultiplayerNotice] = useState<string | null>(null);
  const [teamOutcome, setTeamOutcome] = useState<TeamRaceOutcome | null>(null);
  const remotePeersMapRef = useRef<Record<string, RemotePeerStatePatch>>({});
  const lastPeerHeardRef = useRef<Record<string, number>>({});
  const lastSyncSentAtRef = useRef<number>(0);
  const pendingTurboClaimRef = useRef<Set<string>>(new Set());

  // Prevent duplicate race coin awards strictly per race session
  const raceSessionIdRef = useRef<number>(0);
  const awardedSessionIdRef = useRef<number>(0);

  // Inputs state
  const [isAccelerating, setIsAccelerating] = useState<boolean>(false);
  const [isBraking, setIsBraking] = useState<boolean>(false);
  const [moveLeft, setMoveLeft] = useState<boolean>(false);
  const [moveRight, setMoveRight] = useState<boolean>(false);
  const [steerValue, setSteerValue] = useState<number>(0);
  const [isFiring, setIsFiring] = useState<boolean>(false);

  const fireTapQueuedRef = useRef<boolean>(false);
  const activateShieldQueuedRef = useRef<boolean>(false);
  const activateElectricShieldQueuedRef = useRef<boolean>(false);
  const activateTurboQueuedRef = useRef<boolean>(false);
  const gamepadButtonsRef = useRef<Record<number, boolean>>({});
  const gamepadAccelRef = useRef<boolean>(false);
  const gamepadBrakeRef = useRef<boolean>(false);
  const projectilePoolRef = useRef<ProjectilePool>(new ProjectilePool(96));

  // Race state
  const [raceState, setRaceState] = useState<RaceState>(() => ({
    cars: [],
    obstacles: [],
    hazards: [],
    powerups: [],
    coins: [],
    projectiles: [],
    branchZones: [],
    coinPopups: [],
    impactEffects: [],
    routeBanner: null,
    env: 'FOREST',
    raceFormat: 'FULL_RACE',
    localCarId: 'player',
    trackDistance: TRACK_TOTAL_DISTANCE,
    elapsedTime: 0,
    playerCoins: 0,
    countdownRemaining: 0,
    countdownLabel: '',
    isAllFinished: false,
    finishSequenceTimer: 0,
    screenShake: 0,
    nextDynamicPwId: 1,
    results: [],
  }));

  const sceneryRef = useRef<TrackScenery[]>([]);
  const inputsRef = useRef({
    isAccelerating: false,
    isBraking: false,
    moveLeft: false,
    moveRight: false,
    steerValue: 0,
    isFiring: false,
  });
  const animFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    inputsRef.current = {
      isAccelerating,
      isBraking,
      moveLeft,
      moveRight,
      steerValue,
      isFiring,
    };
  }, [isAccelerating, isBraking, moveLeft, moveRight, steerValue, isFiring]);

  const resetInputs = useCallback(() => {
    setIsAccelerating(false);
    setIsBraking(false);
    setMoveLeft(false);
    setMoveRight(false);
    setSteerValue(0);
    setIsFiring(false);
    fireTapQueuedRef.current = false;
    activateShieldQueuedRef.current = false;
    activateElectricShieldQueuedRef.current = false;
    activateTurboQueuedRef.current = false;
    gamepadAccelRef.current = false;
    gamepadBrakeRef.current = false;
  }, []);

  const handleChangeGraphics = useCallback((next: GraphicsSettings) => {
    setGraphicsSettings(next);
    saveGraphicsSettings(next);
  }, []);

  const handleChangeDisplay = useCallback(
    (next: DisplaySettings) => {
      setDisplaySettings(next);
      saveDisplaySettings(next);

      const bridge = getDesktopBridge();
      if (bridge) {
        const wantFs = next.displayMode === 'fullscreen';
        bridge.setFullscreen(wantFs).catch(() => {});
        if (!wantFs) {
          bridge.setWindowSize(next.resolutionWidth, next.resolutionHeight).catch(() => {});
        }
      } else if (platformTarget === 'web' && typeof document !== 'undefined') {
        if (next.displayMode === 'fullscreen' && !document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else if (next.displayMode === 'windowed' && document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        }
      }
    },
    [platformTarget]
  );

  const handleChangeKeyBindings = useCallback((next: KeyBindings) => {
    setKeyBindings(next);
    saveKeyBindings(next);
  }, []);

  // Responsive UI profile listener on Web & Desktop Electron initialization + Gamepad hotplug
  useEffect(() => {
    const syncUiProfile = () => {
      setUiProfile(detectUiProfile(platformTarget));
    };
    window.addEventListener('resize', syncUiProfile);

    const bridge = getDesktopBridge();
    if (bridge) {
      const wantFs = displaySettings.displayMode === 'fullscreen';
      bridge.setFullscreen(wantFs).catch(() => {});
      if (!wantFs) {
        bridge
          .setWindowSize(displaySettings.resolutionWidth, displaySettings.resolutionHeight)
          .catch(() => {});
      }
    }

    const syncGamepads = () => {
      const gp = pollBrowserGamepad(gamepadButtonsRef);
      setConnectedGamepadName(gp.connected ? gp.gamepadName : '');
    };
    syncGamepads();
    window.addEventListener('gamepadconnected', syncGamepads);
    window.addEventListener('gamepaddisconnected', syncGamepads);

    return () => {
      window.removeEventListener('resize', syncUiProfile);
      window.removeEventListener('gamepadconnected', syncGamepads);
      window.removeEventListener('gamepaddisconnected', syncGamepads);
    };
  }, [platformTarget, displaySettings.displayMode, displaySettings.resolutionWidth, displaySettings.resolutionHeight]);

  const handleChangePlayerName = useCallback((rawName: string) => {
    const cleanInput = rawName.slice(0, 16);
    setPlayerName(cleanInput);
    if (cleanInput.trim().length > 0) {
      savePlayerName(cleanInput);
    }
  }, []);

  const handleUnlockVehicle = useCallback(
    (vehicleId: VehicleDesignId) => {
      const result = unlockVehicleWithCoins(vehicleId);
      if (result.success) {
        soundManager.playCoinPickup();
        setTotalCoins(result.totalCoins);
        setUnlockedVehicles(result.unlocked);
        setSelectedVehicleId(vehicleId);
      }
    },
    []
  );

  // Unlock Web Audio context cleanly on first user gesture
  useEffect(() => {
    const unlockOnce = () => {
      soundManager.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // Engine & tire audio synced with active car speed class and solo pause
  useEffect(() => {
    const isSoloPaused = isPaused && !multiplayerConfig;
    if (gameState === 'RACING' && !isSoloPaused) {
      const localId = raceState.localCarId || 'player';
      const player = raceState.cars.find((c) => c.id === localId);
      if (player) {
        const accelActive = isAccelerating || gamepadAccelRef.current;
        const brakeActive =
                    cameraMode !== 'COCKPIT' &&
          (isBraking || gamepadBrakeRef.current);
        soundManager.updateEngine(
          player.speed,
          accelActive,
          player.boostTimer > 0 ? player.boostLevel : 0,
          Math.abs(player.lateralVel),
          brakeActive,
          player.maxSpeed,
          player.vehicleId
        );
      }
    } else {
      soundManager.stopEngine();
      soundManager.stopBrake();
    }
  }, [
    gameState,
    isPaused,
    multiplayerConfig,
    raceState.cars,
    raceState.localCarId,
    isAccelerating,
    isBraking,
    cameraMode,
    controlMode,
  ]);

  // Pause & reset stuck touch inputs when app goes to background
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        resetInputs();
        soundManager.stopEngine();
        soundManager.stopBrake();
      } else {
        lastTimeRef.current = performance.now();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [resetInputs]);

  useEffect(() => {
    return () => {
      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      soundManager.stopEngine();
      soundManager.stopBrake();
    };
  }, []);

  const handleToggleMute = useCallback(() => {
    soundManager.unlock();
    setIsMuted(soundManager.toggleMute());
  }, []);

  const handleTogglePlayerNames = useCallback(() => {
    soundManager.playClick();
    setShowPlayerNames((prev) => !prev);
  }, []);

  // Synchronized 5-Second Countdown (5 -> 4 -> 3 -> 2 -> 1 -> انطلق!)
  const startCountdownSequence = useCallback((broadcastGoOnStart = false) => {
    setGameState('COUNTDOWN');
    setIsPaused(false);
    soundManager.playCountdownBeep(false);

    let step = 5;
    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);

    countdownTimerRef.current = setInterval(() => {
      step -= 1;
      if (step === 4) {
        soundManager.playCountdownBeep(false);
        setRaceState((prev) => ({
          ...prev,
          countdownRemaining: 5,
          countdownLabel: '٤',
        }));
      } else if (step === 3) {
        soundManager.playCountdownBeep(false);
        setRaceState((prev) => ({
          ...prev,
          countdownRemaining: 4,
          countdownLabel: '٣',
        }));
      } else if (step === 2) {
        soundManager.playCountdownBeep(false);
        setRaceState((prev) => ({
          ...prev,
          countdownRemaining: 3,
          countdownLabel: '٢',
        }));
      } else if (step === 1) {
        soundManager.playCountdownBeep(false);
        setRaceState((prev) => ({
          ...prev,
          countdownRemaining: 2,
          countdownLabel: '١',
        }));
      } else if (step === 0) {
        soundManager.playCountdownBeep(true);
        setRaceState((prev) => {
          const localCar = prev.cars.find((c) => c.id === (prev.localCarId || 'player'));
          soundManager.playEngineStart(localCar?.vehicleId || 'race_41');
          return {
            ...prev,
            elapsedTime: 0,
            countdownRemaining: 1,
            countdownLabel: 'انطلق!',
          };
        });
        setGameState('RACING');
        lastTimeRef.current = performance.now();
        markGo();
        if (broadcastGoOnStart) {
          multiplayerBridge
            .sendMessage({ type: 'race_go', serverTime: Date.now() })
            .catch(() => {});
        }
      } else if (step < 0) {
        if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
        setRaceState((prev) => ({
          ...prev,
          countdownRemaining: 0,
          countdownLabel: '',
        }));
      }
    }, 900);
  }, []);

  const GarageScreen = GARAGE_V2 ? GarageV2 : Garage;
  const CarSelectionScreen = CARS_V2 ? CarSelectionV2 : CarSelection;
  const ModeSelectionScreen = MODES_V2 ? ModeSelectionV2 : ModeSelection;
  const ResultsScreenScreen = RESULTS_V2 ? ResultsScreenV2 : ResultsScreen;
  const EnvSelectionScreen = ENV_V2 ? EnvSelectionV2 : EnvSelection;

  const startNewRace = useCallback(
    (envOverride?: EnvironmentType) => {
      const activeEnv = envOverride || selectedEnv;
      const safeVehicleId = unlockedVehicles.includes(selectedVehicleId)
        ? selectedVehicleId
        : DEFAULT_STARTER_VEHICLE_ID;
      const playerSpec = getVehicleById(safeVehicleId);
      const trackDistance = getTrackDistanceForSpeed(playerSpec.maxSpeed);

      soundManager.unlock();
      soundManager.playClick();
      setMultiplayerConfig(null);
      setMultiplayerNotice(null);
      setTeamOutcome(null);
      setIsPaused(false);
      remotePeersMapRef.current = {};
      lastPeerHeardRef.current = {};
      pendingTurboClaimRef.current.clear();

      const seed = Math.floor(Math.random() * 0x7fffffff);
      const rng = createSeededRng(seed);
      projectilePoolRef.current.resetAll();

      const branchZones = generateBranchZones(seed);
      sceneryRef.current = generateScenery(trackDistance, activeEnv, rng);
      resetInputs();

      const obstacles = generateObstacles(trackDistance, activeEnv, playerSpec.maxSpeed, rng, {
        branchZones,
      });
      const hazards = generateHazards(trackDistance, activeEnv, branchZones, rng);
      const powerups = generatePowerUps(trackDistance, obstacles, rng, branchZones);
      const coins = generateCoins(
        trackDistance,
        obstacles,
        powerups,
        rng,
        branchZones,
        getModeRules(specialMode).coinDensity
      );
      const cleanName = playerName.trim() || 'أنت';

      raceSessionIdRef.current += 1;
      setLastPodiumReward(0);
      resetHighlight();

      setRaceState({
        cars: applyRaceExtras(
          createInitialCars(safeVehicleId, raceFormat, {
            playerDisplayName: cleanName,
            showPlayerNames,
          }),
          'player',
          specialMode
        ),
        obstacles,
        hazards,
        powerups,
        coins,
        projectiles: [],
        branchZones,
        coinPopups: [],
        impactEffects: [],
        routeBanner: null,
        env: activeEnv,
        raceFormat,
        localCarId: 'player',
        showPlayerNames,
        trackDistance,
        elapsedTime: 0,
        playerCoins: 0,
        countdownRemaining: 6,
        countdownLabel: '٥',
        isAllFinished: false,
        finishSequenceTimer: 0,
        screenShake: 0,
        nextDynamicPwId: 1,
        results: [],
        mode: specialMode,
        coinStreak: 0,
        coinStreakTimer: 0,
        bestTimeAtStart: getBestTime(activeEnv),
      });

      startCountdownSequence(false);
    },
    [
      selectedVehicleId,
      unlockedVehicles,
      selectedEnv,
      raceFormat,
      playerName,
      showPlayerNames,
      resetInputs,
      startCountdownSequence,
      specialMode,
    ]
  );

  const startSyncedMultiplayerRace = useCallback(
    (cfg: ActiveMultiplayerConfig) => {
      soundManager.unlock();
      soundManager.playClick();

      const isHost = cfg.role === 'host';
      const localEntry =
        cfg.roster.find((r) => r.playerId === cfg.localPlayerId) || cfg.roster[0];
      const localVehicleId = localEntry?.vehicleId || DEFAULT_STARTER_VEHICLE_ID;
      // Shared uniform 25km track distance across all 2..12 human participants
      const trackDistance = TRACK_TOTAL_DISTANCE;
      const rng = createSeededRng(cfg.seed);
      projectilePoolRef.current.resetAll();

      setMultiplayerConfig(cfg);
      setMultiplayerNotice(null);
      setMpMode(cfg.mpMode);
      setShowPlayerNames(cfg.showPlayerNames);
      setTeamOutcome(null);
      setIsPaused(false);
      setSelectedVehicleId(localVehicleId);
      setSelectedEnv(cfg.env);
      setRaceFormat(cfg.roster.length <= 2 ? '1v1' : 'FULL_RACE');

      remotePeersMapRef.current = {};
      lastPeerHeardRef.current = {};
      const now = Date.now();
      for (const entry of cfg.roster) {
        if (entry.playerId !== cfg.localPlayerId) {
          lastPeerHeardRef.current[entry.playerId] = now;
        }
      }
      pendingTurboClaimRef.current.clear();

      const branchZones = generateBranchZones(cfg.seed);
      sceneryRef.current = generateScenery(trackDistance, cfg.env, rng);
      resetInputs();

      const obstacles = generateObstacles(trackDistance, cfg.env, 426, rng, {
        isTeamRace: cfg.mpMode === 'TEAM',
        branchZones,
      });
      const hazards = generateHazards(trackDistance, cfg.env, branchZones, rng);
      const powerups = generatePowerUps(trackDistance, obstacles, rng, branchZones);
      const coins = generateCoins(trackDistance, obstacles, powerups, rng, branchZones);

      raceSessionIdRef.current += 1;
      setLastPodiumReward(0);
      resetHighlight();

      setRaceState({
        cars: createMultiplayerCars(cfg.roster, {
          mpMode: cfg.mpMode,
          teamAColorId: cfg.teamAColorId,
          teamBColorId: cfg.teamBColorId,
          showPlayerNames: cfg.showPlayerNames,
        }),
        obstacles,
        hazards,
        powerups,
        coins,
        projectiles: [],
        branchZones,
        coinPopups: [],
        impactEffects: [],
        routeBanner: null,
        env: cfg.env,
        raceFormat: cfg.roster.length <= 2 ? '1v1' : 'FULL_RACE',
        localCarId: cfg.localPlayerId,
        multiplayerMode: cfg.mpMode,
        teamAColorId: cfg.teamAColorId,
        teamBColorId: cfg.teamBColorId,
        showPlayerNames: cfg.showPlayerNames,
        trackDistance,
        elapsedTime: 0,
        playerCoins: 0,
        countdownRemaining: 6,
        countdownLabel: '٥',
        isAllFinished: false,
        finishSequenceTimer: 0,
        screenShake: 0,
        nextDynamicPwId: 1,
        results: [],
      });

      startCountdownSequence(isHost);
    },
    [resetInputs, startCountdownSequence]
  );

  // Active Multiplayer P2P Race Listeners (up to 12 peers, world_snapshot, car_state, turbo_claim/ack, race_go)
  useEffect(() => {
    if (!multiplayerConfig || (gameState !== 'COUNTDOWN' && gameState !== 'RACING')) return;

    const isHost = multiplayerConfig.role === 'host';
    const localId = multiplayerConfig.localPlayerId;

    const unsubConn = multiplayerBridge.onConnectionState((evt) => {
      if (!evt.connected) {
        const remainingPeers = evt.peerCount ?? 0;
        if (!isHost || remainingPeers === 0) {
          if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
          resetInputs();
          setIsPaused(false);
          setMultiplayerConfig(null);
          setMultiplayerNotice(
            isHost
              ? 'غادر جميع اللاعبين الغرفة أثناء السباق.'
              : 'انقطع الاتصال اللاسلكي بالمضيف أثناء السباق.'
          );
          setGameState('MULTIPLAYER');
        }
      }
    });

    const unsubMsg = multiplayerBridge.onMessage((msg: P2PMessage) => {
      if (msg.type === 'race_go' && !isHost) {
        setGameState((prevState) => {
          if (prevState !== 'COUNTDOWN') return prevState;
          if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
          soundManager.playCountdownBeep(true);
          lastTimeRef.current = performance.now();
          setRaceState((prev) => {
            const localCar = prev.cars.find((c) => c.id === (prev.localCarId || 'player'));
            soundManager.playEngineStart(localCar?.vehicleId || 'race_41');
            return {
              ...prev,
              elapsedTime: 0,
              countdownRemaining: 1,
              countdownLabel: 'انطلق!',
            };
          });
          setTimeout(() => {
            setRaceState((prev) => ({
              ...prev,
              countdownRemaining: 0,
              countdownLabel: '',
            }));
          }, 850);
          return 'RACING';
        });
      } else if (msg.type === 'car_state' && isHost) {
        if (msg.playerId === localId) return;
        lastPeerHeardRef.current[msg.playerId] = Date.now();
        remotePeersMapRef.current[msg.playerId] = {
          distance: msg.d,
          xNorm: msg.x,
          speed: msg.v,
          headingOffset: msg.h,
          leanAngle: msg.l,
          boostLevel: msg.bl,
          boostTimer: msg.bt,
          fuelBoostTimer: msg.ft,
          isBlinking: msg.fl,
          finished: msg.fn,
          finishTime: msg.ftime,
          disconnected: false,
          activeBranchIndex: msg.br,
          shieldTimer: msg.sh,
          electricShieldTimer: msg.es,
          ammo: msg.am,
        };
      } else if (msg.type === 'world_snapshot' && !isHost) {
        const now = Date.now();
        for (const snap of msg.cars) {
          if (snap.id === localId) continue;
          lastPeerHeardRef.current[snap.id] = now;
          remotePeersMapRef.current[snap.id] = {
            distance: snap.d,
            xNorm: snap.x,
            speed: snap.v,
            headingOffset: snap.h,
            leanAngle: snap.l,
            boostLevel: snap.bl,
            boostTimer: snap.bt,
            fuelBoostTimer: snap.ft,
            isBlinking: snap.fl,
            finished: snap.fn,
            finishTime: snap.ftime,
            finishRank: snap.rk,
            disconnected: snap.disc,
            activeBranchIndex: snap.br,
            shieldTimer: snap.sh,
            electricShieldTimer: snap.es,
            ammo: snap.am,
          };
        }
      } else if (msg.type === 'weapon_fire') {
        if (msg.playerId === localId) return;
        if (isHost) {
          multiplayerBridge.sendMessage(msg).catch(() => {});
        }
        setRaceState((prev) => {
          const shooter = prev.cars.find((c) => c.id === msg.playerId);
          if (!shooter || shooter.ammo <= 0) return prev;
          spawnWeaponProjectile({
            shooter,
            allCars: prev.cars,
            obstacles: prev.obstacles,
            pool: projectilePoolRef.current,
          });
          return prev;
        });
      } else if (msg.type === 'pickup_claim' && isHost) {
        setRaceState((prev) => {
          const pw = prev.powerups.find(
            (p) => p.id === msg.pickupId && p.type === msg.pickupType
          );
          if (!pw) return prev;
          if (msg.pickupType === 'ammo') {
            if (pw.collectedBy.includes(msg.claimantId)) return prev;
          } else if (pw.collectedBy.length > 0) {
            return prev;
          }
          pw.collectedBy.push(msg.claimantId);
          multiplayerBridge
            .sendMessage({
              type: 'pickup_ack',
              pickupId: msg.pickupId,
              pickupType: msg.pickupType,
              ownerId: msg.claimantId,
            })
            .catch(() => {});
          return { ...prev, powerups: [...prev.powerups] };
        });
      } else if (msg.type === 'pickup_ack') {
        pendingTurboClaimRef.current.delete(msg.pickupId);
        const isMine = msg.ownerId === localId;
        setRaceState((prev) => {
          const updatedPowerups = prev.powerups.map((p) =>
            p.id === msg.pickupId && !p.collectedBy.includes(msg.ownerId)
              ? { ...p, collectedBy: [...p.collectedBy, msg.ownerId] }
              : p
          );
          if (!isMine) {
            return { ...prev, powerups: updatedPowerups };
          }
          const updatedCars = prev.cars.map((car) => {
            if (car.id !== localId) return car;
            if (msg.pickupType === 'ammo') {
              soundManager.playAmmoPickup();
              return { ...car, ammo: car.maxAmmo };
            }
            if (msg.pickupType === 'shield') {
              soundManager.playAmmoPickup();
              return { ...car, shieldCharges: Math.min(2, car.shieldCharges + 1) };
            }
            soundManager.playAmmoPickup();
            return { ...car, electricShieldCharges: Math.min(2, car.electricShieldCharges + 1) };
          });
          return { ...prev, powerups: updatedPowerups, cars: updatedCars };
        });
      } else if (msg.type === 'turbo_claim' && isHost) {
        // Host-authoritative resolution & dynamic ahead-spawn for shared Turbo pickup across up to 12 players
        setRaceState((prev) => {
          const pw = prev.powerups.find(
            (p) => p.id === msg.powerUpId && p.type === 'speed_boost'
          );
          if (!pw || pw.collectedBy.length > 0) return prev;

          const remainingPowerups = prev.powerups.filter((p) => p.id !== msg.powerUpId);
          const spawned = spawnReplacementTurboPickup({
            claimedDistance: pw.distance,
            claimedXNorm: pw.xNorm,
            cars: prev.cars,
            obstacles: prev.obstacles,
            powerups: remainingPowerups,
            trackDistance: prev.trackDistance,
            nextDynamicPwId: prev.nextDynamicPwId || 1,
            branchZones: prev.branchZones,
          });
          if (spawned.powerup) {
            remainingPowerups.push(spawned.powerup);
          }

          multiplayerBridge
            .sendMessage({
              type: 'turbo_ack',
              powerUpId: msg.powerUpId,
              ownerId: msg.claimantId,
              replacement: spawned.powerup
                ? {
                    id: spawned.powerup.id,
                    distance: spawned.powerup.distance,
                    xNorm: spawned.powerup.xNorm,
                  }
                : undefined,
            })
            .catch(() => {});
          return {
            ...prev,
            powerups: remainingPowerups,
            nextDynamicPwId: spawned.nextDynamicPwId,
          };
        });
      } else if (msg.type === 'turbo_ack') {
        pendingTurboClaimRef.current.delete(msg.powerUpId);
        const isMine = msg.ownerId === localId;
        setRaceState((prev) => {
          const hadClaimablePickup = prev.powerups.some((p) => p.id === msg.powerUpId);
          const updatedPowerups = prev.powerups.filter((p) => p.id !== msg.powerUpId);
          if (
            msg.replacement &&
            !updatedPowerups.some((p) => p.id === msg.replacement!.id)
          ) {
            updatedPowerups.push({
              id: msg.replacement.id,
              xNorm: msg.replacement.xNorm,
              distance: msg.replacement.distance,
              type: 'speed_boost',
              collectedBy: [],
              respawnTimer: 0,
              branchIndex: null,
            });
          }
          if (!isMine || !hadClaimablePickup) {
            return { ...prev, powerups: updatedPowerups };
          }
          const updatedCars = prev.cars.map((car) => {
            if (car.id !== localId) return car;
            const nextLevel = Math.min(BOOST_CONFIG.maxStackLevel, car.boostLevel + 1);
            const nextTimer =
              car.boostTimer > 0
                ? Math.min(
                    BOOST_CONFIG.maxDuration,
                    car.boostTimer + BOOST_CONFIG.stackExtendDuration
                  )
                : BOOST_CONFIG.baseDuration;
            const boosted = { ...car, boostLevel: nextLevel, boostTimer: nextTimer };
            boosted.speed = Math.min(
              getEffectiveMaxSpeed(boosted),
              Math.max(car.speed + car.maxSpeed * 0.1, car.speed)
            );
            soundManager.playBoost(nextLevel);
            return boosted;
          });
          return { ...prev, powerups: updatedPowerups, cars: updatedCars };
        });
      }
    });

    return () => {
      unsubConn();
      unsubMsg();
    };
  }, [multiplayerConfig, gameState, resetInputs]);

  // Race Physics Loop
  useEffect(() => {
    if (gameState !== 'RACING') return;
    if (isPaused && !multiplayerConfig) return;

    lastTimeRef.current = performance.now();

    const isMp = Boolean(multiplayerConfig);
    const isHostMp = multiplayerConfig?.role === 'host';
    const isGuestMp = multiplayerConfig?.role === 'guest';
    const localCarId = multiplayerConfig?.localPlayerId || 'player';

    const loop = (currentTime: number) => {
      if (document.hidden) {
        lastTimeRef.current = currentTime;
        animFrameRef.current = requestAnimationFrame(loop);
        return;
      }

      const dt = (currentTime - lastTimeRef.current) / 1000;
      lastTimeRef.current = currentTime;

      // Mark unresponsive dropped peers gently after 5s of silence in Host race
      if (isHostMp) {
        const nowMs = Date.now();
        for (const pid of Object.keys(lastPeerHeardRef.current)) {
          if (pid === localCarId) continue;
          const existing = remotePeersMapRef.current[pid];
          if (
            existing &&
            !existing.finished &&
            !existing.disconnected &&
            nowMs - lastPeerHeardRef.current[pid] > 5500
          ) {
            remotePeersMapRef.current[pid] = {
              ...existing,
              disconnected: true,
            };
          }
        }
      }

      // Poll Web Gamepad API seamlessly on every frame
      const gp = pollBrowserGamepad(gamepadButtonsRef);
      if (gp.connected) {
        if (gp.gamepadName && gp.gamepadName !== connectedGamepadName) {
          setConnectedGamepadName(gp.gamepadName);
        }
        if (
          Math.abs(gp.steerValue) > 0.01 ||
          gp.isAccelerating ||
          gp.isBraking ||
          gp.fireHeld ||
          gp.turboEdge ||
          gp.normalShieldEdge ||
          gp.electricShieldEdge
        ) {
          setActiveInputDevice('gamepad');
        }
        if (gp.pauseEdge) {
          resetInputs();
          setIsPaused((prev) => !prev);
        }
      } else if (connectedGamepadName) {
        setConnectedGamepadName('');
      }

      gamepadAccelRef.current = gp.connected && gp.isAccelerating;
      gamepadBrakeRef.current = gp.connected && gp.isBraking;

      const kbSteer =
        inputsRef.current.moveLeft && !inputsRef.current.moveRight
          ? -0.78
          : inputsRef.current.moveRight && !inputsRef.current.moveLeft
          ? 0.78
          : 0;
      const mergedSteer =
        Math.abs(inputsRef.current.steerValue) > 0.01
          ? inputsRef.current.steerValue
          : Math.abs(kbSteer) > 0.01
          ? kbSteer
          : gp.connected
          ? gp.steerValue
          : 0;
      const mergedAccel = inputsRef.current.isAccelerating || (gp.connected && gp.isAccelerating);
      const mergedBrake =
                (inputsRef.current.isBraking || (gp.connected && gp.isBraking));

      const firePressed =
        inputsRef.current.isFiring ||
        fireTapQueuedRef.current ||
        (gp.connected && (gp.fireHeld || gp.fireEdge));
      fireTapQueuedRef.current = false;
      const activateShieldPressed =
        activateShieldQueuedRef.current || (gp.connected && gp.normalShieldEdge);
      activateShieldQueuedRef.current = false;
      const activateElectricPressed =
        activateElectricShieldQueuedRef.current || (gp.connected && gp.electricShieldEdge);
      activateElectricShieldQueuedRef.current = false;
      const activateTurboPressed =
        activateTurboQueuedRef.current || (gp.connected && gp.turboEdge);
      activateTurboQueuedRef.current = false;

      setRaceState((prevState) => {
        const nextState = updateRacePhysics(
          prevState,
          {
            isAccelerating: mergedAccel,
            isBraking: mergedBrake,
            moveLeft: false,
            moveRight: false,
            steerValue: mergedSteer,
            fireWeapon: firePressed,
            activateShield: activateShieldPressed,
            activateElectricShield: activateElectricPressed,
            activateTurbo: activateTurboPressed,
          },
          dt,
          (type, car, meta) => {
            if (car.id !== localCarId) {
              return;
            }
            if (type === 'finish') {
              soundManager.playFinishLine();
            } else if (type === 'bump' || type === 'barrier' || type === 'hit') {
              // Collision sounds intentionally disabled (visual impact feedback only)
            } else if (type === 'boost') {
              if (isMp && typeof meta === 'string') {
                if (isGuestMp) {
                  if (!pendingTurboClaimRef.current.has(meta)) {
                    pendingTurboClaimRef.current.add(meta);
                    multiplayerBridge
                      .sendMessage({
                        type: 'turbo_claim',
                        powerUpId: meta,
                        claimantId: localCarId,
                      })
                      .catch(() => {});
                  }
                } else {
                  soundManager.playBoost(car.boostLevel || 1);
                }
              } else {
                soundManager.playBoost(typeof meta === 'number' ? meta : 1);
              }
            } else if (type === 'fuel') {
              soundManager.playFuelPickup();
            } else if (type === 'coin') {
              soundManager.playCoinPickup();
            } else if (type === 'fire') {
              soundManager.playWeaponFire(getWeaponForVehicle(car.vehicleId).soundStyle);
              if (isMp) {
                multiplayerBridge
                  .sendMessage({ type: 'weapon_fire', playerId: localCarId })
                  .catch(() => {});
              }
            } else if (type === 'obs_destroy') {
              soundManager.playObstacleDestroy();
            } else if (
              type === 'ammo' ||
              type === 'shield_pickup' ||
              type === 'electric_shield_pickup'
            ) {
              soundManager.playAmmoPickup();
            } else if (type === 'shield') {
              soundManager.playShieldActivate(false);
            } else if (type === 'electric_shield') {
              soundManager.playShieldActivate(true);
            } else if (type === 'shield_block') {
              soundManager.playShieldDeflect();
            } else if (type === 'electric_zap') {
              soundManager.playElectricZap();
            } else if (type === 'route_enter') {
              soundManager.playRouteNotice(
                meta === 'shortcut' ? 'shortcut' : meta === 'long' ? 'long' : 'balanced'
              );
            } else if (type === 'shortcut_fail') {
              soundManager.playRouteNotice('penalty');
            }
          },
          {
            isMultiplayer: isMp,
            remotePeersMap: isMp ? remotePeersMapRef.current : undefined,
            skipLocalBoostClaim: isGuestMp,
            projectilePool: projectilePoolRef.current,
            onSharedPickupClaim: isGuestMp
              ? ({ pickupId, pickupType, ownerId }) => {
                  if (
                    pickupType !== 'ammo' &&
                    pickupType !== 'shield' &&
                    pickupType !== 'electric_shield'
                  ) {
                    return;
                  }
                  if (pendingTurboClaimRef.current.has(pickupId)) return;
                  pendingTurboClaimRef.current.add(pickupId);
                  multiplayerBridge
                    .sendMessage({
                      type: 'pickup_claim',
                      pickupId,
                      pickupType,
                      claimantId: ownerId,
                    })
                    .catch(() => {});
                }
              : undefined,
            onTurboSpawned: isHostMp
              ? ({ claimedId, ownerId, replacement }) => {
                  multiplayerBridge
                    .sendMessage({
                      type: 'turbo_ack',
                      powerUpId: claimedId,
                      ownerId,
                      replacement: replacement
                        ? {
                            id: replacement.id,
                            distance: replacement.distance,
                            xNorm: replacement.xNorm,
                          }
                        : undefined,
                    })
                    .catch(() => {});
                }
              : undefined,
          }
        );

        // Broadcast P2P synchronization packets (~15 Hz / every 66ms)
        if (isMp && currentTime - lastSyncSentAtRef.current >= 66) {
          lastSyncSentAtRef.current = currentTime;
          if (isHostMp) {
            const snaps: SyncedCarSnapshot[] = nextState.cars.map((c) => ({
              id: c.id,
              d: Math.round(c.distance * 100) / 100,
              x: Math.round(c.xNorm * 1000) / 1000,
              v: Math.round(c.speed * 10) / 10,
              h: Math.round(c.headingOffset * 1000) / 1000,
              l: Math.round(c.leanAngle * 100) / 100,
              bl: c.boostLevel,
              bt: Math.round(c.boostTimer * 100) / 100,
              ft: Math.round(c.fuelBoostTimer * 100) / 100,
              fl: c.isBlinking,
              fn: c.finished,
              ftime: c.finishTime,
              rk: c.finishRank,
              disc: Boolean(c.disconnected),
              br: c.activeBranchIndex ?? null,
              sh: Math.round(c.shieldTimer * 10) / 10,
              es: Math.round(c.electricShieldTimer * 10) / 10,
              am: c.ammo,
            }));
            multiplayerBridge
              .sendMessage({
                type: 'world_snapshot',
                t: Math.round(nextState.elapsedTime * 100) / 100,
                cars: snaps,
              })
              .catch(() => {});
          } else {
            const pCar = nextState.cars.find((c) => c.id === localCarId);
            if (pCar) {
              multiplayerBridge
                .sendMessage({
                  type: 'car_state',
                  playerId: localCarId,
                  d: Math.round(pCar.distance * 100) / 100,
                  x: Math.round(pCar.xNorm * 1000) / 1000,
                  v: Math.round(pCar.speed * 10) / 10,
                  h: Math.round(pCar.headingOffset * 1000) / 1000,
                  l: Math.round(pCar.leanAngle * 100) / 100,
                  bl: pCar.boostLevel,
                  bt: Math.round(pCar.boostTimer * 100) / 100,
                  ft: Math.round(pCar.fuelBoostTimer * 100) / 100,
                  fl: pCar.isBlinking,
                  fn: pCar.finished,
                  ftime: pCar.finishTime,
                  br: pCar.activeBranchIndex ?? null,
                  sh: Math.round(pCar.shieldTimer * 10) / 10,
                  es: Math.round(pCar.electricShieldTimer * 10) / 10,
                  am: pCar.ammo,
                })
                .catch(() => {});
            }
          }
        }

        if (nextState.isAllFinished && nextState.finishSequenceTimer >= 1.8) {
          const isTeamRace = multiplayerConfig?.mpMode === 'TEAM';
          const playerRank = getLiveRank(nextState.cars, localCarId);

          if (isTeamRace && multiplayerConfig) {
            const outcome = calculateTeamRaceStandings(
              nextState.results,
              getTeamColorById(multiplayerConfig.teamAColorId),
              getTeamColorById(multiplayerConfig.teamBColorId)
            );
            setTeamOutcome(outcome);

            if (awardedSessionIdRef.current !== raceSessionIdRef.current) {
              awardedSessionIdRef.current = raceSessionIdRef.current;
              setLastPodiumReward(0);
              const updatedBalance = addCoinsToBalance(nextState.playerCoins);
              setTotalCoins(updatedBalance);
            }
            const myTeam = nextState.cars.find((c) => c.id === localCarId)?.teamId || 'A';
            soundManager.playVictoryFanfare(outcome.winningTeamId === myTeam);
          } else {
            setTeamOutcome(null);
            const modeInfo = MODE_INFO[specialMode];
            const podium = Math.round(
              getPodiumReward(playerRank, nextState.raceFormat) * modeInfo.rewardMult
            );

            // Award Track Coins + Podium Reward strictly once per Solo/FFA race session
            if (awardedSessionIdRef.current !== raceSessionIdRef.current) {
              awardedSessionIdRef.current = raceSessionIdRef.current;
              setLastPodiumReward(podium);
              const earnedCoins = Math.round(nextState.playerCoins * modeInfo.coinMult);
              const updatedBalance = addCoinsToBalance(earnedCoins + podium);
              setTotalCoins(updatedBalance);
              recordRace({
                rank: playerRank,
                overtakes: SKILL.overtakes,
                driftTurbos: SKILL.drifts,
                counted: specialMode !== 'TIME_ATTACK',
              });
              const rankUpdate = applyRaceRating({
                rank: playerRank,
                totalRacers: nextState.cars.length,
                mode: specialMode,
              });
              setLastRankUpdate(rankUpdate);
              addContractProgress('races', 1);
              if (playerRank === 1) addContractProgress('wins', 1);
              if (SKILL.overtakes > 0) addContractProgress('overtakes', SKILL.overtakes);
              if (SKILL.drifts > 0) addContractProgress('drifts', SKILL.drifts);
              if (nextState.playerCoins > 0) addContractProgress('coins', nextState.playerCoins);
              const localResult = nextState.results.find((r) => r.carId === localCarId);
              const finishT = localResult?.finishTime ?? null;
              if (finishT !== null) {
                const isNew = recordBestTime(nextState.env, finishT);
                setLastBestTime({ isNew, time: finishT });
              } else {
                setLastBestTime({ isNew: false, time: null });
              }
            }
            soundManager.playVictoryFanfare(playerRank === 1);
          }

          setIsPaused(false);
          setGameState('FINISHED');
        }
        return nextState;
      });

      animFrameRef.current = requestAnimationFrame(loop);
    };

    animFrameRef.current = requestAnimationFrame(loop);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [gameState, isPaused, controlMode, multiplayerConfig, specialMode]);

  // Configurable PC Keyboard Input System (zero conflicts when rebinding in SettingsModal)
  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      const tag = el?.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || Boolean(el?.isContentEditable);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isSettingsOpen || isEditableTarget(e.target)) return;
      if (e.repeat) return;

      if (e.code === 'F11' && platformTarget !== 'android') {
        e.preventDefault();
        const nextMode = displaySettings.displayMode === 'fullscreen' ? 'windowed' : 'fullscreen';
        handleChangeDisplay({ ...displaySettings, displayMode: nextMode });
        return;
      }

      const action = resolveKeyboardAction(e.code, keyBindings);
      if (!action) return;

      if (e.code === 'Space' && gameState === 'RACING') {
        e.preventDefault();
      }

      setActiveInputDevice('keyboard');

      switch (action) {
        case 'accelerate':
          setIsAccelerating(true);
          tryPerfectLaunch();
          break;
        case 'brake':
          setIsBraking(true);
          break;
        case 'steerLeft':
          setMoveLeft(true);
          break;
        case 'steerRight':
          setMoveRight(true);
          break;
        case 'fireWeapon':
          fireTapQueuedRef.current = true;
          setIsFiring(true);
          break;
        case 'normalShield':
          activateShieldQueuedRef.current = true;
          break;
        case 'electricShield':
          activateElectricShieldQueuedRef.current = true;
          break;
        case 'turbo':
          activateTurboQueuedRef.current = true;
          break;
        case 'pause':
          if (isInstructionsOpen) {
            setIsInstructionsOpen(false);
          } else if (gameState === 'RACING') {
            setIsPaused((prev) => {
              if (!prev) resetInputs();
              return !prev;
            });
          }
          break;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (isSettingsOpen) return;
      const action = resolveKeyboardAction(e.code, keyBindings);
      if (!action) return;

      switch (action) {
        case 'accelerate':
          setIsAccelerating(false);
          break;
        case 'brake':
          setIsBraking(false);
          break;
        case 'steerLeft':
          setMoveLeft(false);
          break;
        case 'steerRight':
          setMoveRight(false);
          break;
        case 'fireWeapon':
          setIsFiring(false);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', resetInputs);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', resetInputs);
    };
  }, [
    gameState,
    isInstructionsOpen,
    isSettingsOpen,
    controlMode,
    keyBindings,
    platformTarget,
    displaySettings,
    handleChangeDisplay,
    resetInputs,
  ]);

  const localCarId = raceState.localCarId || 'player';
  const playerCar = raceState.cars.find((c) => c.id === localCarId) || raceState.cars[0];
  const otherCars = raceState.cars.filter((c) => c.id !== localCarId);
  const playerRank = getLiveRank(raceState.cars, localCarId);
  const keyboardSteerValue = moveLeft && !moveRight ? -0.7 : moveRight && !moveLeft ? 0.7 : 0;

  const teamAColor = multiplayerConfig
    ? getTeamColorById(multiplayerConfig.teamAColorId)
    : undefined;
  const teamBColor = multiplayerConfig
    ? getTeamColorById(multiplayerConfig.teamBColorId)
    : undefined;

  const liveTeamScores = useMemo(() => {
    if (multiplayerConfig?.mpMode !== 'TEAM' || raceState.cars.length === 0) return null;
    const total = raceState.cars.length;
    const sorted = [...raceState.cars].sort((a, b) => {
      if (a.finished && !b.finished) return -1;
      if (!a.finished && b.finished) return 1;
      if (a.finished && b.finished) return (a.finishRank || 99) - (b.finishRank || 99);
      return b.distance - a.distance;
    });
    let scoreA = 0;
    let scoreB = 0;
    sorted.forEach((car, idx) => {
      const pts = Math.max(1, total - idx);
      if (car.teamId === 'B') scoreB += pts;
      else scoreA += pts;
    });
    return { scoreA, scoreB };
  }, [multiplayerConfig?.mpMode, raceState.cars]);

  const desktopBridge = getDesktopBridge();
  const showTouchControls =
    uiProfile === 'mobile' || displaySettings.showTouchControlsOnDesktop;

  return (
    <>
      <div className="hr-rotate-gate" role="status">
        <div className="hr-rotate-icon">
          <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <rect x="7" y="2" width="10" height="20" rx="2.5" />
            <path d="M11 18.5h2" />
          </svg>
        </div>
        <h2 style={{ fontSize: 22, fontWeight: 900, margin: 0 }}>لف الموبايل بالعرض</h2>
        <p style={{ margin: 0, color: '#93a4b8', fontSize: 14, lineHeight: 1.7 }}>
          سباق الأبطال بيشتغل بالعرض بس.
          <br />
          لف الجهاز أفقياً وهيفتح على طول.
        </p>
      </div>
    <main className="hr-stage-169 relative overflow-hidden bg-[#05080d] flex flex-col items-center justify-center font-arabic">
      {gameState === 'MENU' && menuPage === 'garage' && (
        <GarageScreen
          vehicleId={
            unlockedVehicles.includes(selectedVehicleId)
              ? selectedVehicleId
              : DEFAULT_STARTER_VEHICLE_ID
          }
          onBack={() => {
            soundManager.playClick();
            setMenuPage('menu');
          }}
          onCoinsChanged={setTotalCoins}
        />
      )}
      {gameState === 'MENU' && menuPage === 'records' && (
        <Records
          onBack={() => {
            soundManager.playClick();
            setMenuPage('menu');
          }}
          onCoinsChanged={setTotalCoins}
        />
      )}
      {gameState === 'MENU' && menuPage === 'menu' && (
        <MainMenu
          totalCoins={totalCoins}
          playerName={playerName}
          onChangePlayerName={handleChangePlayerName}
          unlockedVehicles={unlockedVehicles}
          selectedVehicleId={
            unlockedVehicles.includes(selectedVehicleId)
              ? selectedVehicleId
              : DEFAULT_STARTER_VEHICLE_ID
          }
          platformTarget={platformTarget}
          uiProfile={uiProfile}
          connectedGamepadName={connectedGamepadName}
          keyBindings={keyBindings}
          onStartGame={() => {
            soundManager.unlock();
            soundManager.playClick();
            setGameState('MODE_SELECTION');
          }}
          onOpenInstructions={() => {
            soundManager.unlock();
            soundManager.playClick();
            setIsInstructionsOpen(true);
          }}
          onOpenGarage={() => {
            soundManager.playClick();
            setMenuPage('garage');
          }}
          onOpenRecords={() => {
            soundManager.playClick();
            setMenuPage('records');
          }}
          specialMode={specialMode}
          onSelectSpecialMode={handleSelectSpecialMode}
          onOpenSettings={() => {
            soundManager.unlock();
            soundManager.playClick();
            setIsSettingsOpen(true);
          }}
          onQuitDesktop={
            desktopBridge
              ? () => {
                  soundManager.playClick();
                  desktopBridge.quitApp().catch(() => {});
                }
              : undefined
          }
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
        />
      )}

      {gameState === 'MODE_SELECTION' && (
        <ModeSelectionScreen
          controlMode={controlMode}
          raceFormat={raceFormat}
          uiProfile={uiProfile}
          onSelectControlMode={(mode) => {
            soundManager.playClick();
            setControlMode(mode);
          }}
          onSelectRaceFormat={(format) => {
            soundManager.playClick();
            setRaceFormat(format);
          }}
          onContinue={() => {
            soundManager.playClick();
            setGameState('CAR_SELECTION');
          }}
          onStartMultiplayer={(chosenMpMode) => {
            soundManager.playClick();
            setMpMode(chosenMpMode);
            setMultiplayerNotice(null);
            setGameState('MULTIPLAYER');
          }}
          onBack={() => {
            soundManager.playClick();
            setGameState('MENU');
          }}
        />
      )}

      {gameState === 'MULTIPLAYER' && (
        <MultiplayerScreen
          initialVehicleId={
            unlockedVehicles.includes(selectedVehicleId)
              ? selectedVehicleId
              : DEFAULT_STARTER_VEHICLE_ID
          }
          unlockedVehicles={unlockedVehicles}
          initialEnv={selectedEnv}
          initialMpMode={mpMode}
          playerId={playerProfile.playerId}
          playerName={playerName}
          onChangePlayerName={handleChangePlayerName}
          onStartSyncedRace={startSyncedMultiplayerRace}
          onBack={() => {
            soundManager.playClick();
            setMultiplayerNotice(null);
            setGameState('MODE_SELECTION');
          }}
          connectionNotice={multiplayerNotice}
        />
      )}

      {gameState === 'CAR_SELECTION' && (
        <CarSelectionScreen
          selectedVehicleId={selectedVehicleId}
          unlockedVehicles={unlockedVehicles}
          totalCoins={totalCoins}
          uiProfile={uiProfile}
          onSelect={(id) => {
            soundManager.playClick();
            setSelectedVehicleId(id);
          }}
          onUnlockVehicle={handleUnlockVehicle}
          onConfirmAndStart={(id) => {
            if (!unlockedVehicles.includes(id)) return;
            soundManager.playClick();
            setSelectedVehicleId(id);
            setGameState('ENV_SELECTION');
          }}
          onBack={() => {
            soundManager.playClick();
            setSelectedVehicleId((prev) =>
              unlockedVehicles.includes(prev) ? prev : DEFAULT_STARTER_VEHICLE_ID
            );
            setGameState('MODE_SELECTION');
          }}
        />
      )}

      {gameState === 'ENV_SELECTION' && (
        <EnvSelectionScreen
          onSelect={(env) => {
            setSelectedEnv(env);
            startNewRace(env);
          }}
          onBack={() => {
            soundManager.playClick();
            setGameState('CAR_SELECTION');
          }}
        />
      )}

      {(gameState === 'COUNTDOWN' || gameState === 'RACING' || gameState === 'FINISHED') &&
        playerCar && (
          <div className="relative w-full h-full">
            <GameCanvas
              cars={raceState.cars}
              scenery={sceneryRef.current}
              obstacles={raceState.obstacles}
              hazards={raceState.hazards}
              powerups={raceState.powerups}
              coins={raceState.coins}
              projectiles={raceState.projectiles}
              branchZones={raceState.branchZones}
              coinPopups={raceState.coinPopups}
              impactEffects={raceState.impactEffects}
              env={raceState.env}
              cameraMode={cameraMode}
              controlMode={controlMode}
              graphicsSettings={graphicsSettings}
              localCarId={localCarId}
              isMultiplayer={Boolean(multiplayerConfig)}
              showPlayerNames={showPlayerNames}
              trackDistance={raceState.trackDistance}
              elapsedTime={raceState.elapsedTime}
              screenShake={raceState.screenShake}
              isAccelerating={isAccelerating || gamepadAccelRef.current}
              isBraking={isBraking || gamepadBrakeRef.current}
              isAllFinished={raceState.isAllFinished}
            />
            <HUD
              playerCar={playerCar}
              otherCars={otherCars}
              playerRank={playerRank}
              totalRacers={raceState.cars.length}
              playerCoins={raceState.playerCoins}
              mode={specialMode}
              raceTime={raceState.elapsedTime}
              coinStreak={raceState.coinStreak || 0}
              bestTime={raceState.bestTimeAtStart ?? null}
              trackDistance={raceState.trackDistance}
              multiplayerMode={multiplayerConfig?.mpMode}
              teamAColor={teamAColor}
              teamBColor={teamBColor}
              liveTeamScores={liveTeamScores}
              routeBanner={raceState.routeBanner}
              skillBoostTimer={SKILL.boostTimer}
              skillEvent={SKILL.lastEvent}
              countdownRemaining={raceState.countdownRemaining}
              countdownLabel={raceState.countdownLabel}
              controlMode={controlMode}
              uiProfile={uiProfile}
              showTouchControls={showTouchControls}
              keyBindings={keyBindings}
              activeInputDevice={activeInputDevice}
              showPlayerNames={showPlayerNames}
              isPaused={isPaused}
              isMultiplayer={Boolean(multiplayerConfig)}
              onTogglePlayerNames={handleTogglePlayerNames}
              isMuted={isMuted}
              onToggleMute={handleToggleMute}
              onOpenPause={() => {
                soundManager.playClick();
                resetInputs();
                setIsPaused(true);
              }}
              onResumePause={() => {
                soundManager.playClick();
                lastTimeRef.current = performance.now();
                setIsPaused(false);
              }}
              onOpenSettings={() => {
                soundManager.playClick();
                setIsSettingsOpen(true);
              }}
              onExitToMenu={() => {
                soundManager.playClick();
                if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
                if (multiplayerConfig) {
                  multiplayerBridge.disconnect();
                  setMultiplayerConfig(null);
                }
                setIsPaused(false);
                resetInputs();
                setGameState('MENU');
              }}
            />
            {showTouchControls && (
              <Controls
                controlMode={controlMode}
                vehicleId={playerCar.vehicleId}
                raceSessionId={raceSessionIdRef.current}
                currentSpeed={playerCar.speed}
                maxBoostedSpeed={Math.max(getEffectiveMaxSpeed(playerCar), playerCar.maxSpeed * 1.42)}
                isBoosting={playerCar.boostTimer > 0}
                boostLevel={playerCar.boostLevel}
                ammo={playerCar.ammo}
                maxAmmo={playerCar.maxAmmo}
                weaponLabel={getWeaponForVehicle(playerCar.vehicleId).arabicName}
                shieldCharges={playerCar.shieldCharges}
                shieldTimer={playerCar.shieldTimer}
                electricShieldCharges={playerCar.electricShieldCharges}
                electricShieldTimer={playerCar.electricShieldTimer}
                isFiring={isFiring}
                onAccelerateStart={() => {
                  setActiveInputDevice('touch');
                  setIsAccelerating(true);
                  tryPerfectLaunch();
                }}
                onAccelerateEnd={() => setIsAccelerating(false)}
                onBrakeStart={() => {
                  setActiveInputDevice('touch');
                  setIsBraking(true);
                }}
                onBrakeEnd={() => setIsBraking(false)}
                onSteerChange={(val) => {
                  setActiveInputDevice('touch');
                  setSteerValue(val);
                }}
                onFireStart={() => {
                  setActiveInputDevice('touch');
                  fireTapQueuedRef.current = true;
                  setIsFiring(true);
                }}
                onFireEnd={() => setIsFiring(false)}
                onActivateShield={() => {
                  setActiveInputDevice('touch');
                  activateShieldQueuedRef.current = true;
                }}
                onActivateElectricShield={() => {
                  setActiveInputDevice('touch');
                  activateElectricShieldQueuedRef.current = true;
                }}
                keyboardSteerValue={keyboardSteerValue}
                isAccelerating={isAccelerating}
                isBraking={isBraking}
                disabled={gameState !== 'RACING' || isPaused}
              />
            )}
          </div>
        )}

      {gameState === 'FINISHED' && (
        <ResultsScreenScreen
          results={teamOutcome ? teamOutcome.scoredResults : raceState.results}
          totalRaceTime={raceState.elapsedTime}
          trackCoins={raceState.playerCoins}
          podiumReward={lastPodiumReward}
          totalCoins={totalCoins}
          raceFormat={raceState.raceFormat}
          isMultiplayer={Boolean(multiplayerConfig)}
          teamOutcome={teamOutcome}
          teamAColor={teamAColor}
          teamBColor={teamBColor}
          mode={specialMode}
          bestTimeInfo={lastBestTime}
          rankUpdate={lastRankUpdate}
          onPlayAgain={() => {
            if (multiplayerConfig) {
              soundManager.playClick();
              multiplayerBridge.disconnect();
              setMultiplayerConfig(null);
              setTeamOutcome(null);
              setGameState('MULTIPLAYER');
            } else {
              startNewRace();
            }
          }}
          onMainMenu={() => {
            soundManager.playClick();
            if (multiplayerConfig) {
              multiplayerBridge.disconnect();
              setMultiplayerConfig(null);
            }
            setTeamOutcome(null);
            setGameState('MENU');
          }}
        />
      )}

      <InstructionsModal
        isOpen={isInstructionsOpen}
        uiProfile={uiProfile}
        keyBindings={keyBindings}
        onClose={() => {
          soundManager.playClick();
          setIsInstructionsOpen(false);
        }}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        platformTarget={platformTarget}
        uiProfile={uiProfile}
        graphicsSettings={graphicsSettings}
        displaySettings={displaySettings}
        keyBindings={keyBindings}
        isMuted={isMuted}
        connectedGamepadName={connectedGamepadName}
        onChangeGraphics={handleChangeGraphics}
        onChangeDisplay={handleChangeDisplay}
        onChangeKeyBindings={handleChangeKeyBindings}
        onToggleMute={handleToggleMute}
        onClose={() => setIsSettingsOpen(false)}
      />
    </main>
    </>
  );
}

