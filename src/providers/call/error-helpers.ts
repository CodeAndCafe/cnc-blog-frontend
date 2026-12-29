import type { CallTranslateFn, LiveKitModule } from './types';

export interface ExtractedApiError {
  status: number | null;
  code: string;
  message: string;
}

export function extractApiError(error: unknown): ExtractedApiError {
  if (!error || typeof error !== 'object') {
    return { status: null, code: '', message: '' };
  }
  const obj = error as {
    status?: unknown;
    statusCode?: unknown;
    code?: unknown;
    message?: unknown;
    response?: {
      status?: unknown;
      data?: { status?: unknown; code?: unknown; message?: unknown };
    };
  };
  const rawStatus =
    obj.status ??
    obj.statusCode ??
    obj.response?.status ??
    obj.response?.data?.status;
  const parsedStatus =
    typeof rawStatus === 'number' ? rawStatus : Number(rawStatus);
  const status =
    Number.isFinite(parsedStatus) && parsedStatus > 0 ? parsedStatus : null;

  const rawCode = obj.code ?? obj.response?.data?.code;
  const code = typeof rawCode === 'string' ? rawCode.trim() : '';

  const rawMessage = obj.message ?? obj.response?.data?.message;
  const message = typeof rawMessage === 'string' ? rawMessage.trim() : '';

  return { status, code, message };
}

export function isLiveCallStatus(status?: string): boolean {
  return status === 'ringing' || status === 'active';
}

export function isTerminalCameraError(
  error: unknown,
  lk: LiveKitModule,
): boolean {
  if (
    typeof window !== 'undefined' &&
    !window.isSecureContext &&
    !navigator.mediaDevices
  ) {
    return true;
  }

  const errObj =
    error && typeof error === 'object'
      ? (error as { name?: string; message?: string })
      : null;
  const errName = errObj?.name || '';
  const errMsg = (errObj?.message || '').toLowerCase();
  const failure = lk.MediaDeviceFailure.getFailure(error as Error);

  if (
    failure === lk.MediaDeviceFailure.PermissionDenied ||
    errName === 'NotAllowedError' ||
    errName === 'PermissionDeniedError' ||
    errName === 'SecurityError' ||
    errMsg.includes('permission')
  ) {
    return true;
  }

  if (
    failure === lk.MediaDeviceFailure.NotFound ||
    errName === 'NotFoundError' ||
    errName === 'DevicesNotFoundError'
  ) {
    return true;
  }

  return false;
}

export function formatCallApiError(
  error: unknown,
  t: CallTranslateFn,
): { code: string | null; message: string } {
  const info = extractApiError(error);
  if (info.code === 'LIVEKIT_NOT_CONFIGURED' || info.status === 503) {
    return {
      code: 'LIVEKIT_NOT_CONFIGURED',
      message: t('call.errorNotConfigured'),
    };
  }
  if (info.code === 'CALL_ALREADY_ENDED' || info.status === 409) {
    return {
      code: 'CALL_ALREADY_ENDED',
      message: t('call.errorAlreadyEnded'),
    };
  }
  if (info.status === 403) {
    return {
      code: 'FORBIDDEN',
      message: t('call.errorForbidden'),
    };
  }
  if (info.status === 404) {
    return {
      code: 'NOT_FOUND',
      message: t('call.errorNotFound'),
    };
  }
  return {
    code: info.code || null,
    message: info.message || t('call.errorStartFailed'),
  };
}

export function classifyCallMediaError(
  error: unknown,
  kind: 'mic' | 'cam' | 'screen',
  t: CallTranslateFn,
  lk?: LiveKitModule | null,
): string | null {
  const errObj =
    error && typeof error === 'object'
      ? (error as { name?: string; message?: string })
      : null;
  const errName = errObj?.name || '';
  const errMsg = (errObj?.message || '').toLowerCase();

  if (kind === 'screen') {
    if (errName === 'NotAllowedError' || errName === 'AbortError') {
      return null;
    }
    return t('call.errorScreenShareFailed');
  }

  if (
    typeof window !== 'undefined' &&
    !window.isSecureContext &&
    !navigator.mediaDevices
  ) {
    return t('call.errorInsecureContext');
  }

  const failure = lk?.MediaDeviceFailure?.getFailure(error as Error);
  if (
    failure === lk?.MediaDeviceFailure?.PermissionDenied ||
    errName === 'NotAllowedError' ||
    errName === 'PermissionDeniedError' ||
    errName === 'SecurityError' ||
    errMsg.includes('permission')
  ) {
    return kind === 'mic'
      ? t('call.permissionMicDenied')
      : t('call.permissionCamDenied');
  }

  if (
    failure === lk?.MediaDeviceFailure?.NotFound ||
    errName === 'NotFoundError' ||
    errName === 'DevicesNotFoundError'
  ) {
    return kind === 'mic'
      ? t('call.deviceMicNotFound')
      : t('call.deviceCamNotFound');
  }

  if (
    failure === lk?.MediaDeviceFailure?.DeviceInUse ||
    errName === 'NotReadableError' ||
    errName === 'TrackStartError'
  ) {
    return t('call.deviceInUse');
  }

  return kind === 'mic'
    ? t('call.permissionMicDenied')
    : t('call.permissionCamDenied');
}
