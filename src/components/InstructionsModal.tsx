/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  ArrowLeft,
  ArrowUp,
  ArrowRight,
  Flag,
  Eye,
  CornerUpRight,
  Trophy,
  Users,
  Crosshair,
  Shield,
  GitBranch,
  Keyboard,
} from 'lucide-react';
import { DESIGN_TOKENS } from '../ui/designTokens';
import { UiProfile } from '../platform/platformConfig';
import { DEFAULT_KEY_BINDINGS, KeyBindings, formatKeyCodeLabel } from '../utils/settingsStorage';

interface InstructionsModalProps {
  isOpen: boolean;
  uiProfile?: UiProfile;
  keyBindings?: KeyBindings;
  onClose: () => void;
}

export const InstructionsModal: React.FC<InstructionsModalProps> = ({
  isOpen,
  uiProfile = 'mobile',
  keyBindings = DEFAULT_KEY_BINDINGS,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className={DESIGN_TOKENS.screen.overlay}>
      <div className="w-full max-w-5xl max-h-[92dvh] scroll-pan-y moto-surface toon-modal border border-white/15 rounded-3xl p-[clamp(10px,2dvh,20px)] text-right relative flex flex-col gap-[clamp(8px,1.5dvh,12px)] my-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#ffd23f]/15 border border-[#ffd23f]/40 flex items-center justify-center shrink-0">
              <Flag className="w-5 h-5 text-[#ffd23f]" />
            </div>
            <div>
              <h3 className="text-[clamp(1rem,3.4dvh,1.45rem)] font-black text-white leading-[1.3]">
                طريقة اللعب وقواعد الحلبة
              </h3>
              <span className="compact-hide-sub text-[11px] text-slate-400">
                سباق أفقي · مضمار ٢٥ كم · منظور السائق · تفرعات وأسلحة · فردي وجماعي
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            className={`${DESIGN_TOKENS.buttons.primary} text-xs sm:text-sm px-4`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>العودة</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[clamp(0.66rem,1.9dvh,0.78rem)] leading-relaxed text-slate-200">
          <div className="bg-[#2a1062]/85 p-2.5 rounded-2xl border border-white/10 space-y-1">
            <p className="font-bold text-emerald-400 flex items-center gap-1.5">
              <CornerUpRight className="w-4 h-4 shrink-0" />
              <span>مضمار ٢٥ كم والمنعطفات</span>
            </p>
            <p>• حلبة بطول <strong>٢٥ كم</strong> وتقلبات بيئية وعوائق ومخاطر ديناميكية (أشواك ٣ ثوانٍ، ليزر، حواجز متحركة).</p>
            <p>• وجّه سيارتك فعلياً داخل المنعطفات لتفادي الحواجز الجانبية.</p>
          </div>

          <div className="bg-[#2a1062]/85 p-2.5 rounded-2xl border border-white/10 space-y-1">
            <p className="font-bold text-amber-400 flex items-center gap-1.5">
              <Crosshair className="w-4 h-4 shrink-0" />
              <span>الأسلحة والذخيرة (٤–١٢)</span>
            </p>
            <p>• لكل سيارة سلاحها الخاص لتدمير العوائق وإبطاء الخصوم مؤقتاً.</p>
            <p>• اجمع <strong>حاوية الذخيرة</strong> الخضراء العشوائية لإعادة تعبئة سلاحك بالكامل.</p>
          </div>

          <div className="bg-[#2a1062]/85 p-2.5 rounded-2xl border border-white/10 space-y-1">
            <p className="font-bold text-cyan-400 flex items-center gap-1.5">
              <Shield className="w-4 h-4 shrink-0" />
              <span>الدروع الواقية والكهربائية</span>
            </p>
            <p>• <strong>الدرع الواقي (٦ث)</strong> يصد كل هجمات الأسلحة، و<strong>الكهربائي (٥ث)</strong> يصعق الخصوم القريبين.</p>
            <p>• الدرع الكهربائي يحطم العوائق القابلة للتدمير بأمان عند الاصطدام.</p>
          </div>

          <div className="bg-[#2a1062]/85 p-2.5 rounded-2xl border border-white/10 space-y-1">
            <p className="font-bold text-purple-300 flex items-center gap-1.5">
              <GitBranch className="w-4 h-4 shrink-0" />
              <span>التفرعات الثلاثية المخفية</span>
            </p>
            <p>• ٣ مسارات عشوائية بدون لوحات مسبقة: <strong>اختصار</strong> (مخاطر عالية وإرجاع عند الفشل)، <strong>متوازن</strong>، <strong>طويل</strong> (مكافآت أكثر).</p>
          </div>

          <div className="bg-[#2a1062]/85 p-2.5 rounded-2xl border border-white/10 space-y-1">
            <p className="font-bold text-[#ffd23f] flex items-center gap-1.5">
              <Trophy className="w-4 h-4 shrink-0" />
              <span>العملات، التيربو، والوقود</span>
            </p>
            <p>• اجمع العملات ومكافآت المراكز، والوقود ⛽ والتيربو ⚡، أو استخدم دفعة Overdrive اليدوية.</p>
          </div>

          <div className="bg-[#2a1062]/85 p-2.5 rounded-2xl border border-white/10 space-y-1">
            <p className="font-bold text-sky-400 flex items-center gap-1.5">
              <Users className="w-4 h-4 shrink-0" />
              <span>الجماعي (١٢) وسباق الفرق</span>
            </p>
            <p>• على أجهزة أندرويد: أنشئ غرفة QR بدون إنترنت حتى <strong>١٢ لاعباً حقيقياً</strong> بنظام الحر أو الفرق.</p>
          </div>
        </div>

        {uiProfile === 'pc' && (
          <div className="bg-[#1b0b44]/90 border border-sky-400/35 rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 text-sky-300 font-black">
              <Keyboard className="w-4 h-4" />
              <span>اختصارات الكمبيوتر ويد التحكم:</span>
            </div>
            <div dir="ltr" className="flex flex-wrap items-center gap-1.5 font-telemetry text-slate-200">
              <span className="px-2 py-0.5 rounded bg-[#34177a] border border-white/10">
                {formatKeyCodeLabel(keyBindings.accelerate)}/{formatKeyCodeLabel(keyBindings.brake)} Speed
              </span>
              <span className="px-2 py-0.5 rounded bg-[#34177a] border border-white/10">
                {formatKeyCodeLabel(keyBindings.steerLeft)}/{formatKeyCodeLabel(keyBindings.steerRight)} Steer
              </span>
              <span className="px-2 py-0.5 rounded bg-[#34177a] border border-amber-400/30 text-amber-200">
                {formatKeyCodeLabel(keyBindings.fireWeapon)} Fire
              </span>
              <span className="px-2 py-0.5 rounded bg-[#34177a] border border-cyan-400/30 text-cyan-200">
                {formatKeyCodeLabel(keyBindings.normalShield)}/{formatKeyCodeLabel(keyBindings.electricShield)} Shields
              </span>
              <span className="px-2 py-0.5 rounded bg-[#34177a] border border-[#ffd23f]/30 text-[#ffe58a]">
                {formatKeyCodeLabel(keyBindings.turbo)} Turbo
              </span>
              <span className="px-2 py-0.5 rounded bg-[#34177a] border border-white/15">
                Gamepad: Stick + RT/LT + A/LB/RB/Y
              </span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2 bg-[#2a1062]/85 border border-emerald-500/25 rounded-xl">
            <div className="flex items-center justify-center gap-1 text-emerald-400 font-black text-xs mb-0.5">
              <ArrowUp className="w-4 h-4" /> <span>بنزين وإطلاق</span>
            </div>
            <span className="text-[10px] sm:text-[11px] text-slate-300">دواسة التسارع أو W/RT وزر الإطلاق والدروع</span>
          </div>
          <div className="p-2 bg-[#2a1062]/85 border border-sky-500/25 rounded-xl">
            <div className="flex items-center justify-center gap-1 text-sky-400 font-black text-xs mb-0.5">
              <ArrowRight className="w-4 h-4" /> <span>توجيه وفرامل</span>
            </div>
            <span className="text-[10px] sm:text-[11px] text-slate-300">عجلة القيادة أو A/D والأسهم ويد التحكم</span>
          </div>
          <div className="p-2 bg-[#2a1062]/85 border border-[#ffd23f]/30 rounded-xl">
            <div className="flex items-center justify-center gap-1 text-[#ffd23f] font-black text-xs mb-0.5">
              <Eye className="w-4 h-4" /> <span>٣ مرايا خلفية HD</span>
            </div>
            <span className="text-[10px] sm:text-[11px] text-slate-300">مرآة بانورامية علوية ومرآتان جانبيتان لمراقبة الخصوم خلفك</span>
          </div>
        </div>
      </div>
    </div>
  );
};
