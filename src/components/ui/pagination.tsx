import { Link, useRouter } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';

import { ButtonProps, buttonVariants } from '@/components/ui/button';

const Pagination = ({ className, ...props }: React.ComponentProps<'nav'>) => (
  <nav
    role="navigation"
    aria-label="pagination"
    className={cn('mx-auto flex w-full justify-center', className)}
    {...props}
  />
);
Pagination.displayName = 'Pagination';

const PaginationContent = React.forwardRef<
  HTMLUListElement,
  React.ComponentProps<'ul'>
>(({ className, ...props }, ref) => (
  <ul
    ref={ref}
    className={cn('flex flex-row items-center gap-1', className)}
    {...props}
  />
));
PaginationContent.displayName = 'PaginationContent';

const PaginationItem = React.forwardRef<
  HTMLLIElement,
  React.ComponentProps<'li'>
>(({ className, ...props }, ref) => (
  <li ref={ref} className={cn('', className)} {...props} />
));
PaginationItem.displayName = 'PaginationItem';

type PaginationLinkProps = {
  isActive?: boolean;
  disabled?: boolean;
  href?: string;
  to?: '/';
  search?: { page?: number };
} & Pick<ButtonProps, 'size'> &
  Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>;

const PaginationLink = ({
  className,
  isActive,
  disabled,
  size = 'icon',
  href,
  to,
  search,
  onClick,
  children,
  ...props
}: PaginationLinkProps) => {
  const router = useRouter();
  const classes = cn(
    buttonVariants({
      variant: isActive ? 'outline' : 'ghost',
      size,
    }),
    size === 'icon'
      ? 'h-11 w-11 min-h-[44px] min-w-[44px]'
      : 'h-11 min-h-[44px] min-w-[44px]',
    disabled && 'pointer-events-none opacity-50',
    className,
  );

  if (disabled) {
    return (
      <button
        type="button"
        disabled
        aria-label={props['aria-label']}
        className={classes}
      >
        {children}
      </button>
    );
  }

  if (to) {
    return (
      <Link
        to={to}
        search={search}
        onClick={onClick}
        aria-current={isActive ? 'page' : undefined}
        className={classes}
        {...props}
      >
        {children}
      </Link>
    );
  }

  if (href) {
    if (href.startsWith('/')) {
      const parsedUrl = new URL(href, 'http://localhost');
      if (parsedUrl.pathname === '/') {
        const rawPage = parsedUrl.searchParams.get('page');
        const parsedPage = rawPage ? Number(rawPage) : NaN;
        const resolvedSearch =
          Number.isFinite(parsedPage) && parsedPage > 1
            ? { page: Math.floor(parsedPage) }
            : {};
        return (
          <Link
            to="/"
            search={resolvedSearch}
            onClick={onClick}
            aria-current={isActive ? 'page' : undefined}
            className={classes}
            {...props}
          >
            {children}
          </Link>
        );
      }

      return (
        <a
          href={href}
          aria-current={isActive ? 'page' : undefined}
          className={classes}
          onClick={(e) => {
            onClick?.(e);
            if (
              !e.defaultPrevented &&
              !e.metaKey &&
              !e.ctrlKey &&
              !e.shiftKey &&
              !e.altKey &&
              (!props.target || props.target === '_self')
            ) {
              e.preventDefault();
              void router.navigate({ href });
            }
          }}
          {...props}
        >
          {children}
        </a>
      );
    }

    return (
      <a
        href={href}
        onClick={onClick}
        aria-current={isActive ? 'page' : undefined}
        className={classes}
        {...props}
      >
        {children}
      </a>
    );
  }

  return (
    <a
      onClick={onClick}
      aria-current={isActive ? 'page' : undefined}
      className={classes}
      {...props}
    >
      {children}
    </a>
  );
};
PaginationLink.displayName = 'PaginationLink';

const PaginationPrevious = ({
  className,
  disabled,
  href,
  to,
  search,
  ...props
}: React.ComponentProps<typeof PaginationLink>) => {
  const { t } = useTranslation();
  return (
    <PaginationLink
      aria-label={t('common.prevPageAria')}
      size="default"
      rel={!disabled && (href || to) ? 'prev' : undefined}
      disabled={disabled}
      href={href}
      to={to}
      search={search}
      className={cn('gap-1 px-2.5 sm:pl-2.5 sm:pr-4', className)}
      {...props}
    >
      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      <span className="hidden sm:inline" suppressHydrationWarning>
        {t('common.previous')}
      </span>
    </PaginationLink>
  );
};
PaginationPrevious.displayName = 'PaginationPrevious';

const PaginationNext = ({
  className,
  disabled,
  href,
  to,
  search,
  ...props
}: React.ComponentProps<typeof PaginationLink>) => {
  const { t } = useTranslation();
  return (
    <PaginationLink
      aria-label={t('common.nextPageAria')}
      size="default"
      rel={!disabled && (href || to) ? 'next' : undefined}
      disabled={disabled}
      href={href}
      to={to}
      search={search}
      className={cn('gap-1 px-2.5 sm:pl-4 sm:pr-2.5', className)}
      {...props}
    >
      <span className="hidden sm:inline" suppressHydrationWarning>
        {t('common.next')}
      </span>
      <ChevronRight className="h-4 w-4" aria-hidden="true" />
    </PaginationLink>
  );
};
PaginationNext.displayName = 'PaginationNext';

const PaginationEllipsis = ({
  className,
  ...props
}: React.ComponentProps<'span'>) => {
  const { t } = useTranslation();
  return (
    <span
      aria-hidden
      className={cn(
        'flex h-11 w-6 items-center justify-center sm:w-9',
        className,
      )}
      {...props}
    >
      <MoreHorizontal className="h-4 w-4" />
      <span className="sr-only">{t('common.morePages')}</span>
    </span>
  );
};
PaginationEllipsis.displayName = 'PaginationEllipsis';

export {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
};
