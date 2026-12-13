/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Heroes Race design system: neon-night palette (teal / coral), Changa + Tajawal + Rajdhani type, diagonal-corner shapes (Landscape-First Responsive UI).
 * Uses height- and width-aware clamp() sizing so 568x320 phones and 1366x1024 tablets
 * share crisp visual density without clipping or oversized controls.
 */
export const DESIGN_TOKENS = {
  spacing: {
    xs: 'p-1.5',
    sm: 'p-2',
    md: 'p-[clamp(8px,1.5dvh,16px)]',
    lg: 'p-[clamp(10px,2dvh,22px)]',
    section: 'gap-[clamp(8px,1.6dvh,18px)]',
    stackSm: 'gap-[clamp(4px,1dvh,10px)]',
    stackMd: 'gap-[clamp(6px,1.4dvh,14px)]',
    stackLg: 'gap-[clamp(10px,2dvh,20px)]',
  },
  screen: {
    shell:
      'relative w-full h-[100dvh] overflow-y-auto scroll-pan-y flex flex-col font-arabic select-none moto-carbon-bg pt-safe pb-safe px-safe px-[var(--ui-pad-x)] py-[var(--ui-pad-y)]',
    overlay:
      'fixed inset-0 z-40 bg-[#05070b]/90 backdrop-blur-lg flex items-center justify-center p-[var(--ui-pad-x)] pt-safe pb-safe scroll-pan-y font-arabic select-none',
  },
  cards: {
    surface: 'moto-surface border border-white/10 rounded-[var(--ui-radius-card)]',
    selected:
      'bg-gradient-to-b from-[#16212e] to-[#0d141d] border border-[#22d3ee] shadow-[0_0_0_1px_rgba(34,211,238,0.35),0_12px_30px_rgba(0,0,0,0.5)]',
    interactive: 'moto-card-interactive border border-white/10',
  },
  buttons: {
    primary:
      'min-h-[var(--ui-btn-h)] px-4 py-1.5 rounded-xl bg-gradient-to-b from-[#22d3ee] to-[#0891b2] text-[#04121a] font-black border border-[#67e8f9]/70 moto-action flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed',
    heroPlay:
      'min-h-[var(--ui-hero-btn-h)] px-6 py-2 rounded-xl bg-gradient-to-r from-[#22d3ee] to-[#0ea5e9] text-[#04121a] font-display font-black border border-[#67e8f9]/60 shadow-[0_10px_34px_rgba(34,211,238,0.35)] moto-action flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer',
    secondary:
      'min-h-[var(--ui-btn-h)] px-4 py-1.5 rounded-xl bg-[#182231]/95 text-slate-100 font-bold border border-white/12 hover:border-[#22d3ee]/55 moto-action flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer',
    back:
      'min-h-[44px] px-3.5 py-1.5 rounded-xl bg-[#141d28]/95 border border-white/12 text-slate-200 hover:border-[#22d3ee]/55 text-[clamp(0.75rem,2.1dvh,0.875rem)] font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors',
    icon48:
      'min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl bg-[#141d28]/95 border border-white/12 flex items-center justify-center text-slate-200 hover:border-[#22d3ee]/55 active:scale-95 transition-all cursor-pointer',
  },
  typography: {
    title: 'text-[var(--ui-title-size)] font-black text-white leading-[1.3]',
    subtitle: 'text-[var(--ui-subtitle-size)] text-slate-300 leading-relaxed',
    badgeTelemetry: 'font-racing text-[clamp(0.65rem,1.9dvh,0.75rem)] tracking-wider uppercase',
  },
} as const;

