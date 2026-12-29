'use client';

import {
  Crosshair,
  Flame,
  Shield,
  Skull,
  Sparkles,
  Wind,
  Zap,
} from 'lucide-react';
import React from 'react';

import { GUNNY_BOSS_LIST } from '@/lib/minigame/gunny/maps';
import {
  GUNNY_COMBO_ITEMS,
  GUNNY_UTILITY_ITEMS,
} from '@/lib/minigame/gunny/weapons';
import { cn } from '@/lib/utils';

const GUNNY_CORE_MECHANICS = [
  {
    title: 'Gió, Góc & Lực Bắn (25Hz Euler)',
    icon: Wind,
    tone: 'text-sky-600 dark:text-sky-300',
    bullets: [
      'Gió dao động từ -4.0 đến +4.0 theo từng bước 0.1 và thay đổi mượt sau mỗi lượt.',
      'Mỗi vũ khí có dải góc bắn riêng (VD: Lu Gạch 15-65°, Rồng Lửa 20-70°). Giữ Space hoặc nút BẮN để nạp lực 0-100; vạch vàng ghi nhớ chính xác lực phát bắn trước!',
      'Đạn chịu trọng lực, lực cản không khí và gió chuẩn vật lý Gunny II; hệ số Boomerang ăn gió mạnh nhất (1.35x).',
    ],
  },
  {
    title: 'Thứ Tự Lượt CTB Delay & Bỏ Lượt (P)',
    icon: Zap,
    tone: 'text-amber-600 dark:text-amber-300',
    bullets: [
      'Ai có chỉ số Delay thấp nhất sẽ đi lượt kế tiếp. Nhanh nhẹn (Agi) càng cao, BaseDelay càng thấp và đi lượt càng nhanh!',
      'Dùng nhiều đạo cụ combo (+2, x3, +50%) hoặc ngắm quá lâu sẽ cộng thêm Delay khiến đối thủ có cơ hội bắn liên tiếp 2 lượt.',
      'Bỏ lượt (phím P) chỉ tốn +100 Delay và thưởng ngay +40 Nộ, cực hữu ích để giữ nhịp hoặc gom POW!',
    ],
  },
  {
    title: 'Thể Lực (Energy) & Tuyệt Chiêu POW',
    icon: Flame,
    tone: 'text-orange-600 dark:text-orange-300',
    bullets: [
      'Mỗi lượt hồi đầy Thể lực = 240 + Agi/30. Di chuyển tiêu hao 1 Thể lực mỗi pixel (2px/bước = 2 Thể lực).',
      'Nộ (Dander) tối đa 200: bắn thường +25, bỏ lượt +40, nhận sát thương cũng tích Nộ nhanh.',
      'Đạt 200/200 Nộ sẽ mở nút POW: kích hoạt tuyệt chiêu riêng từng vũ khí (1.75x đến 2.0x sát thương, hố sâu hoặc hiệu ứng Băng / Thiêu đốt)!',
    ],
  },
  {
    title: 'Kỹ Thuật Đào Hố (Burying) & Vực Thẳm KO',
    icon: Shield,
    tone: 'text-rose-600 dark:text-rose-300',
    bullets: [
      'Địa hình gồm 2 lớp: lớp đất/cầu phá hủy được (fore) và lớp đá lõi bất tử (bedrock).',
      'Xạ thủ chỉ leo được dốc tối đa 7px mỗi bước 2px; bị đào hố sâu sẽ kẹt cứng (thoát bằng Máy Bay Giấy Bay hoặc phòng thủ bằng Miễn Hố).',
      'Đào thủng cầu treo hay đảo nổi khiến đối thủ rơi xuống vực (y >= 885) sẽ KẾT LIỄU TỨC THÌ (Đào Hố KO), bỏ qua mọi lượng máu còn lại!',
    ],
  },
] as const;

export function GunnyRulesSection() {
  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-2xl border border-sky-500/35 bg-gradient-to-br from-sky-950 via-indigo-950 to-slate-950 p-5 text-white shadow-xl sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-400/15 px-3 py-1 text-xs font-extrabold text-amber-200">
              <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
              Cẩm Nang Gunny II HD
            </span>
            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
              Hướng Dẫn Bắn Tọa Độ, Combo 16 Đạo Cụ & 3 Phó Bản Boss
            </h2>
            <p className="text-sm leading-relaxed text-sky-100/90">
              Mọi công thức Gió / Góc / Lực, hàng đợi Delay CTB, sát thương bạo
              kích, đào hố KO và cơ chế Boss đều chạy đồng bộ 100% giữa máy chủ
              Go và bản ngoại tuyến trình duyệt.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 lg:w-[360px]">
            {[
              { k: 'Đạn Đạo', v: '25Hz Euler · Gió ±4.0' },
              { k: 'Thể Lực', v: '240 + Agi/30 mỗi lượt' },
              { k: 'Nộ POW', v: '200/200 · Siêu kỹ năng' },
              { k: 'Địa Hình', v: '2 Lớp · Đào Hố KO' },
            ].map((stat) => (
              <div
                key={stat.k}
                className="rounded-xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm"
              >
                <p className="text-[11px] font-semibold text-sky-200">
                  {stat.k}
                </p>
                <p className="mt-0.5 text-xs font-extrabold text-amber-300">
                  {stat.v}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {GUNNY_CORE_MECHANICS.map((block) => {
          const Icon = block.icon;
          return (
            <article
              key={block.title}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm"
            >
              <div className="flex items-center gap-2.5">
                <Icon
                  className={cn('h-5 w-5', block.tone)}
                  aria-hidden="true"
                />
                <h3 className="text-base font-black text-[var(--ink-primary)]">
                  {block.title}
                </h3>
              </div>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {block.bullets.map((line, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500"
                      aria-hidden="true"
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-lg font-black text-[var(--ink-primary)]">
              Trọn Bộ 16 Đạo Cụ & Kỹ Năng Chiến Đấu
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              8 đạo cụ combo hàng 1 (phím 1-8, không giới hạn số lần) + 8 kỹ
              năng chiến thuật hàng 2
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[...GUNNY_COMBO_ITEMS, ...GUNNY_UTILITY_ITEMS].map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3.5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="font-mono rounded-lg px-2 py-0.5 text-xs font-black text-white"
                  style={{ backgroundColor: item.accentColor }}
                >
                  {item.shortLabel}
                </span>
                <span className="font-mono text-[10px] font-bold text-[var(--ink-muted)]">
                  Phím {item.hotkey} · E{item.energyCost} · +{item.delayCost}D
                </span>
              </div>
              <h4 className="mt-2 text-sm font-extrabold text-[var(--ink-primary)]">
                {item.nameVi}
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {item.descVi}
              </p>
              {item.cooldownTurns ? (
                <p className="mt-1.5 text-[11px] font-bold text-sky-700 dark:text-sky-300">
                  Hồi chiêu: {item.cooldownTurns} lượt
                </p>
              ) : item.maxCharges ? (
                <p className="mt-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                  Số lượt dùng: {item.maxCharges} lần/trận
                </p>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300">
            <Skull className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-lg font-black text-[var(--ink-primary)]">
              Chiến Thuật 3 Phó Bản Boss Huyền Thoại
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Nắm bắt chu kỳ ra chiêu để né đòn hủy diệt, phá băng đồng đội và
              ngắt tụ lực Boss
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {GUNNY_BOSS_LIST.map((boss) => (
            <article
              key={boss.id}
              className="rounded-2xl border border-rose-500/30 bg-[var(--surface-card)] p-4 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <img
                  src={boss.spriteUrl}
                  alt={boss.nameVi}
                  width={64}
                  height={64}
                  className="h-16 w-16 shrink-0 rounded-xl border border-[var(--border-subtle)] bg-slate-900/80 object-contain p-1"
                />
                <div>
                  <span className="text-[11px] font-extrabold text-rose-700 dark:text-rose-300">
                    {boss.titleVi}
                  </span>
                  <h4 className="text-base font-black text-[var(--ink-primary)]">
                    {boss.nameVi}
                  </h4>
                  <p className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300">
                    {boss.maxHp.toLocaleString('vi-VN')} HP · Quái:{' '}
                    {boss.minionNameVi}
                  </p>
                </div>
              </div>
              <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {boss.mechanicsSummaryVi.map((m, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500"
                      aria-hidden="true"
                    />
                    <span>{m}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
