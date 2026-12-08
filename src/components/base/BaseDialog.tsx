import React from 'react';

import { cn } from '@/lib/utils';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';

import { IDialogType } from '@/types/common/components';

export default function BaseDialog({
  dialogList,
  children,
  customClass,
  onCancel = () => {},
  onSubmit = () => {},
}: IDialogType) {
  const handleCancel = () => {
    onCancel();
  };

  const handleSubmit = () => {
    onSubmit();
  };

  return (
    <Dialog
      open={dialogList.visible}
      onOpenChange={(open) => {
        if (!open) handleCancel();
      }}
    >
      <DialogContent
        className={cn(
          'flex max-h-[90dvh] flex-col gap-5 overflow-hidden',
          customClass,
        )}
      >
        {dialogList.title && (
          <DialogTitle className="shrink-0 whitespace-pre-line text-[20px] font-medium">
            {dialogList.title}
          </DialogTitle>
        )}
        <DialogDescription className="hidden"></DialogDescription>
        {dialogList.message && (
          <div className="shrink-0 whitespace-pre-line">
            {dialogList.message}
          </div>
        )}
        {children && (
          <div className="min-h-0 flex-1 overflow-y-auto whitespace-pre-line pr-1">
            {children}
          </div>
        )}
        <div className="flex w-full shrink-0 items-end gap-2 pt-1">
          {dialogList.cancelBtn && (
            <Button
              className="flex h-auto min-h-[44px] w-full justify-center rounded-md bg-slate-600 px-3 py-2 text-sm font-semibold leading-6 text-white shadow-sm hover:bg-slate-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              onClick={handleCancel}
            >
              {dialogList.cancelBtn}
            </Button>
          )}
          {dialogList.submitBtn && (
            <Button
              className="flex h-auto min-h-[44px] w-full justify-center rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold leading-6 text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              onClick={handleSubmit}
            >
              {dialogList.submitBtn}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
