import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'CV Studio',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function CvStudioLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <>{children}</>;
}
