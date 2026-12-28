export interface ICreateAccountType {
  username: string;
  password: string | number;
  confirmPassword: string | number;
  fullName: string;
  email: string;
  dateOfBirth: string;
  avatarImageUrl: string;
  //checkAgree: boolean;
}

export interface IGenderType {
  name: string;
  value: string;
}

export interface ILoginType {
  username: string;
  password: string;
  //checkAgree: boolean;
}

export interface ILoginResponse {
  token?: string;
  userId: string;
  userRole?: string;
}

export interface IUserProfile {
  id: string;
  username: string;
  email: string;
  fullName?: string;
  avatarImageUrl?: string;
}

export interface ILogoutResponse {
  message: string;
}

export interface IRegisterPayload {
  username: string;
  password: string | number;
  confirmPassword: string | number;
  fullName: string;
  email: string;
  dateOfBirth: string;
  avatarImageUrl: string;
  locale?: string;
}

export interface IRegisterResponse {
  message: string;
  requiresVerification?: boolean;
  email?: string;
  verificationSent?: boolean;
  expiresInHours?: number;
}

export interface IVerifyEmailPayload {
  token: string;
  locale?: string;
}

export interface IVerifyEmailResponse {
  message: string;
  verified: boolean;
  username?: string;
  email?: string;
}

export interface IResendVerificationPayload {
  email?: string;
  username?: string;
  identifier?: string;
  locale?: string;
}

export interface IResendVerificationResponse {
  message: string;
  sent: boolean;
}
