import { Plus, Trash2 } from 'lucide-react';

import { useTranslation } from '@/lib/i18n/engine';

import { InlineImageField } from '@/components/cv/CvBlockEditor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

import { type UpdateCvFn, AVATAR_QUICK_SEEDS } from './types';

import { type ICvProfile, uid } from '@/types/model/cv';

export interface CvIdentityTabProps {
  cv: ICvProfile;
  username: string;
  syncAccountProfile: boolean;
  onChangeSyncAccountProfile: (checked: boolean) => void;
  updateCv: UpdateCvFn;
}

export function CvIdentityTab({
  cv,
  username,
  syncAccountProfile,
  onChangeSyncAccountProfile,
  updateCv,
}: CvIdentityTabProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:p-5">
      <div className="space-y-3">
        <h2 className="text-base font-bold text-[var(--color-01)]">
          {t('pages.cv.identityHeading')}
        </h2>
        <InlineImageField
          label={t('pages.cv.avatarLabel')}
          value={cv.avatarUrl}
          onChange={(url) => updateCv((prev) => ({ ...prev, avatarUrl: url }))}
        />
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-[var(--color-05)]">
            {t('pages.cv.quickAvatar')}
          </span>
          {AVATAR_QUICK_SEEDS.map((seed) => {
            const presetUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}-${username}`;
            return (
              <button
                key={seed}
                type="button"
                onClick={() =>
                  updateCv((prev) => ({
                    ...prev,
                    avatarUrl: presetUrl,
                  }))
                }
                className="rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-xs capitalize text-[var(--color-05)] hover:border-[var(--color-02)] hover:text-[var(--brand-accent-ink)]"
              >
                {seed}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--color-05)]">
              {t('pages.cv.displayNameLabel')}
            </label>
            <Input
              value={cv.fullName}
              onChange={(e) =>
                updateCv((prev) => ({
                  ...prev,
                  fullName: e.target.value,
                }))
              }
              placeholder={t('pages.register.fullNamePlaceholder')}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--color-05)]">
              {t('pages.cv.availabilityLabel')}
            </label>
            <Input
              value={cv.availability}
              onChange={(e) =>
                updateCv((prev) => ({
                  ...prev,
                  availability: e.target.value,
                }))
              }
              placeholder="Open to opportunities"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-[var(--color-05)]">
            {t('pages.cv.headlineLabel')}
          </label>
          <Input
            value={cv.headline}
            onChange={(e) =>
              updateCv((prev) => ({
                ...prev,
                headline: e.target.value,
              }))
            }
            placeholder="Full-Stack Rust & TypeScript Engineer"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-[var(--color-05)]">
            {t('pages.cv.taglineLabel')}
          </label>
          <Input
            value={cv.tagline}
            onChange={(e) =>
              updateCv((prev) => ({
                ...prev,
                tagline: e.target.value,
              }))
            }
            placeholder="Building fast systems and clean interfaces."
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-[var(--color-05)]">
            {t('pages.cv.bioLabel')}
          </label>
          <Textarea
            value={cv.bio}
            onChange={(e) =>
              updateCv((prev) => ({ ...prev, bio: e.target.value }))
            }
            rows={4}
            placeholder={t('pages.cv.bioPlaceholder')}
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs text-[var(--color-05)]">
          <input
            type="checkbox"
            checked={syncAccountProfile}
            onChange={(e) => onChangeSyncAccountProfile(e.target.checked)}
          />
          <span>{t('pages.cv.syncAccountLabel')}</span>
        </label>
      </div>

      <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
        <h3 className="text-sm font-bold text-[var(--color-01)]">
          {t('pages.cv.contactHeading')}
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            value={cv.location}
            onChange={(e) =>
              updateCv((prev) => ({
                ...prev,
                location: e.target.value,
              }))
            }
            placeholder={t('pages.cv.locationPlaceholder')}
          />
          <Input
            value={cv.publicEmail}
            onChange={(e) =>
              updateCv((prev) => ({
                ...prev,
                publicEmail: e.target.value,
              }))
            }
            placeholder={t('pages.cv.publicEmailPlaceholder')}
          />
          <Input
            value={cv.phone}
            onChange={(e) =>
              updateCv((prev) => ({ ...prev, phone: e.target.value }))
            }
            placeholder={t('pages.cv.phonePlaceholder')}
          />
          <Input
            value={cv.website}
            onChange={(e) =>
              updateCv((prev) => ({
                ...prev,
                website: e.target.value,
              }))
            }
            placeholder={t('pages.cv.websitePlaceholder')}
          />
        </div>
        <Input
          value={cv.resumePdfUrl}
          onChange={(e) =>
            updateCv((prev) => ({
              ...prev,
              resumePdfUrl: e.target.value,
            }))
          }
          placeholder={t('pages.cv.resumePdfPlaceholder')}
        />
      </div>

      {/* Social Links */}
      <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[var(--color-01)]">
            {t('pages.cv.socialHeading')}
          </h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              updateCv((prev) => ({
                ...prev,
                socialLinks: [
                  ...prev.socialLinks,
                  {
                    id: uid('soc'),
                    platform: 'GitHub',
                    label: 'GitHub',
                    url: 'https://github.com/',
                  },
                ],
              }))
            }
            className="h-8 gap-1 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t('pages.cv.addLink')}</span>
          </Button>
        </div>
        <div className="space-y-2.5">
          {cv.socialLinks.map((social, idx) => (
            <div
              key={social.id || idx}
              className="flex flex-col gap-2 rounded-lg border border-[var(--border-subtle)] p-2.5 sm:flex-row sm:items-center sm:border-0 sm:p-0"
            >
              <Input
                value={social.label}
                onChange={(e) =>
                  updateCv((prev) => ({
                    ...prev,
                    socialLinks: prev.socialLinks.map((s, i) =>
                      i === idx
                        ? {
                            ...s,
                            label: e.target.value,
                            platform: e.target.value,
                          }
                        : s,
                    ),
                  }))
                }
                placeholder="GitHub / LinkedIn"
                className="h-9 w-full text-sm sm:w-36 sm:shrink-0"
              />
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <Input
                  value={social.url}
                  onChange={(e) =>
                    updateCv((prev) => ({
                      ...prev,
                      socialLinks: prev.socialLinks.map((s, i) =>
                        i === idx ? { ...s, url: e.target.value } : s,
                      ),
                    }))
                  }
                  placeholder="https://..."
                  className="h-9 min-w-0 flex-1 text-sm"
                />
                <button
                  type="button"
                  aria-label={t('pages.cv.removeSocialAria')}
                  title={t('common.delete')}
                  onClick={() =>
                    updateCv((prev) => ({
                      ...prev,
                      socialLinks: prev.socialLinks.filter((_, i) => i !== idx),
                    }))
                  }
                  className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-md text-[var(--color-05)] hover:bg-red-500/10 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
