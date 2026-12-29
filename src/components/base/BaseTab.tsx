import React from 'react';

interface TabType {
  name: string;
}

const TAG_TONE_CLASSES = [
  'cnc-tag-0',
  'cnc-tag-1',
  'cnc-tag-2',
  'cnc-tag-3',
  'cnc-tag-4',
  'cnc-tag-5',
  'cnc-tag-6',
  'cnc-tag-7',
] as const;

function getDeterministicToneClass(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return TAG_TONE_CLASSES[hash % TAG_TONE_CLASSES.length];
}

export default function BaseTab({ name }: TabType) {
  return <span className={`cnc-tag ${getDeterministicToneClass(name)}`}>{name}</span>;
}
