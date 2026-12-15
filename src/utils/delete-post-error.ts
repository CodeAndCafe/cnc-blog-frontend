function getApiErrorStatus(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;
  const obj = error as {
    status?: unknown;
    statusCode?: unknown;
    response?: { status?: unknown; data?: { status?: unknown } };
  };
  const raw =
    obj.status ??
    obj.statusCode ??
    obj.response?.status ??
    obj.response?.data?.status;
  const num = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function getDeletePostErrorMessage(
  error: unknown,
  t: (key: string) => string,
): string {
  const status = getApiErrorStatus(error);
  const apiMessage =
    error && typeof error === 'object' && 'message' in error
      ? typeof (error as { message?: unknown }).message === 'string'
        ? (error as { message: string }).message.trim()
        : ''
      : '';

  if (status === 401) {
    return t('pages.deletePost.unauthorizedError');
  }
  if (status === 403) {
    return t('pages.deletePost.forbiddenError');
  }
  if (status === 404) {
    return t('pages.deletePost.notFoundError');
  }

  if (apiMessage) {
    const lower = apiMessage.toLowerCase();
    if (
      lower.includes('token is missing') ||
      lower.includes('token is expired') ||
      lower.includes('unauthenticated') ||
      lower.includes('not authorized')
    ) {
      return t('pages.deletePost.unauthorizedError');
    }
    if (
      lower.includes('forbidden') ||
      lower.includes('not the owner') ||
      lower.includes('only the author') ||
      lower.includes('permission')
    ) {
      return t('pages.deletePost.forbiddenError');
    }
    if (lower.includes('not found')) {
      return t('pages.deletePost.notFoundError');
    }
    return apiMessage;
  }

  return t('pages.deletePost.deleteError');
}
