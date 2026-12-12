'use client';

import {
  BriefcaseBusiness,
  EyeOff,
  HelpCircle,
  Loader2,
  Lock,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

import {
  createInterviewRequest,
  updateInterviewRequest,
} from '@/requests/interviews';
import { isApiError } from '@/utils/error';

import {
  type ICreateInterviewPayload,
  type IInterviewItem,
  type IInterviewQuestion,
  type InterviewDifficulty,
  type InterviewOutcome,
  getDifficultyLabel,
  getOutcomeLabel,
  INTERVIEW_DIFFICULTIES,
  INTERVIEW_LEVELS,
  INTERVIEW_OUTCOMES,
} from '@/types/model/interview';

interface InterviewComposerModalProps {
  open: boolean;
  initialData?: IInterviewItem | null;
  onClose: () => void;
  onSaved: (saved: IInterviewItem, isEdit: boolean) => void;
}

const DEFAULT_QUESTION: IInterviewQuestion = {
  question: '',
  answerHint: '',
};

export default function InterviewComposerModal({
  open,
  initialData,
  onClose,
  onSaved,
}: InterviewComposerModalProps) {
  const { t } = useTranslation();
  const isEdit = Boolean(initialData);

  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [level, setLevel] = useState('Mid-Level');
  const [location, setLocation] = useState('TP. Hồ Chí Minh');
  const [interviewDate, setInterviewDate] = useState('');
  const [salaryRange, setSalaryRange] = useState('');
  const [difficulty, setDifficulty] = useState<InterviewDifficulty>('Medium');
  const [outcome, setOutcome] = useState<InterviewOutcome>('Offer');
  const [roundsSummary, setRoundsSummary] = useState('');
  const [questions, setQuestions] = useState<IInterviewQuestion[]>([
    { ...DEFAULT_QUESTION },
  ]);
  const [content, setContent] = useState('');
  const [tips, setTips] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMessage('');
    if (initialData) {
      setCompany(initialData.company);
      setRole(initialData.role);
      setLevel(initialData.level || 'Mid-Level');
      setLocation(initialData.location || '');
      setInterviewDate(initialData.interviewDate || '');
      setSalaryRange(initialData.salaryRange || '');
      setDifficulty(initialData.difficulty || 'Medium');
      setOutcome(initialData.outcome || 'Pending');
      setRoundsSummary(initialData.roundsSummary || '');
      setQuestions(
        initialData.questions.length > 0
          ? initialData.questions.map((q) => ({ ...q }))
          : [{ ...DEFAULT_QUESTION }],
      );
      setContent(initialData.content || '');
      setTips(initialData.tips || '');
      setTagsInput(initialData.tags.join(', '));
      setIsAnonymous(Boolean(initialData.author?.isAnonymous));
    } else {
      const now = new Date();
      const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      setCompany('');
      setRole('');
      setLevel('Senior');
      setLocation('TP. Hồ Chí Minh');
      setInterviewDate(defaultMonth);
      setSalaryRange('');
      setDifficulty('Medium');
      setOutcome('Offer');
      setRoundsSummary('');
      setQuestions([{ ...DEFAULT_QUESTION }]);
      setContent('');
      setTips('');
      setTagsInput('');
      setIsAnonymous(false);
    }
  }, [open, initialData]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleQuestionChange = (
    index: number,
    field: keyof IInterviewQuestion,
    value: string,
  ) => {
    setQuestions((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    );
  };

  const handleAddQuestion = () => {
    if (questions.length >= 30) return;
    setQuestions((prev) => [...prev, { ...DEFAULT_QUESTION }]);
  };

  const handleRemoveQuestion = (index: number) => {
    setQuestions((prev) => {
      if (prev.length <= 1) return [{ ...DEFAULT_QUESTION }];
      return prev.filter((_, idx) => idx !== index);
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanCompany = company.trim();
    const cleanRole = role.trim();
    if (!cleanCompany || !cleanRole) {
      setErrorMessage(t('pages.interviews.composerValidationError'));
      return;
    }

    const cleanedQuestions = questions
      .map((item) => ({
        question: item.question.trim(),
        answerHint: item.answerHint.trim(),
      }))
      .filter((item) => item.question.length > 0);

    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 12);

    const payload: ICreateInterviewPayload = {
      company: cleanCompany,
      role: cleanRole,
      level,
      location: location.trim(),
      interviewDate: interviewDate.trim(),
      difficulty,
      outcome,
      roundsSummary: roundsSummary.trim(),
      questions: cleanedQuestions,
      content: content.trim(),
      tips: tips.trim(),
      salaryRange: salaryRange.trim(),
      tags: parsedTags,
      isAnonymous,
    };

    try {
      setSubmitting(true);
      const response =
        isEdit && initialData
          ? await updateInterviewRequest(initialData.id, payload)
          : await createInterviewRequest(payload);
      onSaved(response.interview, isEdit);
      onClose();
    } catch (error: unknown) {
      if (isApiError(error) && error.message) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage(t('pages.interviews.composerSaveError'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="interview-composer-title"
    >
      <div className="border-[var(--border-color-01)]/25 relative flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border bg-[var(--color-11)] text-[var(--color-01)] shadow-2xl">
        {/* Modal Header */}
        <div className="border-[var(--border-color-01)]/20 flex shrink-0 items-start justify-between gap-3 border-b px-4 py-4 sm:gap-4 sm:px-6">
          <div className="min-w-0 space-y-1">
            <div className="border-[var(--color-02)]/30 bg-[var(--color-02)]/10 inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium text-[var(--color-02)]">
              <Lock className="h-3 w-3 shrink-0" />
              <span>{t('pages.interviews.membersOnlyShort')}</span>
            </div>
            <h2
              id="interview-composer-title"
              className="flex items-center gap-2 text-lg font-semibold tracking-tight sm:text-xl"
            >
              <BriefcaseBusiness className="h-5 w-5 shrink-0 text-[var(--color-02)]" />
              <span className="break-words">
                {isEdit
                  ? t('pages.interviews.composerEditTitle')
                  : t('pages.interviews.composerCreateTitle')}
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label={t('common.close')}
            className="hover:bg-[var(--border-color-01)]/10 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[var(--color-05)] transition-colors hover:text-[var(--color-01)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Form: scrolling body + pinned non-scrolling footer */}
        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
            {errorMessage && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
                {errorMessage}
              </div>
            )}

            {/* Core Identity Row */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="interview-company"
                  className="text-sm font-medium text-[var(--color-01)]"
                >
                  {t('pages.interviews.fieldCompany')}{' '}
                  <span className="text-rose-500">*</span>
                </label>
                <Input
                  id="interview-company"
                  required
                  placeholder={t('pages.interviews.fieldCompanyPlaceholder')}
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="interview-role"
                  className="text-sm font-medium text-[var(--color-01)]"
                >
                  {t('pages.interviews.fieldRole')}{' '}
                  <span className="text-rose-500">*</span>
                </label>
                <Input
                  id="interview-role"
                  required
                  placeholder={t('pages.interviews.fieldRolePlaceholder')}
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                />
              </div>
            </div>

            {/* Metadata Row */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="interview-level"
                  className="text-sm font-medium text-[var(--color-01)]"
                >
                  {t('pages.interviews.fieldLevel')}
                </label>
                <select
                  id="interview-level"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className="flex min-h-[44px] w-full rounded-md border border-input bg-background px-3 py-2 text-base text-[var(--color-01)] ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                >
                  {INTERVIEW_LEVELS.map((lv) => (
                    <option key={lv} value={lv}>
                      {lv}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="interview-location"
                  className="text-sm font-medium text-[var(--color-01)]"
                >
                  {t('pages.interviews.fieldLocation')}
                </label>
                <Input
                  id="interview-location"
                  placeholder={t('pages.interviews.fieldLocationPlaceholder')}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="interview-date"
                  className="text-sm font-medium text-[var(--color-01)]"
                >
                  {t('pages.interviews.fieldDate')}
                </label>
                <Input
                  id="interview-date"
                  placeholder={t('pages.interviews.fieldDatePlaceholder')}
                  value={interviewDate}
                  onChange={(e) => setInterviewDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="interview-salary"
                  className="text-sm font-medium text-[var(--color-01)]"
                >
                  {t('pages.interviews.fieldSalary')}
                </label>
                <Input
                  id="interview-salary"
                  placeholder={t('pages.interviews.fieldSalaryPlaceholder')}
                  value={salaryRange}
                  onChange={(e) => setSalaryRange(e.target.value)}
                />
              </div>
            </div>

            {/* Difficulty & Outcome Pills */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <span className="text-sm font-medium text-[var(--color-01)]">
                  {t('pages.interviews.fieldDifficulty')}
                </span>
                <div className="flex flex-wrap gap-2">
                  {INTERVIEW_DIFFICULTIES.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setDifficulty(item.value)}
                      className={`inline-flex min-h-[40px] items-center rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors sm:min-h-[36px] ${
                        difficulty === item.value
                          ? 'border-[var(--color-02)] bg-[var(--color-02)] text-white'
                          : 'border-[var(--border-color-01)]/30 text-[var(--color-05)] hover:border-[var(--color-02)] hover:text-[var(--color-01)]'
                      }`}
                    >
                      {getDifficultyLabel(item.value, t)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <span className="text-sm font-medium text-[var(--color-01)]">
                  {t('pages.interviews.fieldOutcome')}
                </span>
                <div className="flex flex-wrap gap-2">
                  {INTERVIEW_OUTCOMES.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setOutcome(item.value)}
                      className={`inline-flex min-h-[40px] items-center rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors sm:min-h-[36px] ${
                        outcome === item.value
                          ? 'border-[var(--color-02)] bg-[var(--color-02)] text-white'
                          : 'border-[var(--border-color-01)]/30 text-[var(--color-05)] hover:border-[var(--color-02)] hover:text-[var(--color-01)]'
                      }`}
                    >
                      {getOutcomeLabel(item.value, t)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Rounds Summary */}
            <div className="space-y-1.5">
              <label
                htmlFor="interview-rounds"
                className="text-sm font-medium text-[var(--color-01)]"
              >
                {t('pages.interviews.fieldRounds')}
              </label>
              <Input
                id="interview-rounds"
                placeholder={t('pages.interviews.fieldRoundsPlaceholder')}
                value={roundsSummary}
                onChange={(e) => setRoundsSummary(e.target.value)}
              />
            </div>

            {/* Real Q&A Section */}
            <div className="border-[var(--border-color-01)]/20 bg-[var(--border-color-01)]/[0.03] space-y-3 rounded-xl border p-3.5 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-01)]">
                  <HelpCircle className="h-4 w-4 shrink-0 text-[var(--color-02)]" />
                  <span>
                    {t('pages.interviews.questionsSectionTitle', {
                      count: questions.length,
                    })}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddQuestion}
                  className="min-h-[40px] gap-1 text-xs sm:min-h-[36px]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t('pages.interviews.addQuestion')}</span>
                </Button>
              </div>
              <div className="space-y-3">
                {questions.map((item, index) => (
                  <div
                    key={index}
                    className="border-[var(--border-color-01)]/20 space-y-2 rounded-lg border bg-[var(--color-11)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-[var(--color-02)]">
                        {t('pages.interviews.questionIndex', {
                          index: index + 1,
                        })}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveQuestion(index)}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-md px-2 text-xs text-[var(--color-05)] transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{t('common.delete')}</span>
                      </button>
                    </div>
                    <Input
                      placeholder={t('pages.interviews.questionPlaceholder')}
                      value={item.question}
                      onChange={(e) =>
                        handleQuestionChange(index, 'question', e.target.value)
                      }
                    />
                    <Textarea
                      rows={2}
                      placeholder={t('pages.interviews.answerHintPlaceholder')}
                      value={item.answerHint}
                      onChange={(e) =>
                        handleQuestionChange(
                          index,
                          'answerHint',
                          e.target.value,
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Detailed Experience */}
            <div className="space-y-1.5">
              <label
                htmlFor="interview-content"
                className="text-sm font-medium text-[var(--color-01)]"
              >
                {t('pages.interviews.fieldContent')}
              </label>
              <Textarea
                id="interview-content"
                rows={5}
                placeholder={t('pages.interviews.fieldContentPlaceholder')}
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </div>

            {/* Tips & Tags */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="interview-tips"
                  className="text-sm font-medium text-[var(--color-01)]"
                >
                  {t('pages.interviews.fieldTips')}
                </label>
                <Textarea
                  id="interview-tips"
                  rows={3}
                  placeholder={t('pages.interviews.fieldTipsPlaceholder')}
                  value={tips}
                  onChange={(e) => setTips(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="interview-tags"
                  className="text-sm font-medium text-[var(--color-01)]"
                >
                  {t('pages.interviews.fieldTags')}
                </label>
                <Input
                  id="interview-tags"
                  placeholder={t('pages.interviews.fieldTagsPlaceholder')}
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                />
                <label className="border-[var(--border-color-01)]/25 hover:border-[var(--color-02)]/60 mt-3 flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors">
                  <input
                    id="interview-anonymous"
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-gray-300 accent-[var(--color-02)]"
                  />
                  <span className="space-y-0.5 text-xs">
                    <span className="flex items-center gap-1.5 text-sm font-medium text-[var(--color-01)]">
                      <EyeOff className="h-3.5 w-3.5 text-[var(--color-02)]" />
                      <span>{t('pages.interviews.fieldAnonymous')}</span>
                    </span>
                    <span className="block leading-relaxed text-[var(--color-05)]">
                      {t('pages.interviews.fieldAnonymousDesc')}
                    </span>
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* Pinned Non-Scrolling Footer Actions */}
          <div className="border-[var(--border-color-01)]/20 flex shrink-0 flex-wrap items-center justify-end gap-3 border-t bg-[var(--color-11)] px-4 py-3.5 sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[44px]"
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] gap-2"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>
                {submitting
                  ? t('common.saving')
                  : isEdit
                    ? t('pages.cv.saveChanges')
                    : t('pages.interviews.submitShare')}
              </span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
