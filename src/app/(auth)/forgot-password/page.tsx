'use client';

import { ArrowLeft, Mail } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

import BaseDialog from '@/components/base/BaseDialog';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [dialogList, setDialogList] = useState({
    visible: false,
    message: '',
    title: '',
    submitBtn: 'Submit',
  });

  const handleForgotPassword = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
  };

  const handleSubmit = () => {
    setDialogList((prev) => ({
      ...prev,
      visible: false,
    }));
  };

  return (
    <div className="flex min-h-screen flex-1 flex-col justify-center px-6 py-10 lg:px-8">
      <div className="mx-auto w-full max-w-sm">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-2 text-sm text-[var(--color-05)] transition-colors hover:text-[var(--color-01)]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Blog</span>
        </Link>
        <h1 className="text-center text-4xl font-bold text-[var(--color-01)]">
          CNC BLOG
        </h1>
      </div>
      <div className="mx-auto mt-8 w-full max-w-sm">
        <Card className="shadow-2xl backdrop-blur-md">
          <CardHeader className="pb-4">
            <h2 className="text-center text-xl font-bold leading-9 tracking-tight text-[var(--color-01)]">
              Forgot Password
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleForgotPassword} className="space-y-5">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-70" />
                <Input
                  id="email"
                  name="email"
                  type="email"
                  required
                  placeholder="Email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10"
                />
              </div>
              <div>
                <Button type="submit" size="full">
                  Send
                </Button>
              </div>
            </form>
          </CardContent>
          <CardFooter className="flex w-full justify-center pt-2 text-center">
            <Link
              href="/login"
              className="text-sm font-medium text-primary hover:underline"
            >
              Back to Sign in
            </Link>
          </CardFooter>
        </Card>
      </div>
      <BaseDialog dialogList={dialogList} onSubmit={handleSubmit} />
    </div>
  );
}
