'use client';

import React from 'react';

import EclipseThemeToggle from '@/components/eclipse/EclipseThemeToggle';

import type { ToggleType } from '@/types/common/components';

export default function ToggleMode({ value, onChange = () => {} }: ToggleType) {
  const normalizedValue: 'light' | 'dark' | undefined =
    value === 'dark' ? 'dark' : value === 'light' ? 'light' : undefined;

  return (
    <EclipseThemeToggle size="md" value={normalizedValue} onChange={onChange} />
  );
}
