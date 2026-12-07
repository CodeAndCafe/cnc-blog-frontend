import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'Interview Experiences',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function InterviewsLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <>{children}</>;
}
