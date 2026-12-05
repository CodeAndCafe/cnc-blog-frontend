import { Loader2 } from 'lucide-react';
import React, { Suspense } from 'react';

import MessengerWorkspace from '@/components/chat/MessengerWorkspace';

export default function MessengerPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100vh-73px)] items-center justify-center bg-[var(--color-11)]">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--color-02)]" />
        </div>
      }
    >
      <MessengerWorkspace />
    </Suspense>
  );
}
