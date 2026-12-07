import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'Signing In',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
  referrer: 'no-referrer',
};

export default function SsoCallbackLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <>{children}</>;
}
