'use client';

import {
  ArrowLeft,
  ArrowRight,
  Bomb,
  Eye,
  Gift,
  History,
  Layers,
  Radiation,
  Shield,
  Shovel,
  Shuffle,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  type KittensCard,
  type KittensCardCode,
  type KittensMatchState,
  type KittensPlayerState,
  getPickableDiscardCards,
  KITTENS_ART_URLS,
  KITTENS_AVATARS,
  KITTENS_CARD_CATALOG,
  KITTENS_NON_HAZARD_CODES,
} from '@/lib/minigame/kittens';
import { cn } from '@/lib/utils';

import { KittensCardFace } from '@/components/minigame/kittens/KittensCardFace';

export {
  KittensInMatchRulesDrawer,
  KittensScoreboardModal,
} from '@/components/minigame/kittens/KittensEndModals';

/* ---------- 1. Secret Defuse / Imploding / Bury Placement Modal ---------- */
export function KittensDeckPlacementModal({
  variant,
  drawPileCount,
  previewCard,
  onConfirm,
}: {
  variant: 'defuse' | 'imploding' | 'bury' | null;
  drawPileCount: number;
  previewCard?: KittensCard | null;
  onConfirm: (insertIndex: number) => void;
}) {
  const { t } = useTranslation();
  const [depth, setDepth] = useState(0);

  useEffect(() => {
    setDepth(0);
  }, [variant, drawPileCount]);

  if (!variant) return null;

  const maxIdx = Math.max(0, drawPileCount);
  const clampedDepth = Math.max(0, Math.min(maxIdx, depth));
  const presets: ReadonlyArray<{ label: string; idx: number }> = [
    { label: 'Đỉnh #1', idx: 0 },
    ...(maxIdx >= 1 ? [{ label: 'Lá #2', idx: 1 }] : []),
    ...(maxIdx >= 2 ? [{ label: 'Lá #3', idx: 2 }] : []),
    ...(maxIdx >= 3 ? [{ label: 'Lá #4', idx: 3 }] : []),
    { label: `Đáy (#${maxIdx + 1})`, idx: maxIdx },
  ];

  const title =
    variant === 'defuse'
      ? t(
          'minigame.kittens.modals.defuseTitle',
          'Gỡ Bom Thành Công! Chọn Vị Trí Giấu Bom',
        )
      : variant === 'imploding'
        ? t('minigame.kittens.modals.implodingTitle', 'Mèo Tự Hủy Đã Lật Ngửa!')
        : t(
            'minigame.kittens.modals.buryTitle',
            'Chôn Bài: Chọn Vị Trí Trả Về Chồng Rút',
          );

  const subtitle =
    variant === 'defuse'
      ? t(
          'minigame.kittens.modals.defuseSubtitle',
          'Bí mật đặt lại lá Mèo Nổ vào chồng rút. Không ai khác biết bạn đặt ở đâu!',
        )
      : variant === 'imploding'
        ? t(
            'minigame.kittens.modals.implodingWarning',
            'Ai rút trúng lá này lần tới sẽ bị loại ngay lập tức và KHÔNG THỂ dùng Gỡ Bom!',
          )
        : t(
            'minigame.kittens.modals.burySubtitle',
            'Chỉ mình bạn nhìn thấy lá vừa rút. Chọn vị trí chôn lại vào chồng bài và kết thúc lượt:',
          );

  return (
    <div
      className="ek-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={cn(
          'ek-modal-card ek-modal-card--placement',
          variant === 'imploding' && 'ek-modal-card--imploding',
        )}
      >
        <div
          className={cn(
            'ek-modal-badge',
            variant === 'defuse'
              ? 'ek-modal-badge--emerald'
              : variant === 'imploding'
                ? 'ek-modal-badge--purple'
                : 'ek-modal-badge--amber',
          )}
        >
          {variant === 'defuse' ? (
            <Shield className="h-4 w-4" aria-hidden="true" />
          ) : variant === 'imploding' ? (
            <Radiation className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Shovel className="h-4 w-4" aria-hidden="true" />
          )}
          <span>
            {variant === 'defuse'
              ? 'SECRET DEFUSE PLACEMENT'
              : variant === 'imploding'
                ? 'FACE-UP IMPLODING TRAP'
                : 'SECRET BURY PLACEMENT'}
          </span>
        </div>

        <h3 className="ek-modal-title mt-2.5">{title}</h3>
        <p className="ek-modal-sub">{subtitle}</p>

        <div className="mt-4 flex justify-center">
          {previewCard ? (
            <KittensCardFace card={previewCard} size="sm" />
          ) : (
            <img
              src={
                variant === 'imploding'
                  ? KITTENS_ART_URLS.implodingKitten
                  : KITTENS_ART_URLS.explodingKitten
              }
              alt=""
              width={72}
              height={72}
              className="h-[72px] w-[72px] object-contain"
            />
          )}
        </div>

        <div className="mt-4 rounded-2xl border border-white/15 bg-black/35 p-4 text-left">
          <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
            <span className="text-amber-300">
              Vị trí chèn: Lá thứ #{clampedDepth + 1} từ đỉnh
            </span>
            <span className="font-mono text-slate-300">
              {clampedDepth === 0
                ? 'Rút ngay lượt sau!'
                : clampedDepth === maxIdx
                  ? 'Cuối chồng rút'
                  : `Còn ${clampedDepth} lá phía trên`}
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={maxIdx}
            step={1}
            value={clampedDepth}
            aria-label="Chọn độ sâu chèn bài vào chồng rút"
            onChange={(e) => setDepth(Number(e.target.value))}
            className="ek-depth-slider mt-3 w-full"
          />

          <div className="mt-3 flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                aria-pressed={clampedDepth === p.idx}
                onClick={() => setDepth(p.idx)}
                className={cn(
                  'ek-preset-pill',
                  clampedDepth === p.idx && 'ek-preset-pill--active',
                )}
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onConfirm(-1)}
              className="ek-preset-pill ek-preset-pill--random"
            >
              <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
              Ngẫu nhiên
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onConfirm(clampedDepth)}
          className="ek-action-btn ek-action-btn--gold mt-4 w-full"
        >
          <Bomb className="h-4 w-4" aria-hidden="true" />
          <span>
            {variant === 'defuse'
              ? `Đặt Mèo Nổ Tại Vị Trí #${clampedDepth + 1}`
              : variant === 'imploding'
                ? `Đặt Mèo Tự Hủy (Ngửa) Tại #${clampedDepth + 1}`
                : `Chôn Lá Bài Tại #${clampedDepth + 1}`}
          </span>
        </button>
      </div>
    </div>
  );
}

/* ---------- 2. See / Alter the Future 3-Card Crystal Ball Modal ---------- */
export function KittensFutureModal({
  cards,
  editable,
  onConfirmOrder,
  onDismiss,
}: {
  cards: readonly KittensCard[];
  editable: boolean;
  onConfirmOrder: (orderedIds: string[]) => void;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const [ordered, setOrdered] = useState<KittensCard[]>([]);

  useEffect(() => {
    setOrdered([...cards]);
  }, [cards]);

  if (cards.length === 0) return null;

  const swapAt = (idxA: number, idxB: number) => {
    setOrdered((prev) => {
      if (idxA < 0 || idxB < 0 || idxA >= prev.length || idxB >= prev.length) {
        return prev;
      }
      const next = [...prev];
      const tmp = next[idxA];
      next[idxA] = next[idxB];
      next[idxB] = tmp;
      return next;
    });
  };

  return (
    <div
      className="ek-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={editable ? 'Sửa Tương Lai x3' : 'Tiên Tri x3'}
    >
      <div className="ek-modal-card ek-modal-card--wide">
        <div className="ek-modal-badge ek-modal-badge--purple">
          <Eye className="h-4 w-4" aria-hidden="true" />
          <span>{editable ? 'ALTER THE FUTURE x3' : 'SEE THE FUTURE x3'}</span>
        </div>

        <h3 className="ek-modal-title mt-2">
          {editable
            ? t(
                'minigame.kittens.modals.alterFutureTitle',
                'Sửa Tương Lai (Sắp Xếp 3 Lá Đỉnh)',
              )
            : t(
                'minigame.kittens.modals.seeFutureTitle',
                'Tiên Tri 3 Lá Tương Lai',
              )}
        </h3>
        <p className="ek-modal-sub">
          {editable
            ? t(
                'minigame.kittens.modals.alterFutureSubtitle',
                'Di chuyển thứ tự 3 lá trên cùng (Vị trí #1 sẽ được rút tiếp theo):',
              )
            : t(
                'minigame.kittens.modals.seeFutureSubtitle',
                'Chỉ mình bạn nhìn thấy thứ tự 3 lá trên cùng (#1 = rút trước):',
              )}
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {ordered.map((card, idx) => (
            <div key={card.id} className="ek-future-slot">
              <span
                className={cn(
                  'ek-future-order-tag',
                  idx === 0 && 'ek-future-order-tag--top',
                )}
              >
                {idx === 0 ? '#1 Đỉnh (Rút trước)' : `Lá #${idx + 1}`}
              </span>
              <KittensCardFace card={card} size="md" />
              {editable ? (
                <div className="mt-2 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => swapAt(idx, idx - 1)}
                    aria-label="Đưa về trước"
                    className="ek-reorder-btn"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === ordered.length - 1}
                    onClick={() => swapAt(idx, idx + 1)}
                    aria-label="Đưa về sau"
                    className="ek-reorder-btn"
                  >
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>

        <div className="mt-5 flex justify-center">
          {editable ? (
            <button
              type="button"
              onClick={() => onConfirmOrder(ordered.map((c) => c.id))}
              className="ek-action-btn ek-action-btn--gold"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {t(
                'minigame.kittens.modals.alterFutureConfirmBtn',
                'Xác Nhận Thứ Tự Mới',
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onDismiss}
              className="ek-action-btn ek-action-btn--gold"
            >
              {t('minigame.kittens.modals.seeFutureCloseBtn', 'Đã Ghi Nhớ')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- 3. Favor Give Card Modal ---------- */
export function KittensFavorGiveModal({
  open,
  requesterName,
  hand,
  onGiveCard,
}: {
  open: boolean;
  requesterName: string;
  hand: readonly KittensCard[];
  onGiveCard: (cardId: string) => void;
}) {
  const { t } = useTranslation();
  const [pickedId, setPickedId] = useState<string | null>(null);

  useEffect(() => {
    setPickedId(hand[0]?.id ?? null);
  }, [open, hand]);

  if (!open) return null;

  return (
    <div
      className="ek-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Bị Xin Bài"
    >
      <div className="ek-modal-card ek-modal-card--wide">
        <div className="ek-modal-badge ek-modal-badge--amber">
          <Gift className="h-4 w-4" aria-hidden="true" />
          <span>FAVOR REQUEST</span>
        </div>
        <h3 className="ek-modal-title mt-2">
          {t(
            'minigame.kittens.modals.favorTitle',
            'Bị Xin Bài! Chọn 1 Lá Giao Nộp',
          )}
        </h3>
        <p className="ek-modal-sub">
          <strong>{requesterName}</strong> đã đánh lá Xin Bài nhắm vào bạn. Hãy
          chọn 1 lá trên tay để đưa cho họ:
        </p>

        <div className="mt-4 flex flex-wrap justify-center gap-2.5">
          {hand.map((card) => (
            <KittensCardFace
              key={card.id}
              card={card}
              size="sm"
              selected={pickedId === card.id}
              onClick={() => setPickedId(card.id)}
            />
          ))}
        </div>

        <button
          type="button"
          disabled={!pickedId}
          onClick={() => pickedId && onGiveCard(pickedId)}
          className="ek-action-btn ek-action-btn--gold mt-5"
        >
          <Gift className="h-4 w-4" aria-hidden="true" />
          {t('minigame.kittens.modals.favorConfirmBtn', 'Giao Nộp Lá Này')}
        </button>
      </div>
    </div>
  );
}

/* ---------- 4. Target Opponent Picker Modal ---------- */
export function KittensTargetPickerModal({
  open,
  title,
  subtitle,
  targets,
  onSelectTarget,
  onCancel,
}: {
  open: boolean;
  title: string;
  subtitle: string;
  targets: readonly KittensPlayerState[];
  onSelectTarget: (targetId: string) => void;
  onCancel: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="ek-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onCancel}
    >
      <div
        className="ek-modal-card ek-modal-card--compact"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ek-modal-badge ek-modal-badge--amber">
          <Target className="h-4 w-4" aria-hidden="true" />
          <span>CHỌN MỤC TIÊU</span>
        </div>
        <h3 className="ek-modal-title mt-2">{title}</h3>
        <p className="ek-modal-sub">{subtitle}</p>

        <div className="mt-4 space-y-2.5">
          {targets.map((opp) => {
            const av = KITTENS_AVATARS[opp.avatarId] ?? KITTENS_AVATARS.bomber;
            return (
              <button
                key={opp.id}
                type="button"
                onClick={() => onSelectTarget(opp.id)}
                className="ek-target-option"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={av.imageUrl}
                    alt={opp.displayName}
                    width={44}
                    height={44}
                    className="h-11 w-11 rounded-xl border border-white/20 object-cover"
                  />
                  <div className="text-left">
                    <p className="text-sm font-black text-white">
                      {opp.displayName}
                    </p>
                    <p className="text-[11px] text-slate-300">
                      {opp.isBlind ? 'Đang bị Bịt Mắt' : av.nameVi}
                    </p>
                  </div>
                </div>
                <span className="font-mono rounded-full bg-amber-400 px-3 py-1 text-xs font-black text-slate-950">
                  {opp.cardCount} lá
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="ek-action-btn ek-action-btn--neutral mt-4 w-full"
        >
          Hủy
        </button>
      </div>
    </div>
  );
}

/* ---------- 5. Triple Combo Card-Code Demand Picker ---------- */
export function KittensTripleCodeModal({
  open,
  mode,
  targetName,
  onSelectCode,
  onCancel,
}: {
  open: boolean;
  mode: KittensMatchState['mode'];
  targetName: string;
  onSelectCode: (code: KittensCardCode) => void;
  onCancel: () => void;
}) {
  if (!open) return null;

  const demandableCodes = KITTENS_NON_HAZARD_CODES.filter((code) =>
    KITTENS_CARD_CATALOG[code].modes.includes(mode),
  );

  return (
    <div
      className="ek-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Combo 3 Lá Đòi Đúng Tên Bài"
      onClick={onCancel}
    >
      <div
        className="ek-modal-card ek-modal-card--wide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="ek-modal-badge ek-modal-badge--purple">
            <Layers className="h-4 w-4" aria-hidden="true" />
            <span>TRIPLE COMBO x3</span>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Đóng"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <h3 className="ek-modal-title mt-2">
          Đòi Chính Xác 1 Loại Bài Từ {targetName}
        </h3>
        <p className="ek-modal-sub">
          Nếu {targetName} có lá bài bạn gọi tên, họ bắt buộc giao nộp ngay cho
          bạn!
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
          {demandableCodes.map((code) => {
            const spec = KITTENS_CARD_CATALOG[code];
            return (
              <button
                key={code}
                type="button"
                onClick={() => onSelectCode(code)}
                className="ek-code-pick-btn"
              >
                {spec.artUrl ? (
                  <img
                    src={spec.artUrl}
                    alt=""
                    width={32}
                    height={32}
                    className="h-8 w-8 shrink-0 object-contain"
                  />
                ) : (
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[9px] font-black text-white"
                    style={{ backgroundColor: spec.accentColor }}
                  >
                    {spec.glyph}
                  </span>
                )}
                <span className="truncate text-xs font-extrabold text-white">
                  {spec.nameVi}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------- 6. 5-Card Discard Picker / Discard Pile History Viewer ---------- */
export function KittensDiscardModal({
  open,
  pickMode,
  state,
  onPickCard,
  onClose,
}: {
  open: boolean;
  pickMode: boolean;
  state: KittensMatchState;
  onPickCard?: (cardId: string) => void;
  onClose: () => void;
}) {
  if (!open) return null;

  const cards = pickMode
    ? getPickableDiscardCards(state)
    : [...state.discardPile].reverse();

  return (
    <div
      className="ek-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={pickMode ? 'Nhặt Bài Từ Chồng Bỏ' : 'Lịch Sử Chồng Bỏ'}
      onClick={onClose}
    >
      <div
        className="ek-modal-card ek-modal-card--wide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="ek-modal-badge ek-modal-badge--amber">
            <History className="h-4 w-4" aria-hidden="true" />
            <span>
              {pickMode
                ? 'FIVE-CARD COMBO REVIVE'
                : `CHỒNG BỎ (${state.discardCount} LÁ)`}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <h3 className="ek-modal-title mt-2">
          {pickMode
            ? 'Combo 5 Lá Khác Nhau: Nhặt 1 Lá Từ Chồng Bỏ'
            : 'Lịch Sử Bài Đã Đánh (Mới Nhất Trước)'}
        </h3>

        {cards.length === 0 ? (
          <p className="mt-6 text-xs text-slate-300">
            Chưa có lá bài phù hợp trong chồng bỏ.
          </p>
        ) : (
          <div className="mt-4 flex max-h-[55vh] flex-wrap justify-center gap-2.5 overflow-y-auto p-1">
            {cards.map((card) => (
              <KittensCardFace
                key={card.id}
                card={card}
                size="sm"
                playable={pickMode}
                onClick={
                  pickMode && onPickCard ? () => onPickCard(card.id) : undefined
                }
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
