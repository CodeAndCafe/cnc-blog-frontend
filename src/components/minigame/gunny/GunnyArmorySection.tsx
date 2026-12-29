'use client';

import { Flame, MapPin, Shield, Skull, Swords } from 'lucide-react';
import React from 'react';

import {
  GUNNY_BOSS_LIST,
  GUNNY_BOSSES,
  GUNNY_MAPS,
} from '@/lib/minigame/gunny/maps';
import type { AvatarId, BossId, WeaponId } from '@/lib/minigame/gunny/types';
import {
  GUNNY_AVATAR_LIST,
  GUNNY_AVATARS,
  GUNNY_WEAPON_LIST,
  GUNNY_WEAPONS,
} from '@/lib/minigame/gunny/weapons';
import { cn } from '@/lib/utils';

export interface GunnyArmorySectionProps {
  selectedWeapon: WeaponId;
  selectedAvatar: AvatarId;
  onSelectWeapon: (id: WeaponId) => void;
  onSelectAvatar: (id: AvatarId) => void;
}

const STAT_MAX = 150;

function StatProgressRow({
  label,
  value,
  barClass,
}: {
  label: string;
  value: number;
  barClass: string;
}) {
  const pct = Math.min(100, Math.max(12, Math.round((value / STAT_MAX) * 100)));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-bold text-[var(--ink-secondary)]">{label}</span>
        <span className="font-mono font-extrabold text-[var(--ink-primary)]">
          +{value}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-card)]">
        <div
          className={cn(
            'h-full rounded-full transition-all duration-300',
            barClass,
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function GunnyArmorySection({
  selectedWeapon,
  selectedAvatar,
  onSelectWeapon,
  onSelectAvatar,
}: GunnyArmorySectionProps) {
  const weaponSpec = GUNNY_WEAPONS[selectedWeapon] ?? GUNNY_WEAPONS.luudan;
  const avatarSpec = GUNNY_AVATARS[selectedAvatar] ?? GUNNY_AVATARS.knight;

  return (
    <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-black uppercase tracking-wider text-sky-700 dark:text-sky-300">
            Kho Vũ Khí & Nhân Vật (Armory)
          </h2>
          <p className="text-xs text-[var(--ink-secondary)]">
            Trang bị dùng chung cho Solo AI, Phó Bản Boss và Phòng Online PvP
          </p>
        </div>
        <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-extrabold text-amber-800 dark:text-amber-200">
          Đang chọn: {weaponSpec.nameVi} · {avatarSpec.nameVi}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: 8 Weapons + 4 Avatars */}
        <div className="space-y-4 lg:col-span-7">
          <div>
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
              8 Vũ Khí Kinh Điển Gunny II
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {GUNNY_WEAPON_LIST.map((wpn) => {
                const active = selectedWeapon === wpn.id;
                return (
                  <button
                    key={wpn.id}
                    type="button"
                    aria-pressed={active}
                    title={`${wpn.nameVi}: ${wpn.powName} - ${wpn.powDescVi}`}
                    onClick={() => onSelectWeapon(wpn.id)}
                    className={cn(
                      'group flex min-h-[104px] flex-col items-center justify-center gap-1.5 rounded-2xl border p-2.5 text-center transition',
                      active
                        ? 'border-amber-500 bg-amber-500/15 shadow-sm ring-2 ring-amber-500/35'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-sky-500/50',
                    )}
                  >
                    <img
                      src={wpn.spriteUrl}
                      alt={wpn.nameVi}
                      width={48}
                      height={48}
                      className="h-12 w-12 object-contain transition-transform duration-200 group-hover:scale-110"
                    />
                    <span className="text-xs font-extrabold text-[var(--ink-primary)]">
                      {wpn.nameVi}
                    </span>
                    <span className="font-mono text-[10px] font-bold text-[var(--ink-muted)]">
                      {wpn.minAngle}°-{wpn.maxAngle}° · R{wpn.craterRadius}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
              4 Xạ Thủ Chibi
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {GUNNY_AVATAR_LIST.map((av) => {
                const active = selectedAvatar === av.id;
                return (
                  <button
                    key={av.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectAvatar(av.id)}
                    className={cn(
                      'flex min-h-[86px] flex-col items-center justify-center gap-1 rounded-2xl border p-2.5 text-center transition',
                      active
                        ? 'border-sky-500 bg-sky-500/15 shadow-sm ring-2 ring-sky-500/35'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-sky-500/45',
                    )}
                  >
                    <img
                      src={av.spriteUrl}
                      alt={av.nameVi}
                      width={48}
                      height={48}
                      className="h-12 w-12 object-contain"
                    />
                    <span className="text-xs font-extrabold text-[var(--ink-primary)]">
                      {av.nameVi}
                    </span>
                    <span className="line-clamp-1 text-[10px] text-[var(--ink-secondary)]">
                      {av.roleVi}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Selected Weapon Spec & POW Tooltip Box */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-500/35 bg-[var(--surface-elevated)] p-4 sm:p-5 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-amber-500/40 bg-gradient-to-br from-sky-500/15 to-amber-500/15 p-2">
                <img
                  src={weaponSpec.spriteUrl}
                  alt={weaponSpec.nameVi}
                  width={56}
                  height={56}
                  className="h-14 w-14 object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-black text-[var(--ink-primary)]">
                    {weaponSpec.nameVi}
                  </h3>
                  <span className="font-mono rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-extrabold text-sky-700 dark:text-sky-300">
                    DMG {weaponSpec.baseDamage}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                  {weaponSpec.taglineVi}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
              <StatProgressRow
                label="Công kích (Atk)"
                value={weaponSpec.attack}
                barClass="bg-rose-500"
              />
              <StatProgressRow
                label="Phòng thủ (Def)"
                value={weaponSpec.defence}
                barClass="bg-sky-500"
              />
              <StatProgressRow
                label="Nhanh nhẹn (Agi)"
                value={weaponSpec.agility}
                barClass="bg-emerald-500"
              />
              <StatProgressRow
                label="May mắn (Luk)"
                value={weaponSpec.lucky}
                barClass="bg-amber-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2">
                <span className="block text-[10px] font-semibold text-[var(--ink-muted)]">
                  Góc Bắn
                </span>
                <strong className="font-mono text-[var(--ink-primary)]">
                  {weaponSpec.minAngle}° - {weaponSpec.maxAngle}°
                </strong>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2">
                <span className="block text-[10px] font-semibold text-[var(--ink-muted)]">
                  Đào Hố
                </span>
                <strong className="font-mono text-amber-700 dark:text-amber-300">
                  {weaponSpec.craterRadius}px
                </strong>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2">
                <span className="block text-[10px] font-semibold text-[var(--ink-muted)]">
                  Delay
                </span>
                <strong className="font-mono text-sky-700 dark:text-sky-300">
                  +{weaponSpec.delay}
                </strong>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-orange-500/40 bg-gradient-to-r from-orange-500/15 via-amber-500/10 to-rose-500/15 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-orange-700 dark:text-orange-300">
                <Flame className="h-4 w-4" aria-hidden="true" />
                POW: {weaponSpec.powName}
              </span>
              <span className="font-mono rounded-md bg-orange-500 px-2 py-0.5 text-[11px] font-black text-white">
                {weaponSpec.powMultiplier}x
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-primary)]">
              {weaponSpec.powDescVi}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export interface GunnyBossRaidSectionProps {
  sectionRef: React.RefObject<HTMLElement>;
  selectedBoss: BossId;
  partyMode: 'solo' | 'coop_bot' | 'online_coop';
  busyAction: string | null;
  onSelectBoss: (id: BossId) => void;
  onSelectPartyMode: (mode: 'solo' | 'coop_bot' | 'online_coop') => void;
  onLaunch: () => void;
}

export function GunnyBossRaidSection({
  sectionRef,
  selectedBoss,
  partyMode,
  busyAction,
  onSelectBoss,
  onSelectPartyMode,
  onLaunch,
}: GunnyBossRaidSectionProps) {
  const bossSpec = GUNNY_BOSSES[selectedBoss] ?? GUNNY_BOSSES.ant_queen;

  return (
    <section
      ref={sectionRef}
      className="rounded-3xl border-2 border-rose-500/35 bg-[var(--surface-card)] p-5 shadow-md sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-600 to-orange-600 text-white shadow-sm">
            <Skull className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-xl font-black tracking-tight text-[var(--ink-primary)]">
              Phó Bản Boss PvE (3 Ải Kinh Điển)
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Chinh phục Kiến Chúa, Vua Gà Gulu và Vua Bom Mathias: chơi đơn,
              kèm Đồng đội AI hoặc tạo phòng Co-op 2 người Online
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="Chọn hình thức đi Phó Bản Boss"
          className="flex flex-wrap gap-1.5"
        >
          {(
            [
              { id: 'solo', label: 'Đơn Thương (1P)' },
              { id: 'coop_bot', label: 'Co-op + Bot AI' },
              { id: 'online_coop', label: 'Co-op 2P Online' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={partyMode === opt.id}
              onClick={() => onSelectPartyMode(opt.id)}
              className={cn(
                'min-h-[44px] rounded-xl border px-3 text-xs font-extrabold transition',
                partyMode === opt.id
                  ? 'border-rose-600 bg-rose-600 text-white shadow-sm'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:border-rose-500/50',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {GUNNY_BOSS_LIST.map((boss) => {
          const active = selectedBoss === boss.id;
          const arena = GUNNY_MAPS[boss.mapId];
          return (
            <button
              key={boss.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectBoss(boss.id)}
              className={cn(
                'flex flex-col justify-between gap-3 rounded-2xl border-2 p-4 text-left transition',
                active
                  ? 'border-rose-500 bg-rose-500/10 shadow-md ring-2 ring-rose-500/25'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-amber-500/50',
              )}
            >
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <img
                    src={boss.spriteUrl}
                    alt={boss.nameVi}
                    width={76}
                    height={76}
                    className="h-[76px] w-[76px] shrink-0 rounded-2xl border border-[var(--border-subtle)] bg-gradient-to-br from-slate-900/80 to-slate-800/80 object-contain p-1"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-black text-rose-700 dark:text-rose-300">
                        Ải {boss.stageNumber}
                      </span>
                      <span className="font-mono rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-extrabold text-amber-800 dark:text-amber-200">
                        {boss.maxHp.toLocaleString('vi-VN')} HP
                      </span>
                    </div>
                    <h3 className="text-base font-black text-[var(--ink-primary)]">
                      {boss.nameVi}
                    </h3>
                    <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ink-secondary)]">
                      <MapPin className="h-3 w-3" aria-hidden="true" />
                      {arena.nameVi} · Quái: {boss.minionNameVi}
                    </p>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {boss.descVi}
                </p>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2.5 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                  <span className="font-extrabold text-rose-700 dark:text-rose-300">
                    Cơ chế:{' '}
                  </span>
                  {boss.mechanicsSummaryVi[0]}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5 text-xs font-extrabold">
                <span className="text-amber-700 dark:text-amber-300">
                  Thưởng +{boss.rewardScore.toLocaleString('vi-VN')} điểm
                </span>
                <span
                  className={cn(
                    'rounded-lg px-2.5 py-1 text-[11px]',
                    active
                      ? 'bg-rose-600 text-white'
                      : 'bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                  )}
                >
                  {active ? 'Đang chọn' : 'Chọn Boss'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
        <div className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
          <Shield
            className="h-4 w-4 shrink-0 text-amber-500"
            aria-hidden="true"
          />
          <span>
            Đang chọn:{' '}
            <strong className="text-[var(--ink-primary)]">
              {bossSpec.nameVi}
            </strong>{' '}
            ({GUNNY_MAPS[bossSpec.mapId].nameVi}) ·{' '}
            {partyMode === 'solo'
              ? 'Đơn Thương 1P'
              : partyMode === 'coop_bot'
                ? 'Co-op 2P (kèm Đồng đội AI)'
                : 'Tạo Phòng Online Co-op 2 Người'}
          </span>
        </div>
        <button
          type="button"
          disabled={busyAction !== null}
          onClick={onLaunch}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-600 via-red-600 to-orange-600 px-6 text-sm font-black text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
        >
          <Swords className="h-4 w-4" aria-hidden="true" />
          {busyAction === 'gunny_boss'
            ? 'Đang mở cổng Phó Bản...'
            : `Vào Phó Bản ${bossSpec.nameVi}`}
        </button>
      </div>
    </section>
  );
}
