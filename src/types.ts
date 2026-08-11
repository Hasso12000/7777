export type Language = 'ar' | 'en' | 'ckb';

export type VehicleCategory = 'cargo_freight' | 'passenger_transport';

export type ProjectStatus = 'active' | 'fully_funded' | 'paused' | 'completed';

export type KYCStatus = 'not_submitted' | 'pending' | 'approved' | 'rejected';

export type DepositStatus = 'in_discussion' | 'pending_approval' | 'unlocked' | 'submitted' | 'pending' | 'approved' | 'rejected';

export type WithdrawalStatus = 'pending' | 'approved' | 'submitted' | 'completed' | 'rejected';

export type NetworkType = 'TRC20' | 'BEP20' | 'P2P_BANK';

export interface Project {
  id: string;
  title: {
    ar: string;
    en: string;
    ckb: string;
  };
  category: VehicleCategory;
  description: {
    ar: string;
    en: string;
    ckb: string;
  };
  imageUrl: string;
  route: {
    ar: string;
    en: string;
    ckb: string;
  };
  vehicleType: string;
  targetAmount: number;
  raisedAmount: number;
  minInvestment: number;
  monthlyRoiPercent: number;
  lockupMonths: number; // Default 5 months
  status: ProjectStatus;
  totalVehicles: number;
  capacitySpecs: string; // e.g., "40 Tons Heavy Haul" or "52 Luxury Seats"
  tripsPerMonth?: number; // Average trips executed per month
  freightRatePerTrip?: number; // Average logistic freight revenue per trip (USDT)
  createdDate: string;
  isFeatured?: boolean;
  promoBadge?: {
    ar: string;
    en: string;
    ckb: string;
  };
}

export interface Investment {
  id: string;
  userId: string;
  projectId: string;
  projectTitle: string;
  category: VehicleCategory;
  amount: number;
  monthlyRoiPercent: number;
  startDate: string; // ISO string
  endDate: string; // ISO string (5 months after start)
  lockupMonths: number;
  status: 'active' | 'completed' | 'withdrawn';
  accruedRoi: number;
  lastPayoutDate: string;
  tripsCompleted?: number; // Total completed trips for this investment period
  freightRatePerTrip?: number; // Logistic freight revenue rate per trip
  totalFreightRevenue?: number; // Calculated logistic freight gross revenue
  isReinvested?: boolean; // True if investor opted to continue investment after maturity
}

export interface ChatMessage {
  id: string;
  depositId?: string;
  requestId?: string;
  sender: 'user' | 'admin' | 'system';
  text: string;
  receiptUrl?: string;
  txHash?: string;
  walletAddress?: string;
  timestamp: string;
}

export interface DepositRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  amount: number;
  network: NetworkType;
  txHash?: string;
  receiptUrl?: string;
  status: DepositStatus;
  createdAt: string;
  adminNote?: string;
  userNote?: string;
  chatMessages: ChatMessage[];
}

export interface KYCSubmission {
  userId: string;
  userName: string;
  userEmail: string;
  fullName: string;
  idNumber: string;
  nationalIdFront: string;
  nationalIdBack: string;
  housingCard: string; // Residence Card / بطاقة السكن
  status: KYCStatus;
  submittedAt: string;
  reviewedAt?: string;
  rejectionReason?: string;
}

export type PayoutMethod = 'USDT_TRC20' | 'USDT_BEP20' | 'P2P_ZAINCASH' | 'P2P_BANK' | 'P2P_FASTPAY';

export interface WithdrawalRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail?: string;
  investmentId?: string;
  projectTitle?: string;
  amount: number;
  payoutMethod: PayoutMethod;
  payoutDetails: string;
  destinationWallet?: string;
  network?: NetworkType;
  withdrawalCategory?: 'profits_only' | 'capital_exit' | 'reinvest';
  requestedAt: string;
  processedAt?: string;
  status: WithdrawalStatus;
  lockupCompleted?: boolean;
  rejectionReason?: string;
  adminNote?: string;
  chatMessages: ChatMessage[];
  receiptUrl?: string;
  txHash?: string;
}

export interface AdminSettings {
  trc20Address: string;
  bep20Address: string;
  p2pBankInstructions: {
    ar: string;
    en: string;
    ckb: string;
  };
  announcementMessage: {
    ar: string;
    en: string;
    ckb: string;
  };
  defaultMonthlyRoi: number;
  minDepositUsdt: number;
  pauseDeposits?: boolean;
  pauseWithdrawals?: boolean;
}

export interface SupportTicket {
  id: string; // e.g. sup-882103
  userId: string;
  fullName: string;
  phone: string;
  email: string;
  subject?: string;
  status: 'pending_approval' | 'pending' | 'unlocked' | 'open' | 'closed';
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export type NotificationType =
  | 'subscription'
  | 'deposit'
  | 'withdrawal'
  | 'kyc'
  | 'roi'
  | 'support'
  | 'system'
  | 'credit';

export type NotificationStatus = 'success' | 'pending' | 'rejected' | 'info';

export interface AppNotification {
  id: string;
  userId?: string;
  type: NotificationType;
  status: NotificationStatus;
  title:
    | {
        ar: string;
        en: string;
        ckb: string;
      }
    | string;
  message:
    | {
        ar: string;
        en: string;
        ckb: string;
      }
    | string;
  amount?: number;
  referenceId?: string;
  createdAt: string; // ISO date string
  read: boolean;
  linkAction?: 'portfolio' | 'deposit' | 'withdrawal' | 'kyc' | 'chat' | 'dashboard';
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'investor' | 'admin';
  usdtBalance: number;
  kycStatus: KYCStatus;
  accountStatus?: 'active' | 'suspended' | 'verified';
  idNumber?: string;
  totalInvested: number;
  totalRoiEarned: number;
  joinedDate?: string;
  phone?: string;
  governorate?: string;
  countryCode?: string;
}

export type { CountryConfig, GovernorateOption } from './data/countryConfig';
