import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  User,
  DepositRequest,
  WithdrawalRequest,
  AppNotification,
  Investment,
  KYCSubmission,
  Project,
  ProjectStatus,
  VehicleCategory,
  AdminSettings,
} from '../types';

// Default Supabase credentials
const DEFAULT_SUPABASE_URL = 'https://yjvihqcnbcbggqmhwarz.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_VWj32_HUogAgi1EwIiZuDQ_B_or1-wk';

const isValidHttpUrl = (urlStr: string): boolean => {
  if (!urlStr || typeof urlStr !== 'string') return false;
  try {
    const parsed = new URL(urlStr.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const getEnvVar = (key: string, fallback: string): string => {
  try {
    if (typeof import.meta !== 'undefined' && (import.meta as any).env) {
      if ((import.meta as any).env[key]) return (import.meta as any).env[key];
      const altKey = key.startsWith('VITE_') ? key.replace('VITE_', '') : `VITE_${key}`;
      if ((import.meta as any).env[altKey]) return (import.meta as any).env[altKey];
    }
    if (typeof process !== 'undefined' && process.env) {
      if ((process.env as any)[key]) return (process.env as any)[key];
      const altKey = key.startsWith('VITE_') ? key.replace('VITE_', '') : `VITE_${key}`;
      if ((process.env as any)[altKey]) return (process.env as any)[altKey];
    }
  } catch {
    // fallback
  }
  return fallback;
};

const rawUrl = getEnvVar('VITE_SUPABASE_URL', DEFAULT_SUPABASE_URL);
export const supabaseUrl = isValidHttpUrl(rawUrl) ? rawUrl.trim() : DEFAULT_SUPABASE_URL;

const rawKey = getEnvVar('VITE_SUPABASE_ANON_KEY', DEFAULT_SUPABASE_ANON_KEY);
export const supabaseAnonKey = rawKey && rawKey.trim() ? rawKey.trim() : DEFAULT_SUPABASE_ANON_KEY;

export const isSupabaseClientConfigured = (): boolean => {
  return Boolean(
    isValidHttpUrl(supabaseUrl) &&
    supabaseAnonKey &&
    supabaseAnonKey !== 'placeholder' &&
    supabaseAnonKey !== 'YOUR_SUPABASE_KEY'
  );
};

console.log('⚡ [Supabase Client Initialization]', {
  url: supabaseUrl,
  configured: isSupabaseClientConfigured(),
  hasAnonKey: Boolean(supabaseAnonKey),
  keyLength: supabaseAnonKey ? supabaseAnonKey.length : 0,
});

export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

/* =========================================================================
   1. PROFILES & WALLETS (Investor Management & Wallet Balances)
   ========================================================================= */

/**
 * Sign in a user directly with Supabase Auth (supabase.auth.signInWithPassword)
 */
export async function signInWithSupabase(
  email: string,
  password: string
): Promise<{ user: User | null; error: string | null }> {
  if (!isSupabaseClientConfigured()) {
    return { user: null, error: null };
  }

  try {
    console.log('🚀 [Supabase SignIn] Attempting supabase.auth.signInWithPassword for:', email);
    const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authErr) {
      console.warn('⚠️ [Supabase SignIn Auth Notice]:', authErr.message);
      return { user: null, error: authErr.message };
    }

    if (authData?.user) {
      console.log('✅ [Supabase SignIn] Auth successful for user ID:', authData.user.id);
      // Retrieve full profile from database table
      const profile = await getSupabaseProfile(authData.user.id);
      if (profile) {
        return { user: profile, error: null };
      }
      const meta = authData.user.user_metadata || {};
      const fallbackUser: User = {
        id: authData.user.id,
        email: authData.user.email || email,
        name: meta.name || meta.full_name || email.split('@')[0],
        role: meta.role || (email.includes('admin') ? 'admin' : 'investor'),
        usdtBalance: 0,
        kycStatus: 'not_submitted',
        accountStatus: 'active',
        totalInvested: 0,
        totalRoiEarned: 0,
        joinedDate: new Date().toISOString().split('T')[0],
      };
      return { user: fallbackUser, error: null };
    }

    return { user: null, error: 'فشل تسجيل الدخول بواسطة Supabase' };
  } catch (err: any) {
    console.warn('⚠️ [Supabase SignIn Exception]:', err?.message || err);
    return { user: null, error: err?.message || 'خطأ أثناء الاتصال' };
  }
}

/**
 * Register a new user in Supabase (Auth + Profiles table) with full error catching & logging
 */
export async function signUpWithSupabase(userData: {
  id?: string;
  email: string;
  password?: string;
  name: string;
  phone?: string;
  governorate?: string;
  role?: 'investor' | 'admin';
}): Promise<{
  user: User | null;
  session: any | null;
  needsEmailConfirmation: boolean;
  error: string | null;
}> {
  const assignedId = userData.id || `user-${Date.now()}`;
  const resultUser: User = {
    id: assignedId,
    name: userData.name,
    email: userData.email,
    role: userData.role || 'investor',
    usdtBalance: 0,
    kycStatus: 'not_submitted',
    accountStatus: 'active',
    totalInvested: 0,
    totalRoiEarned: 0,
    joinedDate: new Date().toISOString().split('T')[0],
    phone: userData.phone,
    governorate: userData.governorate,
  };

  if (!isSupabaseClientConfigured()) {
    console.log('ℹ️ [Supabase Client] VITE_SUPABASE_ANON_KEY is not configured with a valid JWT key. Operating in local/server state mode.');
    return { user: resultUser, session: null, needsEmailConfirmation: false, error: null };
  }

  try {
    console.log('🚀 [Supabase SignUp] Registering user in Supabase:', userData.email);
    let finalId = assignedId;
    let needsEmailConfirmation = false;
    let session = null;

    // 1. Attempt Supabase Auth Sign Up with email verification redirect URL
    if (userData.password) {
      try {
        const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}` : undefined;
        const { data: authData, error: sbAuthErr } = await supabase.auth.signUp({
          email: userData.email,
          password: userData.password,
          options: {
            emailRedirectTo: redirectTo,
            data: {
              name: userData.name,
              phone: userData.phone,
              governorate: userData.governorate,
            },
          },
        });

        if (sbAuthErr) {
          console.warn('⚠️ [Supabase Auth] Notice during signUp:', sbAuthErr.message);
          return { user: null, session: null, needsEmailConfirmation: false, error: sbAuthErr.message };
        } else if (authData?.user?.id) {
          finalId = authData.user.id;
          resultUser.id = finalId;
          session = authData.session;

          // If authData.session is null and authData.user is present, Supabase sent an email confirmation link!
          if (!authData.session && authData.user) {
            needsEmailConfirmation = true;
            console.log('✉️ [Supabase Auth] Email confirmation link sent to:', userData.email);
          } else {
            console.log('✅ [Supabase Auth] User created and signed in with ID:', finalId);
          }
        }
      } catch (authEx: any) {
        console.warn('⚠️ [Supabase Auth] SignUp notice:', authEx?.message || authEx);
      }
    }

    // 2. Insert / Upsert user record into 'profiles' table
    const profilePayload = {
      id: finalId,
      name: userData.name,
      email: userData.email,
      role: userData.role || 'investor',
      usdt_balance: 0,
      balance: 0,
      kyc_status: 'not_submitted',
      account_status: 'active',
      phone: userData.phone || null,
      governorate: userData.governorate || null,
      joined_date: new Date().toISOString().split('T')[0],
      total_invested: 0,
      total_roi_earned: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { data: savedProfile, error: profileErr } = await supabase
      .from('profiles')
      .upsert(profilePayload, { onConflict: 'id' })
      .select();

    if (profileErr) {
      console.warn('⚠️ [Supabase SignUp Note] Profile table update notice:', profileErr.message);
    } else {
      console.log('✅ [Supabase SignUp Success] User profile saved to database table:', savedProfile);
    }

    // 3. Sync to wallets table
    try {
      await supabase.from('wallets').upsert(
        {
          id: finalId,
          user_id: finalId,
          usdt_balance: 0,
          balance: 0,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
    } catch (wErr) {
      console.warn('⚠️ [Supabase SignUp] Wallet table sync note:', wErr);
    }

    return { user: resultUser, session, needsEmailConfirmation, error: null };
  } catch (err: any) {
    console.warn('⚠️ [Supabase SignUp Exception]', err?.message || err);
    return { user: resultUser, session: null, needsEmailConfirmation: false, error: err?.message || null };
  }
}

/**
 * Resend email confirmation link to a user
 */
export async function resendConfirmationEmail(
  email: string
): Promise<{ success: boolean; error: string | null }> {
  if (!isSupabaseClientConfigured()) {
    return { success: false, error: 'تكوين Supabase غير متاح' };
  }

  try {
    const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}` : undefined;
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: {
        emailRedirectTo: redirectTo,
      },
    });

    if (error) {
      console.warn('⚠️ [Supabase Resend Confirmation Error]:', error.message);
      return { success: false, error: error.message };
    }

    console.log('✅ [Supabase Resend Confirmation Success] Email re-sent to:', email);
    return { success: true, error: null };
  } catch (err: any) {
    console.error('❌ [Supabase Resend Confirmation Exception]:', err);
    return { success: false, error: err?.message || 'حدث خطأ أثناء إرسال البريد الإلكتروني' };
  }
}

export async function getSupabaseProfiles(): Promise<User[]> {
  if (!isSupabaseClientConfigured()) return [];
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('⚠️ [Supabase getProfiles notice]:', error.message);
      return [];
    }
    if (!data) return [];
    console.log('✅ [Supabase getProfiles] Fetched', data.length, 'user profiles');
    return data.map((d: any): User => ({
      id: d.id,
      name: d.name || '',
      email: d.email || '',
      role: d.role || 'investor',
      usdtBalance: Number(d.usdt_balance ?? d.usdtBalance ?? d.balance ?? 0),
      kycStatus: d.kyc_status || d.kycStatus || 'not_submitted',
      accountStatus: d.account_status || d.accountStatus || 'active',
      totalInvested: Number(d.total_invested ?? d.totalInvested ?? 0),
      totalRoiEarned: Number(d.total_roi_earned ?? d.totalRoiEarned ?? 0),
      phone: d.phone,
      governorate: d.governorate,
      joinedDate: d.joined_date || d.joinedDate || new Date().toISOString().split('T')[0],
    }));
  } catch (err) {
    console.warn('⚠️ [Supabase getProfiles exception]:', err);
    return [];
  }
}

export async function getSupabaseProfile(userId: string): Promise<User | null> {
  if (!isSupabaseClientConfigured()) return null;
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error || !data) return null;
    return {
      id: data.id,
      name: data.name || '',
      email: data.email || '',
      role: data.role || 'investor',
      usdtBalance: Number(data.usdt_balance ?? data.usdtBalance ?? data.balance ?? 0),
      kycStatus: data.kyc_status || data.kycStatus || 'not_submitted',
      accountStatus: data.account_status || data.accountStatus || 'active',
      totalInvested: Number(data.total_invested ?? data.totalInvested ?? 0),
      totalRoiEarned: Number(data.total_roi_earned ?? data.totalRoiEarned ?? 0),
      phone: data.phone,
      governorate: data.governorate,
      joinedDate: data.joined_date || data.joinedDate,
    };
  } catch (err) {
    console.warn('⚠️ [Supabase getProfile exception]:', err);
    return null;
  }
}

export async function upsertSupabaseProfile(user: Partial<User> & { id: string }): Promise<boolean> {
  if (!isSupabaseClientConfigured()) return true;
  try {
    console.log('🔄 [Supabase] upsertSupabaseProfile for ID:', user.id, 'Email:', user.email);
    const payload: any = {
      id: user.id,
      updated_at: new Date().toISOString(),
    };
    if (user.name !== undefined) payload.name = user.name;
    if (user.email !== undefined) payload.email = user.email;
    if (user.role !== undefined) payload.role = user.role;
    if (user.usdtBalance !== undefined) {
      payload.usdt_balance = user.usdtBalance;
      payload.balance = user.usdtBalance;
    }
    if (user.accountStatus !== undefined) payload.account_status = user.accountStatus;
    if (user.kycStatus !== undefined) payload.kyc_status = user.kycStatus;
    if (user.phone !== undefined) payload.phone = user.phone;
    if (user.governorate !== undefined) payload.governorate = user.governorate;
    if (user.totalInvested !== undefined) payload.total_invested = user.totalInvested;
    if (user.totalRoiEarned !== undefined) payload.total_roi_earned = user.totalRoiEarned;

    const { data, error: profileErr } = await supabase
      .from('profiles')
      .upsert(payload, { onConflict: 'id' })
      .select();

    if (profileErr) {
      console.warn('⚠️ [Supabase upsertProfile Note]:', profileErr.message);
    } else {
      console.log('✅ [Supabase upsertProfile Success]:', data);
    }

    // Also sync to wallets table if present
    if (user.usdtBalance !== undefined) {
      try {
        await supabase.from('wallets').upsert(
          {
            id: user.id,
            user_id: user.id,
            usdt_balance: user.usdtBalance,
            balance: user.usdtBalance,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );
      } catch {}
    }

    return !profileErr;
  } catch (err) {
    console.warn('⚠️ [Supabase upsertProfile Exception]:', err);
    return false;
  }
}

export async function deleteSupabaseProfile(userId: string): Promise<boolean> {
  try {
    try { await supabase.from('wallets').delete().eq('user_id', userId); } catch {}
    try { await supabase.from('wallets').delete().eq('id', userId); } catch {}
    const { error } = await supabase.from('profiles').delete().eq('id', userId);
    return !error;
  } catch (err) {
    console.warn('Supabase deleteProfile exception:', err);
    return false;
  }
}

/* =========================================================================
   2. FLEETS / PROJECTS (Fleet Management Dashboard)
   ========================================================================= */

export async function getSupabaseFleets(): Promise<Project[]> {
  try {
    // Try 'fleets' table first
    let { data, error } = await supabase.from('fleets').select('*').order('created_at', { ascending: false });

    if (error || !data || data.length === 0) {
      // Fallback to 'projects' table
      const res = await supabase.from('projects').select('*').order('created_at', { ascending: false });
      if (!res.error && res.data && res.data.length > 0) {
        data = res.data;
      }
    }

    if (!data) return [];

    return data.map((item: any): Project => {
      let titleObj = item.title;
      if (typeof titleObj === 'string' && titleObj.startsWith('{')) {
        try {
          titleObj = JSON.parse(titleObj);
        } catch {
          titleObj = { ar: item.title, en: item.title, ckb: item.title };
        }
      } else if (typeof titleObj === 'string') {
        titleObj = { ar: titleObj, en: titleObj, ckb: titleObj };
      }

      let descObj = item.description;
      if (typeof descObj === 'string' && descObj.startsWith('{')) {
        try {
          descObj = JSON.parse(descObj);
        } catch {
          descObj = { ar: item.description, en: item.description, ckb: item.description };
        }
      } else if (typeof descObj === 'string') {
        descObj = { ar: descObj, en: descObj, ckb: descObj };
      }

      let routeObj = item.route;
      if (typeof routeObj === 'string' && routeObj.startsWith('{')) {
        try {
          routeObj = JSON.parse(routeObj);
        } catch {
          routeObj = { ar: item.route, en: item.route, ckb: item.route };
        }
      } else if (typeof routeObj === 'string') {
        routeObj = { ar: routeObj, en: routeObj, ckb: routeObj };
      }

      return {
        id: item.id,
        title: titleObj || { ar: 'مشروع أسطول', en: 'Fleet Project', ckb: 'پڕۆژەی کاروان' },
        category: item.category || 'cargo_freight',
        description: descObj || { ar: '', en: '', ckb: '' },
        imageUrl: item.image_url || item.imageUrl || 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=1200&q=80',
        route: routeObj || { ar: '', en: '', ckb: '' },
        vehicleType: item.vehicle_type || item.vehicleType || 'Heavy Transporter',
        targetAmount: Number(item.target_amount ?? item.targetAmount ?? 100000),
        raisedAmount: Number(item.raised_amount ?? item.raisedAmount ?? 0),
        minInvestment: Number(item.min_investment ?? item.minInvestment ?? 500),
        monthlyRoiPercent: Number(item.monthly_roi_percent ?? item.monthlyRoiPercent ?? 4.5),
        lockupMonths: Number(item.lockup_months ?? item.lockupMonths ?? 5),
        status: item.status || 'active',
        totalVehicles: Number(item.total_vehicles ?? item.totalVehicles ?? item.buses_count ?? 5),
        capacitySpecs: item.capacity_specs || item.capacitySpecs || '40 Tons Capacity',
        createdDate: item.created_date || item.createdDate || item.created_at || new Date().toISOString().split('T')[0],
      };
    });
  } catch (err) {
    console.warn('Supabase getFleets exception:', err);
    return [];
  }
}

export async function upsertSupabaseFleet(project: Partial<Project> & { id: string }): Promise<boolean> {
  try {
    const payload: any = {
      id: project.id,
      title: typeof project.title === 'object' ? JSON.stringify(project.title) : project.title,
      category: project.category,
      description: typeof project.description === 'object' ? JSON.stringify(project.description) : project.description,
      image_url: project.imageUrl,
      route: typeof project.route === 'object' ? JSON.stringify(project.route) : project.route,
      vehicle_type: project.vehicleType,
      target_amount: project.targetAmount,
      raised_amount: project.raisedAmount,
      min_investment: project.minInvestment,
      monthly_roi_percent: project.monthlyRoiPercent,
      lockup_months: project.lockupMonths,
      status: project.status,
      total_vehicles: project.totalVehicles,
      buses_count: project.totalVehicles,
      capacity_specs: project.capacitySpecs,
      updated_at: new Date().toISOString(),
    };

    // Upsert into both 'fleets' and 'projects' tables for full compatibility
    const { error: fleetErr } = await supabase.from('fleets').upsert(payload, { onConflict: 'id' });
    try { await supabase.from('projects').upsert(payload, { onConflict: 'id' }); } catch {}

    return !fleetErr;
  } catch (err) {
    console.warn('Supabase upsertFleet exception:', err);
    return false;
  }
}

export async function updateSupabaseFleetStatus(id: string, status: ProjectStatus): Promise<boolean> {
  try {
    const { error: fleetErr } = await supabase.from('fleets').update({ status }).eq('id', id);
    try { await supabase.from('projects').update({ status }).eq('id', id); } catch {}
    return !fleetErr;
  } catch (err) {
    console.warn('Supabase updateFleetStatus exception:', err);
    return false;
  }
}

export async function deleteSupabaseFleet(id: string): Promise<boolean> {
  try {
    const { error: fleetErr } = await supabase.from('fleets').delete().eq('id', id);
    try { await supabase.from('projects').delete().eq('id', id); } catch {}
    return !fleetErr;
  } catch (err) {
    console.warn('Supabase deleteFleet exception:', err);
    return false;
  }
}

/* =========================================================================
   3. INVESTMENTS (Active Plans & Portfolio)
   ========================================================================= */

export async function getSupabaseInvestments(userId?: string): Promise<Investment[]> {
  try {
    let query = supabase.from('investments').select('*').order('created_at', { ascending: false });
    if (userId) {
      query = query.eq('user_id', userId);
    }
    const { data, error } = await query;
    if (error || !data) return [];

    return data.map((inv: any): Investment => ({
      id: inv.id,
      userId: inv.user_id || inv.userId,
      projectId: inv.project_id || inv.projectId || inv.fleet_id || '',
      projectTitle: inv.project_title || inv.projectTitle || 'خطة أسطول',
      category: inv.category || 'cargo_freight',
      amount: Number(inv.amount || 0),
      monthlyRoiPercent: Number(inv.monthly_roi_percent ?? inv.monthlyRoiPercent ?? 4.5),
      startDate: inv.start_date || inv.startDate || new Date().toISOString(),
      endDate: inv.end_date || inv.endDate || new Date().toISOString(),
      lockupMonths: Number(inv.lockup_months ?? inv.lockupMonths ?? 5),
      status: inv.status || 'active',
      accruedRoi: Number(inv.accrued_roi ?? inv.accruedRoi ?? 0),
      lastPayoutDate: inv.last_payout_date || inv.lastPayoutDate || new Date().toISOString(),
    }));
  } catch (err) {
    console.warn('Supabase getInvestments exception:', err);
    return [];
  }
}

export async function insertSupabaseInvestment(inv: Investment): Promise<boolean> {
  try {
    const { error } = await supabase.from('investments').insert({
      id: inv.id,
      user_id: inv.userId,
      project_id: inv.projectId,
      fleet_id: inv.projectId,
      project_title: inv.projectTitle,
      category: inv.category,
      amount: inv.amount,
      monthly_roi_percent: inv.monthlyRoiPercent,
      start_date: inv.startDate,
      end_date: inv.endDate,
      lockup_months: inv.lockupMonths,
      status: inv.status,
      accrued_roi: inv.accruedRoi,
      last_payout_date: inv.lastPayoutDate,
      created_at: new Date().toISOString(),
    });
    return !error;
  } catch (err) {
    console.warn('Supabase insertInvestment exception:', err);
    return false;
  }
}

/* =========================================================================
   4. TRANSACTIONS / DEPOSITS & WITHDRAWALS (Wallet Balances & P2P)
   ========================================================================= */

export async function getSupabaseTransactions(userId?: string): Promise<{
  deposits: DepositRequest[];
  withdrawals: WithdrawalRequest[];
}> {
  try {
    // 1. Fetch deposits
    const deposits = await getSupabaseDeposits(userId) || [];
    // 2. Fetch withdrawals
    const withdrawals = await getSupabaseWithdrawals(userId) || [];

    // Also check 'transactions' table if set up
    let txQuery = supabase.from('transactions').select('*').order('created_at', { ascending: false });
    if (userId) {
      txQuery = txQuery.eq('user_id', userId);
    }
    const { data: txData } = await txQuery;

    if (txData && txData.length > 0) {
      txData.forEach((tx: any) => {
        if (tx.type === 'deposit') {
          if (!deposits.some((d) => d.id === tx.id)) {
            deposits.unshift({
              id: tx.id,
              userId: tx.user_id || tx.userId,
              userName: tx.user_name || 'Investor',
              userEmail: tx.user_email || '',
              amount: Number(tx.amount || 0),
              network: tx.network || 'TRC20',
              status: tx.status || 'pending',
              txHash: tx.tx_hash,
              receiptUrl: tx.receipt_url,
              createdAt: tx.created_at || new Date().toISOString(),
              adminNote: tx.admin_note,
              userNote: tx.user_note,
              chatMessages: tx.chat_messages || [],
            });
          }
        } else if (tx.type === 'withdrawal') {
          if (!withdrawals.some((w) => w.id === tx.id)) {
            withdrawals.unshift({
              id: tx.id,
              userId: tx.user_id || tx.userId,
              userName: tx.user_name || 'Investor',
              userEmail: tx.user_email || '',
              amount: Number(tx.amount || 0),
              payoutMethod: tx.payout_method || 'USDT_TRC20',
              payoutDetails: tx.payout_details || '',
              destinationWallet: tx.destination_wallet || tx.payout_details || '',
              requestedAt: tx.requested_at || tx.created_at || new Date().toISOString(),
              status: tx.status || 'pending',
              adminNote: tx.admin_note,
              receiptUrl: tx.receipt_url,
              txHash: tx.tx_hash,
              chatMessages: tx.chat_messages || [],
            });
          }
        }
      });
    }

    return { deposits, withdrawals };
  } catch (err) {
    console.warn('Supabase getTransactions exception:', err);
    return { deposits: [], withdrawals: [] };
  }
}

export async function getSupabaseDeposits(userId?: string): Promise<DepositRequest[] | null> {
  try {
    let query = supabase.from('deposits').select('*').order('created_at', { ascending: false });
    if (userId) query = query.eq('user_id', userId);

    const { data, error } = await query;
    if (error || !data) return [];

    return data.map((d: any): DepositRequest => ({
      id: d.id,
      userId: d.user_id || d.userId,
      userName: d.user_name || d.userName || 'Investor',
      userEmail: d.user_email || d.userEmail || '',
      amount: Number(d.amount || 0),
      network: d.network || 'TRC20',
      status: d.status || 'pending',
      txHash: d.tx_hash || d.txHash,
      receiptUrl: d.receipt_url || d.receiptUrl,
      createdAt: d.created_at || d.createdAt || new Date().toISOString(),
      adminNote: d.admin_note || d.adminNote,
      userNote: d.user_note || d.userNote,
      chatMessages: d.chat_messages || d.chatMessages || [],
    }));
  } catch (err) {
    console.warn('Supabase getDeposits exception:', err);
    return [];
  }
}

export async function insertSupabaseDeposit(deposit: DepositRequest): Promise<boolean> {
  if (!deposit || !deposit.id) {
    console.warn('⚠️ [Supabase] insertSupabaseDeposit received invalid deposit:', deposit);
    return false;
  }
  try {
    const payload = {
      id: deposit.id,
      user_id: deposit.userId || 'investor',
      user_name: deposit.userName || 'المستثمر',
      user_email: deposit.userEmail || '',
      amount: deposit.amount || 0,
      network: deposit.network || 'TRC20',
      status: deposit.status || 'pending',
      tx_hash: deposit.txHash || null,
      receipt_url: deposit.receiptUrl || null,
      created_at: deposit.createdAt || new Date().toISOString(),
      admin_note: deposit.adminNote || null,
      user_note: deposit.userNote || null,
      chat_messages: deposit.chatMessages || [],
    };

    const { error: depErr } = await supabase.from('deposits').insert(payload);

    // Also sync to 'transactions' table
    try {
      await supabase.from('transactions').insert({
        id: deposit.id,
        user_id: deposit.userId || 'investor',
        user_name: deposit.userName || 'المستثمر',
        user_email: deposit.userEmail || '',
        type: 'deposit',
        amount: deposit.amount || 0,
        network: deposit.network || 'TRC20',
        status: deposit.status || 'pending',
        tx_hash: deposit.txHash || null,
        receipt_url: deposit.receiptUrl || null,
        created_at: deposit.createdAt || new Date().toISOString(),
        admin_note: deposit.adminNote || null,
        user_note: deposit.userNote || null,
        chat_messages: deposit.chatMessages || [],
      });
    } catch {}

    return !depErr;
  } catch (err) {
    console.warn('Supabase insertDeposit exception:', err);
    return false;
  }
}

export async function updateSupabaseDeposit(deposit: DepositRequest): Promise<boolean> {
  if (!deposit || !deposit.id) {
    console.warn('⚠️ [Supabase] updateSupabaseDeposit received invalid deposit:', deposit);
    return false;
  }
  try {
    const payload = {
      status: deposit.status || 'pending',
      amount: deposit.amount || 0,
      tx_hash: deposit.txHash || null,
      receipt_url: deposit.receiptUrl || null,
      admin_note: deposit.adminNote || null,
      user_note: deposit.userNote || null,
      chat_messages: deposit.chatMessages || [],
      updated_at: new Date().toISOString(),
    };

    const { error: depErr } = await supabase.from('deposits').update(payload).eq('id', deposit.id);

    try { await supabase.from('transactions').update(payload).eq('id', deposit.id); } catch {}

    return !depErr;
  } catch (err) {
    console.warn('Supabase updateDeposit exception:', err);
    return false;
  }
}

export async function getSupabaseWithdrawals(userId?: string): Promise<WithdrawalRequest[] | null> {
  try {
    let query = supabase.from('withdrawals').select('*').order('created_at', { ascending: false });
    if (userId) query = query.eq('user_id', userId);

    const { data, error } = await query;
    if (error || !data) return [];

    return data.map((w: any): WithdrawalRequest => ({
      id: w.id,
      userId: w.user_id || w.userId,
      userName: w.user_name || w.userName || 'Investor',
      userEmail: w.user_email || w.userEmail,
      investmentId: w.investment_id || w.investmentId,
      projectTitle: w.project_title || w.projectTitle,
      amount: Number(w.amount || 0),
      payoutMethod: w.payout_method || w.payoutMethod || 'USDT_TRC20',
      payoutDetails: w.payout_details || w.payoutDetails || '',
      destinationWallet: w.destination_wallet || w.destinationWallet,
      network: w.network,
      withdrawalCategory: w.withdrawal_category || w.withdrawalCategory,
      requestedAt: w.requested_at || w.requestedAt || w.created_at || new Date().toISOString(),
      processedAt: w.processed_at || w.processedAt,
      status: w.status || 'pending',
      lockupCompleted: w.lockup_completed || w.lockupCompleted,
      rejectionReason: w.rejection_reason || w.rejectionReason,
      adminNote: w.admin_note || w.adminNote,
      chatMessages: w.chat_messages || w.chatMessages || [],
      receiptUrl: w.receipt_url || w.receiptUrl,
      txHash: w.tx_hash || w.txHash,
    }));
  } catch (err) {
    console.warn('Supabase getWithdrawals exception:', err);
    return [];
  }
}

export async function insertSupabaseWithdrawal(wd: WithdrawalRequest): Promise<boolean> {
  try {
    const payload = {
      id: wd.id,
      user_id: wd.userId,
      user_name: wd.userName,
      user_email: wd.userEmail,
      investment_id: wd.investmentId,
      project_title: wd.projectTitle,
      amount: wd.amount,
      payout_method: wd.payoutMethod,
      payout_details: wd.payoutDetails,
      destination_wallet: wd.destinationWallet,
      network: wd.network,
      withdrawal_category: wd.withdrawalCategory,
      requested_at: wd.requestedAt,
      processed_at: wd.processedAt,
      status: wd.status,
      lockup_completed: wd.lockupCompleted,
      rejection_reason: wd.rejectionReason,
      admin_note: wd.adminNote,
      chat_messages: wd.chatMessages,
      receipt_url: wd.receiptUrl,
      tx_hash: wd.txHash,
    };

    const { error: wdErr } = await supabase.from('withdrawals').insert(payload);

    try {
      await supabase.from('transactions').insert({
        id: wd.id,
        user_id: wd.userId,
        user_name: wd.userName,
        user_email: wd.userEmail,
        type: 'withdrawal',
        amount: wd.amount,
        payout_method: wd.payoutMethod,
        payout_details: wd.payoutDetails,
        status: wd.status,
        created_at: wd.requestedAt,
        admin_note: wd.adminNote,
        chat_messages: wd.chatMessages,
        receipt_url: wd.receiptUrl,
        tx_hash: wd.txHash,
      });
    } catch {}

    return !wdErr;
  } catch (err) {
    console.warn('Supabase insertWithdrawal exception:', err);
    return false;
  }
}

export async function updateSupabaseWithdrawal(wd: WithdrawalRequest): Promise<boolean> {
  try {
    const payload = {
      status: wd.status,
      processed_at: wd.processedAt,
      admin_note: wd.adminNote,
      rejection_reason: wd.rejectionReason,
      tx_hash: wd.txHash,
      receipt_url: wd.receiptUrl,
      chat_messages: wd.chatMessages,
      updated_at: new Date().toISOString(),
    };

    const { error: wdErr } = await supabase.from('withdrawals').update(payload).eq('id', wd.id);

    try { await supabase.from('transactions').update(payload).eq('id', wd.id); } catch {}

    return !wdErr;
  } catch (err) {
    console.warn('Supabase updateWithdrawal exception:', err);
    return false;
  }
}

/* =========================================================================
   5. NOTIFICATIONS (Live Alerts & Activity Logs)
   ========================================================================= */

export async function getSupabaseNotifications(userId?: string): Promise<AppNotification[] | null> {
  try {
    let query = supabase.from('notifications').select('*').order('created_at', { ascending: false });
    if (userId) {
      query = query.or(`user_id.eq.${userId},user_id.is.null`);
    }

    const { data, error } = await query;
    if (error || !data) return [];

    return data.map((n: any): AppNotification => ({
      id: n.id,
      userId: n.user_id || n.userId,
      type: n.type,
      status: n.status,
      title: n.title,
      message: n.message,
      amount: n.amount ? Number(n.amount) : undefined,
      referenceId: n.reference_id || n.referenceId,
      createdAt: n.created_at || n.createdAt || new Date().toISOString(),
      read: Boolean(n.read),
      linkAction: n.link_action || n.linkAction,
    }));
  } catch (err) {
    console.warn('Supabase getNotifications exception:', err);
    return [];
  }
}

export async function insertSupabaseNotification(notif: AppNotification): Promise<boolean> {
  try {
    const { error } = await supabase.from('notifications').insert({
      id: notif.id,
      user_id: notif.userId || null,
      type: notif.type,
      status: notif.status,
      title: notif.title,
      message: notif.message,
      amount: notif.amount,
      reference_id: notif.referenceId,
      created_at: notif.createdAt,
      read: notif.read,
      link_action: notif.linkAction,
    });
    return !error;
  } catch (err) {
    console.warn('Supabase insertNotification exception:', err);
    return false;
  }
}

export async function markSupabaseNotificationRead(id: string): Promise<boolean> {
  try {
    const { error } = await supabase.from('notifications').update({ read: true }).eq('id', id);
    return !error;
  } catch (err) {
    console.warn('Supabase markRead exception:', err);
    return false;
  }
}

export async function markAllSupabaseNotificationsRead(userId?: string): Promise<boolean> {
  try {
    let query = supabase.from('notifications').update({ read: true });
    if (userId) {
      query = query.or(`user_id.eq.${userId},user_id.is.null`);
    } else {
      query = query.neq('id', '');
    }
    const { error } = await query;
    return !error;
  } catch (err) {
    console.warn('Supabase markAllRead exception:', err);
    return false;
  }
}

export async function clearSupabaseNotifications(userId?: string): Promise<boolean> {
  try {
    let query = supabase.from('notifications').delete();
    if (userId) {
      query = query.eq('user_id', userId);
    } else {
      query = query.neq('id', '');
    }
    const { error } = await query;
    return !error;
  } catch (err) {
    console.warn('Supabase clearNotifications exception:', err);
    return false;
  }
}

/* =========================================================================
   6. REAL-TIME SUBSCRIPTIONS ACROSS ALL DASHBOARDS
   ========================================================================= */

export function subscribeToSupabaseRealtime({
  onNotification,
  onDepositUpdate,
  onWithdrawalUpdate,
  onProfileUpdate,
  onFleetUpdate,
  onInvestmentUpdate,
}: {
  onNotification?: (notif: AppNotification) => void;
  onDepositUpdate?: (deposit: DepositRequest) => void;
  onWithdrawalUpdate?: (wd: WithdrawalRequest) => void;
  onProfileUpdate?: (user: User) => void;
  onFleetUpdate?: (fleet: Project) => void;
  onInvestmentUpdate?: (inv: Investment) => void;
} = {}) {
  try {
    const channel = supabase
      .channel('schema-db-all-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications' },
        (payload: any) => {
          if (onNotification && payload.new) {
            onNotification({
              id: payload.new.id,
              userId: payload.new.user_id,
              type: payload.new.type,
              status: payload.new.status,
              title: payload.new.title,
              message: payload.new.message,
              amount: payload.new.amount ? Number(payload.new.amount) : undefined,
              referenceId: payload.new.reference_id,
              createdAt: payload.new.created_at || new Date().toISOString(),
              read: Boolean(payload.new.read),
              linkAction: payload.new.link_action,
            });
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'deposits' },
        (payload: any) => {
          if (onDepositUpdate && payload.new) {
            onDepositUpdate({
              id: payload.new.id,
              userId: payload.new.user_id || payload.new.userId,
              userName: payload.new.user_name || payload.new.userName || 'Investor',
              userEmail: payload.new.user_email || payload.new.userEmail || '',
              amount: Number(payload.new.amount || 0),
              network: payload.new.network || 'TRC20',
              status: payload.new.status,
              txHash: payload.new.tx_hash,
              receiptUrl: payload.new.receipt_url,
              createdAt: payload.new.created_at || new Date().toISOString(),
              adminNote: payload.new.admin_note,
              userNote: payload.new.user_note,
              chatMessages: payload.new.chat_messages || [],
            });
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'withdrawals' },
        (payload: any) => {
          if (onWithdrawalUpdate && payload.new) {
            onWithdrawalUpdate({
              id: payload.new.id,
              userId: payload.new.user_id || payload.new.userId,
              userName: payload.new.user_name || payload.new.userName || 'Investor',
              userEmail: payload.new.user_email || payload.new.userEmail,
              investmentId: payload.new.investment_id,
              projectTitle: payload.new.project_title,
              amount: Number(payload.new.amount || 0),
              payoutMethod: payload.new.payout_method || 'USDT_TRC20',
              payoutDetails: payload.new.payout_details || '',
              destinationWallet: payload.new.destination_wallet,
              network: payload.new.network,
              withdrawalCategory: payload.new.withdrawal_category,
              requestedAt: payload.new.requested_at || payload.new.created_at || new Date().toISOString(),
              processedAt: payload.new.processed_at,
              status: payload.new.status,
              lockupCompleted: payload.new.lockup_completed,
              rejectionReason: payload.new.rejection_reason,
              adminNote: payload.new.admin_note,
              txHash: payload.new.tx_hash,
              receiptUrl: payload.new.receipt_url,
              chatMessages: payload.new.chat_messages || [],
            });
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles' },
        (payload: any) => {
          if (onProfileUpdate && payload.new) {
            onProfileUpdate({
              id: payload.new.id,
              name: payload.new.name || '',
              email: payload.new.email || '',
              role: payload.new.role || 'investor',
              usdtBalance: Number(payload.new.usdt_balance ?? payload.new.balance ?? 0),
              kycStatus: payload.new.kyc_status || 'not_submitted',
              accountStatus: payload.new.account_status || 'active',
              totalInvested: Number(payload.new.total_invested ?? 0),
              totalRoiEarned: Number(payload.new.total_roi_earned ?? 0),
              phone: payload.new.phone,
              governorate: payload.new.governorate,
              joinedDate: payload.new.joined_date,
            });
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'fleets' },
        (payload: any) => {
          if (onFleetUpdate && payload.new) {
            getSupabaseFleets().then((fleets) => {
              const updated = fleets.find((f) => f.id === payload.new.id);
              if (updated) onFleetUpdate(updated);
            }).catch(() => {});
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'investments' },
        (payload: any) => {
          if (onInvestmentUpdate && payload.new) {
            onInvestmentUpdate({
              id: payload.new.id,
              userId: payload.new.user_id,
              projectId: payload.new.project_id || payload.new.fleet_id,
              projectTitle: payload.new.project_title,
              category: payload.new.category || 'cargo_freight',
              amount: Number(payload.new.amount || 0),
              monthlyRoiPercent: Number(payload.new.monthly_roi_percent || 4.5),
              startDate: payload.new.start_date || new Date().toISOString(),
              endDate: payload.new.end_date || new Date().toISOString(),
              lockupMonths: Number(payload.new.lockup_months || 5),
              status: payload.new.status || 'active',
              accruedRoi: Number(payload.new.accrued_roi || 0),
              lastPayoutDate: payload.new.last_payout_date || new Date().toISOString(),
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  } catch (err) {
    console.warn('Realtime subscription not active:', err);
    return () => {};
  }
}

/* =========================================================================
   10. FORGOT PASSWORD & ADMIN SECURITY REVIEW
   ========================================================================= */

export interface PasswordResetRequest {
  email: string;
  phone: string;
  nationalIdNumber: string;
  newPassword: string;
  idFrontImage: string;
  idBackImage: string;
  residenceCardImage: string;
  selfieImage: string;
}

/**
 * Submit password reset request with KYC identity documents to backend and Supabase
 */
export async function submitPasswordResetRequest(
  data: PasswordResetRequest
): Promise<{ success: boolean; message: string; error: string | null }> {
  try {
    console.log('🚀 [Supabase/API] Submitting Password Reset Request for:', data.email);

    // 1. Submit to server endpoint
    const response = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    const resData = await response.json();

    if (!response.ok) {
      return {
        success: false,
        message: '',
        error: resData.error || 'فشل إرسال طلب إعادة تعيين كلمة المرور',
      };
    }

    // 2. Direct Supabase insert attempt for client backup if configured
    if (isSupabaseClientConfigured()) {
      try {
        const { error: sbErr } = await supabase.from('password_reset_requests').insert([
          {
            email: data.email.trim().toLowerCase(),
            phone: data.phone,
            national_id_number: data.nationalIdNumber,
            new_password: data.newPassword,
            id_front_image: data.idFrontImage,
            id_back_image: data.idBackImage,
            residence_card_image: data.residenceCardImage,
            selfie_image: data.selfieImage,
            status: 'pending',
            created_at: new Date().toISOString(),
          },
        ]);

        if (sbErr) {
          console.warn('⚠️ [Supabase Client] password_reset_requests insert note:', sbErr.message);
        } else {
          console.log('✅ [Supabase Client] Password reset request logged to Supabase.');
        }
      } catch (sbEx) {
        console.warn('⚠️ [Supabase Client Exception]:', sbEx);
      }
    }

    return {
      success: true,
      message: resData.message || 'Request sent successfully. Your password will be updated within 2 to 24 hours',
      error: null,
    };
  } catch (err: any) {
    console.error('❌ [Password Reset Exception]:', err);
    return {
      success: false,
      message: '',
      error: err?.message || 'حدث خطأ في الاتصال أثناء إرسال الطلب',
    };
  }
}

/* =========================================================================
   7. SYSTEM STATUS & ADMIN SETTINGS (Pause Deposits/Withdrawals Persistence)
   ========================================================================= */

export async function getSupabaseAdminSettings(): Promise<Partial<AdminSettings> | null> {
  if (!isSupabaseClientConfigured()) return null;
  try {
    const { data, error } = await supabase.from('system_settings').select('*').limit(1).maybeSingle();
    if (error || !data) return null;

    let p2pInst = { ar: '', en: '', ckb: '' };
    if (typeof data.p2p_bank_instructions === 'string') {
      try { p2pInst = JSON.parse(data.p2p_bank_instructions); } catch {}
    } else if (data.p2p_bank_instructions) {
      p2pInst = data.p2p_bank_instructions;
    }

    let annMsg = { ar: '', en: '', ckb: '' };
    if (typeof data.announcement_message === 'string') {
      try { annMsg = JSON.parse(data.announcement_message); } catch {}
    } else if (data.announcement_message) {
      annMsg = data.announcement_message;
    }

    return {
      trc20Address: data.trc20_address || data.trc20Address || undefined,
      bep20Address: data.bep20_address || data.bep20Address || undefined,
      p2pBankInstructions: p2pInst,
      announcementMessage: annMsg,
      defaultMonthlyRoi: data.default_monthly_roi ? Number(data.default_monthly_roi) : undefined,
      minDepositUsdt: data.min_deposit_usdt ? Number(data.min_deposit_usdt) : undefined,
      pauseDeposits: data.pause_deposits !== undefined ? Boolean(data.pause_deposits) : data.pauseDeposits !== undefined ? Boolean(data.pauseDeposits) : undefined,
      pauseWithdrawals: data.pause_withdrawals !== undefined ? Boolean(data.pause_withdrawals) : data.pauseWithdrawals !== undefined ? Boolean(data.pauseWithdrawals) : undefined,
    };
  } catch (err) {
    console.warn('⚠️ [Supabase Client] getSupabaseAdminSettings notice:', err);
    return null;
  }
}

export async function upsertSupabaseAdminSettings(settings: Partial<AdminSettings>): Promise<boolean> {
  if (!isSupabaseClientConfigured()) return false;
  try {
    const payload: any = {
      id: '1',
      updated_at: new Date().toISOString(),
    };
    if (settings.pauseDeposits !== undefined) payload.pause_deposits = settings.pauseDeposits;
    if (settings.pauseWithdrawals !== undefined) payload.pause_withdrawals = settings.pauseWithdrawals;
    if (settings.trc20Address !== undefined) payload.trc20_address = settings.trc20Address;
    if (settings.bep20Address !== undefined) payload.bep20_address = settings.bep20Address;
    if (settings.announcementMessage !== undefined) payload.announcement_message = JSON.stringify(settings.announcementMessage);

    const { error } = await supabase.from('system_settings').upsert(payload, { onConflict: 'id' });
    if (error) {
      console.warn('⚠️ [Supabase Client] system_settings upsert error:', error.message);
      return false;
    }
    console.log('✅ [Supabase Client] System status settings updated successfully in Supabase.');
    return true;
  } catch (err) {
    console.warn('⚠️ [Supabase Client] upsertSupabaseAdminSettings exception:', err);
    return false;
  }
}

