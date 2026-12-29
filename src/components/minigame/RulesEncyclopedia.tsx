'use client';

import {
  Award,
  BookOpen,
  Building2,
  Coins,
  Gavel,
  Handshake,
  Landmark,
  MapPin,
  Scale,
  ShieldCheck,
  Sparkles,
  Train,
  Zap,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

import {
  BOARD_TILES,
  CHANCE_CARDS,
  COLOR_GROUP_PALETTES,
  COMMUNITY_CHEST_CARDS,
  formatVndK,
  MONOPOLY_CONSTANTS,
} from '@/lib/minigame/monopoly/boardData';
import { VN_RULE_PRESETS } from '@/lib/minigame/monopoly/rulesHelpers';
import type { MiniGameSlug } from '@/lib/minigame/registry';
import { cn } from '@/lib/utils';

import { GunnyRulesSection } from '@/components/minigame/gunny/GunnyRulesSection';
import { KittensRulesSection } from '@/components/minigame/kittens/KittensRulesSection';
import {
  getGroupAccentColor,
  getRegionLabelVi,
} from '@/components/minigame/monopoly/monopolyUiHelpers';
import { UnoRulesSection } from '@/components/minigame/uno/UnoRulesSection';

export interface RulesEncyclopediaProps {
  game?: MiniGameSlug;
}

type RegionFilter =
  | 'all'
  | 'north'
  | 'central'
  | 'south'
  | 'transport'
  | 'special';
type DeckTab = 'chance' | 'community_chest';

interface OfficialRuleItem {
  number: string;
  title: string;
  tag: string;
  summary: string;
  details: string[];
}

const OFFICIAL_RULES: readonly OfficialRuleItem[] = [
  {
    number: '01',
    title: 'Khởi đầu & Tiền lương qua Bắt Đầu',
    tag: 'Chuẩn Quốc Tế',
    summary:
      'Mỗi người chơi nhận 15.000K tiền mặt ban đầu tại ô Bắt Đầu (ô 00).',
    details: [
      'Mỗi lần đi qua hoặc dừng lại ô Bắt Đầu, nhận ngay 2.000K từ Ngân Hàng.',
      'Nếu đi vào Tù theo lệnh bài hoặc ô Vào Tù (ô 30), không đi qua Bắt Đầu và không nhận lương.',
      'Luật Nhà tùy chọn "Dừng Đúng Bắt Đầu x2" nâng thưởng thành 4.000K khi dừng chính xác ô 00 (chuyển trận sang chế độ Giao Hữu).',
    ],
  },
  {
    number: '02',
    title: 'Tung xúc xắc đôi & Phạt 3 lần đôi',
    tag: 'Di Chuyển',
    summary:
      'Tung hai viên xúc xắc ra hai mặt giống nhau sẽ được đi thêm một lượt nữa.',
    details: [
      'Tung đôi lần 1 và lần 2: di chuyển, xử lý ô dừng rồi được tung tiếp.',
      'Tung đôi 3 lần liên tiếp trong cùng một lượt: vào thẳng Nhà Tù ngay lập tức, không di chuyển theo lần tung thứ 3 và kết thúc lượt.',
      'Tung đôi để thoát Tù chỉ cho phép di chuyển 1 lần, không được thưởng thêm lượt tung đôi.',
    ],
  },
  {
    number: '03',
    title: 'Mua Đất & Đấu Giá Bắt Buộc',
    tag: 'Đấu Giá',
    summary:
      'Dừng vào ô đất vô chủ mà không mua thì Ngân Hàng lập tức mở phiên đấu giá công khai.',
    details: [
      'Mọi người chơi chưa phá sản đều được tham gia đấu giá, kể cả người vừa từ chối mua và người đang ở trong Tù.',
      'Giá khởi điểm từ 10K, bước giá tối thiểu 10K. Người trả giá cao nhất cuối cùng giành quyền sở hữu.',
      'Nếu tất cả người chơi cùng bỏ lượt ở giá 0, ô đất giữ nguyên trạng thái vô chủ.',
    ],
  },
  {
    number: '04',
    title: 'Tiền thuê Đất, Độc Quyền Nhóm Màu & Nhà Ga',
    tag: 'Thuê Đất',
    summary:
      'Sở hữu trọn bộ một nhóm màu giúp nhân đôi tiền thuê đất trống dù chưa xây nhà.',
    details: [
      'Độc quyền màu (chưa có nhà): tiền thuê x2 trên mọi ô đất chưa thế chấp trong nhóm, kể cả khi một ô anh em khác trong nhóm đang thế chấp.',
      '4 Nhà Ga (Ga Hà Nội, Ga Huế, Ga Đà Nẵng, Ga Sài Gòn): sở hữu 1/2/3/4 ga thu lần lượt 250K / 500K / 1.000K / 2.000K.',
      '2 Công Ty Tiện Ích (Điện Lực & Cấp Nước): sở hữu 1 công ty thu 40K x tổng điểm xúc xắc; đủ 2 công ty thu 100K x tổng điểm xúc xắc.',
      'Ô đang thế chấp luôn thu 0K tiền thuê.',
    ],
  },
  {
    number: '05',
    title: 'Ngân Hàng giới hạn 32 Nhà & 12 Khách Sạn',
    tag: 'Giới Hạn Vật Lý',
    summary:
      'Nguồn cung công trình là hữu hạn, tạo chiến thuật kìm hãm nguồn nhà kinh điển.',
    details: [
      'Toàn bàn chơi chỉ có đúng 32 Nhà và 12 Khách Sạn.',
      'Khi Ngân Hàng hết Nhà (0/32), không ai được xây thêm nhà mới cho đến khi có người nâng cấp lên Khách Sạn (trả 4 nhà về kho) hoặc bán bớt nhà.',
      'Khi Ngân Hàng hết Khách Sạn (0/12), không thể nâng cấp từ 4 nhà lên Khách Sạn.',
    ],
  },
  {
    number: '06',
    title: 'Luật Xây Đều & Bán Đều (Even Build / Sell)',
    tag: 'Xây Dựng',
    summary:
      'Công trình trong cùng một nhóm màu không bao giờ được chênh lệch quá 1 cấp.',
    details: [
      'Chỉ được xây khi sở hữu trọn bộ nhóm màu và KHÔNG có ô nào trong nhóm đang thế chấp.',
      'Phải xây nhà thứ nhất cho tất cả các ô trong nhóm trước khi xây nhà thứ hai, tương tự tới 4 nhà rồi mới nâng cấp Khách Sạn.',
      'Khi bán công trình: nhận lại 50% chi phí xây và phải bán từ ô có nhiều công trình nhất trước để giữ độ chênh tối đa 1 cấp.',
    ],
  },
  {
    number: '07',
    title: 'Tách Khách Sạn khi Ngân Hàng thiếu Nhà',
    tag: 'Chiến Thuật',
    summary:
      'Muốn hạ cấp 1 Khách Sạn về 4 Nhà, Ngân Hàng phải còn tối thiểu 4 Nhà trống.',
    details: [
      'Nếu Ngân Hàng còn >= 4 Nhà: đổi 1 Khách Sạn lấy 4 Nhà và nhận hoàn 50% giá 1 cấp.',
      'Nếu Ngân Hàng có ít hơn 4 Nhà: hệ thống tự tính phương án thanh lý đều xuống mức thấp hơn (3, 2, 1 hoặc 0 nhà) phù hợp đúng số nhà còn trong kho và hoàn đủ 50% cho mọi cấp đã bán.',
    ],
  },
  {
    number: '08',
    title: 'Thế chấp 50%, Chuộc 55% & Phí chuyển nhượng 10%',
    tag: 'Tài Chính',
    summary:
      'Thế chấp đất trống để xoay vòng tiền mặt nhanh, chuộc lại với lãi suất 10%.',
    details: [
      'Chỉ được thế chấp khi toàn bộ nhóm màu đó không còn công trình nào. Nhận ngay 50% giá niêm yết.',
      'Chuộc đất đã thế chấp tốn 110% tiền thế chấp (tương đương 55% giá gốc).',
      'Khi nhận đất đang thế chấp qua Giao Dịch hoặc Thừa Kế Phá Sản, người nhận phải chọn ngay: nộp 10% phí chuyển nhượng để giữ trạng thái thế chấp, HOẶC chuộc luôn 110% để gỡ thế chấp ngay.',
    ],
  },
  {
    number: '09',
    title: '3 Cách Ra Tù & Xác Nhận Thẻ Miễn Tù',
    tag: 'Nhà Tù',
    summary:
      'Ở Tù tối đa 3 lượt, luôn hỏi xác nhận trước khi dùng Thẻ Ra Tù Miễn Phí (không bao giờ tự động tiêu thụ).',
    details: [
      'Khi bị đưa vào Tù (ô 30, thẻ CH12/CC06 hoặc 3 lần đôi) mà đang giữ Thẻ Ra Tù Miễn Phí, hệ thống luôn mở hộp thoại để bạn chủ động chọn Dùng Ngay hoặc Giữ Lại.',
      'Cách 1: Nộp bảo lãnh 500K trước khi tung xúc xắc. Cách 2: Dùng Thẻ Ra Tù Miễn Phí (trả thẻ về cuối bộ bài gốc).',
      'Cách 3: Tung xúc xắc tìm đôi. Nếu hết lượt thứ 3 vẫn không ra đôi, bắt buộc nộp 500K bảo lãnh rồi di chuyển theo số điểm vừa tung.',
      'Khi ở Tù theo luật chuẩn, bạn vẫn được thu tiền thuê đất, xây/bán nhà, thế chấp/chuộc đất, tham gia đấu giá và giao dịch!',
    ],
  },
  {
    number: '10',
    title: '16 Lá Cơ Hội & 16 Lá Khí Vận',
    tag: 'Thẻ Bài',
    summary:
      'Hai bộ bài được xáo chuẩn từ đầu ván, xoay vòng hợp lệ và giữ nguyên 2 thẻ Ra Tù Miễn Phí.',
    details: [
      'Thẻ "Tiến tới Nhà Ga gần nhất" yêu cầu trả gấp đôi tiền thuê nếu ga đã có chủ.',
      'Thẻ "Tiến tới Công Ty Điện/Nước gần nhất" tung xúc xắc mới và trả 100K x tổng điểm nếu đã có chủ.',
      'Thẻ sửa chữa công trình (CH13: 250K/Nhà & 1.000K/KS; CC14: 400K/Nhà & 1.150K/KS) chốt số tiền phải trả tại thời điểm rút bài.',
    ],
  },
  {
    number: '11',
    title: 'Giao Dịch Song Phương (Trade)',
    tag: 'Đàm Phán',
    summary:
      'Người chơi tự do trao đổi tiền mặt, đất trống và Thẻ Ra Tù Miễn Phí.',
    details: [
      'Không được đưa vào giao dịch bất kỳ ô đất nào thuộc nhóm màu đang có Nhà hoặc Khách Sạn.',
      'Đất đang thế chấp vẫn được phép giao dịch; bên nhận sẽ xử lý lựa chọn 10% phí chuyển nhượng hoặc 110% chuộc ngay sau khi đồng ý.',
      'Các Bot AI đánh giá đề nghị dựa trên giá trị độc quyền màu, tiền mặt và độ khó.',
    ],
  },
  {
    number: '12',
    title: 'Đỗ Xe Miễn Phí & Thuế',
    tag: 'Luật Chuẩn',
    summary:
      'Theo luật chuẩn quốc tế, Đỗ Xe Miễn Phí chỉ là ô nghỉ an toàn, không tích tiền phạt.',
    details: [
      'Thuế Thu Nhập (ô 04) nộp 2.000K và Thuế Đặc Biệt (ô 38) nộp 1.000K vào Ngân Hàng.',
      'Bạn có thể bật Luật Nhà "Quỹ Đỗ Xe Miễn Phí" ở sảnh nếu muốn trải nghiệm gom tiền thuế/phạt vào ô 20 (trận sẽ gắn nhãn Giao Hữu).',
    ],
  },
  {
    number: '13',
    title: 'Thanh Lý Nợ & Chống Phá Sản Giả',
    tag: 'Phá Sản',
    summary:
      'Không thể tự ý tuyên bố phá sản khi tổng tài sản thanh lý vẫn đủ trả khoản nợ.',
    details: [
      'Khi thiếu tiền mặt trả nợ, bạn bắt buộc bán bớt nhà/khách sạn, thế chấp đất hoặc giao dịch để xoay đủ tiền.',
      'Nút "Tuyên Bố Phá Sản" chỉ mở khi toàn bộ tiền mặt + giá bán 50% nhà + 50% thế chấp vẫn nhỏ hơn khoản nợ.',
    ],
  },
  {
    number: '14',
    title: 'Chuyển giao Tài sản khi Phá Sản',
    tag: 'Thừa Kế',
    summary:
      'Tài sản người phá sản thuộc về chủ nợ hoặc trả về Ngân Hàng đấu giá.',
    details: [
      'Phá sản vì nợ người chơi khác: toàn bộ tiền mặt còn lại, sổ đỏ và Thẻ Ra Tù chuyển thẳng cho chủ nợ (công trình đã bán thành tiền trước đó). Chủ nợ xử lý phí chuyển nhượng 10% cho các ô đang thế chấp.',
      'Phá sản vì nợ Ngân Hàng: mọi đất đai quay về Ngân Hàng, gỡ sạch thế chấp và đưa ra đấu giá ngay lập tức cho những người chơi còn lại.',
    ],
  },
  {
    number: '15',
    title: 'Điều Kiện Chiến Thắng & Xếp Hạng ELO',
    tag: 'Xếp Hạng',
    summary:
      'Người sống sót cuối cùng giành ngôi Tỷ Phú, hoặc xếp hạng theo tổng tài sản ròng nếu hết giới hạn lượt.',
    details: [
      'Tài sản ròng = Tiền mặt + Giá niêm yết đất chưa thế chấp + Giá trị thế chấp đất đang thế chấp + 100% giá xây công trình.',
      'Cả Thành viên đã đăng nhập lẫn Khách chơi ngay đều được ghi nhận điểm cao nhất và ELO trên Bảng Xếp Hạng.',
    ],
  },
];

export function RulesEncyclopedia({
  game = 'monopoly',
}: RulesEncyclopediaProps) {
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('all');
  const [deckTab, setDeckTab] = useState<DeckTab>('chance');

  const filteredTiles = useMemo(() => {
    return BOARD_TILES.filter((tile) => {
      if (regionFilter === 'all') return true;
      if (regionFilter === 'north')
        return tile.type === 'property' && tile.region === 'north';
      if (regionFilter === 'central')
        return tile.type === 'property' && tile.region === 'central';
      if (regionFilter === 'south')
        return tile.type === 'property' && tile.region === 'south';
      if (regionFilter === 'transport') {
        return tile.type === 'railroad' || tile.type === 'utility';
      }
      return (
        tile.type === 'go' ||
        tile.type === 'jail' ||
        tile.type === 'free_parking' ||
        tile.type === 'go_to_jail' ||
        tile.type === 'tax' ||
        tile.type === 'chance' ||
        tile.type === 'community_chest'
      );
    });
  }, [regionFilter]);

  if (game === 'gunny') {
    return <GunnyRulesSection />;
  }
  if (game === 'uno') {
    return <UnoRulesSection />;
  }
  if (game === 'kittens') {
    return <KittensRulesSection />;
  }

  const activeCards =
    deckTab === 'chance' ? CHANCE_CARDS : COMMUNITY_CHEST_CARDS;

  return (
    <div className="space-y-8">
      {/* Overview banner */}
      <section className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-950 p-5 text-white shadow-xl sm:p-7">
        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-200">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              Cẩm Nang Luật Chuẩn 100%
            </span>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Luật Chơi Ai Là Tỷ Phú? (Phiên Bản Việt Nam{' '}
              <span className="whitespace-nowrap">40 Ô)</span>
            </h2>
            <p className="text-sm leading-relaxed text-emerald-100/90">
              Áp dụng đầy đủ 15 điều luật Cờ Tỷ Phú chuẩn quốc tế: giới hạn 32
              Nhà / 12 Khách Sạn, Xây Đều / Bán Đều, Đấu Giá Bắt Buộc, Thế Chấp
              50% / Chuộc 55% / Phí chuyển nhượng 10%, 3 cách ra Tù và hệ thống
              chống phá sản giả.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:w-[400px] lg:grid-cols-2">
            {[
              {
                label: 'Vốn Khởi Đầu',
                val: formatVndK(MONOPOLY_CONSTANTS.STARTING_CASH),
                cls: 'text-lg text-amber-300',
              },
              {
                label: 'Lương Qua Bắt Đầu',
                val: formatVndK(MONOPOLY_CONSTANTS.GO_SALARY),
                cls: 'text-lg text-amber-300',
              },
              {
                label: 'Kho Ngân Hàng',
                val: `${MONOPOLY_CONSTANTS.MAX_BANK_HOUSES} Nhà · ${MONOPOLY_CONSTANTS.MAX_BANK_HOTELS} KS`,
                cls: 'text-sm text-white',
              },
              {
                label: 'Tiền Bảo Lãnh Tù',
                val: formatVndK(MONOPOLY_CONSTANTS.JAIL_BAIL),
                cls: 'text-lg text-amber-300',
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm"
              >
                <p className="text-[11px] font-medium text-emerald-200">
                  {item.label}
                </p>
                <p className={cn('mt-0.5 font-bold', item.cls)}>{item.val}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 15 Official Rules */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
            <Scale className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[var(--ink-primary)] sm:text-xl">
              15 Điều Luật Chuẩn Xếp Hạng
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Được kiểm chứng đồng bộ 100% giữa máy chủ và động cơ chạy cục bộ
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {OFFICIAL_RULES.map((rule) => (
            <article
              key={rule.number}
              className="flex flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm transition hover:border-amber-500/40"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-xs font-extrabold text-white">
                  {rule.number}
                </span>
                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  {rule.tag}
                </span>
              </div>
              <h4 className="mt-3 text-base font-bold text-[var(--ink-primary)]">
                {rule.title}
              </h4>
              <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                {rule.summary}
              </p>
              <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {rule.details.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* Authentic Vietnamese Extended Rules Section */}
      <section className="space-y-4 rounded-2xl border border-amber-500/35 bg-[var(--surface-card)] p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:bg-amber-400/20 dark:text-amber-300">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[var(--ink-primary)] sm:text-xl">
                Luật Cờ Tỷ Phú Việt Nam Mở Rộng
              </h3>
              <p className="text-xs text-[var(--ink-secondary)]">
                Các tùy chọn thân quen của Cờ Tỷ Phú Sato, Phương Nga & ZingPlay
                (mặc định TẮT để bảo toàn 100% ELO Xếp Hạng)
              </p>
            </div>
          </div>
          <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300">
            3 Bộ Luật Nhanh 1 Chạm
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {VN_RULE_PRESETS.map((preset) => (
            <div
              key={preset.id}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold text-[var(--ink-primary)]">
                  {preset.labelVi}
                </h4>
                <span className="rounded-full bg-emerald-600/15 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                  {preset.badgeVi}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {preset.descVi}
              </p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(
            [
              {
                title: 'Thuế Thu Nhập 2.000K hoặc 10% (Ô 04)',
                tag: 'Cổ Điển Sato',
                body: 'Khi dừng vào ô 04 Thuế Thu Nhập, hệ thống dừng lại để bạn chọn nộp cố định 2.000K hoặc 10% tổng tài sản ròng. Rất có lợi ở đầu ván khi tài sản còn thấp!',
              },
              {
                title: 'Ở Tù Không Thu Tiền Thuê Đất',
                tag: 'Luật Gia Đình VN',
                body: 'Khi chủ sở hữu đang ngồi trong Nhà Tù (ô 10), đối thủ dừng trúng đất, nhà ga hoặc công ty tiện ích của người đó sẽ được miễn 0K tiền thuê.',
              },
              {
                title: 'Bỏ Qua Đấu Giá Khi Không Mua Đất',
                tag: 'Cờ Tỷ Phú Truyền Thống',
                body: 'Từ chối mua ô đất vô chủ sẽ kết thúc pha mua ngay lập tức mà không mở phiên đấu giá bắt buộc, phù hợp các ván chơi nhẹ nhàng cùng gia đình.',
              },
              {
                title: 'Thắng Nhanh 3 Bộ Màu hoặc Đủ 4 Nhà Ga',
                tag: 'Chuẩn ZingPlay',
                body: 'Hoàn thành 3 nhóm màu độc quyền HOẶC sở hữu trọn bộ 4 Nhà Ga (Hà Nội, Huế, Đà Nẵng, Sài Gòn) sẽ kích hoạt chiến thắng tức thì ngay trong lượt!',
              },
            ] as const
          ).map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-[var(--ink-primary)]">
                  {item.title}
                </h4>
                <span className="shrink-0 rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                  {item.tag}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 40 Vietnamese Board Tiles Directory */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:bg-amber-400/20 dark:text-amber-300">
              <MapPin className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[var(--ink-primary)] sm:text-xl">
                Bản Đồ 40 Ô Danh Thắng Việt Nam
              </h3>
              <p className="text-xs text-[var(--ink-secondary)]">
                22 danh thắng 8 nhóm màu, 4 Nhà Ga Bắc Nam, 2 Công Ty Tiện Ích
                và 12 ô sự kiện
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: 'Tất cả (40)' },
                { id: 'north', label: 'Miền Bắc' },
                { id: 'central', label: 'Miền Trung' },
                { id: 'south', label: 'Miền Nam' },
                { id: 'transport', label: 'Ga & Tiện Ích' },
                { id: 'special', label: 'Ô Đặc Biệt' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRegionFilter(tab.id)}
                className={cn(
                  'min-h-[44px] rounded-xl px-3.5 text-xs font-semibold transition',
                  regionFilter === tab.id
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:border-emerald-500/40 hover:text-[var(--ink-primary)]',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredTiles.map((tile) => {
            const accent = getGroupAccentColor(tile);
            const group = tile.colorGroup
              ? COLOR_GROUP_PALETTES[tile.colorGroup]
              : null;
            return (
              <div
                key={tile.index}
                className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm"
              >
                <div
                  className="flex items-center justify-between px-3 py-1.5 text-xs font-bold"
                  style={{
                    backgroundColor: accent,
                    color: group ? group.textHex : '#FFFFFF',
                  }}
                >
                  <span>
                    #{String(tile.index).padStart(2, '0')} ·{' '}
                    {group ? group.nameVi : tile.code}
                  </span>
                  {tile.price ? <span>{formatVndK(tile.price)}</span> : null}
                </div>
                <div className="space-y-1.5 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-bold text-[var(--ink-primary)]">
                      {tile.nameVi}
                    </h4>
                    {tile.region ? (
                      <span className="shrink-0 rounded-md bg-[var(--surface-elevated)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                        {getRegionLabelVi(tile.region)}
                      </span>
                    ) : null}
                  </div>
                  {tile.subtitleVi ? (
                    <p className="text-xs text-[var(--ink-secondary)]">
                      {tile.subtitleVi}
                    </p>
                  ) : null}
                  {tile.rents ? (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--ink-secondary)]">
                      <span>Thuê gốc: {formatVndK(tile.rents[0])}</span>
                      <span>Khách sạn: {formatVndK(tile.rents[5])}</span>
                      {tile.houseCost ? (
                        <span>Giá nhà: {formatVndK(tile.houseCost)}</span>
                      ) : null}
                    </div>
                  ) : tile.type === 'railroad' ? (
                    <div className="flex items-center gap-1.5 border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--ink-secondary)]">
                      <Train
                        className="h-3.5 w-3.5 text-emerald-600"
                        aria-hidden="true"
                      />
                      <span>250K / 500K / 1.000K / 2.000K theo số Ga</span>
                    </div>
                  ) : tile.type === 'utility' ? (
                    <div className="flex items-center gap-1.5 border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--ink-secondary)]">
                      <Zap
                        className="h-3.5 w-3.5 text-amber-600"
                        aria-hidden="true"
                      />
                      <span>40K x xúc xắc (100K nếu sở hữu cả 2)</span>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 16 Chance & 16 Community Chest Cards */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-700 dark:bg-orange-400/20 dark:text-orange-300">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[var(--ink-primary)] sm:text-xl">
                Bộ Bài 16 Cơ Hội & 16 Khí Vận
              </h3>
              <p className="text-xs text-[var(--ink-secondary)]">
                Tra cứu toàn bộ 32 lá bài chuẩn xuất hiện trong ván đấu
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDeckTab('chance')}
              className={cn(
                'min-h-[44px] rounded-xl px-4 text-xs font-bold transition',
                deckTab === 'chance'
                  ? 'bg-orange-600 text-white shadow-sm'
                  : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)]',
              )}
            >
              16 Lá Cơ Hội
            </button>
            <button
              type="button"
              onClick={() => setDeckTab('community_chest')}
              className={cn(
                'min-h-[44px] rounded-xl px-4 text-xs font-bold transition',
                deckTab === 'community_chest'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)]',
              )}
            >
              16 Lá Khí Vận
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {activeCards.map((card) => (
            <div
              key={card.id}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3.5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    'rounded-md px-2 py-0.5 text-[11px] font-bold',
                    card.deck === 'chance'
                      ? 'bg-orange-500/15 text-orange-700 dark:text-orange-300'
                      : 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
                  )}
                >
                  {card.id}
                </span>
                <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                  {card.deck === 'chance' ? 'Cơ Hội' : 'Khí Vận'}
                </span>
              </div>
              <h4 className="mt-2 text-sm font-bold text-[var(--ink-primary)]">
                {card.titleVi}
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {card.textVi}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Leaderboard Scoring & ELO Formula */}
      <section className="rounded-2xl border border-amber-500/30 bg-[var(--surface-card)] p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:bg-amber-400/20 dark:text-amber-300">
            <Award className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[var(--ink-primary)] sm:text-xl">
              Công Thức Điểm Xếp Hạng & Hệ Số ELO
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Minh bạch cho cả Thành viên đã đăng nhập và Khách chơi ngay
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
            <h4 className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
              <Coins className="h-4 w-4 text-amber-500" aria-hidden="true" />
              Điểm Trận Đấu (Match Score)
            </h4>
            <p className="font-mono mt-2 rounded-lg bg-emerald-950/10 px-3 py-2 text-xs text-[var(--ink-primary)] dark:bg-emerald-400/10">
              Điểm = (TàiSảnRòng + ThưởngHạng + LoạiĐốiThủ + HiệuSuấtLượt +
              CôngTrình) x HệSốChếĐộ x HệSốLuật
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-[var(--ink-secondary)]">
              <li>
                Hạng 1: +10.000 điểm; Hạng 2 (từ 3 người): +3.000 điểm; Hạng 3
                (4 người): +1.000 điểm.
              </li>
              <li>Mỗi đối thủ bị bạn đẩy vào phá sản: +2.500 điểm.</li>
              <li>
                Công trình & Độc quyền cuối trận: +1.500 mỗi bộ màu, +500 mỗi
                Khách Sạn, +150 mỗi Nhà.
              </li>
              <li>
                Thưởng tốc độ thắng nhanh (Hạng 1 trước 120 lượt): (120 - số
                lượt) x 50 điểm (tối đa +6.000).
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
            <h4 className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
              <ShieldCheck
                className="h-4 w-4 text-emerald-600"
                aria-hidden="true"
              />
              Hệ Số Chế Độ & Biến Động ELO
            </h4>
            <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
              {[
                {
                  t: 'Đấu Online Nhiều Người',
                  d: 'Hệ số điểm x1.25 · ELO K=32',
                  c: 'text-emerald-600 dark:text-emerald-400',
                },
                {
                  t: 'Bot AI Khó / TB / Dễ',
                  d: 'x1.15 / x1.00 / x0.85 (ELO K x0.80)',
                  c: 'text-amber-700 dark:text-amber-300',
                },
                {
                  t: 'Luật Chuẩn Xếp Hạng',
                  d: 'Hệ số điểm x1.00 · ELO chuẩn',
                  c: 'text-emerald-600 dark:text-emerald-400',
                },
                {
                  t: 'Giao Hữu (Luật Nhà)',
                  d: 'Hệ số điểm x0.80 · ELO K x0.75',
                  c: 'text-amber-700 dark:text-amber-300',
                },
              ].map((row) => (
                <div
                  key={row.t}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2.5"
                >
                  <p className="font-bold text-[var(--ink-primary)]">{row.t}</p>
                  <p className={row.c}>{row.d}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[var(--ink-secondary)]">
              <span className="inline-flex items-center gap-1">
                <Building2
                  className="h-3.5 w-3.5 text-emerald-600"
                  aria-hidden="true"
                />
                32 Nhà / 12 KS
              </span>
              <span className="inline-flex items-center gap-1">
                <Gavel
                  className="h-3.5 w-3.5 text-amber-600"
                  aria-hidden="true"
                />
                Đấu giá bắt buộc
              </span>
              <span className="inline-flex items-center gap-1">
                <Handshake
                  className="h-3.5 w-3.5 text-sky-600"
                  aria-hidden="true"
                />
                Giao dịch công bằng
              </span>
              <span className="inline-flex items-center gap-1">
                <Landmark
                  className="h-3.5 w-3.5 text-rose-600"
                  aria-hidden="true"
                />
                Chống phá sản giả
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
