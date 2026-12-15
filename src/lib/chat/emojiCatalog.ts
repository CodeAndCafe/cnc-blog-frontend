export type EmojiCategoryId =
  | 'recent'
  | 'smileys'
  | 'gestures'
  | 'hearts'
  | 'food'
  | 'tech';

export interface IEmojiItem {
  emoji: string;
  name: string;
  keywords: string[];
  category: Exclude<EmojiCategoryId, 'recent'>;
}

export interface IEmojiCategoryMeta {
  id: EmojiCategoryId;
  labelKey: string;
}

export const QUICK_REACTION_EMOJIS = [
  '👍',
  '❤️',
  '😂',
  '😮',
  '😢',
  '🔥',
] as const;

export const EMOJI_CATEGORIES: readonly IEmojiCategoryMeta[] = [
  { id: 'recent', labelKey: 'chat.emojiCatRecent' },
  { id: 'smileys', labelKey: 'chat.emojiCatSmileys' },
  { id: 'gestures', labelKey: 'chat.emojiCatGestures' },
  { id: 'hearts', labelKey: 'chat.emojiCatHearts' },
  { id: 'food', labelKey: 'chat.emojiCatFood' },
  { id: 'tech', labelKey: 'chat.emojiCatTech' },
];

export const EMOJI_CATALOG: readonly IEmojiItem[] = [
  // Smileys
  { emoji: '😀', name: 'grinning face', keywords: ['smile', 'happy', 'cuoi', 'vui'], category: 'smileys' },
  { emoji: '😃', name: 'grinning face with big eyes', keywords: ['smile', 'happy', 'vui'], category: 'smileys' },
  { emoji: '😄', name: 'grinning face with smiling eyes', keywords: ['laugh', 'smile', 'cuoi'], category: 'smileys' },
  { emoji: '😁', name: 'beaming face', keywords: ['grin', 'happy', 'cuoi'], category: 'smileys' },
  { emoji: '😆', name: 'grinning squinting face', keywords: ['haha', 'laugh', 'cuoi'], category: 'smileys' },
  { emoji: '😅', name: 'grinning face with sweat', keywords: ['phew', 'relief', 'ngai'], category: 'smileys' },
  { emoji: '🤣', name: 'rolling on the floor laughing', keywords: ['rofl', 'lol', 'haha', 'cuoi'], category: 'smileys' },
  { emoji: '😂', name: 'face with tears of joy', keywords: ['lol', 'haha', 'laugh', 'cuoi'], category: 'smileys' },
  { emoji: '🙂', name: 'slightly smiling face', keywords: ['smile', 'ok', 'nhe'], category: 'smileys' },
  { emoji: '🙃', name: 'upside down face', keywords: ['silly', 'ironic'], category: 'smileys' },
  { emoji: '😉', name: 'winking face', keywords: ['wink', 'nhay mat'], category: 'smileys' },
  { emoji: '😊', name: 'smiling face with smiling eyes', keywords: ['blush', 'warm', 'vui'], category: 'smileys' },
  { emoji: '😇', name: 'smiling face with halo', keywords: ['angel', 'innocent'], category: 'smileys' },
  { emoji: '🥰', name: 'smiling face with hearts', keywords: ['love', 'adore', 'yeu'], category: 'smileys' },
  { emoji: '😍', name: 'heart eyes', keywords: ['love', 'crush', 'me'], category: 'smileys' },
  { emoji: '🤩', name: 'star struck', keywords: ['wow', 'amazing', 'tuyet'], category: 'smileys' },
  { emoji: '😘', name: 'face blowing a kiss', keywords: ['kiss', 'love', 'hon'], category: 'smileys' },
  { emoji: '😋', name: 'face savoring food', keywords: ['yum', 'delicious', 'ngon'], category: 'smileys' },
  { emoji: '😜', name: 'winking face with tongue', keywords: ['playful', 'joke', 'treu'], category: 'smileys' },
  { emoji: '🤪', name: 'zany face', keywords: ['crazy', 'funny'], category: 'smileys' },
  { emoji: '🤔', name: 'thinking face', keywords: ['think', 'hmm', 'suy nghi'], category: 'smileys' },
  { emoji: '🫡', name: 'saluting face', keywords: ['salute', 'respect', 'roger'], category: 'smileys' },
  { emoji: '🤨', name: 'face with raised eyebrow', keywords: ['skeptical', 'huh'], category: 'smileys' },
  { emoji: '😐', name: 'neutral face', keywords: ['meh', 'blank'], category: 'smileys' },
  { emoji: '😑', name: 'expressionless face', keywords: ['blank', 'bruh'], category: 'smileys' },
  { emoji: '😏', name: 'smirking face', keywords: ['smirk', 'sly'], category: 'smileys' },
  { emoji: '🙄', name: 'face with rolling eyes', keywords: ['eyeroll', 'whatever'], category: 'smileys' },
  { emoji: '😬', name: 'grimacing face', keywords: ['awkward', 'oops'], category: 'smileys' },
  { emoji: '😌', name: 'relieved face', keywords: ['calm', 'peace', 'nhe nhom'], category: 'smileys' },
  { emoji: '😴', name: 'sleeping face', keywords: ['sleep', 'zzz', 'ngu'], category: 'smileys' },
  { emoji: '🥳', name: 'partying face', keywords: ['party', 'celebrate', 'chuc mung'], category: 'smileys' },
  { emoji: '😎', name: 'smiling face with sunglasses', keywords: ['cool', 'ngau'], category: 'smileys' },
  { emoji: '🤓', name: 'nerd face', keywords: ['geek', 'dev', 'study'], category: 'smileys' },
  { emoji: '🧐', name: 'face with monocle', keywords: ['inspect', 'review'], category: 'smileys' },
  { emoji: '😮', name: 'face with open mouth', keywords: ['wow', 'surprise', 'ngac nhien'], category: 'smileys' },
  { emoji: '😲', name: 'astonished face', keywords: ['shock', 'amazed'], category: 'smileys' },
  { emoji: '😳', name: 'flushed face', keywords: ['shy', 'embarrassed', 'ngai'], category: 'smileys' },
  { emoji: '🥺', name: 'pleading face', keywords: ['please', 'puppy', 'nan ni'], category: 'smileys' },
  { emoji: '😢', name: 'crying face', keywords: ['sad', 'tear', 'buon', 'khoc'], category: 'smileys' },
  { emoji: '😭', name: 'loudly crying face', keywords: ['sob', 'cry', 'khoc'], category: 'smileys' },
  { emoji: '😤', name: 'face with steam from nose', keywords: ['triumph', 'hmph'], category: 'smileys' },
  { emoji: '😡', name: 'pouting face', keywords: ['angry', 'mad', 'gian'], category: 'smileys' },
  { emoji: '🤯', name: 'exploding head', keywords: ['mindblown', 'shocked'], category: 'smileys' },
  { emoji: '😱', name: 'face screaming in fear', keywords: ['omg', 'scared'], category: 'smileys' },
  { emoji: '🤗', name: 'hugging face', keywords: ['hug', 'warm', 'om'], category: 'smileys' },
  { emoji: '🤭', name: 'face with hand over mouth', keywords: ['oops', 'giggle'], category: 'smileys' },
  { emoji: '🤫', name: 'shushing face', keywords: ['quiet', 'secret', 'suyt'], category: 'smileys' },
  { emoji: '🫠', name: 'melting face', keywords: ['melt', 'tired', 'met'], category: 'smileys' },

  // Gestures
  { emoji: '👍', name: 'thumbs up', keywords: ['like', 'yes', 'ok', 'good', 'dong y'], category: 'gestures' },
  { emoji: '👎', name: 'thumbs down', keywords: ['dislike', 'no', 'bad'], category: 'gestures' },
  { emoji: '👏', name: 'clapping hands', keywords: ['clap', 'bravo', 'vo tay', 'chuc mung'], category: 'gestures' },
  { emoji: '🙌', name: 'raising hands', keywords: ['hooray', 'celebrate', 'tuyet'], category: 'gestures' },
  { emoji: '🙏', name: 'folded hands', keywords: ['thanks', 'please', 'cam on', 'xin'], category: 'gestures' },
  { emoji: '🤝', name: 'handshake', keywords: ['deal', 'agree', 'bat tay'], category: 'gestures' },
  { emoji: '👌', name: 'ok hand', keywords: ['ok', 'perfect', 'chuan'], category: 'gestures' },
  { emoji: '✌️', name: 'victory hand', keywords: ['peace', 'win', 'hi'], category: 'gestures' },
  { emoji: '🤞', name: 'crossed fingers', keywords: ['luck', 'hope', 'may man'], category: 'gestures' },
  { emoji: '🤟', name: 'love you gesture', keywords: ['love', 'rock'], category: 'gestures' },
  { emoji: '🤘', name: 'sign of the horns', keywords: ['rock', 'metal'], category: 'gestures' },
  { emoji: '👋', name: 'waving hand', keywords: ['hello', 'hi', 'bye', 'chao'], category: 'gestures' },
  { emoji: '🤙', name: 'call me hand', keywords: ['call', 'chill', 'shaka'], category: 'gestures' },
  { emoji: '💪', name: 'flexed biceps', keywords: ['strong', 'muscle', 'co len'], category: 'gestures' },
  { emoji: '🫶', name: 'heart hands', keywords: ['love', 'heart', 'tha tim'], category: 'gestures' },
  { emoji: '✊', name: 'raised fist', keywords: ['fight', 'solidarity', 'quyet tam'], category: 'gestures' },
  { emoji: '👊', name: 'oncoming fist', keywords: ['fistbump', 'bro'], category: 'gestures' },
  { emoji: '☝️', name: 'index pointing up', keywords: ['point', 'idea', 'note'], category: 'gestures' },
  { emoji: '👀', name: 'eyes', keywords: ['look', 'watch', 'see', 'xem'], category: 'gestures' },
  { emoji: '🧠', name: 'brain', keywords: ['smart', 'idea', 'think'], category: 'gestures' },

  // Hearts & Symbols
  { emoji: '❤️', name: 'red heart', keywords: ['love', 'heart', 'tim', 'yeu'], category: 'hearts' },
  { emoji: '🧡', name: 'orange heart', keywords: ['heart', 'warm', 'cafe'], category: 'hearts' },
  { emoji: '💛', name: 'yellow heart', keywords: ['heart', 'friend'], category: 'hearts' },
  { emoji: '💚', name: 'green heart', keywords: ['heart', 'green'], category: 'hearts' },
  { emoji: '💙', name: 'blue heart', keywords: ['heart', 'blue'], category: 'hearts' },
  { emoji: '💜', name: 'purple heart', keywords: ['heart', 'purple'], category: 'hearts' },
  { emoji: '🤍', name: 'white heart', keywords: ['heart', 'pure'], category: 'hearts' },
  { emoji: '🖤', name: 'black heart', keywords: ['heart', 'dark'], category: 'hearts' },
  { emoji: '💔', name: 'broken heart', keywords: ['sad', 'heartbreak'], category: 'hearts' },
  { emoji: '💖', name: 'sparkling heart', keywords: ['love', 'sparkle'], category: 'hearts' },
  { emoji: '🔥', name: 'fire', keywords: ['hot', 'lit', 'awesome', 'chay'], category: 'hearts' },
  { emoji: '✨', name: 'sparkles', keywords: ['magic', 'clean', 'shine', 'lung linh'], category: 'hearts' },
  { emoji: '⭐', name: 'star', keywords: ['favorite', 'star', 'sao'], category: 'hearts' },
  { emoji: '🌟', name: 'glowing star', keywords: ['shine', 'super'], category: 'hearts' },
  { emoji: '💯', name: 'hundred points', keywords: ['100', 'perfect', 'chuan'], category: 'hearts' },
  { emoji: '🎉', name: 'party popper', keywords: ['party', 'congrats', 'chuc mung'], category: 'hearts' },
  { emoji: '🎊', name: 'confetti ball', keywords: ['celebrate', 'party'], category: 'hearts' },
  { emoji: '🏆', name: 'trophy', keywords: ['win', 'award', 'champion'], category: 'hearts' },
  { emoji: '✅', name: 'check mark button', keywords: ['done', 'yes', 'ok', 'xong'], category: 'hearts' },
  { emoji: '❌', name: 'cross mark', keywords: ['no', 'wrong', 'cancel'], category: 'hearts' },
  { emoji: '⚡', name: 'high voltage', keywords: ['fast', 'lightning', 'nhanh'], category: 'hearts' },
  { emoji: '💡', name: 'light bulb', keywords: ['idea', 'tip', 'y tuong'], category: 'hearts' },
  { emoji: '🎯', name: 'bullseye', keywords: ['target', 'goal', 'chuan'], category: 'hearts' },
  { emoji: '🚀', name: 'rocket', keywords: ['launch', 'ship', 'deploy', 'fast'], category: 'hearts' },

  // Food & Coffee
  { emoji: '☕', name: 'hot beverage', keywords: ['coffee', 'cafe', 'ca phe', 'tea'], category: 'food' },
  { emoji: '🧋', name: 'bubble tea', keywords: ['boba', 'tra sua', 'drink'], category: 'food' },
  { emoji: '🍵', name: 'teacup without handle', keywords: ['matcha', 'tea', 'tra'], category: 'food' },
  { emoji: '🥤', name: 'cup with straw', keywords: ['drink', 'soda', 'iced'], category: 'food' },
  { emoji: '🍺', name: 'beer mug', keywords: ['beer', 'cheers', 'bia'], category: 'food' },
  { emoji: '🍻', name: 'clinking beer mugs', keywords: ['cheers', 'drink', 'nhau'], category: 'food' },
  { emoji: '🥂', name: 'clinking glasses', keywords: ['toast', 'celebrate'], category: 'food' },
  { emoji: '🥐', name: 'croissant', keywords: ['bakery', 'breakfast', 'banh'], category: 'food' },
  { emoji: '🍰', name: 'shortcake', keywords: ['cake', 'dessert', 'banh ngot'], category: 'food' },
  { emoji: '🎂', name: 'birthday cake', keywords: ['birthday', 'sinh nhat'], category: 'food' },
  { emoji: '🍪', name: 'cookie', keywords: ['snack', 'sweet'], category: 'food' },
  { emoji: '🍩', name: 'doughnut', keywords: ['donut', 'sweet'], category: 'food' },
  { emoji: '🍜', name: 'steaming bowl', keywords: ['pho', 'ramen', 'noodle', 'mi'], category: 'food' },
  { emoji: '🍣', name: 'sushi', keywords: ['japanese', 'food'], category: 'food' },
  { emoji: '🍕', name: 'pizza', keywords: ['food', 'lunch'], category: 'food' },
  { emoji: '🍔', name: 'hamburger', keywords: ['burger', 'food'], category: 'food' },
  { emoji: '🌮', name: 'taco', keywords: ['food'], category: 'food' },
  { emoji: '🍉', name: 'watermelon', keywords: ['fruit', 'summer'], category: 'food' },
  { emoji: '🍓', name: 'strawberry', keywords: ['fruit', 'berry'], category: 'food' },
  { emoji: '🥑', name: 'avocado', keywords: ['fruit', 'bo'], category: 'food' },

  // Tech & Objects
  { emoji: '💻', name: 'laptop', keywords: ['code', 'dev', 'computer', 'work'], category: 'tech' },
  { emoji: '⌨️', name: 'keyboard', keywords: ['type', 'code', 'dev'], category: 'tech' },
  { emoji: '🖥️', name: 'desktop computer', keywords: ['monitor', 'pc', 'screen'], category: 'tech' },
  { emoji: '📱', name: 'mobile phone', keywords: ['phone', 'app', 'android', 'ios'], category: 'tech' },
  { emoji: '🐛', name: 'bug', keywords: ['error', 'debug', 'fix', 'loi'], category: 'tech' },
  { emoji: '🔧', name: 'wrench', keywords: ['fix', 'tool', 'config', 'sua'], category: 'tech' },
  { emoji: '⚙️', name: 'gear', keywords: ['settings', 'config', 'system'], category: 'tech' },
  { emoji: '🛠️', name: 'hammer and wrench', keywords: ['build', 'tools', 'dev'], category: 'tech' },
  { emoji: '🧪', name: 'test tube', keywords: ['test', 'experiment', 'qa'], category: 'tech' },
  { emoji: '📦', name: 'package', keywords: ['build', 'npm', 'release', 'docker'], category: 'tech' },
  { emoji: '🔒', name: 'locked', keywords: ['security', 'auth', 'private'], category: 'tech' },
  { emoji: '🔑', name: 'key', keywords: ['token', 'secret', 'access'], category: 'tech' },
  { emoji: '📎', name: 'paperclip', keywords: ['attach', 'file', 'tep'], category: 'tech' },
  { emoji: '📁', name: 'file folder', keywords: ['folder', 'files', 'docs'], category: 'tech' },
  { emoji: '📄', name: 'page facing up', keywords: ['document', 'file', 'blog'], category: 'tech' },
  { emoji: '📝', name: 'memo', keywords: ['note', 'write', 'post', 'ghi chu'], category: 'tech' },
  { emoji: '📚', name: 'books', keywords: ['learn', 'docs', 'read', 'sach'], category: 'tech' },
  { emoji: '📌', name: 'pushpin', keywords: ['pin', 'important', 'ghim'], category: 'tech' },
  { emoji: '📅', name: 'calendar', keywords: ['date', 'schedule', 'meeting'], category: 'tech' },
  { emoji: '⏰', name: 'alarm clock', keywords: ['time', 'deadline', 'gio'], category: 'tech' },
  { emoji: '🎧', name: 'headphone', keywords: ['music', 'audio', 'focus'], category: 'tech' },
  { emoji: '📷', name: 'camera', keywords: ['photo', 'image', 'anh'], category: 'tech' },
  { emoji: '🎬', name: 'clapper board', keywords: ['video', 'movie'], category: 'tech' },
  { emoji: '🌐', name: 'globe with meridians', keywords: ['web', 'internet', 'global'], category: 'tech' },
];

const RECENT_STORAGE_KEY = 'cnc_chat_recent_emojis_v1';
const MAX_RECENT_EMOJIS = 24;

export function loadRecentEmojis(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, MAX_RECENT_EMOJIS);
  } catch {
    return [];
  }
}

export function recordRecentEmoji(emoji: string): string[] {
  const trimmed = emoji.trim();
  if (!trimmed) return loadRecentEmojis();
  const prev = loadRecentEmojis().filter((item) => item !== trimmed);
  const next = [trimmed, ...prev].slice(0, MAX_RECENT_EMOJIS);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }
  return next;
}

export function searchEmojis(query: string): IEmojiItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...EMOJI_CATALOG];
  return EMOJI_CATALOG.filter((item) => {
    if (item.emoji.includes(q)) return true;
    if (item.name.toLowerCase().includes(q)) return true;
    return item.keywords.some((kw) => kw.toLowerCase().includes(q));
  });
}

export function getEmojisByCategory(
  category: Exclude<EmojiCategoryId, 'recent'>,
): IEmojiItem[] {
  return EMOJI_CATALOG.filter((item) => item.category === category);
}
