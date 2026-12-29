import type {
  CardSentiment,
  MonopolyCardSpec,
  MonopolyGameState,
} from '@/lib/minigame/monopoly/types';

export const CHANCE_CARDS: readonly MonopolyCardSpec[] = [
  {
    id: 'CH01',
    deck: 'chance',
    titleVi: 'Tiến Về Bắt Đầu',
    titleEn: 'Advance to GO',
    titleJa: 'スタートへ進む',
    textVi: 'Tiến thẳng về ô Bắt Đầu và nhận lương 2.000K.',
    textEn: 'Advance to GO and collect 2,000K salary.',
    textJa: 'スタート(GO)へ進み、2,000Kを受け取る。',
    sentiment: 'positive',
    effect: 'move_to',
    targetTile: 0,
    passGoSalary: true,
  },
  {
    id: 'CH02',
    deck: 'chance',
    titleVi: 'Du Thuyền Vịnh Hạ Long',
    titleEn: 'Cruise to Ha Long Bay',
    titleJa: 'ハロン湾へ移動',
    textVi: 'Tiến tới Vịnh Hạ Long (ô 24). Nếu đi qua Bắt Đầu, nhận 2.000K.',
    textEn: 'Advance to Ha Long Bay (tile 24). Collect 2,000K if you pass GO.',
    textJa: 'ハロン湾(24)へ進む。スタート通過で2,000K獲得。',
    sentiment: 'neutral',
    effect: 'move_to',
    targetTile: 24,
    passGoSalary: true,
  },
  {
    id: 'CH03',
    deck: 'chance',
    titleVi: 'Hành Trình Cố Đô Huế',
    titleEn: 'Advance to Imperial City of Hue',
    titleJa: 'フエ王宮へ進む',
    textVi: 'Tiến tới Cố Đô Huế (ô 11). Nếu đi qua Bắt Đầu, nhận 2.000K.',
    textEn:
      'Advance to Imperial City of Hue (tile 11). Collect 2,000K if you pass GO.',
    textJa: 'フエ王宮(11)へ進む。スタート通過で2,000K獲得。',
    sentiment: 'neutral',
    effect: 'move_to',
    targetTile: 11,
    passGoSalary: true,
  },
  {
    id: 'CH04',
    deck: 'chance',
    titleVi: 'Đỉnh Cao Landmark 81',
    titleEn: 'Advance to Landmark 81',
    titleJa: 'ランドマーク81へ進む',
    textVi: 'Tiến thẳng tới Landmark 81 (ô 39).',
    textEn: 'Take a walk to Landmark 81 (tile 39).',
    textJa: 'ランドマーク81(39)へ直行する。',
    sentiment: 'neutral',
    effect: 'move_to',
    targetTile: 39,
    passGoSalary: true,
  },
  {
    id: 'CH05',
    deck: 'chance',
    titleVi: 'Chuyến Tàu Ga Hà Nội',
    titleEn: 'Trip to Hanoi Station',
    titleJa: 'ハノイ駅へ出張',
    textVi: 'Đi tàu tới Ga Hà Nội (ô 5). Nếu đi qua Bắt Đầu, nhận 2.000K.',
    textEn:
      'Take a trip to Hanoi Station (tile 5). Collect 2,000K if you pass GO.',
    textJa: 'ハノイ駅(5)へ進む。スタート通過で2,000K獲得。',
    sentiment: 'neutral',
    effect: 'move_to',
    targetTile: 5,
    passGoSalary: true,
  },
  {
    id: 'CH06',
    deck: 'chance',
    titleVi: 'Tàu Tốc Hành Bắc Nam',
    titleEn: 'Advance to Nearest Railroad',
    titleJa: '最寄りの駅へ進む',
    textVi:
      'Tiến tới Nhà Ga gần nhất. Nếu đã có chủ, trả gấp đôi tiền thuê.',
    textEn:
      'Advance to the nearest Railroad. If owned, pay twice the rental.',
    textJa: '最寄りの駅へ進む。所有者がいる場合は通行料2倍。',
    sentiment: 'neutral',
    effect: 'move_nearest_railroad',
    passGoSalary: true,
  },
  {
    id: 'CH07',
    deck: 'chance',
    titleVi: 'Vé Tàu Ưu Tiên',
    titleEn: 'Express Railroad Pass',
    titleJa: '特急パスで最寄り駅へ',
    textVi:
      'Tiến tới Nhà Ga gần nhất. Nếu đã có chủ, trả gấp đôi tiền thuê.',
    textEn:
      'Advance to the nearest Railroad. If owned, pay twice the rental.',
    textJa: '最寄りの駅へ進む。所有者がいる場合は通行料2倍。',
    sentiment: 'neutral',
    effect: 'move_nearest_railroad',
    passGoSalary: true,
  },
  {
    id: 'CH08',
    deck: 'chance',
    titleVi: 'Kiểm Định Hạ Tầng',
    titleEn: 'Advance to Nearest Utility',
    titleJa: '最寄りの公共会社へ',
    textVi:
      'Tiến tới Công Ty Điện hoặc Nước gần nhất. Nếu có chủ, tung xúc xắc mới và trả 100K x tổng điểm.',
    textEn:
      'Advance to nearest Utility. If owned, roll dice and pay 100K times total.',
    textJa:
      '最寄りの電力・水道会社へ。所有時は新ロール目x100Kを支払う。',
    sentiment: 'neutral',
    effect: 'move_nearest_utility',
    passGoSalary: true,
  },
  {
    id: 'CH09',
    deck: 'chance',
    titleVi: 'Cổ Tức Ngân Hàng',
    titleEn: 'Bank Pays Dividend',
    titleJa: '銀行配当金',
    textVi: 'Ngân hàng trả cổ tức cho bạn 500K.',
    textEn: 'Bank pays you a dividend of 500K.',
    textJa: '銀行から配当金 500K を受け取る。',
    sentiment: 'positive',
    effect: 'collect_bank',
    amount: 500,
  },
  {
    id: 'CH10',
    deck: 'chance',
    titleVi: 'Thẻ Ra Tù Miễn Phí',
    titleEn: 'Get Out of Jail Free',
    titleJa: '釈放カード',
    textVi:
      'Giữ lá bài này để ra tù miễn phí hoặc giao dịch với người chơi khác.',
    textEn: 'Keep this card to leave Jail free, or trade it to another player.',
    textJa: '刑務所から無料で出られるカード。交渉で譲渡も可能。',
    sentiment: 'positive',
    effect: 'get_out_of_jail_free',
  },
  {
    id: 'CH11',
    deck: 'chance',
    titleVi: 'Kẹt Xe Giờ Cao Điểm',
    titleEn: 'Go Back 3 Spaces',
    titleJa: '3マス戻る',
    textVi: 'Lùi lại 3 ô và thực hiện hiệu ứng của ô mới dừng.',
    textEn: 'Go back 3 spaces and resolve the tile you land on.',
    textJa: '3マス戻り、止まったマスの指示に従う。',
    sentiment: 'neutral',
    effect: 'move_back',
    steps: 3,
  },
  {
    id: 'CH12',
    deck: 'chance',
    titleVi: 'Vào Tù Ngay Lập Tức',
    titleEn: 'Go Directly to Jail',
    titleJa: '刑務所へ直行',
    textVi: 'Đi thẳng vào Nhà Tù. Không đi qua ô Bắt Đầu, không nhận 2.000K.',
    textEn: 'Go directly to Jail. Do not pass GO, do not collect 2,000K.',
    textJa: 'スタートを通過せず刑務所へ直行。2,000Kはもらえない。',
    sentiment: 'negative',
    effect: 'go_to_jail',
  },
  {
    id: 'CH13',
    deck: 'chance',
    titleVi: 'Trùng Tu Bất Động Sản',
    titleEn: 'General Property Repairs',
    titleJa: '不動産の改修工事',
    textVi:
      'Sửa chữa tất cả tài sản: trả 250K cho mỗi Nhà và 1.000K cho mỗi Khách Sạn.',
    textEn: 'Make general repairs: pay 250K per House and 1,000K per Hotel.',
    textJa: '所有物件を改修: 家1軒につき250K、ホテル1軒につき1,000K。',
    sentiment: 'negative',
    effect: 'street_repairs',
    perHouse: 250,
    perHotel: 1_000,
  },
  {
    id: 'CH14',
    deck: 'chance',
    titleVi: 'Phạt Quá Tốc Độ',
    titleEn: 'Speeding Fine',
    titleJa: 'スピード違反の罰金',
    textVi: 'Nộp phạt vi phạm giao thông 150K.',
    textEn: 'Pay a speeding fine of 150K.',
    textJa: '交通違反の罰金 150K を支払う。',
    sentiment: 'negative',
    effect: 'pay_bank',
    amount: 150,
  },
  {
    id: 'CH15',
    deck: 'chance',
    titleVi: 'Chủ Tịch Hội Đồng',
    titleEn: 'Elected Chairman of the Board',
    titleJa: '取締役会議長に選出',
    textVi:
      'Bạn được bầu làm Chủ tịch! Trả mỗi người chơi đang thi đấu 500K.',
    textEn:
      'You are elected Chairman of the Board. Pay each active player 500K.',
    textJa: '議長就任祝いとして各プレイヤーに 500K ずつ支払う。',
    sentiment: 'negative',
    effect: 'pay_each_player',
    amount: 500,
  },
  {
    id: 'CH16',
    deck: 'chance',
    titleVi: 'Đáo Hạn Trái Phiếu',
    titleEn: 'Building Loan Matures',
    titleJa: '建築債券の満期',
    textVi: 'Khoản đầu tư xây dựng đáo hạn, nhận ngay 1.500K.',
    textEn: 'Your building and loan matures. Collect 1,500K.',
    textJa: '投資が満期を迎え、1,500K を受け取る。',
    sentiment: 'positive',
    effect: 'collect_bank',
    amount: 1_500,
  },
] as const;

export const COMMUNITY_CHEST_CARDS: readonly MonopolyCardSpec[] = [
  {
    id: 'CC01',
    deck: 'community_chest',
    titleVi: 'Khởi Hành Thuận Lợi',
    titleEn: 'Advance to GO',
    titleJa: 'スタートへ進む',
    textVi: 'Tiến thẳng về ô Bắt Đầu và nhận lương 2.000K.',
    textEn: 'Advance to GO and collect 2,000K salary.',
    textJa: 'スタート(GO)へ進み、2,000Kを受け取る。',
    sentiment: 'positive',
    effect: 'move_to',
    targetTile: 0,
    passGoSalary: true,
  },
  {
    id: 'CC02',
    deck: 'community_chest',
    titleVi: 'Sai Sót Ngân Hàng Có Lợi',
    titleEn: 'Bank Error in Your Favor',
    titleJa: '銀行の計算ミス',
    textVi: 'Ngân hàng đối soát có lợi cho bạn, nhận 2.000K.',
    textEn: 'Bank error in your favor. Collect 2,000K.',
    textJa: '銀行の手違いにより 2,000K を受け取る。',
    sentiment: 'positive',
    effect: 'collect_bank',
    amount: 2_000,
  },
  {
    id: 'CC03',
    deck: 'community_chest',
    titleVi: 'Khám Sức Khỏe Định Kỳ',
    titleEn: 'Doctor Fee',
    titleJa: '診察費の支払い',
    textVi: 'Thanh toán chi phí phòng khám 500K.',
    textEn: 'Pay doctor fee of 500K.',
    textJa: '診察料 500K を支払う。',
    sentiment: 'negative',
    effect: 'pay_bank',
    amount: 500,
  },
  {
    id: 'CC04',
    deck: 'community_chest',
    titleVi: 'Chốt Lời Cổ Phiếu',
    titleEn: 'Sale of Stock',
    titleJa: '株式売却益',
    textVi: 'Bán cổ phiếu công nghệ sinh lời, nhận 500K.',
    textEn: 'From sale of stock you receive 500K.',
    textJa: '株式売却により 500K を獲得。',
    sentiment: 'positive',
    effect: 'collect_bank',
    amount: 500,
  },
  {
    id: 'CC05',
    deck: 'community_chest',
    titleVi: 'Thẻ Ra Tù Miễn Phí',
    titleEn: 'Get Out of Jail Free',
    titleJa: '釈放カード',
    textVi:
      'Giữ lá bài này để ra tù miễn phí hoặc giao dịch với người chơi khác.',
    textEn: 'Keep this card to leave Jail free, or trade it to another player.',
    textJa: '刑務所から無料で出られるカード。交渉で譲渡も可能。',
    sentiment: 'positive',
    effect: 'get_out_of_jail_free',
  },
  {
    id: 'CC06',
    deck: 'community_chest',
    titleVi: 'Vào Tù Ngay Lập Tức',
    titleEn: 'Go Directly to Jail',
    titleJa: '刑務所へ直行',
    textVi: 'Vào Tù ngay! Không đi qua Bắt Đầu và không nhận 2.000K.',
    textEn: 'Go directly to Jail. Do not pass GO, do not collect 2,000K.',
    textJa: 'スタートを通過せず刑務所へ直行。2,000Kはもらえない。',
    sentiment: 'negative',
    effect: 'go_to_jail',
  },
  {
    id: 'CC07',
    deck: 'community_chest',
    titleVi: 'Quỹ Du Lịch Đáo Hạn',
    titleEn: 'Holiday Fund Matures',
    titleJa: '積立金の満期',
    textVi: 'Quỹ tiết kiệm du lịch đáo hạn, nhận 1.000K.',
    textEn: 'Holiday fund matures. Receive 1,000K.',
    textJa: '旅行積立金が満期となり 1,000K を受け取る。',
    sentiment: 'positive',
    effect: 'collect_bank',
    amount: 1_000,
  },
  {
    id: 'CC08',
    deck: 'community_chest',
    titleVi: 'Hoàn Thuế Thu Nhập',
    titleEn: 'Income Tax Refund',
    titleJa: '所得税の還付',
    textVi: 'Nhận tiền hoàn thuế thu nhập cá nhân 200K.',
    textEn: 'Income tax refund. Collect 200K.',
    textJa: '所得税の還付金 200K を受け取る。',
    sentiment: 'positive',
    effect: 'collect_bank',
    amount: 200,
  },
  {
    id: 'CC09',
    deck: 'community_chest',
    titleVi: 'Chúc Mừng Sinh Nhật',
    titleEn: 'It Is Your Birthday',
    titleJa: 'お誕生日おめでとう',
    textVi: 'Hôm nay là sinh nhật bạn! Mỗi người chơi mừng bạn 100K.',
    textEn: 'It is your birthday! Collect 100K from every active player.',
    textJa: 'あなたの誕生日！各プレイヤーから 100K ずつもらう。',
    sentiment: 'positive',
    effect: 'collect_each_player',
    amount: 100,
  },
  {
    id: 'CC10',
    deck: 'community_chest',
    titleVi: 'Bảo Hiểm Nhân Thọ Đáo Hạn',
    titleEn: 'Life Insurance Matures',
    titleJa: '生命保険の満期',
    textVi: 'Hợp đồng bảo hiểm đáo hạn, nhận 1.000K.',
    textEn: 'Life insurance matures. Collect 1,000K.',
    textJa: '生命保険の満期金 1,000K を受け取る。',
    sentiment: 'positive',
    effect: 'collect_bank',
    amount: 1_000,
  },
  {
    id: 'CC11',
    deck: 'community_chest',
    titleVi: 'Đóng Học Phí',
    titleEn: 'School Fees',
    titleJa: '学費の支払い',
    textVi: 'Đóng học phí khóa đào tạo quản trị: trả 500K.',
    textEn: 'Pay school fees of 500K.',
    textJa: 'ビジネス講座の学費 500K を支払う。',
    sentiment: 'negative',
    effect: 'pay_bank',
    amount: 500,
  },
  {
    id: 'CC12',
    deck: 'community_chest',
    titleVi: 'Phí Tư Vấn Pháp Lý',
    titleEn: 'Consultancy Fee',
    titleJa: 'コンサルティング報酬',
    textVi: 'Nhận thù lao tư vấn dự án 250K.',
    textEn: 'Receive 250K consultancy fee.',
    textJa: '技術コンサルティング報酬 250K を受け取る。',
    sentiment: 'positive',
    effect: 'collect_bank',
    amount: 250,
  },
  {
    id: 'CC13',
    deck: 'community_chest',
    titleVi: 'Khám Sức Khỏe Tổng Quát',
    titleEn: 'Hospital Fees',
    titleJa: '健康診断・入院費の支払い',
    textVi: 'Thanh toán gói khám sức khỏe cao cấp 1.000K.',
    textEn: 'Pay hospital fees of 1,000K.',
    textJa: '病院の治療費 1,000K を支払う。',
    sentiment: 'negative',
    effect: 'pay_bank',
    amount: 1_000,
  },
  {
    id: 'CC14',
    deck: 'community_chest',
    titleVi: 'Phí Nâng Cấp Đường Phố',
    titleEn: 'Street Repairs Assessment',
    titleJa: '道路整備の負担金',
    textVi:
      'Đóng phí chỉnh trang đô thị: 400K mỗi Nhà và 1.150K mỗi Khách Sạn.',
    textEn:
      'Assessed for street repairs: 400K per House and 1,150K per Hotel.',
    textJa: '道路整備費: 家1軒につき400K、ホテル1軒につき1,150K。',
    sentiment: 'negative',
    effect: 'street_repairs',
    perHouse: 400,
    perHotel: 1_150,
  },
  {
    id: 'CC15',
    deck: 'community_chest',
    titleVi: 'Giải Nhì Hackathon',
    titleEn: 'Second Prize in Contest',
    titleJa: 'ハッカソン準優勝',
    textVi: 'Bạn giành giải nhì cuộc thi sáng tạo, nhận 100K.',
    textEn: 'You won second prize in a coding contest. Collect 100K.',
    textJa: 'コンテストで準優勝し、賞金 100K を獲得。',
    sentiment: 'positive',
    effect: 'collect_bank',
    amount: 100,
  },
  {
    id: 'CC16',
    deck: 'community_chest',
    titleVi: 'Thừa Kế Gia Sản',
    titleEn: 'You Inherit 1,000K',
    titleJa: '遺産相続',
    textVi: 'Bạn được thừa kế khoản gia sản trị giá 1.000K.',
    textEn: 'You inherit 1,000K.',
    textJa: '遺産として 1,000K を相続する。',
    sentiment: 'positive',
    effect: 'collect_bank',
    amount: 1_000,
  },
] as const;

export const CARD_BY_ID: Record<string, MonopolyCardSpec> = Object.fromEntries(
  [...CHANCE_CARDS, ...COMMUNITY_CHEST_CARDS].map((card) => [card.id, card]),
);

const RAILROAD_INDICES = [5, 15, 25, 35] as const;
const UTILITY_INDICES = [12, 28] as const;
const TAX_INDICES = new Set([4, 38]);

/**
 * Resolves the runtime emotional sentiment of a drawn card for VFX and audio.
 * Travel cards become 'negative' when the destination is an opponent's
 * unmortgaged property or tax tile, 'positive' when passing GO / unowned / own
 * property, and 'neutral' otherwise.
 */
export function resolveCardSentiment(
  state: Pick<MonopolyGameState, 'players' | 'properties'> & {
    rules?: MonopolyGameState['rules'];
  },
  card: MonopolyCardSpec,
  playerId: string,
): CardSentiment {
  if (
    card.effect !== 'move_to' &&
    card.effect !== 'move_nearest_railroad' &&
    card.effect !== 'move_nearest_utility' &&
    card.effect !== 'move_back'
  ) {
    return card.sentiment;
  }

  const player = state.players.find((p) => p.id === playerId);
  if (!player) return card.sentiment;

  const pos = player.position;
  let dest = pos;
  let passesGo = false;

  if (card.effect === 'move_to') {
    dest = card.targetTile ?? 0;
    if (dest === 0) return 'positive';
    passesGo = Boolean(card.passGoSalary && pos > dest);
  } else if (card.effect === 'move_nearest_railroad') {
    dest = RAILROAD_INDICES.find((idx) => idx > pos) ?? RAILROAD_INDICES[0];
    passesGo = Boolean(card.passGoSalary && dest <= pos);
  } else if (card.effect === 'move_nearest_utility') {
    dest = UTILITY_INDICES.find((idx) => idx > pos) ?? UTILITY_INDICES[0];
    passesGo = Boolean(card.passGoSalary && dest <= pos);
  } else if (card.effect === 'move_back') {
    const steps = card.steps ?? 3;
    dest = (((pos - steps) % 40) + 40) % 40;
    if (TAX_INDICES.has(dest) || dest === 30) return 'negative';
    if (dest === 0 || dest === 20) return 'positive';
  }

  const prop = state.properties[dest];
  if (prop) {
    if (prop.ownerId && prop.ownerId !== playerId && !prop.mortgaged) {
      const owner = state.players.find((p) => p.id === prop.ownerId);
      if (state.rules?.noRentInJail && owner?.inJail) {
        return passesGo ? 'positive' : 'neutral';
      }
      return 'negative';
    }
    if (!prop.ownerId || prop.ownerId === playerId) {
      return 'positive';
    }
    return passesGo ? 'positive' : 'neutral';
  }

  return passesGo ? 'positive' : 'neutral';
}
