import { AuthResponse } from '../types/models';
import axiosClient, { API_BASE_URL, TOKEN_STORAGE_KEY } from './axiosClient';
import type {
  AccountStatus,
  AdminUserWallet,
  BusinessOverview,
  OtpDispatchResponse,
  PasskeySummary,
  RecipientLookup,
  ReportNotImplementedResponse,
  SecurityEvent,
  SecurityOverview,
  SecurityPolicy,
  SystemLogsResponse,
  TotpSetupResponse,
  TransactionRecord,
  UserProfile,
  UserProfitSummary,
  WalletInfo,
  WalletStatus,
} from '../types/models';

export const walletApi = {
  // Auth
  login: async (username: string, password: string, totpCode?: string): Promise<AuthResponse> => {
    const res = await axiosClient.post<AuthResponse>('/api/auth/login', {
      username,
      password,
      totpCode: totpCode || undefined,
    });
    return res.data;
  },

  register: async (payload: {
    username: string;
    email: string;
    fullName: string;
    password: string;
    otpCode: string;
  }): Promise<AuthResponse> => {
    const res = await axiosClient.post<AuthResponse>('/api/auth/register', payload);
    return res.data;
  },

  sendSignupOtp: async (payload: {
    username: string;
    email: string;
    fullName: string;
    password: string;
  }): Promise<OtpDispatchResponse> => {
    const res = await axiosClient.post<OtpDispatchResponse>('/api/auth/register/send-otp', payload);
    return res.data;
  },

  sendForgotPasswordOtp: async (email: string): Promise<OtpDispatchResponse> => {
    const res = await axiosClient.post<OtpDispatchResponse>('/api/auth/forgot-password/send-otp', { email });
    return res.data;
  },

  verifyForgotPasswordOtp: async (email: string, otpCode: string): Promise<{ message: string }> => {
    const res = await axiosClient.post<{ message: string }>('/api/auth/forgot-password/verify-otp', {
      email,
      otpCode,
    });
    return res.data;
  },

  resetPassword: async (email: string, otpCode: string, newPassword: string): Promise<{ message: string }> => {
    const res = await axiosClient.post<{ message: string }>('/api/auth/forgot-password/reset', {
      email,
      otpCode,
      newPassword,
    });
    return res.data;
  },

  // WebAuthn Passkeys
  getPasskeyLoginOptions: async (username?: string): Promise<{ options: Record<string, unknown> }> => {
    const res = await axiosClient.post<{ options: Record<string, unknown> }>('/api/auth/passkey/login/options', {
      username: username || undefined,
    });
    return res.data;
  },

  verifyPasskeyLogin: async (payload: {
    id: string;
    rawId: string;
    response: Record<string, string>;
  }): Promise<AuthResponse> => {
    const res = await axiosClient.post<AuthResponse>('/api/auth/passkey/login/verify', payload);
    return res.data;
  },

  listPasskeys: async (): Promise<PasskeySummary[]> => {
    const res = await axiosClient.get<PasskeySummary[]>('/api/account/passkeys');
    return res.data;
  },

  getPasskeyRegisterOptions: async (): Promise<{ options: Record<string, unknown> }> => {
    const res = await axiosClient.post<{ options: Record<string, unknown> }>('/api/account/passkey/register/options');
    return res.data;
  },

  verifyPasskeyRegister: async (payload: {
    id: string;
    rawId: string;
    label: string;
    response: Record<string, string>;
  }): Promise<PasskeySummary> => {
    const res = await axiosClient.post<PasskeySummary>('/api/account/passkey/register/verify', payload);
    return res.data;
  },

  deletePasskey: async (passkeyId: string): Promise<{ message: string }> => {
    const res = await axiosClient.delete<{ message: string }>(`/api/account/passkeys/${passkeyId}`);
    return res.data;
  },

  // Account Management (Password, Transaction PIN, Authenticator TOTP)
  getMyProfile: async (): Promise<UserProfile> => {
    const res = await axiosClient.get<UserProfile>('/api/account/me');
    return res.data;
  },

  changePassword: async (payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ message: string }> => {
    const res = await axiosClient.post<{ message: string }>('/api/account/change-password', payload);
    return res.data;
  },

  updateTransactionPin: async (payload: {
    currentPassword?: string;
    currentPin?: string;
    newPin: string;
  }): Promise<UserProfile> => {
    const res = await axiosClient.post<UserProfile>('/api/account/transaction-pin', payload);
    return res.data;
  },

  setupTotp: async (): Promise<TotpSetupResponse> => {
    const res = await axiosClient.post<TotpSetupResponse>('/api/account/totp/setup');
    return res.data;
  },

  enableTotp: async (code: string): Promise<UserProfile> => {
    const res = await axiosClient.post<UserProfile>('/api/account/totp/enable', { code });
    return res.data;
  },

  disableTotp: async (payload: { currentPassword: string; code: string }): Promise<UserProfile> => {
    const res = await axiosClient.post<UserProfile>('/api/account/totp/disable', payload);
    return res.data;
  },

  // Consumer Wallet
  lookupRecipient: async (walletNumber: string): Promise<RecipientLookup> => {
    const res = await axiosClient.get<RecipientLookup>('/api/wallet/lookup', {
      params: { walletNumber },
    });
    return res.data;
  },

  getWalletByUserId: async (userId: string): Promise<WalletInfo> => {
    const res = await axiosClient.get<WalletInfo>(`/api/wallet/user/${userId}`);
    return res.data;
  },

  getWalletTransactions: async (walletId: string): Promise<TransactionRecord[]> => {
    const res = await axiosClient.get<TransactionRecord[]>(`/api/wallet/${walletId}/transactions`);
    return res.data;
  },

  submitLocalDeposit: async (payload: {
    walletId: string;
    amount: number;
    paymentMethod: string;
    last6Digits: string;
    description: string;
    receiptFile: File;
  }): Promise<TransactionRecord> => {
    const formData = new FormData();
    formData.append('walletId', payload.walletId);
    formData.append('amount', payload.amount.toFixed(2));
    formData.append('paymentMethod', payload.paymentMethod);
    formData.append('last6Digits', payload.last6Digits);
    if (payload.description) {
      formData.append('description', payload.description);
    }
    formData.append('receipt', payload.receiptFile);

    const res = await axiosClient.post<TransactionRecord>('/api/wallet/deposit', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  transfer: async (payload: {
    senderWalletId: string;
    recipientWalletNumber: string;
    amount: number;
    description?: string;
    transactionPin: string;
    idempotencyKey?: string;
  }): Promise<TransactionRecord> => {
    const res = await axiosClient.post<TransactionRecord>('/api/wallet/transfer', payload);
    return res.data;
  },

  fetchReceiptBlobUrl: async (relativeOrId: string): Promise<string> => {
    const url = relativeOrId.startsWith('/')
      ? relativeOrId
      : `/api/wallet/transactions/${relativeOrId}/receipt`;
    const res = await axiosClient.get<Blob>(url, { responseType: 'blob' });
    return URL.createObjectURL(res.data);
  },

  // Business / Platform Owner Portal
  getBusinessOverview: async (): Promise<BusinessOverview> => {
    const res = await axiosClient.get<BusinessOverview>('/api/business/overview');
    return res.data;
  },

  getProfitByUser: async (params: {
    sortBy?: string;
    sortDir?: 'asc' | 'desc';
    search?: string;
  }): Promise<UserProfitSummary[]> => {
    const res = await axiosClient.get<UserProfitSummary[]>('/api/business/profit-by-user', { params });
    return res.data;
  },

  getBusinessTransactions: async (params: {
    status?: string;
    type?: string;
    userId?: string | null;
    search?: string;
    startDate?: string;
    endDate?: string;
    sortBy?: string;
    sortDir?: 'asc' | 'desc';
  }): Promise<TransactionRecord[]> => {
    const cleanParams: Record<string, string> = {};
    if (params.status && params.status !== 'ALL') cleanParams.status = params.status;
    if (params.type && params.type !== 'ALL') cleanParams.type = params.type;
    if (params.userId) cleanParams.userId = params.userId;
    if (params.search) cleanParams.search = params.search;
    if (params.startDate) cleanParams.startDate = params.startDate;
    if (params.endDate) cleanParams.endDate = params.endDate;
    if (params.sortBy) cleanParams.sortBy = params.sortBy;
    if (params.sortDir) cleanParams.sortDir = params.sortDir;

    const res = await axiosClient.get<TransactionRecord[]>('/api/business/transactions', {
      params: cleanParams,
    });
    return res.data;
  },

  toggleTransactionFlag: async (transactionId: string): Promise<TransactionRecord> => {
    const res = await axiosClient.patch<TransactionRecord>(`/api/business/transactions/${transactionId}/flag`);
    return res.data;
  },

  getBusinessDeposits: async (status: string, search?: string): Promise<TransactionRecord[]> => {
    const res = await axiosClient.get<TransactionRecord[]>('/api/business/deposits', {
      params: { status, search: search || undefined },
    });
    return res.data;
  },

  confirmDeposit: async (transactionId: string): Promise<TransactionRecord> => {
    const res = await axiosClient.patch<TransactionRecord>(`/api/business/deposits/${transactionId}/confirm`);
    return res.data;
  },

  declineDeposit: async (transactionId: string, reason: string): Promise<TransactionRecord> => {
    const res = await axiosClient.patch<TransactionRecord>(`/api/business/deposits/${transactionId}/decline`, {
      reason,
    });
    return res.data;
  },

  // Security Admin Portal
  getSecurityOverview: async (): Promise<SecurityOverview> => {
    const res = await axiosClient.get<SecurityOverview>('/api/admin/security/overview');
    return res.data;
  },

  getSecurityEvents: async (params: {
    severity?: string;
    eventType?: string;
  }): Promise<SecurityEvent[]> => {
    const res = await axiosClient.get<SecurityEvent[]>('/api/admin/security/events', { params });
    return res.data;
  },

  subscribeSecurityEvents: (
    onEvent: (event: SecurityEvent) => void,
    onStatusChange?: (status: 'connecting' | 'live' | 'disconnected') => void
  ): (() => void) => {
    const controller = new AbortController();
    let cancelled = false;
    let reconnectTimer: number | null = null;

    const connect = async () => {
      if (cancelled) return;
      const token = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (!token) {
        onStatusChange?.('disconnected');
        return;
      }
      onStatusChange?.('connecting');

      try {
        const res = await fetch(`${API_BASE_URL}/api/admin/security/events/stream`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'text/event-stream',
          },
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          onStatusChange?.('disconnected');
          return;
        }

        onStatusChange?.('live');
        const reader = res.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const blocks = buffer.split('\n\n');
          buffer = blocks.pop() ?? '';

          for (const block of blocks) {
            let eventName = 'message';
            let dataLine = '';
            for (const line of block.split('\n')) {
              if (line.startsWith('event:')) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith('data:')) {
                dataLine += line.slice(5).trim();
              }
            }
            if (eventName === 'security-event' && dataLine) {
              try {
                const parsed = JSON.parse(dataLine) as SecurityEvent;
                onEvent(parsed);
              } catch {
                // Ignore malformed event payloads
              }
            }
          }
        }
      } catch {
        // Ignore abort errors on unmount
      }

      if (!cancelled) {
        onStatusChange?.('disconnected');
        reconnectTimer = window.setTimeout(() => void connect(), 3000);
      }
    };

    void connect();

    return () => {
      cancelled = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      controller.abort();
    };
  },

  getAdminUsers: async (): Promise<AdminUserWallet[]> => {
    const res = await axiosClient.get<AdminUserWallet[]>('/api/admin/security/users');
    return res.data;
  },

  updateUserAccountStatus: async (userId: string, status: AccountStatus): Promise<AdminUserWallet> => {
    const res = await axiosClient.patch<AdminUserWallet>(`/api/admin/security/users/${userId}/status`, {
      status,
    });
    return res.data;
  },

  updateWalletStatus: async (walletId: string, status: WalletStatus): Promise<AdminUserWallet> => {
    const res = await axiosClient.patch<AdminUserWallet>(`/api/admin/security/wallets/${walletId}/status`, {
      status,
    });
    return res.data;
  },

  getSecurityPolicy: async (): Promise<SecurityPolicy> => {
    const res = await axiosClient.get<SecurityPolicy>('/api/admin/security/policy');
    return res.data;
  },

  updateSecurityPolicy: async (
    payload: Omit<SecurityPolicy, 'updatedBy' | 'updatedAt'>
  ): Promise<SecurityPolicy> => {
    const res = await axiosClient.put<SecurityPolicy>('/api/admin/security/policy', payload);
    return res.data;
  },

  getSystemLogs: async (params: {
    level?: string;
    category?: string;
    search?: string;
  }): Promise<SystemLogsResponse> => {
    const res = await axiosClient.get<SystemLogsResponse>('/api/admin/security/logs', { params });
    return res.data;
  },

  // Report Stubs (expect HTTP 501 Not Implemented with dataset recordCount)
  exportReportStub: async (
    endpoint: 'transactions' | 'profit-by-user' | 'threats',
    params: Record<string, string | undefined>
  ): Promise<ReportNotImplementedResponse> => {
    const res = await axiosClient.get<ReportNotImplementedResponse>(`/api/reports/${endpoint}/export`, {
      params,
      validateStatus: (status) => status === 200 || status === 501,
    });
    return res.data;
  },
};
