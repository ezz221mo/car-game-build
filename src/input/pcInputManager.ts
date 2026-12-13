/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ControlAction, KeyBindings } from '../utils/settingsStorage';

export type ActiveInputDevice = 'keyboard' | 'gamepad' | 'touch';

export interface PolledGamepadState {
  connected: boolean;
  gamepadName: string;
  steerValue: number; // -1..+1
  isAccelerating: boolean;
  isBraking: boolean;
  fireHeld: boolean;
  fireEdge: boolean;
  normalShieldEdge: boolean;
  electricShieldEdge: boolean;
  turboEdge: boolean;
  pauseEdge: boolean;
}

const STICK_DEADZONE = 0.14;

export function applyAnalogDeadzoneAndCurve(rawAxis: number, deadzone: number = STICK_DEADZONE): number {
  const clamped = Math.max(-1, Math.min(1, rawAxis));
  const abs = Math.abs(clamped);
  if (abs <= deadzone) return 0;
  const normalized = (abs - deadzone) / (1 - deadzone);
  // Smooth progressive steering response: fine center tracking + crisp turn-in
  const curved = 0.45 * normalized + 0.55 * Math.pow(normalized, 1.35);
  return Math.sign(clamped) * Math.max(0, Math.min(1, curved));
}

export interface RawGamepadSnapshot {
  id: string;
  axes: readonly number[];
  buttons: ReadonlyArray<{ pressed: boolean; value: number }>;
}

/**
 * Pure stateless mapping helper so gamepad behavior is deterministically testable in Node and browser.
 */
export function mapGamepadSnapshot(
  gp: RawGamepadSnapshot | null | undefined,
  prevButtons: Record<number, boolean>
): { state: PolledGamepadState; nextButtons: Record<number, boolean> } {
  if (!gp) {
    return {
      state: {
        connected: false,
        gamepadName: '',
        steerValue: 0,
        isAccelerating: false,
        isBraking: false,
        fireHeld: false,
        fireEdge: false,
        normalShieldEdge: false,
        electricShieldEdge: false,
        turboEdge: false,
        pauseEdge: false,
      },
      nextButtons: {},
    };
  }

  const axisX = gp.axes[0] ?? 0;
  let steerValue = applyAnalogDeadzoneAndCurve(axisX);
  const dpadLeft = Boolean(gp.buttons[14]?.pressed);
  const dpadRight = Boolean(gp.buttons[15]?.pressed);
  if (steerValue === 0) {
    if (dpadLeft && !dpadRight) steerValue = -0.78;
    else if (dpadRight && !dpadLeft) steerValue = 0.78;
  }

  const rtValue = gp.buttons[7]?.value ?? 0;
  const ltValue = gp.buttons[6]?.value ?? 0;
  const isAccelerating = rtValue > 0.18 || Boolean(gp.buttons[7]?.pressed) || Boolean(gp.buttons[12]?.pressed);
  const isBraking = ltValue > 0.18 || Boolean(gp.buttons[6]?.pressed) || Boolean(gp.buttons[13]?.pressed);

  const btnFire = Boolean(gp.buttons[0]?.pressed || gp.buttons[2]?.pressed); // A or X
  const btnNormalShield = Boolean(gp.buttons[4]?.pressed); // LB
  const btnElectricShield = Boolean(gp.buttons[5]?.pressed); // RB
  const btnTurbo = Boolean(gp.buttons[3]?.pressed || gp.buttons[1]?.pressed); // Y or B
  const btnPause = Boolean(gp.buttons[9]?.pressed); // Start / Menu

  const nextButtons: Record<number, boolean> = {
    0: btnFire,
    3: btnTurbo,
    4: btnNormalShield,
    5: btnElectricShield,
    9: btnPause,
  };

  return {
    state: {
      connected: true,
      gamepadName: gp.id || 'Controller',
      steerValue,
      isAccelerating,
      isBraking,
      fireHeld: btnFire,
      fireEdge: btnFire && !prevButtons[0],
      normalShieldEdge: btnNormalShield && !prevButtons[4],
      electricShieldEdge: btnElectricShield && !prevButtons[5],
      turboEdge: btnTurbo && !prevButtons[3],
      pauseEdge: btnPause && !prevButtons[9],
    },
    nextButtons,
  };
}

/**
 * Resolves whether a KeyboardEvent code matches a configured ControlAction,
 * plus optional Arrow-key fallback when Arrow keys aren't rebound elsewhere.
 */
export function resolveKeyboardAction(
  code: string,
  bindings: KeyBindings
): ControlAction | null {
  const actions = Object.keys(bindings) as ControlAction[];
  for (const action of actions) {
    if (bindings[action] === code) {
      return action;
    }
  }

  // Secondary ergonomic Arrow key support on desktop unless explicitly assigned to another action
  const assignedCodes = new Set(Object.values(bindings));
  if (!assignedCodes.has(code)) {
    if (code === 'ArrowUp') return 'accelerate';
    if (code === 'ArrowDown') return 'brake';
    if (code === 'ArrowLeft') return 'steerLeft';
    if (code === 'ArrowRight') return 'steerRight';
  }
  return null;
}

export function pollBrowserGamepad(
  prevButtonsRef: { current: Record<number, boolean> }
): PolledGamepadState {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
    return mapGamepadSnapshot(null, prevButtonsRef.current).state;
  }
  const pads = navigator.getGamepads();
  let activePad: Gamepad | null = null;
  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i];
    if (pad && pad.connected) {
      activePad = pad;
      break;
    }
  }
  const { state, nextButtons } = mapGamepadSnapshot(activePad, prevButtonsRef.current);
  prevButtonsRef.current = nextButtons;
  return state;
}
