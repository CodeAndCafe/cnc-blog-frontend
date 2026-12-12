import React from 'react';

interface TabType {
  name: string;
}

const TAG_TONE_CLASSES = [
  'text-[#2C2C2E] dark:text-[#E5E5EA]',
  'text-[#1E3A5F] dark:text-[#BFDBFE]',
  'text-[#4A2545] dark:text-[#E9D5FF]',
  'text-[#164E63] dark:text-[#BAE6FD]',
  'text-[#5C3419] dark:text-[#FED7AA]',
  'text-[#14532D] dark:text-[#BBF7D0]',
  'text-[#581C2E] dark:text-[#FECDD3]',
  'text-[#334155] dark:text-[#CBD5E1]',
] as const;

function getDeterministicToneClass(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return TAG_TONE_CLASSES[hash % TAG_TONE_CLASSES.length];
}

export default function BaseTab({ name }: TabType) {
  const toneClass = getDeterministicToneClass(name);

  return (
    <span
      className={`inline-flex w-fit max-w-full items-center break-words rounded-full bg-black/[0.06] px-[10px] py-[3px] text-xs font-semibold leading-5 dark:bg-white/[0.09] ${toneClass}`}
    >
      {name}
    </span>
  );
}
