/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PlatformTarget } from '../platform/platformConfig';

export interface PlatformAdAdapter {
  readonly enabled: boolean;
  notifyGameplayStart: () => void;
  notifyGameplayStop: () => void;
  showMidgameBreak: () => Promise<void>;
  showRewardedBonus: () => Promise<boolean>;
}

/**
 * Clean monetization boundary for future Web portals (CrazyGames / GameDistribution / itch.io).
 * Zero external scripts or ads are loaded on Windows PC or Android editions.
 */
export function createPlatformAdAdapter(_platform: PlatformTarget): PlatformAdAdapter {
  return {
    enabled: false,
    notifyGameplayStart: () => {},
    notifyGameplayStop: () => {},
    showMidgameBreak: async () => {},
    showRewardedBonus: async () => false,
  };
}
