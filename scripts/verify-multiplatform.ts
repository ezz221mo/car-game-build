/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import {
  TRACK_TOTAL_DISTANCE,
  createInitialCars,
  createSeededRng,
  generateCoins,
  generateHazards,
  generateObstacles,
  generatePowerUps,
  updateRacePhysics,
  getPodiumReward,
  RaceState,
} from '../src/game/raceEngine';
import { generateBranchZones } from '../src/game/track';
import { VEHICLES } from '../src/game/vehicles';
import { getUnlockedVehicles } from '../src/utils/storage';
import {
  DEFAULT_KEY_BINDINGS,
  GRAPHICS_PRESETS,
  applyGraphicsPreset,
  ensureUniqueBindings,
  findBindingConflict,
  getDefaultGraphicsForPlatform,
  rebindActionKey,
} from '../src/utils/settingsStorage';
import {
  applyAnalogDeadzoneAndCurve,
  mapGamepadSnapshot,
  resolveKeyboardAction,
} from '../src/input/pcInputManager';
import { createPlatformAdAdapter } from '../src/services/platformAds';
import { createQrInvite, validateQrInvite } from '../src/services/multiplayerBridge';

function runTests() {
  console.log('=== Heroes Race Multiplatform Verification ===');

  // 1. Vehicles & 25 km Track Regression
  assert.equal(TRACK_TOTAL_DISTANCE, 25000, 'Track distance must remain 25 km (25000m)');
  assert.equal(VEHICLES.length, 12, 'Must preserve all 12 vehicles');
  assert.equal(getUnlockedVehicles().length, 12, 'All 12 vehicles must remain unlocked');

  const seed = 424242;
  const rng = createSeededRng(seed);
  const branchZones = generateBranchZones(seed);
  assert.equal(branchZones.length, 3, 'Must generate 3 branching zones across 25 km');

  const obstacles = generateObstacles(TRACK_TOTAL_DISTANCE, 'FOREST', 420, rng, { branchZones });
  const hazards = generateHazards(TRACK_TOTAL_DISTANCE, 'FOREST', branchZones, rng);
  const powerups = generatePowerUps(TRACK_TOTAL_DISTANCE, obstacles, rng, branchZones);
  const coins = generateCoins(TRACK_TOTAL_DISTANCE, obstacles, powerups, rng, branchZones);
  assert.ok(obstacles.length > 0 && hazards.length > 0 && powerups.length > 0 && coins.length > 0);

  // Verify barrier-free fork entry & merge exit transitions, and branch-scoped interior obstacles
  for (const bz of branchZones) {
    const entryOrMergeObstacle = obstacles.some(
      (obs) =>
        (obs.distance >= bz.splitStartDist && obs.distance <= bz.commitDist + 40) ||
        (obs.distance >= bz.mergeStartDist - 40 && obs.distance <= bz.mergeEndDist)
    );
    assert.equal(entryOrMergeObstacle, false, `Fork/merge transitions must stay clear in zone ${bz.id}`);

    const unbranchedInsideZone = obstacles.some(
      (obs) =>
        obs.distance >= bz.splitStartDist &&
        obs.distance <= bz.mergeEndDist &&
        (obs.branchIndex === null || obs.branchIndex === undefined)
    );
    assert.equal(unbranchedInsideZone, false, `Interior obstacles in zone ${bz.id} must be branch-scoped`);
  }

  // 2. Manual Turbo Overdrive & 25 km Race Physics Loop
  let state: RaceState = {
    cars: createInitialCars('blaze_f1', 'FULL_RACE', { playerDisplayName: 'Tester', showPlayerNames: true }),
    obstacles,
    hazards,
    powerups,
    coins,
    projectiles: [],
    branchZones,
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
  };

  // Trigger manual turbo overdrive
  state = updateRacePhysics(
    state,
    {
      isAccelerating: true,
      isBraking: false,
      moveLeft: false,
      moveRight: false,
      steerValue: 0,
      activateTurbo: true,
    },
    0.05
  );
  let player = state.cars.find((c) => c.id === 'player')!;
  assert.ok(player.boostTimer > 0, 'Manual Turbo Overdrive must activate boostTimer');
  assert.ok((player.manualTurboCooldown ?? 0) > 8, 'Manual Turbo Overdrive must set cooldown (~10s)');

  // Verify re-trigger during cooldown does NOT reset boostTimer upward
  const timerAfterFirst = player.boostTimer;
  state = updateRacePhysics(
    state,
    {
      isAccelerating: true,
      isBraking: false,
      moveLeft: false,
      moveRight: false,
      steerValue: 0,
      activateTurbo: true,
    },
    0.05
  );
  player = state.cars.find((c) => c.id === 'player')!;
  assert.ok(player.boostTimer <= timerAfterFirst, 'Turbo Overdrive must respect cooldown');

  // Simulate crossing the 25 km finish line
  player.distance = TRACK_TOTAL_DISTANCE - 2;
  player.speed = 320;
  state = updateRacePhysics(
    state,
    {
      isAccelerating: true,
      isBraking: false,
      moveLeft: false,
      moveRight: false,
      steerValue: 0,
    },
    0.25
  );
  player = state.cars.find((c) => c.id === 'player')!;
  assert.equal(player.finished, true, 'Player crossing 25000m must finish the race');
  assert.ok(getPodiumReward(1, 'FULL_RACE') > 0, 'Podium reward calculation remains intact');

  // 3. PC Keybindings & Conflict Resolution
  assert.equal(DEFAULT_KEY_BINDINGS.steerLeft, 'KeyA');
  assert.equal(DEFAULT_KEY_BINDINGS.steerRight, 'KeyD');
  assert.equal(DEFAULT_KEY_BINDINGS.accelerate, 'KeyW');
  assert.equal(DEFAULT_KEY_BINDINGS.brake, 'KeyS');
  assert.equal(DEFAULT_KEY_BINDINGS.fireWeapon, 'Space');
  assert.equal(DEFAULT_KEY_BINDINGS.normalShield, 'KeyQ');
  assert.equal(DEFAULT_KEY_BINDINGS.electricShield, 'KeyE');
  assert.equal(DEFAULT_KEY_BINDINGS.turbo, 'ShiftLeft');
  assert.equal(DEFAULT_KEY_BINDINGS.pause, 'Escape');

  assert.equal(resolveKeyboardAction('ArrowUp', DEFAULT_KEY_BINDINGS), 'accelerate');
  assert.equal(resolveKeyboardAction('Space', DEFAULT_KEY_BINDINGS), 'fireWeapon');
  assert.equal(resolveKeyboardAction('ShiftLeft', DEFAULT_KEY_BINDINGS), 'turbo');

  const conflict = findBindingConflict(DEFAULT_KEY_BINDINGS, 'fireWeapon', 'KeyW');
  assert.equal(conflict, 'accelerate', 'Must detect duplicate binding conflict against accelerate');

  const { bindings: swapped } = rebindActionKey(DEFAULT_KEY_BINDINGS, 'fireWeapon', 'KeyW', true);
  assert.equal(swapped.fireWeapon, 'KeyW');
  assert.equal(swapped.accelerate, 'Space');
  assert.deepEqual(ensureUniqueBindings(swapped), swapped);

  // Rebinding ArrowUp to turbo should override default ArrowUp fallback cleanly
  const { bindings: arrowBound } = rebindActionKey(DEFAULT_KEY_BINDINGS, 'turbo', 'ArrowUp', false);
  assert.equal(resolveKeyboardAction('ArrowUp', arrowBound), 'turbo');

  // 4. Web Gamepad Analog & Edge Mapping
  assert.equal(applyAnalogDeadzoneAndCurve(0.08), 0, 'Stick inside deadzone must be zero');
  assert.ok(applyAnalogDeadzoneAndCurve(-0.85) < -0.5, 'Negative stick must steer left cleanly');

  const makeButtons = (pressedIndices: number[], triggerValues: Record<number, number> = {}) =>
    Array.from({ length: 16 }, (_, i) => ({
      pressed: pressedIndices.includes(i),
      value: triggerValues[i] ?? (pressedIndices.includes(i) ? 1 : 0),
    }));

  const frame1 = mapGamepadSnapshot(
    {
      id: 'Xbox Wireless Controller',
      axes: [0.65, 0, 0, 0],
      buttons: makeButtons([0, 3, 4], { 7: 0.9 }), // Fire(A), Turbo(Y), LB, RT=0.9
    },
    {}
  );
  assert.equal(frame1.state.connected, true);
  assert.ok(frame1.state.steerValue > 0.35);
  assert.equal(frame1.state.isAccelerating, true);
  assert.equal(frame1.state.fireEdge, true);
  assert.equal(frame1.state.turboEdge, true);
  assert.equal(frame1.state.normalShieldEdge, true);

  // Frame 2 holding same buttons -> no duplicate edge triggers
  const frame2 = mapGamepadSnapshot(
    {
      id: 'Xbox Wireless Controller',
      axes: [0.65, 0, 0, 0],
      buttons: makeButtons([0, 3, 4], { 7: 0.9 }),
    },
    frame1.nextButtons
  );
  assert.equal(frame2.state.fireHeld, true);
  assert.equal(frame2.state.fireEdge, false, 'Held button must not re-fire edge trigger');
  assert.equal(frame2.state.turboEdge, false);
  assert.equal(frame2.state.normalShieldEdge, false);

  // 5. Graphics Presets & Platform Defaults
  assert.equal(getDefaultGraphicsForPlatform('windows').preset, 'high');
  assert.equal(getDefaultGraphicsForPlatform('android').preset, 'medium');
  for (const id of ['low', 'medium', 'high', 'ultra'] as const) {
    const g = applyGraphicsPreset(id);
    assert.equal(g.resolutionScale, GRAPHICS_PRESETS[id].resolutionScale);
  }

  // 6. QR Validation & Ad Adapter Sanity
  const invite = createQrInvite('HostPC', 'FFA');
  const validated = validateQrInvite(JSON.stringify(invite));
  assert.equal(validated.valid, true);

  const webAds = createPlatformAdAdapter('web');
  assert.equal(webAds.enabled, false);
  assert.equal(createPlatformAdAdapter('windows').enabled, false);

  console.log('ALL MULTIPLATFORM VERIFICATION CHECKS PASSED!');
}

runTests();
