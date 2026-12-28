export interface IErrorResponse {
  status: number;
  code?: string;
  message: string;
  requiresVerification?: boolean;
  email?: string;
}
