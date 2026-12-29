'use client';

import {
  AlertTriangle,
  Award,
  Flame,
  Scale,
  ShieldAlert,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import React from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  UNO_EMBLEM_URLS,
  UNO_PARTY_TOGGLE_KEYS,
} from '@/lib/minigame/uno/decks';
import type { UnoHouseRuleToggleKey } from '@/lib/minigame/uno/types';

const PARTY_TOGGLE_FALLBACKS: Record<
  UnoHouseRuleToggleKey,
  { title: string; desc: string }
> = {
  stackDraw2: {
    title: 'Cộng dồn +2',
    desc: 'Chồng lá +2 lên +2 để đẩy tổng phạt (+4, +6, +8...) sang người kế tiếp.',
  },
  stackDraw4: {
    title: 'Cộng dồn Wild +4',
    desc: 'Chồng Wild +4 lên Wild +4 (có thể từ chối thách thức để chồng +8).',
  },
  sevenZeroSwap: {
    title: 'Luật 7-Đổi & 0-Chuyền',
    desc: 'Đánh số 7 để đổi bài với 1 đối thủ; đánh số 0 để xoay toàn bộ bài theo chiều lượt.',
  },
  jumpIn: {
    title: 'Jump-In Cướp Lượt',
    desc: 'Có lá trùng chính xác màu và ký hiệu với lá trên bàn thì đánh xen ngang lập tức!',
  },
  drawUntilPlayable: {
    title: 'Rút đến khi đánh được',
    desc: 'Không có bài hợp lệ sẽ rút từng lá cho tới khi bốc được lá đánh được.',
  },
  wild4Challenge: {
    title: 'Thách thức Wild +4',
    desc: 'Nghi đối thủ giấu bài cùng màu? Thách thức: bắt gian phạt đối thủ +4, sai bạn rút +6!',
  },
  forcePlay: {
    title: 'Bắt buộc đánh lá vừa rút',
    desc: 'Nếu lá vừa rút có thể đánh được, hệ thống tự động đánh ngay (không giữ lại qua lượt).',
  },
};

const CARD_POINTS_TABLE = [
  {
    code: '0 - 9',
    label: 'Lá số thường',
    pts: '0 - 9 điểm',
    tone: 'bg-emerald-600',
  },
  {
    code: '⊘ / ⇄ / +2',
    label: 'Skip · Reverse · Draw +2',
    pts: '20 điểm',
    tone: 'bg-sky-600',
  },
  {
    code: '⊘⊘ / ALL',
    label: 'Skip Everyone · Discard All',
    pts: '30 điểm',
    tone: 'bg-indigo-600',
  },
  {
    code: 'W / +4 / ⇄+4',
    label: 'Wild · Wild +4 · Wild Rev +4',
    pts: '50 điểm',
    tone: 'bg-slate-800',
  },
  {
    code: '+6',
    label: 'Wild Draw +6 (No Mercy)',
    pts: '60 điểm',
    tone: 'bg-rose-600',
  },
  {
    code: '+10',
    label: 'Wild Draw +10 (No Mercy)',
    pts: '100 điểm',
    tone: 'bg-rose-700',
  },
] as const;

export function UnoRulesSection() {
  const { t } = useTranslation();

  return (
    <div className="space-y-8">
      {/* Studio-HD Hero Overview */}
      <section className="relative overflow-hidden rounded-2xl border border-rose-500/35 bg-gradient-to-br from-rose-950 via-slate-950 to-amber-950 p-5 text-white shadow-xl sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/15 px-3 py-1 text-xs font-extrabold text-amber-200">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {t('minigame.uno.rules.badge', 'Cẩm Nang UNO Studio-HD')}
            </span>
            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
              {t(
                'minigame.uno.rules.title',
                'Luật Chuẩn Mattel 108 Lá, 7 Luật Nhà Party & No Mercy 168 Lá',
              )}
            </h2>
            <p className="text-sm leading-relaxed text-rose-100/90">
              {t(
                'minigame.uno.rules.subtitle',
                'Nắm vững mọi quy tắc: đảo chiều 2 người, thách thức Wild +4, cửa sổ hô/bắt UNO, cộng dồn xuyên cấp và luật Loại ở 25 lá.',
              )}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 lg:w-[370px]">
            {[
              { k: 'Bộ Bài Chuẩn', v: '108 lá Classic · 168 No Mercy' },
              { k: 'Luật Nhà Party', v: '7 công tắc tùy biến tự do' },
              { k: 'Thách Thức +4', v: 'Bắt gian +4 · Sai phạt +6' },
              { k: 'No Mercy KO', v: 'Cầm >= 25 lá loại tức thì' },
            ].map((item) => (
              <div
                key={item.k}
                className="rounded-xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm"
              >
                <p className="text-[11px] font-semibold text-rose-200">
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

      {/* 3 Mode Breakdown Cards */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* 1. Classic */}
        <article className="rounded-2xl border-2 border-emerald-500/35 bg-[var(--surface-card)] p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <img
              src={UNO_EMBLEM_URLS.unoCrown}
              alt="Classic Mattel 108"
              width={48}
              height={48}
              className="h-12 w-12 shrink-0 rounded-xl border border-emerald-500/35 bg-emerald-950/80 object-contain p-1.5"
            />
            <div>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                108 Lá · ELO x1.00
              </span>
              <h3 className="mt-1 text-base font-black text-[var(--ink-primary)]">
                {t(
                  'minigame.uno.rules.sectionClassic',
                  '1. Classic Chuẩn Mattel (108 Lá)',
                )}
              </h3>
            </div>
          </div>
          <ul className="mt-4 space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              Mỗi người được chia 7 lá. Đánh lá cùng Màu, cùng Số/Ký hiệu, hoặc
              lá Wild.
            </li>
            <li>
              Không cộng dồn +2/+4. Khi 2 người chơi còn lại, lá Đảo Chiều (REV)
              hoạt động như Bỏ Lượt (SKIP) giúp bạn đánh tiếp ngay!
            </li>
            <li>
              Nếu bốc 1 lá đánh được ngay, bạn được chọn Đánh Luôn hoặc Giữ Lại
              & Qua Lượt.
            </li>
            <li>Hỗ trợ Thách Thức Wild +4 chuẩn thi đấu quốc tế (+4 vs +6).</li>
          </ul>
        </article>

        {/* 2. Party */}
        <article className="rounded-2xl border-2 border-sky-500/35 bg-[var(--surface-card)] p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <img
              src={UNO_EMBLEM_URLS.wildPrism}
              alt="Party House Rules"
              width={48}
              height={48}
              className="h-12 w-12 shrink-0 rounded-xl border border-sky-500/35 bg-sky-950/80 object-contain p-1.5"
            />
            <div>
              <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-extrabold text-sky-700 dark:text-sky-300">
                108 Lá · 7 Công Tắc · ELO x0.75
              </span>
              <h3 className="mt-1 text-base font-black text-[var(--ink-primary)]">
                {t(
                  'minigame.uno.rules.sectionParty',
                  '2. Party Luật Nhà (7 Công Tắc Tùy Biến)',
                )}
              </h3>
            </div>
          </div>
          <ul className="mt-4 space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              Bật/tắt độc lập 7 luật nhà kinh điển trước khi tạo bàn: Cộng dồn
              +2, Cộng dồn +4, 7-Đổi & 0-Chuyền, Jump-In cướp lượt, Rút đến khi
              đánh được, Thách thức +4, Bắt buộc đánh lá vừa rút.
            </li>
            <li>
              Jump-In chỉ kích hoạt khi trùng chính xác cả Màu và Ký hiệu (không
              áp dụng khi đang cộng dồn phạt).
            </li>
            <li>
              Nếu bật cả Thách thức +4 và Cộng dồn +4, người bị đánh có thể chọn
              Chồng +4 (+8) để bỏ qua thách thức!
            </li>
          </ul>
        </article>

        {/* 3. No Mercy */}
        <article className="rounded-2xl border-2 border-rose-500/40 bg-[var(--surface-card)] p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <img
              src={UNO_EMBLEM_URLS.noMercySkull}
              alt="No Mercy 168"
              width={48}
              height={48}
              className="h-12 w-12 shrink-0 rounded-xl border border-rose-500/40 bg-rose-950/90 object-contain p-1.5"
            />
            <div>
              <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-extrabold text-rose-700 dark:text-rose-300">
                168 Lá · Mercy KO 25 · ELO x1.15
              </span>
              <h3 className="mt-1 text-base font-black text-[var(--ink-primary)]">
                {t(
                  'minigame.uno.rules.sectionNoMercy',
                  '3. No Mercy Hỗn Chiến (168 Lá & Loại >= 25 Lá)',
                )}
              </h3>
            </div>
          </div>
          <ul className="mt-4 space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              Thêm các lá hủy diệt: Bỏ Hết Màu (Discard All), Bỏ Qua Tất Cả
              (Skip Everyone), Wild Đảo +4 (WRD4), Wild +6 và Wild +10!
            </li>
            <li>
              Cộng dồn xuyên cấp: chồng bất kỳ lá rút nào lớn hơn hoặc bằng cấp
              hiện tại (+2 -&gt; +4 -&gt; +6 -&gt; +10).
            </li>
            <li>
              Luật 2 người với WRD4: Đảo chiều ngược lại chính người vừa đánh
              (phải tự chồng &gt;= +4 hoặc tự rút phạt!).
            </li>
            <li>
              Cầm từ 25 lá trở lên lập tức bị Loại (Mercy KO), trả bài về chồng
              rút. Người sống sót cuối cùng nhận +250 điểm thưởng!
            </li>
          </ul>
        </article>
      </section>

      {/* Party 7 Toggles Reference */}
      <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
        <div className="flex items-center gap-2.5">
          <Zap className="h-5 w-5 text-sky-500" aria-hidden="true" />
          <h3 className="text-base font-black text-[var(--ink-primary)]">
            Chi Tiết 7 Công Tắc Luật Nhà (Chế Độ Party)
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {UNO_PARTY_TOGGLE_KEYS.map((key) => {
            const fb = PARTY_TOGGLE_FALLBACKS[key];
            return (
              <div
                key={key}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3"
              >
                <p className="text-xs font-extrabold text-[var(--ink-primary)]">
                  {t(`minigame.uno.rulesToggles.${key}`, fb.title)}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                  {t(`minigame.uno.rulesToggles.${key}Desc`, fb.desc)}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Wild +4 Challenge & UNO Call/Catch */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <article className="rounded-2xl border border-amber-500/35 bg-[var(--surface-card)] p-5 shadow-sm">
          <div className="flex items-center gap-2.5">
            <ShieldAlert
              className="h-5 w-5 text-amber-500"
              aria-hidden="true"
            />
            <h3 className="text-base font-black text-[var(--ink-primary)]">
              {t(
                'minigame.uno.rules.sectionChallenge',
                '4. Luật Thách Thức Wild +4 (+4 vs +6)',
              )}
            </h3>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              Wild +4 hợp lệ khi người đánh không có lá nào cùng màu đang hiệu
              lực trên bàn.
            </li>
            <li>
              Người kế tiếp có thể chọn Chấp Nhận (+4 và mất lượt) hoặc Thách
              Thức (Bắt Gian).
            </li>
            <li>
              Nếu đối thủ ĐÁNH LẬU (còn lá cùng màu): bằng chứng lộ diện, đối
              thủ bị phạt rút +4 (không được thắng dù vừa đánh lá cuối!) và bạn
              giữ quyền đánh.
            </li>
            <li>Nếu đối thủ ĐÁNH HỢP LỆ: bạn rút +6 lá và mất lượt!</li>
          </ul>
        </article>

        <article className="rounded-2xl border border-rose-500/35 bg-[var(--surface-card)] p-5 shadow-sm">
          <div className="flex items-center gap-2.5">
            <AlertTriangle
              className="h-5 w-5 text-rose-500"
              aria-hidden="true"
            />
            <h3 className="text-base font-black text-[var(--ink-primary)]">
              {t(
                'minigame.uno.rules.sectionUnoWindow',
                '5. Quy Tắc Hô UNO! & Bắt Bài (+2)',
              )}
            </h3>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              Khi còn 2 lá bài trong lượt của bạn, bấm trước nút UNO! để tự động
              bảo vệ an toàn khi hạ xuống 1 lá.
            </li>
            <li>
              Nếu quên bấm trước khi xuống 1 lá, trạng thái dễ bị bắt sẽ bật
              trong cửa sổ ân hạn 1.2 giây trước khi đối thủ kịp bấm Bắt UNO!
              (+2 lá phạt).
            </li>
            <li>
              Cửa sổ bắt bài tự động đóng ngay khi người chơi tiếp theo thực
              hiện đánh hoặc rút bài.
            </li>
            <li>
              Nhận 1 lá bị động từ luật 7-Đổi hoặc 0-Chuyền luôn được tự động an
              toàn.
            </li>
          </ul>
        </article>
      </section>

      {/* Card Points & Pairwise ELO */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm lg:col-span-7">
          <div className="flex items-center gap-2.5">
            <Flame className="h-5 w-5 text-orange-500" aria-hidden="true" />
            <h3 className="text-base font-black text-[var(--ink-primary)]">
              {t(
                'minigame.uno.rules.sectionScoring',
                '6. Tính Điểm Lá Bài & Đấu Nhiều Ván (200 / 500)',
              )}
            </h3>
          </div>
          <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
            Người thắng ván nhận tổng điểm của tất cả lá bài còn sót lại trên
            tay mọi đối thủ. Có thể chọn 1 Ván Nhanh, Chạm 200 hoặc Chuẩn 500
            điểm.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {CARD_POINTS_TABLE.map((row) => (
              <div
                key={row.code}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono inline-flex min-w-[54px] items-center justify-center rounded-lg px-2 py-1 text-[11px] font-black text-white ${row.tone}`}
                  >
                    {row.code}
                  </span>
                  <span className="font-semibold text-[var(--ink-primary)]">
                    {row.label}
                  </span>
                </div>
                <span className="font-mono shrink-0 font-extrabold text-amber-700 dark:text-amber-300">
                  {row.pts}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-500/35 bg-[var(--surface-card)] p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <Award className="h-5 w-5 text-amber-500" aria-hidden="true" />
            <h3 className="text-base font-black text-[var(--ink-primary)]">
              {t(
                'minigame.uno.rules.sectionElo',
                '7. Hệ Thống Xếp Hạng ELO Đa Người Chơi',
              )}
            </h3>
          </div>
          <p className="font-mono mt-3 rounded-xl bg-rose-950/10 px-3 py-2 text-[11px] font-bold text-[var(--ink-primary)] dark:bg-rose-400/10">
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
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500"
                aria-hidden="true"
              />
              <span>
                Hệ số chế độ: Classic x1.00, Party x0.75, No Mercy x1.15. Mốc
                ELO Bot: Dễ 1000, Trung Bình 1200, Cao Thủ 1450.
              </span>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
