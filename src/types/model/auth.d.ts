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
