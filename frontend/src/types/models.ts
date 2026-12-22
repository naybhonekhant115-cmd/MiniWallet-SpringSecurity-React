export type Role = 'ROLE_USER' | 'ROLE_BUSINESS' | 'ROLE_SEC_ADMIN';
export type AuthProvider = 'LOCAL' | 'OIDC' | 'LDAP' | 'SAML' | 'KERBEROS';
export type AccountStatus = 'ACTIVE' | 'LOCKED' | 'BANNED';
export type WalletStatus = 'ACTIVE' | 'FROZEN';
export type TransactionType = 'DEPOSIT' | 'TRANSFER';
export type TransactionStatus = 'PENDING' | 'COMPLETED' | 'FLAGGED' | 'FAILED' | 'DECLINED';
export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: Role;
  authProvider: AuthProvider;
  accountStatus: AccountStatus;
  hasTransactionPin: boolean;
  totpEnabled: boolean;
  walletId: string | null;
  walletNumber: string | null;
  currency: string;
  walletStatus: WalletStatus | null;
  balance: number;
  createdAt: string;
}

export interface AuthResponse {
  token: string | null;
  tokenType: string;
  user: UserProfile | null;
  totpRequired?: boolean;
}

export interface TotpSetupResponse {
  secret: string;
  otpauthUri: string;
  issuer: string;
  accountName: string;
}

export interface OtpDispatchResponse {
  message: string;
  email: string;
  purpose: string;
  expiresInSeconds: number;
  devOtpPreview?: string;
}

export interface WalletInfo {
  id: string;
  userId: string;
  username: string;
  fullName: string;
  walletNumber: string;
  balance: number;
  currency: string;
  status: WalletStatus;
  isPlatformWallet: boolean;
  updatedAt: string;
}

export interface RecipientLookup {
  walletNumber: string;
  username: string;
  fullName: string;
  status: WalletStatus;
  isPlatformWallet: boolean;
}

export interface TransactionRecord {
  id: string;
  referenceCode: string;
  type: TransactionType;
  status: TransactionStatus;
  amount: number;
  platformFee: number;
  netAmount: number;
  currency: string;
  description: string | null;
  senderWalletId: string | null;
  senderWalletNumber: string | null;
  senderUsername: string | null;
  receiverWalletId: string;
  receiverWalletNumber: string;
  receiverUsername: string;
  attributedUserId: string;
  attributedUsername: string;
  attributedFullName: string;
  paymentMethod: string | null;
  externalTxLast6: string | null;
  hasReceipt: boolean;
  receiptUrl: string | null;
  declineReason: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface BusinessOverview {
  platformName: string;
  taxId: string;
  feeRate: number;
  currency: string;
  ownerUsername: string;
  ownerWalletNumber: string;
  ownerWalletBalance: number;
  totalLifetimeProfit: number;
  totalVolumeProcessed: number;
  totalTransactionCount: number;
  pendingDepositCount: number;
  flaggedTransactionCount: number;
}

export interface UserProfitSummary {
  userId: string;
  username: string;
  fullName: string;
  walletNumber: string;
  walletStatus: WalletStatus | null;
  accountStatus: AccountStatus;
  transactionCount: number;
  totalVolume: number;
  totalProfit: number;
  avgFeePerTx: number;
  lastTransactionAt: string | null;
}

export interface SecurityOverview {
  totalAlerts: number;
  criticalAlerts: number;
  highAlerts: number;
  lockedOrBannedUsers: number;
  frozenWallets: number;
}

export interface SecurityEvent {
  id: string;
  eventType: string;
  severity: Severity;
  username: string;
  ipAddress: string;
  endpoint: string;
  details: string;
  createdAt: string;
}

export interface AdminUserWallet {
  userId: string;
  username: string;
  email: string;
  fullName: string;
  role: Role;
  authProvider: AuthProvider;
  accountStatus: AccountStatus;
  failedLoginAttempts: number;
  walletId: string | null;
  walletNumber: string | null;
  walletStatus: WalletStatus | null;
  balance: number | null;
  currency: string;
  createdAt: string;
}

export interface ReportNotImplementedResponse {
  message: string;
  reportType: string;
  format: string;
  recordCount: number;
}

export interface PasskeySummary {
  id: string;
  label: string;
  algorithm: string;
  signCount: number;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface SecurityPolicy {
  maxFailedLoginAttempts: number;
  accountLockMinutes: number;
  minTransactionAmount: number;
  maxTransactionAmount: number;
  cryptoAlertEnabled: boolean;
  cryptoRoundIncrement: number;
  autoFreezeOnFlagLimit: boolean;
  maxFlaggedBeforeFreeze: number;
  jwtExpirationSeconds: number;
  otpTtlSeconds: number;
  otpMaxAttempts: number;
  supportEmail: string;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface SystemLogEntry {
  timestamp: string;
  level: 'TRACE' | 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | string;
  category: 'APP' | 'SQL' | 'BIND' | 'HIBERNATE' | 'SPRING' | 'OTHER' | string;
  logger: string;
  thread: string;
  message: string;
}

export interface SystemLogsResponse {
  logFilePath: string;
  fileExists: boolean;
  totalEntriesInView: number;
  entries: SystemLogEntry[];
}
