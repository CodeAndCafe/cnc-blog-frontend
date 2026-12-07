import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'New Post',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function NewPostLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <>{children}</>;
}
