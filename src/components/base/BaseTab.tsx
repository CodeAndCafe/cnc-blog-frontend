import React from 'react';

interface TabType {
  name: string;
}

const TAG_PALETTE = [
  '#6941C6',
  '#3538CD',
  '#C11574',
  '#026AA2',
  '#C4320A',
  '#027A48',
  '#C01048',
  '#363F72',
];

function getDeterministicColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return TAG_PALETTE[hash % TAG_PALETTE.length];
}

export default function BaseTab({ name }: TabType) {
  const color = getDeterministicColor(name);
  const background = `${color}2A`;

  return (
    <span
      style={{ color, backgroundColor: background }}
      className="inline-flex w-fit max-w-full items-center break-words rounded-full px-[10px] py-[2px] text-sm font-medium leading-5"
    >
      {name}
    </span>
  );
}
