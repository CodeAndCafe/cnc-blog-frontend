export type TileType =
  | 'go'
  | 'property'
  | 'railroad'
  | 'utility'
  | 'tax'
  | 'chance'
  | 'community_chest'
  | 'jail'
  | 'free_parking'
  | 'go_to_jail';

export type ColorGroup =
  | 'brown'
  | 'light_blue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'dark_blue';

export type RegionKey = 'north' | 'central' | 'south';

export interface BoardTileSpec {
  index: number;
  code: string;
  type: TileType;
  nameVi: string;
  nameEn: string;
  nameJa: string;
  shortNameVi: string;
  colorGroup?: ColorGroup;
  region?: RegionKey;
  price?: number;
  mortgageValue?: number;
  houseCost?: number;
  /** Rent tiers in integer K VND: [base, 1h, 2h, 3h, 4h, hotel]. */
  rents?: readonly [number, number, number, number, number, number];
  taxAmount?: number;
  artworkPath?: string;
  subtitleVi?: string;
  subtitleEn?: string;
  subtitleJa?: string;
}

export type CardDeckType = 'chance' | 'community_chest';

export type CardSentiment = 'positive' | 'negative' | 'neutral';

export type GameSpeed = 'relaxed' | 'normal' | 'fast';

export type CardEffectType =
  | 'move_to'
  | 'move_nearest_railroad'
  | 'move_nearest_utility'
  | 'move_back'
  | 'go_to_jail'
  | 'get_out_of_jail_free'
  | 'collect_bank'
  | 'pay_bank'
  | 'pay_each_player'
  | 'collect_each_player'
  | 'street_repairs';

export interface MonopolyCardSpec {
  id: string;
  deck: CardDeckType;
  titleVi: string;
  titleEn: string;
  titleJa: string;
  textVi: string;
  textEn: string;
  textJa: string;
  sentiment: CardSentiment;
  effect: CardEffectType;
  amount?: number;
  targetTile?: number;
  steps?: number;
  perHouse?: number;
  perHotel?: number;
  passGoSalary?: boolean;
}

export type TokenId =
  | 'nonla'
  | 'xichlo'
  | 'dragon'
  | 'coffee'
  | 'lotus'
  | 'vespa';

export interface TokenSpec {
  id: TokenId;
  nameVi: string;
  nameEn: string;
  nameJa: string;
  descriptionVi: string;
  descriptionEn: string;
  descriptionJa: string;
  imagePath: string;
  accentColor: string;
  emojiFallback: string;
}

export interface ColorGroupPalette {
  id: ColorGroup;
  nameVi: string;
  nameEn: string;
  nameJa: string;
  hex: string;
  lightHex: string;
  darkHex: string;
  textHex: string;
  tileIndices: readonly number[];
  houseCost: number;
}

export interface GameRulesConfig {
  freeParkingPot: boolean;
  doubleGoSalary: boolean;
  turnLimit: 0 | 35 | 60 | 100;
  incomeTaxChoice?: boolean;
  noRentInJail?: boolean;
  skipAuctionOnDecline?: boolean;
  vietnamQuickWin?: boolean;
}

export type RuleMode = 'official' | 'house';

export type GameMode = 'solo_ai' | 'online_pvp' | 'online_mixed';

export type PlayerType = 'user' | 'guest' | 'bot';

export type BotDifficulty = 'easy' | 'medium' | 'hard';

export type GoojfCardOrigin = CardDeckType;

export interface PlayerState {
  id: string;
  playerType: PlayerType;
  playerId?: string | null;
  displayName: string;
  username?: string | null;
  avatarUrl?: string | null;
  avatarSeed?: string | null;
  tokenId: TokenId;
  botDifficulty?: BotDifficulty;
  seatIndex: number;
  position: number;
  cash: number;
  inJail: boolean;
  jailTurns: number;
  goojfCards: GoojfCardOrigin[];
  doublesCount: number;
  bankrupt: boolean;
  bankruptOrder?: number | null;
  bankruptByPlayerId?: string | null;
  bankruptciesInflicted: number;
  connected: boolean;
  ready: boolean;
  rollOffScore?: number;
}

export interface PropertyState {
  tileIndex: number;
  ownerId: string | null;
  /** Number of houses built (0..4). When hotel is true, houses is 0. */
  houses: number;
  hotel: boolean;
  mortgaged: boolean;
}

export type AuctionReason = 'declined_purchase' | 'bank_bankruptcy';

export interface AuctionState {
  id: string;
  tileIndex: number;
  reason: AuctionReason;
  queueRemainingTileIndices: number[];
  currentBid: number;
  minNextBid: number;
  highestBidderId: string | null;
  activeBidderIds: string[];
  passedPlayerIds: string[];
  currentBidderId: string | null;
  startedAt: string;
}

export type TradeStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled';

export interface TradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  offerCash: number;
  requestCash: number;
  offerTiles: number[];
  requestTiles: number[];
  offerGoojf: number;
  requestGoojf: number;
  status: TradeStatus;
  createdAt: string;
}

export interface PendingCreditorShare {
  playerId: string;
  amount: number;
}

export interface PendingDebt {
  id: string;
  debtorId: string;
  /** Null means owed to Bank (or Free Parking pot when goesToFreeParking is true). */
  creditorId: string | null;
  /** Populated for multi-creditor debts such as CH15 (Chairman 500K to each player). */
  creditorSplit?: PendingCreditorShare[];
  amount: number;
  reason: string;
  goesToFreeParking?: boolean;
  /** True for CH13 / CC14 repair cards whose owed amount is locked at draw time. */
  cardLocked?: boolean;
  /** Resumes the turn flow after debt is cleared (e.g. pending move or turn_end). */
  resumePhase: 'pre_roll' | 'turn_end' | 'mortgage_transfer' | 'post_jail_bail';
  /** Deferred dice move when 3rd-turn mandatory jail bail triggered a debt. */
  pendingJailRoll?: [number, number] | null;
}

export interface PendingMortgageTransfer {
  id: string;
  playerId: string;
  tileIndex: number;
  mortgagePrincipal: number;
  transferFee10: number;
  unmortgageTotal110: number;
  source: 'trade' | 'bankruptcy';
}

export type JailEntrySource = 'go_to_jail_tile' | 'card' | 'three_doubles';

export interface PendingJailEntry {
  playerId: string;
  source: JailEntrySource;
  reasonVi: string;
  reasonEn?: string;
  reasonJa?: string;
  cardId?: string;
  goojfCount: number;
}

export interface PendingTaxChoice {
  playerId: string;
  tileIndex: number;
  fixedAmount: number;
  percentAmount: number;
}

export type GamePhase =
  | 'lobby'
  | 'roll_off'
  | 'pre_roll'
  | 'jail_decision'
  | 'jail_entry_confirm'
  | 'buy_decision'
  | 'auction'
  | 'card_reveal'
  | 'utility_card_roll'
  | 'tax_choice'
  | 'debt_resolution'
  | 'mortgage_transfer'
  | 'trade_pending'
  | 'turn_end'
  | 'game_over';

export type GameEventType =
  | 'game_started'
  | 'roll_off'
  | 'dice_rolled'
  | 'player_moved'
  | 'passed_go'
  | 'property_bought'
  | 'auction_started'
  | 'auction_bid'
  | 'auction_pass'
  | 'auction_won'
  | 'auction_unsold'
  | 'rent_paid'
  | 'rent_waived'
  | 'tax_paid'
  | 'tax_choice_prompt'
  | 'free_parking_won'
  | 'card_drawn'
  | 'jail_entry_prompt'
  | 'sent_to_jail'
  | 'left_jail'
  | 'house_built'
  | 'house_sold'
  | 'property_mortgaged'
  | 'property_unmortgaged'
  | 'mortgage_transfer_resolved'
  | 'trade_proposed'
  | 'trade_accepted'
  | 'trade_rejected'
  | 'trade_cancelled'
  | 'debt_created'
  | 'debt_paid'
  | 'player_bankrupt'
  | 'vietnam_quick_win'
  | 'turn_ended'
  | 'game_over';

export interface GameEvent {
  seq: number;
  type: GameEventType;
  actorId?: string | null;
  targetId?: string | null;
  tileIndex?: number;
  amount?: number;
  dice?: [number, number];
  cardId?: string;
  sentiment?: CardSentiment;
  messageVi: string;
  messageEn: string;
  messageJa?: string;
  timestamp: string;
}

export interface DrawnCardDisplay {
  card: MonopolyCardSpec;
  playerId: string;
  sentiment: CardSentiment;
  tileIndex?: number;
  diceSum?: number;
  resolvedNoteVi?: string;
  resolvedNoteEn?: string;
  resolvedNoteJa?: string;
}

export interface FinalStanding {
  playerId: string;
  playerType: PlayerType;
  displayName: string;
  tokenId: TokenId;
  placement: number;
  netWorth: number;
  finalCash: number;
  propertiesOwned: number;
  monopoliesCount: number;
  bankruptciesInflicted: number;
  score: number;
  eloDelta: number;
}

export interface MonopolyGameState {
  gameId: string;
  roomCode: string;
  mode: GameMode;
  ruleMode: RuleMode;
  rules: GameRulesConfig;
  botDifficulty: BotDifficulty;
  phase: GamePhase;
  /** Phase saved before entering trade_pending or mortgage_transfer so we resume accurately. */
  phaseBeforeInterrupt?: GamePhase | null;
  turnNumber: number;
  roundNumber: number;
  currentPlayerIndex: number;
  players: PlayerState[];
  properties: Record<number, PropertyState>;
  bankHousesRemaining: number;
  bankHotelsRemaining: number;
  freeParkingPot: number;
  lastDice: [number, number] | null;
  lastDiceWasDoubles: boolean;
  canRollAgain: boolean;
  hasRolledThisTurn: boolean;
  pendingBuyTileIndex: number | null;
  activeAuction: AuctionState | null;
  activeTrade: TradeOffer | null;
  pendingDebt: PendingDebt | null;
  pendingDebtQueue?: PendingDebt[];
  pendingMortgageTransfers: PendingMortgageTransfer[];
  pendingJailEntry?: PendingJailEntry | null;
  pendingTaxChoice?: PendingTaxChoice | null;
  pendingUtilityRoll?: boolean;
  lastDrawnCard: DrawnCardDisplay | null;
  chanceDeck: string[];
  chanceDiscard: string[];
  communityDeck: string[];
  communityDiscard: string[];
  events: GameEvent[];
  nextEventSeq: number;
  winnerId: string | null;
  standings: FinalStanding[];
  startedAt: string;
  finishedAt?: string | null;
  version: number;
}

export type RoomStatus = 'waiting' | 'playing' | 'finished';

export interface RoomPlayerSummary {
  id: string;
  playerType: PlayerType;
  playerId?: string | null;
  displayName: string;
  username?: string | null;
  avatarUrl?: string | null;
  avatarSeed?: string | null;
  tokenId: TokenId;
  botDifficulty?: BotDifficulty;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
}

export interface RoomSnapshot {
  id: string;
  code: string;
  name: string;
  hostPlayerId: string;
  status: RoomStatus;
  mode: GameMode;
  ruleMode: RuleMode;
  rules: GameRulesConfig;
  maxPlayers: number;
  botDifficulty: BotDifficulty;
  isPrivate?: boolean;
  players: RoomPlayerSummary[];
  gameState: MonopolyGameState | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type ActionPayload =
  | { type: 'roll_dice' }
  | { type: 'buy_property' }
  | { type: 'decline_property' }
  | { type: 'auction_bid'; amount: number }
  | { type: 'auction_pass' }
  | { type: 'pay_jail_bail' }
  | { type: 'use_jail_card' }
  | { type: 'roll_jail_doubles' }
  | { type: 'confirm_jail_use_goojf' }
  | { type: 'confirm_jail_enter' }
  | { type: 'choose_income_tax'; taxChoice?: 'fixed' | 'percent' }
  | { type: 'roll_utility_dice' }
  | { type: 'build_house'; tileIndex: number }
  | { type: 'sell_house'; tileIndex: number; targetLevel?: number }
  | { type: 'mortgage_property'; tileIndex: number }
  | { type: 'unmortgage_property'; tileIndex: number }
  | {
      type: 'resolve_mortgage_transfer';
      transferId: string;
      choice: 'keep_mortgaged' | 'unmortgage_now';
    }
  | {
      type: 'propose_trade';
      toPlayerId: string;
      offerCash: number;
      requestCash: number;
      offerTiles: number[];
      requestTiles: number[];
      offerGoojf: number;
      requestGoojf: number;
    }
  | { type: 'accept_trade'; tradeId: string }
  | { type: 'reject_trade'; tradeId: string }
  | { type: 'cancel_trade'; tradeId: string }
  | { type: 'pay_debt' }
  | { type: 'declare_bankruptcy' }
  | { type: 'acknowledge_card' }
  | { type: 'end_turn' };

export interface GuestStatsSummary {
  elo: number;
  bestScore: number;
  gamesPlayed: number;
  wins: number;
  rank?: number | null;
}

export interface GuestProfile {
  id: string;
  displayName: string;
  avatarSeed: string;
  guestToken?: string;
  claimedByUserId?: string | null;
  stats?: GuestStatsSummary;
  createdAt: string;
  updatedAt: string;
}

export type LeaderboardFilter = 'all' | 'registered' | 'guest';

export type LeaderboardRuleFilter = 'official' | 'all';

export type LeaderboardSort = 'elo' | 'best_score' | 'wins' | 'peak_net_worth';

export interface LeaderboardEntry {
  rank: number;
  playerType: 'user' | 'guest';
  playerId: string;
  displayName: string;
  username?: string | null;
  avatarUrl?: string | null;
  avatarSeed?: string | null;
  elo: number;
  bestScore: number;
  totalScore: number;
  gamesPlayed: number;
  officialGamesPlayed: number;
  wins: number;
  winRate: number;
  peakNetWorth: number;
  bankruptciesInflicted: number;
  bestTurnWin?: number | null;
  lastPlayedAt?: string | null;
}

export interface LeaderboardResponse {
  entries: LeaderboardEntry[];
  total: number;
  limit: number;
  offset: number;
  filter: LeaderboardFilter;
  ruleMode: LeaderboardRuleFilter;
  sort: LeaderboardSort;
  myEntry: LeaderboardEntry | null;
}

export interface MatchHistoryItem {
  matchId: string;
  roomCode: string;
  mode: GameMode;
  ruleMode: RuleMode;
  botDifficulty?: BotDifficulty | null;
  winnerName: string;
  winnerPlayerType: PlayerType;
  totalTurns: number;
  durationSeconds: number;
  myPlacement: number;
  myScore: number;
  myNetWorth: number;
  myEloDelta: number;
  myTokenId: TokenId;
  finishedAt: string;
}

export interface CreateRoomRequest {
  name?: string;
  mode: GameMode;
  maxPlayers: number;
  botCount?: number;
  botDifficulty?: BotDifficulty;
  tokenId?: TokenId;
  rules?: Partial<GameRulesConfig>;
  isPrivate?: boolean;
}
