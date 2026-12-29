'use client';

import {
  Award,
  Ban,
  Bomb,
  EyeOff,
  Flame,
  Layers,
  Scale,
  ShieldCheck,
  Sparkles,
  Swords,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  type KittensCardCategory,
  type KittensMode,
  KITTENS_ALL_CARD_CODES,
  KITTENS_ART_URLS,
  KITTENS_CARD_CATALOG,
} from '@/lib/minigame/kittens';
import { cn } from '@/lib/utils';

type RulesDeckFilter = 'all' | KittensMode;

const CATEGORY_LABELS: Record<
  KittensCardCategory,
  { label: string; cls: string }
> = {
  hazard: {
    label: 'Nguy Hiểm',
    cls: 'bg-red-600/20 text-red-700 dark:text-red-300 border-red-500/35',
  },
  defense: {
    label: 'Phòng Thủ',
    cls: 'bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
  },
  interrupt: {
    label: 'Chặn Ngang',
    cls: 'bg-rose-600/20 text-rose-700 dark:text-rose-300 border-rose-500/35',
  },
  action: {
    label: 'Chiến Thuật',
    cls: 'bg-orange-600/20 text-orange-700 dark:text-orange-300 border-orange-500/35',
  },
  passive: {
    label: 'Bị Động',
    cls: 'bg-cyan-600/20 text-cyan-700 dark:text-cyan-300 border-cyan-500/35',
  },
  cat: {
    label: 'Mèo Combo',
    cls: 'bg-purple-600/20 text-purple-700 dark:text-purple-300 border-purple-500/35',
  },
};

export function KittensRulesSection() {
  const { t } = useTranslation();
  const [deckFilter, setDeckFilter] = useState<RulesDeckFilter>('all');

  const visibleCards = useMemo(() => {
    return KITTENS_ALL_CARD_CODES.map(
      (code) => KITTENS_CARD_CATALOG[code],
    ).filter((spec) => deckFilter === 'all' || spec.modes.includes(deckFilter));
  }, [deckFilter]);

  return (
    <div className="space-y-8">
      {/* Studio-HD Overview Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-orange-500/40 bg-gradient-to-br from-orange-950 via-slate-950 to-red-950 p-5 text-white shadow-xl sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/15 px-3 py-1 text-xs font-extrabold text-amber-200">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {t(
                'minigame.kittens.rules.badge',
                'Cẩm Nang Mèo Nổ Đại Chiến HD',
              )}
            </span>
            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
              {t(
                'minigame.kittens.rules.title',
                'Luật Classic 56 Lá, Imploding Tự Hủy & Chaos Hỗn Chiến Pro',
              )}
            </h2>
            <p className="text-sm leading-relaxed text-orange-100/90">
              {t(
                'minigame.kittens.rules.subtitle',
                'Nắm vững mọi quy tắc: Gỡ Bom bí mật, chuỗi NOPE/YUP, Combo 2/3/5 lá, Mèo Tự Hủy 2 pha, Mèo Cầm Bom Streaking và Lời Nguyền Bịt Mắt.',
              )}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 lg:w-[375px]">
            {[
              { k: 'Chia Bài Đầu Ván', v: '7 lá an toàn + 1 Gỡ Bom = 8 lá' },
              { k: 'Chuỗi Chặn NOPE', v: 'Lẻ = Hủy · Chẵn (YUP) = Tiếp tục' },
              { k: '3 Combo Đặc Biệt', v: 'Đôi x2 · Tam x3 · Ngũ Khác x5' },
              { k: 'Sinh Tồn Cuối Cùng', v: '2-5 người · Xếp hạng ELO' },
            ].map((item) => (
              <div
                key={item.k}
                className="rounded-xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm"
              >
                <p className="text-[11px] font-semibold text-orange-200">
                  {item.k}
                </p>
                <p className="mt-0.5 text-xs font-extrabold text-amber-300">
                  {item.v}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3 Game Modes Comparison */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <article className="rounded-2xl border-2 border-orange-500/35 bg-[var(--surface-card)] p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <img
              src={KITTENS_ART_URLS.explodingKitten}
              alt="Classic Bản Gốc 56"
              width={48}
              height={48}
              className="h-12 w-12 shrink-0 rounded-xl border border-orange-500/35 bg-orange-950/85 object-contain p-1.5"
            />
            <div>
              <span className="rounded-full bg-orange-500/15 px-2 py-0.5 text-[10px] font-extrabold text-orange-700 dark:text-orange-300">
                56 Lá · ELO x1.0
              </span>
              <h3 className="mt-1 text-base font-black text-[var(--ink-primary)]">
                {t(
                  'minigame.kittens.rules.sectionClassic',
                  '1. Classic Bản Gốc (56 Lá & Nguyên Tắc Rút Bài)',
                )}
              </h3>
            </div>
          </div>
          <ul className="mt-4 space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              Mỗi người nhận 7 lá an toàn + 1 Gỡ Bom (Defuse). Trong chồng rút
              luôn có đúng N - 1 lá Mèo Nổ.
            </li>
            <li>
              Trong lượt, bạn được đánh bao nhiêu lá hành động hoặc Combo tùy ý,
              sau đó kết thúc lượt bằng cách Rút 1 lá từ đỉnh chồng rút.
            </li>
            <li>
              Rút trúng Mèo Nổ mà còn Gỡ Bom: hóa giải bom và bí mật nhét lại
              vào bất kỳ vị trí nào trong chồng rút! Hết Gỡ Bom sẽ nổ ngay.
            </li>
          </ul>
        </article>

        <article className="rounded-2xl border-2 border-purple-500/35 bg-[var(--surface-card)] p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <img
              src={KITTENS_ART_URLS.implodingKitten}
              alt="Imploding Tự Hủy"
              width={48}
              height={48}
              className="h-12 w-12 shrink-0 rounded-xl border border-purple-500/35 bg-purple-950/85 object-contain p-1.5"
            />
            <div>
              <span className="rounded-full bg-purple-500/15 px-2 py-0.5 text-[10px] font-extrabold text-purple-700 dark:text-purple-300">
                Mở Rộng · ELO x1.1
              </span>
              <h3 className="mt-1 text-base font-black text-[var(--ink-primary)]">
                {t(
                  'minigame.kittens.rules.sectionImploding',
                  '2. Imploding Kittens (Mèo Tự Hủy 2 Pha & Mèo Hoang)',
                )}
              </h3>
            </div>
          </div>
          <ul className="mt-4 space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              Bổ sung Mèo Tự Hủy (Imploding Kitten): rút lần 1 (úp) sẽ lật ngửa
              công khai và nhét lại chồng rút; rút lần 2 (ngửa) sẽ nổ tức thì và
              KHÔNG THỂ dùng Gỡ Bom!
            </li>
            <li>
              Thêm Đảo Chiều (Reverse), Rút Đáy (Draw Bottom), Tấn Công Chỉ Định
              (Targeted Attack), Sửa Tương Lai x3 và Mèo Hoang vạn năng (Feral
              Cat).
            </li>
          </ul>
        </article>

        <article className="rounded-2xl border-2 border-red-500/40 bg-[var(--surface-card)] p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <img
              src={KITTENS_ART_URLS.catomicBomb}
              alt="Chaos Hỗn Chiến Pro"
              width={48}
              height={48}
              className="h-12 w-12 shrink-0 rounded-xl border border-red-500/40 bg-red-950/90 object-contain p-1.5"
            />
            <div>
              <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-extrabold text-red-700 dark:text-red-300">
                Full Pro · ELO x1.2
              </span>
              <h3 className="mt-1 text-base font-black text-[var(--ink-primary)]">
                {t(
                  'minigame.kittens.rules.sectionChaos',
                  '3. Chaos Hỗn Chiến Pro (Streaking, Catomic, Chôn Bài & Bịt Mắt)',
                )}
              </h3>
            </div>
          </div>
          <ul className="mt-4 space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              Thêm 1 Mèo Nổ phụ (tổng N Mèo Nổ + 1 Mèo Tự Hủy) đi kèm lá bị động
              Mèo Cầm Bom (Streaking Kitten) cho phép ôm 1 quả bom an toàn!
            </li>
            <li>
              Bùng nổ với Bom Nguyên Tử Mèo (đưa hết Mèo Nổ lên đỉnh chồng rút),
              Siêu Bỏ Lượt, Đổi Đỉnh Đáy, Chôn Bài và Lời Nguyền Bịt Mắt!
            </li>
          </ul>
        </article>
      </section>

      {/* Complete 25-Card Visual Encyclopedia */}
      <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Bomb className="h-5 w-5 text-orange-500" aria-hidden="true" />
            <div>
              <h3 className="text-base font-black text-[var(--ink-primary)] sm:text-lg">
                Bách Khoa Toàn Thư 25 Lá Bài Mèo Nổ
              </h3>
              <p className="text-xs text-[var(--ink-secondary)]">
                Tra cứu toàn bộ hiệu ứng, nhóm bài và chế độ xuất hiện
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                {
                  id: 'all',
                  label: `Tất cả (${KITTENS_ALL_CARD_CODES.length})`,
                },
                { id: 'classic', label: 'Classic' },
                { id: 'imploding', label: 'Imploding' },
                { id: 'chaos', label: 'Chaos Pro' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={deckFilter === tab.id}
                onClick={() => setDeckFilter(tab.id)}
                className={cn(
                  'min-h-[44px] rounded-xl px-3.5 text-xs font-extrabold transition',
                  deckFilter === tab.id
                    ? 'bg-orange-600 text-white shadow-sm'
                    : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleCards.map((spec) => {
            const catBadge = CATEGORY_LABELS[spec.category];
            return (
              <article
                key={spec.code}
                className="flex flex-col justify-between gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5 shadow-sm"
              >
                <div className="flex items-start gap-3">
                  {spec.artUrl ? (
                    <img
                      src={spec.artUrl}
                      alt={spec.nameVi}
                      width={48}
                      height={48}
                      className="h-12 w-12 shrink-0 rounded-xl border border-white/15 bg-slate-950/90 object-contain p-1"
                    />
                  ) : (
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/20 text-[10px] font-black tracking-tight text-white shadow-inner"
                      style={{ backgroundColor: spec.accentColor }}
                    >
                      {spec.glyph}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          'rounded-md border px-1.5 py-0.5 text-[10px] font-extrabold',
                          catBadge.cls,
                        )}
                      >
                        {catBadge.label}
                      </span>
                    </div>
                    <h4 className="mt-1 truncate text-sm font-black text-[var(--ink-primary)]">
                      {spec.nameVi}
                    </h4>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {spec.shortDescVi}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-1 border-t border-[var(--border-subtle)] pt-2 text-[10px] font-bold text-[var(--ink-muted)]">
                  <span>
                    {spec.modes.map((m) => m.toUpperCase()).join(' · ')}
                  </span>
                  <span>
                    {spec.isNopeable ? 'Chặn được bằng NOPE' : 'Không thể NOPE'}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* NOPE/YUP Chain & 3 Special Combos */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <article className="rounded-2xl border border-rose-500/35 bg-[var(--surface-card)] p-5 shadow-sm">
          <div className="flex items-center gap-2.5">
            <Ban className="h-5 w-5 text-rose-500" aria-hidden="true" />
            <h3 className="text-base font-black text-[var(--ink-primary)]">
              {t(
                'minigame.kittens.rules.sectionNope',
                '4. Chuỗi Chặn NOPE -> YUP -> NOPE',
              )}
            </h3>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              Mọi lá hành động và Combo đều mở cửa sổ chặn NOPE 4 giây để các
              người chơi còn sống kịp thời phản ứng.
            </li>
            <li>
              <strong>NOPE x1 (số lẻ)</strong>: vô hiệu hóa hoàn toàn hành động
              vừa đánh (lá bài vẫn rơi vào chồng bỏ).
            </li>
            <li>
              <strong>YUP x2 (số chẵn)</strong>: đánh chồng thêm NOPE lên NOPE
              của đối thủ để biến thành YUP và khôi phục hiệu lực! Có thể nối
              dài không giới hạn.
            </li>
            <li>
              KHÔNG THỂ dùng NOPE để chặn Mèo Nổ, Mèo Tự Hủy hoặc Gỡ Bom
              (Defuse).
            </li>
          </ul>
        </article>

        <article className="rounded-2xl border border-purple-500/35 bg-[var(--surface-card)] p-5 shadow-sm">
          <div className="flex items-center gap-2.5">
            <Layers className="h-5 w-5 text-purple-500" aria-hidden="true" />
            <h3 className="text-base font-black text-[var(--ink-primary)]">
              {t(
                'minigame.kittens.rules.sectionCombos',
                '5. Ba Combo Đặc Biệt (2 Lá, 3 Lá & 5 Lá Khác Nhau)',
              )}
            </h3>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              <strong>Combo 2 Lá Giống (Pair x2)</strong>: chọn 2 lá cùng tên
              (hoặc 1 lá Mèo + Mèo Hoang) để cướp ngẫu nhiên 1 lá bài từ đối thủ
              chỉ định.
            </li>
            <li>
              <strong>Combo 3 Lá Giống (Triple x3)</strong>: chọn 3 lá cùng tên
              (hỗ trợ Mèo Hoang) để gọi tên chính xác loại bài muốn đòi từ đối
              thủ!
            </li>
            <li>
              <strong>Combo 5 Lá Khác Nhau (Five x5)</strong>: đánh 5 lá hoàn
              toàn khác mã để nhặt lại bất kỳ lá bài an toàn nào từ Chồng Bỏ (ví
              dụ Gỡ Bom hoặc NOPE)!
            </li>
          </ul>
        </article>
      </section>

      {/* Defuse/Streaking/Blind + Pairwise ELO */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-emerald-500/35 bg-[var(--surface-card)] p-5 shadow-sm lg:col-span-7">
          <div className="flex items-center gap-2.5">
            <ShieldCheck
              className="h-5 w-5 text-emerald-500"
              aria-hidden="true"
            />
            <h3 className="text-base font-black text-[var(--ink-primary)]">
              {t(
                'minigame.kittens.rules.sectionDefuse',
                '6. Chiến Thuật Gỡ Bom, Mèo Cầm Bom & Lời Nguyền Bịt Mắt',
              )}
            </h3>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li className="flex items-start gap-2">
              <Flame
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-500"
                aria-hidden="true"
              />
              <span>
                <strong>Gài Bom Bằng Defuse</strong>: sau khi Gỡ Bom, bạn kéo
                thanh vị trí để giấu Mèo Nổ tại Đỉnh #1 (bẫy người kế tiếp), Lá
                #2/#3 hoặc Đáy nọc hoàn toàn bí mật.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Bomb
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-500"
                aria-hidden="true"
              />
              <span>
                <strong>Mèo Cầm Bom (Streaking Kitten - Chaos)</strong>: cho
                phép ôm bí mật 1 Mèo Nổ trên tay. Nếu đối thủ dùng Combo cướp
                mất Mèo Cầm Bom của bạn, quả bom trên tay bạn lập tức phát nổ
                (hoặc nếu họ cướp trúng quả Mèo Nổ, chính họ phải Gỡ Bom!).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <EyeOff
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pink-500"
                aria-hidden="true"
              />
              <span>
                <strong>Lời Nguyền Bịt Mắt (Curse of the Cat Butt)</strong>: úp
                toàn bộ bài trên tay nạn nhân. Họ có thể đánh mù 1 lá hoặc rút
                an toàn 1 lá bài để hóa giải lời nguyền ngay lập tức!
              </span>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-amber-500/35 bg-[var(--surface-card)] p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <Award className="h-5 w-5 text-amber-500" aria-hidden="true" />
            <h3 className="text-base font-black text-[var(--ink-primary)]">
              {t(
                'minigame.kittens.rules.sectionElo',
                '7. Hệ Thống Xếp Hạng ELO Đa Người Chơi',
              )}
            </h3>
          </div>
          <p className="font-mono mt-3 rounded-xl bg-orange-950/10 px-3 py-2 text-[11px] font-bold text-[var(--ink-primary)] dark:bg-orange-400/10">
            delta_i = round((K * HeSoCheDo / (N - 1)) * sum(S_ij - E_ij))
          </p>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li className="flex items-start gap-2">
              <Scale
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500"
                aria-hidden="true"
              />
              <span>
                ELO khởi đầu 1200 (sàn 100). Hệ số K = 40 (&lt;30 trận), K = 24
                (&lt;2100 ELO), K = 16 (&gt;=2100 ELO).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Swords
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-500"
                aria-hidden="true"
              />
              <span>
                Hệ số chế độ: Classic x1.0, Imploding x1.1, Chaos Pro x1.2. Hạng
                1 là người sống sót cuối cùng; các người chơi bị nổ xếp hạng
                theo thứ tự trụ lại lâu nhất!
              </span>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
