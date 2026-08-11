import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  initialProjects,
  initialUser,
  initialAdminSettings,
  initialInvestments,
  initialDepositRequests,
  initialKYC,
  initialNotifications,
} from './src/data/mockData';
import {
  Project,
  User,
  AdminSettings,
  Investment,
  DepositRequest,
  NetworkType,
  KYCSubmission,
  WithdrawalRequest,
  ChatMessage,
  SupportTicket,
  AppNotification,
  NotificationType,
  NotificationStatus,
} from './src/types';

// Server-side Supabase client
const DEFAULT_SERVER_SUPABASE_URL = 'https://yjvihqcnbcbggqmhwarz.supabase.co';
const DEFAULT_SERVER_SUPABASE_ANON_KEY = 'sb_publishable_VWj32_HUogAgi1EwIiZuDQ_B_or1-wk';

const isValidHttpUrlServer = (urlStr: string): boolean => {
  if (!urlStr || typeof urlStr !== 'string') return false;
  try {
    const parsed = new URL(urlStr.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const rawServerUrl =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  DEFAULT_SERVER_SUPABASE_URL;

const SUPABASE_URL = isValidHttpUrlServer(rawServerUrl)
  ? rawServerUrl.trim()
  : DEFAULT_SERVER_SUPABASE_URL;

const rawServerKey =
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  DEFAULT_SERVER_SUPABASE_ANON_KEY;

const SUPABASE_ANON_KEY = rawServerKey && rawServerKey.trim() ? rawServerKey.trim() : DEFAULT_SERVER_SUPABASE_ANON_KEY;

const isSupabaseServerConfigured = (): boolean => {
  return Boolean(
    isValidHttpUrlServer(SUPABASE_URL) &&
    SUPABASE_ANON_KEY &&
    SUPABASE_ANON_KEY !== 'placeholder' &&
    SUPABASE_ANON_KEY !== 'YOUR_SUPABASE_KEY'
  );
};

let supabaseServer: SupabaseClient | null = null;
try {
  if (isSupabaseServerConfigured()) {
    supabaseServer = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    console.log('⚡ [Server Supabase] Client initialized successfully for backend.');
  } else {
    console.log('ℹ️ [Server Supabase] Live Supabase key is not configured (requires JWT key starting with "ey"). Server using in-memory state store.');
  }
} catch (e) {
  console.warn('⚠️ [Server Supabase] Client init warning:', e);
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  // CORS Middleware for production & Vercel deployment
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(200);
    }
    next();
  });

  // Extended User with password & profile info
  interface AuthUser extends User {
    password: string;
    phone?: string;
    governorate?: string;
  }

  const initialUsersList: AuthUser[] = [
    {
      id: 'user-investor-1',
      name: 'أحمد العبيدي',
      email: 'investor@aseel.iq',
      password: '123456',
      role: 'investor',
      usdtBalance: 15000,
      kycStatus: 'approved',
      totalInvested: 25000,
      totalRoiEarned: 2310,
      joinedDate: '2025-01-15',
      phone: '+964 770 123 4567',
      governorate: 'بغداد',
    },
    {
      id: 'user-investor-2',
      name: 'عمر الدليمي / Omar Al-Dulaimi',
      email: 'omar.dulaimi@gmail.com',
      password: '123456',
      role: 'investor',
      usdtBalance: 8200,
      kycStatus: 'approved',
      totalInvested: 18000,
      totalRoiEarned: 1620,
      joinedDate: '2025-02-10',
      phone: '+964 781 445 8899',
      governorate: 'الأنبار / أربيل',
    },
    {
      id: 'user-investor-3',
      name: 'سارة الخفاجي / Sara Al-Khafaji',
      email: 'sara.khafaji@yahoo.com',
      password: '123456',
      role: 'investor',
      usdtBalance: 3500,
      kycStatus: 'pending',
      totalInvested: 5000,
      totalRoiEarned: 210,
      joinedDate: '2025-03-01',
      phone: '+964 750 998 1122',
      governorate: 'البصرة',
    },
    {
      id: 'user-investor-4',
      name: 'حسان التميمي / Hassan Al-Timimi',
      email: 'hassan.timimi@outlook.com',
      password: '123456',
      role: 'investor',
      usdtBalance: 12000,
      kycStatus: 'not_submitted',
      totalInvested: 0,
      totalRoiEarned: 0,
      joinedDate: '2025-04-12',
      phone: '+964 772 334 5566',
      governorate: 'النجف الأشرف',
    },
    {
      id: 'user-admin-1',
      name: 'مدير النظام - أسطول أصيل',
      email: 'admin@aseel.com',
      password: 'Admin@2026!Secure',
      role: 'admin',
      usdtBalance: 0,
      kycStatus: 'approved',
      totalInvested: 0,
      totalRoiEarned: 0,
      joinedDate: '2024-11-01',
      phone: '+964 780 987 6543',
      governorate: 'بغداد',
    },
  ];

  const initialSupportTicketsList: SupportTicket[] = [
    {
      id: 'TICKET-904112',
      userId: 'user-investor-2',
      fullName: 'عمر الدليمي / Omar Al-Dulaimi',
      phone: '+964 781 445 8899',
      email: 'omar.dulaimi@gmail.com',
      subject: 'finance',
      status: 'open',
      createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
      updatedAt: new Date(Date.now() - 1800000).toISOString(),
      messages: [
        {
          id: 'msg-tk1-1',
          sender: 'user',
          text: 'مرحباً، لدي استفسار بخصوص موعد توزيع أرباح أسطول حافلات بغداد - أربيل لنهاية هذا الشهر.',
          timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
        },
        {
          id: 'msg-tk1-2',
          sender: 'admin',
          text: 'أهلاً بك سيد عمر! يتم إيداع عوائد الأرباح الشهرية تلقائياً في محفظتك الإلكترونية يوم 28 من كل شهر ميلادي.',
          timestamp: new Date(Date.now() - 3600000).toISOString(),
        },
        {
          id: 'msg-tk1-3',
          sender: 'user',
          text: 'ممتاز جداً، شكراً جزيلاً لكم على التوضيح والسعة.',
          timestamp: new Date(Date.now() - 1800000).toISOString(),
        },
      ],
    },
    {
      id: 'TICKET-812049',
      userId: 'user-investor-3',
      fullName: 'سارة الخفاجي / Sara Al-Khafaji',
      phone: '+964 750 998 1122',
      email: 'sara.khafaji@yahoo.com',
      subject: 'account',
      status: 'open',
      createdAt: new Date(Date.now() - 7200000).toISOString(),
      updatedAt: new Date(Date.now() - 3600000).toISOString(),
      messages: [
        {
          id: 'msg-tk2-1',
          sender: 'user',
          text: 'السلام عليكم، قمت برفع مستمسكات الهوية الوطنية وتأكيد السكن لتوثيق الحساب (KYC) وأنتظر الاعتماد.',
          timestamp: new Date(Date.now() - 7200000).toISOString(),
        },
        {
          id: 'msg-tk2-2',
          sender: 'admin',
          text: 'وعليكم السلام ورحمة الله، تم استلام ملفاتك وجاري مراجعتها من قبل فريق التدقيق وستحصلين على إشعار الموافقة خلال دقائق.',
          timestamp: new Date(Date.now() - 3600000).toISOString(),
        },
      ],
    },
  ];

  // In-memory data store for live operation state
  let usersStore: AuthUser[] = [...initialUsersList];
  let activeUserId: string | null = 'user-investor-1'; // Default active session

  let projectsStore: Project[] = [...initialProjects];
  let adminSettingsStore: AdminSettings = { ...initialAdminSettings };
  let investmentsStore: Investment[] = [...initialInvestments];
  let depositRequestsStore: DepositRequest[] = [...initialDepositRequests];
  let kycStore: KYCSubmission = { ...initialKYC };
  let withdrawalsStore: WithdrawalRequest[] = [];
  let supportTicketsStore: SupportTicket[] = [...initialSupportTicketsList];
  let notificationsStore: AppNotification[] = [...initialNotifications];

  // Password Reset Requests Store
  interface PasswordResetRecord {
    id: string;
    email: string;
    phone: string;
    nationalIdNumber: string;
    newPassword: string;
    idFrontImage: string;
    idBackImage: string;
    residenceCardImage: string;
    selfieImage: string;
    status: 'pending' | 'approved' | 'rejected';
    createdAt: string;
    updatedAt?: string;
  }

  const initialPasswordResetRequests: PasswordResetRecord[] = [
    {
      id: 'RESET-882101',
      email: 'omar.dulaimi@gmail.com',
      phone: '+964 781 445 8899',
      nationalIdNumber: '19928374102',
      newPassword: 'OmarNewPassword2026!',
      idFrontImage: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80',
      idBackImage: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=600&q=80',
      residenceCardImage: 'https://images.unsplash.com/photo-1568602471122-7832951cc4c5?auto=format&fit=crop&w=600&q=80',
      selfieImage: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80',
      status: 'pending',
      createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
    },
  ];

  let passwordResetRequestsStore: PasswordResetRecord[] = [...initialPasswordResetRequests];

  const createNotification = ({
    userId,
    type,
    status,
    title,
    message,
    amount,
    referenceId,
    linkAction,
  }: {
    userId?: string;
    type: NotificationType;
    status: NotificationStatus;
    title: { ar: string; en: string; ckb: string } | string;
    message: { ar: string; en: string; ckb: string } | string;
    amount?: number;
    referenceId?: string;
    linkAction?: 'portfolio' | 'deposit' | 'withdrawal' | 'kyc' | 'chat' | 'dashboard';
  }): AppNotification => {
    const notif: AppNotification = {
      id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: userId || activeUserId || undefined,
      type,
      status,
      title,
      message,
      amount,
      referenceId,
      createdAt: new Date().toISOString(),
      read: false,
      linkAction,
    };
    notificationsStore.unshift(notif);
    return notif;
  };

  // Middleware for Role-Based Access Control (RBAC)
  const requireAdmin = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const currentUser = usersStore.find((u) => u.id === activeUserId);
    if (!currentUser || currentUser.role !== 'admin') {
      return res.status(403).json({ error: 'Access Denied: System Administrator role required.' });
    }
    next();
  };

  // Auth Endpoints
  app.get('/api/auth/me', (req, res) => {
    const currentUser = usersStore.find((u) => u.id === activeUserId);
    if (!currentUser) return res.json({ user: null });
    const { password, ...userWithoutPassword } = currentUser;
    res.json({ user: userWithoutPassword });
  });

  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    const inputEmail = (email || '').trim().toLowerCase();

    // 1. Try Supabase Auth via server if configured
    if (supabaseServer && isSupabaseServerConfigured()) {
      try {
        const { data: sbAuthData, error: sbAuthErr } = await supabaseServer.auth.signInWithPassword({
          email: inputEmail,
          password: password,
        });

        if (!sbAuthErr && sbAuthData?.user) {
          console.log('✅ [Server Supabase Auth] signInWithPassword successful for:', inputEmail);
          const { data: profile } = await supabaseServer
            .from('profiles')
            .select('*')
            .eq('id', sbAuthData.user.id)
            .maybeSingle();

          const userObj: AuthUser = {
            id: sbAuthData.user.id,
            name: profile?.name || sbAuthData.user.user_metadata?.name || inputEmail.split('@')[0],
            email: sbAuthData.user.email || inputEmail,
            password: password,
            role: profile?.role || sbAuthData.user.user_metadata?.role || (inputEmail.includes('admin') ? 'admin' : 'investor'),
            usdtBalance: Number(profile?.usdt_balance ?? profile?.balance ?? 0),
            kycStatus: profile?.kyc_status || 'not_submitted',
            accountStatus: profile?.account_status || 'active',
            totalInvested: Number(profile?.total_invested || 0),
            totalRoiEarned: Number(profile?.total_roi_earned || 0),
            joinedDate: profile?.joined_date || new Date().toISOString().split('T')[0],
            phone: profile?.phone,
            governorate: profile?.governorate,
          };

          const storeIdx = usersStore.findIndex(
            (u) => u.id === userObj.id || u.email.toLowerCase() === inputEmail
          );
          if (storeIdx >= 0) {
            usersStore[storeIdx] = { ...usersStore[storeIdx], ...userObj };
          } else {
            usersStore.push(userObj);
          }

          activeUserId = userObj.id;
          const { password: _, ...userWithoutPassword } = userObj;
          return res.json({ success: true, user: userWithoutPassword });
        }
      } catch (sbEx) {
        console.warn('⚠️ [Server Supabase Auth Login Exception]:', sbEx);
      }
    }

    // 2. Local usersStore validation fallback
    const user = usersStore.find((u) => {
      const emailMatches = u.email.toLowerCase() === inputEmail;
      const usernameMatches =
        u.role === 'admin' &&
        (inputEmail === 'admin' ||
          inputEmail === 'admin@aseel.com' ||
          inputEmail === 'admin@aseel.iq');
      const passMatches =
        u.password === password ||
        (u.role === 'admin' &&
          (password === 'Admin@2026!Secure' || password === 'admin123'));

      return (emailMatches || usernameMatches) && passMatches;
    });

    if (!user) {
      return res
        .status(401)
        .json({ error: 'بيانات الدخول غير صحيحة / Invalid email or password' });
    }
    activeUserId = user.id;
    const { password: _, ...userWithoutPassword } = user;
    res.json({ success: true, user: userWithoutPassword });
  });

  app.post('/api/auth/demo', (req, res) => {
    const { role } = req.body;
    let targetUser: AuthUser | undefined;
    if (role === 'admin') {
      targetUser = usersStore.find((u) => u.role === 'admin');
    } else {
      targetUser = usersStore.find((u) => u.role === 'investor');
    }
    if (!targetUser) {
      targetUser = usersStore[0];
    }
    if (!targetUser) {
      return res.status(404).json({ error: 'No demo user found' });
    }
    activeUserId = targetUser.id;
    const { password: _, ...userWithoutPassword } = targetUser;
    res.json({ success: true, user: userWithoutPassword });
  });

  app.post('/api/auth/signup', async (req, res) => {
    const { name, email, password, phone, governorate, countryCode } = req.body;
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'يرجى إدخال جميع الحقول المطلوبة' });
    }
    const cleanEmail = email.trim().toLowerCase();
    const existing = usersStore.find((u) => u.email.toLowerCase() === cleanEmail);
    if (existing) {
      return res.status(400).json({ error: 'البريد الإلكتروني مسجل بالفعل' });
    }
    const newUser: AuthUser = {
      id: `user-${Date.now()}`,
      name: name.trim(),
      email: cleanEmail,
      password,
      role: 'investor',
      usdtBalance: 0, // Initial default balance for new users
      kycStatus: 'not_submitted',
      totalInvested: 0,
      totalRoiEarned: 0,
      joinedDate: new Date().toISOString().split('T')[0],
      phone: phone ? phone.trim() : undefined,
      governorate: governorate ? governorate.trim() : undefined,
      countryCode: countryCode ? countryCode.trim() : undefined,
    };
    usersStore.push(newUser);
    activeUserId = newUser.id;

    // Save to Supabase profiles table on the backend if configured
    if (supabaseServer && isSupabaseServerConfigured()) {
      try {
        console.log('🚀 [Server Supabase] Saving registration profile for:', newUser.email);
        const { error: sbErr } = await supabaseServer.from('profiles').upsert(
          {
            id: newUser.id,
            name: newUser.name,
            email: newUser.email,
            role: newUser.role,
            usdt_balance: newUser.usdtBalance,
            balance: newUser.usdtBalance,
            kyc_status: newUser.kycStatus,
            account_status: 'active',
            phone: newUser.phone || null,
            governorate: newUser.governorate || null,
            joined_date: newUser.joinedDate,
            total_invested: newUser.totalInvested,
            total_roi_earned: newUser.totalRoiEarned,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );

        if (sbErr) {
          console.warn('⚠️ [Server Supabase Notice] Profile save note:', sbErr.message);
        } else {
          console.log('✅ [Server Supabase Success] Registration profile saved successfully to profiles table for:', newUser.email);
        }

        // Also sync wallets table
        await supabaseServer.from('wallets').upsert(
          {
            id: newUser.id,
            user_id: newUser.id,
            usdt_balance: newUser.usdtBalance,
            balance: newUser.usdtBalance,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );
      } catch (sbEx) {
        console.error('❌ [Server Supabase Exception] Error saving registration profile:', sbEx);
      }
    }

    const { password: _, ...userWithoutPassword } = newUser;
    res.json({ success: true, user: userWithoutPassword });
  });

  // Forgot Password Request Endpoint
  app.post('/api/auth/forgot-password', async (req, res) => {
    const {
      email,
      phone,
      nationalIdNumber,
      newPassword,
      idFrontImage,
      idBackImage,
      residenceCardImage,
      selfieImage,
    } = req.body;

    if (
      !email ||
      !phone ||
      !nationalIdNumber ||
      !newPassword ||
      !idFrontImage ||
      !idBackImage ||
      !residenceCardImage ||
      !selfieImage
    ) {
      return res.status(400).json({
        error: 'جميع الحقول والصور المطلوبة واجبة للتأكد من ملكية الحساب',
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const ticketId = `RESET-${Date.now().toString().slice(-6)}`;

    // Create Support Ticket in server memory for Admin review
    const resetTicket: SupportTicket = {
      id: ticketId,
      userId: `user-${Date.now()}`,
      fullName: `طلب تغيير كلمة المرور: ${cleanEmail}`,
      phone: phone,
      email: cleanEmail,
      subject: 'account',
      status: 'open',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [
        {
          id: `msg-${ticketId}-1`,
          sender: 'user',
          text: `🔐 طلب تغيير كلمة المرور:
• البريد الإلكتروني: ${cleanEmail}
• رقم الهاتف: ${phone}
• رقم البطاقة الوطنية: ${nationalIdNumber}
• كلمة المرور الجديدة المطلوبة: ${newPassword}
[تم إرفاق: البطاقة الوطنية (وجه + ظهر)، بطاقة السكن، الصورة الشخصية]`,
          timestamp: new Date().toISOString(),
        },
      ],
    };

    supportTicketsStore.unshift(resetTicket);

    // Save to Password Reset Requests Store
    const resetRecord: PasswordResetRecord = {
      id: ticketId,
      email: cleanEmail,
      phone,
      nationalIdNumber,
      newPassword,
      idFrontImage,
      idBackImage,
      residenceCardImage,
      selfieImage,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    passwordResetRequestsStore.unshift(resetRecord);

    // Create Admin Notification
    createNotification({
      type: 'system',
      status: 'pending',
      title: {
        ar: '🔐 طلب تغيير كلمة مرور جديد',
        en: '🔐 New Password Reset Request',
        ckb: '🔐 داواکاری نوێی وشەی نهێنی',
      },
      message: {
        ar: `قام المستخدم (${cleanEmail}) بتقديم طلب إعادة تعيين كلمة المرور مرفق بالمستمسكات والصورة الشخصية.`,
        en: `User (${cleanEmail}) submitted a password reset request with ID documents and selfie.`,
        ckb: `بەکارهێنەر (${cleanEmail}) داواکاری وشەی نهێنی ناردووە.`,
      },
      linkAction: 'chat',
    });

    // Save to Supabase password_reset_requests table if configured
    if (supabaseServer && isSupabaseServerConfigured()) {
      try {
        console.log('🚀 [Supabase Server] Saving password_reset_request for:', cleanEmail);
        const { error: sbErr } = await supabaseServer.from('password_reset_requests').insert([
          {
            id: ticketId,
            email: cleanEmail,
            phone,
            national_id_number: nationalIdNumber,
            new_password: newPassword,
            id_front_image: idFrontImage,
            id_back_image: idBackImage,
            residence_card_image: residenceCardImage,
            selfie_image: selfieImage,
            status: 'pending',
            created_at: new Date().toISOString(),
          },
        ]);

        if (sbErr) {
          console.warn('⚠️ [Supabase password_reset_requests table insert note]:', sbErr.message);
        } else {
          console.log('✅ [Supabase] Password reset request saved successfully in password_reset_requests table.');
        }
      } catch (sbEx) {
        console.warn('⚠️ [Supabase password_reset_requests exception]:', sbEx);
      }
    }

    return res.json({
      success: true,
      message: 'Request sent successfully. Your password will be updated within 2 to 24 hours',
    });
  });

  // Get all Password Reset Requests (Admin)
  app.get('/api/admin/password-reset-requests', async (req, res) => {
    if (supabaseServer && isSupabaseServerConfigured()) {
      try {
        const { data, error } = await supabaseServer
          .from('password_reset_requests')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && data && data.length > 0) {
          for (const row of data) {
            const existing = passwordResetRequestsStore.find(
              (r) => r.id === row.id || (r.email.toLowerCase() === (row.email || '').toLowerCase() && r.createdAt === row.created_at)
            );
            if (!existing) {
              passwordResetRequestsStore.push({
                id: row.id || `RESET-${Date.now()}`,
                email: row.email,
                phone: row.phone,
                nationalIdNumber: row.national_id_number || row.nationalIdNumber,
                newPassword: row.new_password || row.newPassword,
                idFrontImage: row.id_front_image || row.idFrontImage,
                idBackImage: row.id_back_image || row.idBackImage,
                residenceCardImage: row.residence_card_image || row.residenceCardImage,
                selfieImage: row.selfie_image || row.selfieImage,
                status: row.status || 'pending',
                createdAt: row.created_at || new Date().toISOString(),
                updatedAt: row.updated_at,
              });
            } else {
              if (row.status) existing.status = row.status;
            }
          }
        }
      } catch (sbEx) {
        console.warn('⚠️ [Supabase password_reset_requests fetch note]:', sbEx);
      }
    }

    return res.json({ success: true, requests: passwordResetRequestsStore });
  });

  // Approve Password Reset Request (Admin)
  app.post('/api/admin/password-reset-requests/:id/approve', async (req, res) => {
    const { id } = req.params;
    const requestIndex = passwordResetRequestsStore.findIndex((r) => r.id === id);

    if (requestIndex === -1) {
      return res.status(404).json({ error: 'طلب إعادة تعيين كلمة المرور غير موجود' });
    }

    const resetReq = passwordResetRequestsStore[requestIndex];
    resetReq.status = 'approved';
    resetReq.updatedAt = new Date().toISOString();

    // 1. Update user password in usersStore
    const user = usersStore.find(
      (u) => u.email.toLowerCase() === resetReq.email.toLowerCase() || (u.phone && u.phone === resetReq.phone)
    );

    if (user) {
      user.password = resetReq.newPassword;
      console.log(`✅ [Server] Password successfully updated for user (${user.email}) to new password.`);
    } else {
      console.warn(`⚠️ [Server] User with email ${resetReq.email} not found in memory store, updated request status.`);
    }

    // 2. Update status in Supabase password_reset_requests table
    if (supabaseServer && isSupabaseServerConfigured()) {
      try {
        await supabaseServer
          .from('password_reset_requests')
          .update({ status: 'approved', updated_at: new Date().toISOString() })
          .eq('email', resetReq.email.toLowerCase());

        await supabaseServer
          .from('profiles')
          .update({ updated_at: new Date().toISOString() })
          .eq('email', resetReq.email.toLowerCase());
      } catch (sbEx) {
        console.warn('⚠️ [Supabase reset approve note]:', sbEx);
      }
    }

    // 3. Create Notification for the user
    createNotification({
      type: 'system',
      status: 'success',
      title: {
        ar: '✅ تم تغيير كلمة المرور بنجاح',
        en: '✅ Password Reset Approved',
        ckb: '✅ وشەی نهێنی گۆڕدرا',
      },
      message: {
        ar: `تمت الموافقة على طلب إعادة تعيين كلمة المرور الخاصة بك (${resetReq.email}). يمكنك الآن تسجيل الدخول باستخدام كلمة المرور الجديدة.`,
        en: `Your password reset request for (${resetReq.email}) has been approved. You can now log in with your new password.`,
        ckb: `داواکاری گۆڕینی وشەی نهێنی پەسەندکرا.`,
      },
    });

    return res.json({
      success: true,
      message: 'تمت الموافقة وتحديث كلمة مرور المستخدم بنجاح',
      request: resetReq,
    });
  });

  // Reject Password Reset Request (Admin)
  app.post('/api/admin/password-reset-requests/:id/reject', async (req, res) => {
    const { id } = req.params;
    const requestIndex = passwordResetRequestsStore.findIndex((r) => r.id === id);

    if (requestIndex === -1) {
      return res.status(404).json({ error: 'طلب إعادة تعيين كلمة المرور غير موجود' });
    }

    const resetReq = passwordResetRequestsStore[requestIndex];
    resetReq.status = 'rejected';
    resetReq.updatedAt = new Date().toISOString();

    if (supabaseServer && isSupabaseServerConfigured()) {
      try {
        await supabaseServer
          .from('password_reset_requests')
          .update({ status: 'rejected', updated_at: new Date().toISOString() })
          .eq('email', resetReq.email.toLowerCase());
      } catch (sbEx) {
        console.warn('⚠️ [Supabase reset reject note]:', sbEx);
      }
    }

    return res.json({
      success: true,
      message: 'تم رفض طلب إعادة تعيين كلمة المرور',
      request: resetReq,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    activeUserId = null;
    res.json({ success: true });
  });

  // Get full state for active user
  app.get('/api/state', async (req, res) => {
    if (supabaseServer && isSupabaseServerConfigured()) {
      try {
        const { data: sysData } = await supabaseServer.from('system_settings').select('*').limit(1).maybeSingle();
        if (sysData) {
          adminSettingsStore = {
            ...adminSettingsStore,
            pauseDeposits: sysData.pause_deposits !== undefined ? Boolean(sysData.pause_deposits) : sysData.pauseDeposits !== undefined ? Boolean(sysData.pauseDeposits) : adminSettingsStore.pauseDeposits,
            pauseWithdrawals: sysData.pause_withdrawals !== undefined ? Boolean(sysData.pause_withdrawals) : sysData.pauseWithdrawals !== undefined ? Boolean(sysData.pauseWithdrawals) : adminSettingsStore.pauseWithdrawals,
            trc20Address: sysData.trc20_address || sysData.trc20Address || adminSettingsStore.trc20Address,
            bep20Address: sysData.bep20_address || sysData.bep20Address || adminSettingsStore.bep20Address,
          };
        }
      } catch (e) {
        // ignore error
      }
    }

    const currentUser = usersStore.find((u) => u.id === activeUserId);
    let safeUser: User | null = null;
    if (currentUser) {
      const { password, ...rest } = currentUser;
      safeUser = rest;
    }

    const userInvestments = currentUser
      ? investmentsStore.filter((i) => i.userId === currentUser.id)
      : [];

    const userDeposits = currentUser
      ? currentUser.role === 'admin'
        ? depositRequestsStore
        : depositRequestsStore.filter((d) => d.userId === currentUser.id)
      : [];

    const userWithdrawals = currentUser
      ? currentUser.role === 'admin'
        ? withdrawalsStore
        : withdrawalsStore.filter((w) => w.userId === currentUser.id)
      : [];

    const userSupportTickets = currentUser
      ? currentUser.role === 'admin'
        ? supportTicketsStore
        : supportTicketsStore.filter(
            (t) => t.userId === currentUser.id || t.email.toLowerCase() === currentUser.email.toLowerCase()
          )
      : supportTicketsStore;

    const userNotifications = currentUser
      ? currentUser.role === 'admin'
        ? notificationsStore
        : notificationsStore.filter((n) => !n.userId || n.userId === currentUser.id)
      : notificationsStore;

    res.json({
      user: safeUser,
      projects: projectsStore,
      adminSettings: adminSettingsStore,
      investments: userInvestments,
      deposits: userDeposits,
      kyc: kycStore,
      withdrawals: userWithdrawals,
      supportTickets: userSupportTickets,
      notifications: userNotifications,
    });
  });

  // Notifications Endpoints
  app.get('/api/notifications', (req, res) => {
    const currentUser = usersStore.find((u) => u.id === activeUserId);
    const list = currentUser
      ? currentUser.role === 'admin'
        ? notificationsStore
        : notificationsStore.filter((n) => !n.userId || n.userId === currentUser.id)
      : notificationsStore;
    res.json({ success: true, notifications: list });
  });

  app.post('/api/notifications/read', (req, res) => {
    const { id } = req.body;
    const notif = notificationsStore.find((n) => n.id === id);
    if (notif) {
      notif.read = true;
    }
    res.json({ success: true, notification: notif });
  });

  app.post('/api/notifications/read-all', (req, res) => {
    const currentUser = usersStore.find((u) => u.id === activeUserId);
    notificationsStore.forEach((n) => {
      if (!currentUser || currentUser.role === 'admin' || !n.userId || n.userId === currentUser.id) {
        n.read = true;
      }
    });
    res.json({ success: true, message: 'All notifications marked as read' });
  });

  app.post('/api/notifications/clear', (req, res) => {
    const currentUser = usersStore.find((u) => u.id === activeUserId);
    if (!currentUser || currentUser.role === 'admin') {
      notificationsStore = [];
    } else {
      notificationsStore = notificationsStore.filter((n) => n.userId && n.userId !== currentUser.id);
    }
    res.json({ success: true, message: 'Notifications cleared' });
  });

  // Invest in a project
  app.post('/api/invest', (req, res) => {
    const { projectId, amount, agreeToLockup } = req.body;
    const currentUser = usersStore.find((u) => u.id === activeUserId);
    if (!currentUser) return res.status(401).json({ error: 'Unauthenticated' });

    if (!agreeToLockup) {
      return res.status(400).json({ error: 'Must accept 5-month capital lockup terms' });
    }

    if (currentUser.kycStatus !== 'approved') {
      return res.status(400).json({ error: 'KYC identity verification required before investing' });
    }

    const project = projectsStore.find((p) => p.id === projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    if (project.status !== 'active') {
      return res.status(400).json({ error: 'Project is not currently active for investment' });
    }

    if (amount < project.minInvestment) {
      return res.status(400).json({ error: `Minimum investment is $${project.minInvestment}` });
    }

    if (currentUser.usdtBalance < amount) {
      return res.status(400).json({ error: 'Insufficient USDT wallet balance' });
    }

    // Deduct balance
    currentUser.usdtBalance -= amount;
    currentUser.totalInvested += amount;

    // Increase project raised amount
    project.raisedAmount += amount;
    if (project.raisedAmount >= project.targetAmount) {
      project.status = 'fully_funded';
    }

    // Calculate start & end dates (5 months lockup)
    const startDate = new Date();
    const endDate = new Date(startDate);
    endDate.setMonth(endDate.getMonth() + 5);

    const newInvestment: Investment = {
      id: `inv-${Date.now()}`,
      userId: currentUser.id,
      projectId: project.id,
      projectTitle: project.title.ar,
      category: project.category,
      amount,
      monthlyRoiPercent: project.monthlyRoiPercent,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      lockupMonths: 5,
      status: 'active',
      accruedRoi: 0,
      lastPayoutDate: startDate.toISOString(),
    };

    investmentsStore.unshift(newInvestment);

    // Trigger Notification
    createNotification({
      userId: currentUser.id,
      type: 'subscription',
      status: 'success',
      title: {
        ar: 'تم الاشتراك بنجاح في خطة الأسطول',
        en: 'Subscribed to Fleet Plan Successfully',
        ckb: 'بە سەرکەوتوویی بەشداربوویت لە پلانی کاروان',
      },
      message: {
        ar: `تم الاشتراك في خطة (${typeof project.title === 'string' ? project.title : project.title.ar}) بمبلغ $${amount.toLocaleString()} USDT مع حجز لمدة 5 أشهر.`,
        en: `Successfully subscribed to (${typeof project.title === 'string' ? project.title : project.title.en}) for $${amount.toLocaleString()} USDT with a 5-month lockup.`,
        ckb: `بە سەرکەوتوویی بەشداربوویت لە پلانی (${typeof project.title === 'string' ? project.title : project.title.ckb}) بە بڕی $${amount.toLocaleString()} USDT بۆ ماوەی ٥ مانگ.`,
      },
      amount,
      referenceId: newInvestment.id,
      linkAction: 'portfolio',
    });

    const { password, ...safeUser } = currentUser;
    res.json({
      success: true,
      user: safeUser,
      project,
      investment: newInvestment,
    });
  });

  // Submit KYC
  app.post('/api/kyc', (req, res) => {
    const { fullName, idNumber, nationalIdFront, nationalIdBack, housingCard } = req.body;
    const currentUser = usersStore.find((u) => u.id === activeUserId);
    if (!currentUser) return res.status(401).json({ error: 'Unauthenticated' });

    kycStore = {
      userId: currentUser.id,
      userName: currentUser.name,
      userEmail: currentUser.email,
      fullName,
      idNumber,
      nationalIdFront: nationalIdFront || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80',
      nationalIdBack: nationalIdBack || 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=600&q=80',
      housingCard: housingCard || 'https://images.unsplash.com/photo-1568602471122-7832951cc4c5?auto=format&fit=crop&w=600&q=80',
      status: 'pending',
      submittedAt: new Date().toISOString(),
    };

    currentUser.kycStatus = 'pending';

    createNotification({
      userId: currentUser.id,
      type: 'kyc',
      status: 'pending',
      title: {
        ar: 'تم استلام مستمسكات توثيق الهوية (KYC)',
        en: 'KYC Identity Documents Submitted',
        ckb: 'بەڵگەنامەکانی ناسنامە (KYC) نێردران',
      },
      message: {
        ar: 'تم استلام صور الهوية الوطنية وبطاقة السكن بنجاح. ملفك قيد التدقيق وسيتم إشعارك فور الاعتماد.',
        en: 'National ID & housing residency cards submitted. Your profile is under audit.',
        ckb: 'بەڵگەنامەکانی ناسنامە بە سەرکەوتوویی وەرگیران و لە ژێر پێداچوونەوەدایە.',
      },
      linkAction: 'kyc',
    });

    const { password, ...safeUser } = currentUser;
    res.json({ success: true, kyc: kycStore, user: safeUser });
  });

  // Admin Review KYC (Protected by requireAdmin)
  app.post('/api/kyc/review', requireAdmin, (req, res) => {
    const { status, rejectionReason } = req.body;

    kycStore.status = status;
    kycStore.reviewedAt = new Date().toISOString();
    if (rejectionReason) kycStore.rejectionReason = rejectionReason;

    // Update target user kycStatus
    const targetUser = usersStore.find((u) => u.id === kycStore.userId);
    if (targetUser) {
      targetUser.kycStatus = status;
      if (status === 'approved') {
        targetUser.accountStatus = 'verified';
      }
    }

    if (status === 'approved') {
      createNotification({
        userId: kycStore.userId,
        type: 'kyc',
        status: 'success',
        title: {
          ar: 'تم اعتماد وتوثيق الهوية رسمياً (KYC)',
          en: 'KYC Account Verified Successfully',
          ckb: 'هەژمارەکەت بە فەرمی پەسەندکرا (KYC)',
        },
        message: {
          ar: 'تهانينا! تمت مراجعة مستمسكاتك واعتماد الحساب بنجاح. يمكنك الآن الاستثمار في كافة خطط الأسطول.',
          en: 'Congratulations! Your KYC documents have been approved. You are eligible to invest in all fleets.',
          ckb: 'پیرۆزە! ناسنامەکەت پەسەندکرا و دەتوانی لە هەموو پلانەکان وەبەرهێنان بکەیت.',
        },
        linkAction: 'kyc',
      });
    } else if (status === 'rejected') {
      createNotification({
        userId: kycStore.userId,
        type: 'kyc',
        status: 'rejected',
        title: {
          ar: 'تعذر اعتماد توثيق الهوية (KYC)',
          en: 'KYC Verification Declined',
          ckb: 'ناسنامە پەسەند نەکرا (KYC)',
        },
        message: {
          ar: `تم رفض ملف التوثيق: ${rejectionReason || 'يرجى إعادة رفع صور واضحة لمستمسكات الهوية وبطاقة السكن'}.`,
          en: `KYC verification declined: ${rejectionReason || 'Please upload clear photos of your ID and residency card'}.`,
          ckb: `ناسنامە پەسەند نەکرا: ${rejectionReason || 'تکایە وێنەی ڕوونتر باربکە'}.`,
        },
        linkAction: 'kyc',
      });
    }

    const currentUser = usersStore.find((u) => u.id === activeUserId);
    const safeUser = currentUser ? ({ ...currentUser, password: '' } as User) : null;
    res.json({ success: true, kyc: kycStore, user: safeUser });
  });

  // Admin Create/Edit Project (Protected by requireAdmin)
  app.post('/api/projects', requireAdmin, (req, res) => {
    const projectData = req.body;

    if (projectData.id) {
      // Edit
      const index = projectsStore.findIndex((p) => p.id === projectData.id);
      if (index !== -1) {
        projectsStore[index] = { ...projectsStore[index], ...projectData };
      }
    } else {
      // Create
      const newProj: Project = {
        id: `proj-${Date.now()}`,
        title: projectData.title,
        category: projectData.category || 'cargo_freight',
        description: projectData.description,
        imageUrl:
          projectData.imageUrl ||
          'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=1200&q=80',
        route: projectData.route,
        vehicleType: projectData.vehicleType || 'Heavy Freight Transporter',
        targetAmount: Number(projectData.targetAmount) || 100000,
        raisedAmount: 0,
        minInvestment: Number(projectData.minInvestment) || 500,
        monthlyRoiPercent: Number(projectData.monthlyRoiPercent) || 4.5,
        lockupMonths: 5,
        status: 'active',
        totalVehicles: Number(projectData.totalVehicles) || 5,
        capacitySpecs: projectData.capacitySpecs || '40 Tons Freight Capacity',
        createdDate: new Date().toISOString().split('T')[0],
      };
      projectsStore.unshift(newProj);
    }

    res.json({ success: true, projects: projectsStore });
  });

  // Admin Update Project Status (Protected by requireAdmin)
  app.post('/api/projects/:id/status', requireAdmin, (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    const project = projectsStore.find((p) => p.id === id);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    project.status = status;
    res.json({ success: true, project });
  });

  // Admin Delete Project (Protected by requireAdmin)
  app.delete('/api/projects/:id', requireAdmin, (req, res) => {
    const { id } = req.params;
    projectsStore = projectsStore.filter((p) => p.id !== id);
    res.json({ success: true, projects: projectsStore });
  });

  // Dedicated P2P Withdrawal Request & Live Settlement Chat
  // Single-Click Create Withdrawal Request
  app.post(['/api/withdrawals/create', '/api/withdrawals/start'], (req, res) => {
    if (adminSettingsStore.pauseWithdrawals) {
      return res.status(400).json({ error: 'Withdrawals are temporarily suspended.' });
    }

    const { amount, payoutMethod, payoutDetails, destinationWallet, withdrawalCategory, userNote, txHash, receiptUrl, investmentId } = req.body;
    const currentUser = usersStore.find((u) => u.id === activeUserId);
    if (!currentUser) return res.status(401).json({ error: 'Unauthenticated' });

    const wdAmount = Number(amount);
    if (isNaN(wdAmount) || wdAmount <= 0) {
      return res.status(400).json({ error: 'يرجى إدخال مبلغ سحب صحيح أكبر من صفر' });
    }

    if (currentUser.usdtBalance < wdAmount) {
      return res.status(400).json({ error: `رصيدك المتاح ($${currentUser.usdtBalance.toLocaleString()} USDT) غير كافٍ لتغطية هذا المبلغ.` });
    }

    const details = payoutDetails || destinationWallet || '';
    if (!details.trim()) {
      return res.status(400).json({ error: 'يرجى إدخال عنوان المحفظة أو رقم الحساب لاستلام الدفعة' });
    }

    const reqId = `wd-${Date.now()}`;
    const method = payoutMethod || 'USDT_TRC20';

    const systemInitMsg: ChatMessage = {
      id: `msg-${Date.now()}-1`,
      requestId: reqId,
      sender: 'system',
      text: `[طلب سحب جديد #${reqId}] المبلغ: $${wdAmount.toLocaleString()} USDT | وسيلة الصرف: ${method} | وجهة الاستلام: ${details}`,
      timestamp: new Date().toISOString(),
    };

    const userInitMsg: ChatMessage = {
      id: `msg-${Date.now()}-2`,
      requestId: reqId,
      sender: 'user',
      text: `تم تقديم طلب سحب بقيمة $${wdAmount.toLocaleString()} USDT.\n• وسيلة الدفع: ${method}\n• الحساب/المحفظة: ${details}${userNote ? '\n• ملاحظة: ' + userNote : ''}`,
      receiptUrl,
      txHash,
      timestamp: new Date().toISOString(),
    };

    const financeAgentWelcomeMsg: ChatMessage = {
      id: `msg-${Date.now()}-3`,
      requestId: reqId,
      sender: 'admin',
      text: `أهلاً بك ${currentUser.name}! تم استلام طلب السحب بنجاح بقيمة $${wdAmount.toLocaleString()} USDT وتحويله إلى قسم التسويات المالية P2P. جاري مراجعة الطلب وسيتم تأكيد التحويل المالي وإشعارك فوراً.`,
      timestamp: new Date().toISOString(),
    };

    const newWithdrawal: WithdrawalRequest = {
      id: reqId,
      userId: currentUser.id,
      userName: currentUser.name,
      userEmail: currentUser.email,
      investmentId: investmentId || undefined,
      amount: wdAmount,
      payoutMethod: method,
      payoutDetails: details,
      destinationWallet: details,
      withdrawalCategory: withdrawalCategory || 'profits_only',
      requestedAt: new Date().toISOString(),
      status: 'pending',
      lockupCompleted: true,
      receiptUrl,
      txHash,
      chatMessages: [systemInitMsg, userInitMsg, financeAgentWelcomeMsg],
    };

    withdrawalsStore.unshift(newWithdrawal);

    // Trigger Notification for User
    createNotification({
      userId: currentUser.id,
      type: 'withdrawal',
      status: 'pending',
      title: {
        ar: 'تم استلام طلب السحب المالي',
        en: 'Withdrawal Request Submitted',
        ckb: 'داواکاری ڕاکێشانی پارە تۆمارکرا',
      },
      message: {
        ar: `تم تقديم طلب سحب بقيمة $${wdAmount.toLocaleString()} USDT عبر (${method}) وبانتظار معالجة التحويل من قبل الإدارة.`,
        en: `Withdrawal request for $${wdAmount.toLocaleString()} USDT via (${method}) submitted and pending settlement.`,
        ckb: `داواکاری ڕاکێشانی $${wdAmount.toLocaleString()} USDT لە ڕێگەی (${method}) تۆمارکرا و چاوەڕوانی جێبەجێکردنە.`,
      },
      amount: wdAmount,
      referenceId: reqId,
      linkAction: 'withdrawal',
    });

    res.json({ success: true, withdrawal: newWithdrawal });
  });

  // Step 1 Fallback/Connect: Request or Retrieve Withdrawal Session
  app.post('/api/withdrawals/connect', (req, res) => {
    if (adminSettingsStore.pauseWithdrawals) {
      return res.status(400).json({ error: 'Withdrawals are temporarily suspended.' });
    }

    const currentUser = usersStore.find((u) => u.id === activeUserId);
    if (!currentUser) return res.status(401).json({ error: 'Unauthenticated' });

    // Check if user already has an active withdrawal request
    const existing = withdrawalsStore.find(
      (w) => w.userId === currentUser.id && (w.status === 'pending' || w.status === 'approved' || w.status === 'submitted')
    );

    if (existing) {
      return res.json({ success: true, withdrawal: existing });
    }

    const reqId = `wd-${Date.now()}`;

    const systemInitMsg: ChatMessage = {
      id: `msg-${Date.now()}-1`,
      requestId: reqId,
      sender: 'system',
      text: `[طلب اتصال جديد بالسحب #${reqId}] المستثمر: ${currentUser.name}`,
      timestamp: new Date().toISOString(),
    };

    const financeAgentWelcomeMsg: ChatMessage = {
      id: `msg-${Date.now()}-2`,
      requestId: reqId,
      sender: 'admin',
      text: `أهلاً بك ${currentUser.name}! قسم التسويات المالية جاهز لمعالجة طلب السحب الخاص بك.`,
      timestamp: new Date().toISOString(),
    };

    const newWithdrawal: WithdrawalRequest = {
      id: reqId,
      userId: currentUser.id,
      userName: currentUser.name,
      userEmail: currentUser.email,
      amount: 0,
      payoutMethod: 'USDT_TRC20',
      payoutDetails: '',
      destinationWallet: '',
      requestedAt: new Date().toISOString(),
      status: 'pending',
      lockupCompleted: true,
      chatMessages: [systemInitMsg, financeAgentWelcomeMsg],
    };

    withdrawalsStore.unshift(newWithdrawal);

    res.json({ success: true, withdrawal: newWithdrawal });
  });

  // Admin Accept / Fast Approval of Withdrawal Connection Request
  app.post('/api/withdrawals/:id/accept-connection', requireAdmin, (req, res) => {
    const { id } = req.params;
    const wd = withdrawalsStore.find((w) => w.id === id);
    if (!wd) return res.status(404).json({ error: 'Withdrawal request not found' });

    wd.status = 'approved';
    wd.processedAt = new Date().toISOString();

    if (!wd.chatMessages) wd.chatMessages = [];

    wd.chatMessages.push({
      id: `msg-${Date.now()}`,
      requestId: id,
      sender: 'admin',
      text: `✅ [قسم المالية] تم قبول وتأكيد طلب السحب بنجاح! جاري تحويل الدفعة المستحقة.`,
      timestamp: new Date().toISOString(),
    });

    res.json({ success: true, withdrawal: wd });
  });

  // User Submit Unlocked Withdrawal Form Details
  app.post('/api/withdrawals/:id/submit', (req, res) => {
    const { id } = req.params;
    const { amount, payoutMethod, payoutDetails, destinationWallet, receiptUrl, txHash } = req.body;

    const currentUser = usersStore.find((u) => u.id === activeUserId);
    if (!currentUser) return res.status(401).json({ error: 'Unauthenticated' });

    const wd = withdrawalsStore.find((w) => w.id === id);
    if (!wd) return res.status(404).json({ error: 'Withdrawal request not found' });

    const wdAmount = Number(amount);
    if (isNaN(wdAmount) || wdAmount <= 0) {
      return res.status(400).json({ error: 'يرجى إدخال مبلغ سحب صحيح' });
    }

    if (currentUser.usdtBalance < wdAmount) {
      return res.status(400).json({ error: `رصيدك المتاح ($${currentUser.usdtBalance.toLocaleString()} USDT) غير كافٍ لتغطية هذا المبلغ.` });
    }

    const details = payoutDetails || destinationWallet || '';
    if (!details.trim()) {
      return res.status(400).json({ error: 'يرجى إدخال عنوان محفظة استلام الدفعة' });
    }

    wd.amount = wdAmount;
    wd.payoutMethod = payoutMethod || 'USDT_TRC20';
    wd.payoutDetails = details;
    wd.destinationWallet = details;
    if (receiptUrl) wd.receiptUrl = receiptUrl;
    if (txHash) wd.txHash = txHash;
    wd.status = 'submitted';

    if (!wd.chatMessages) wd.chatMessages = [];

    wd.chatMessages.push({
      id: `msg-${Date.now()}`,
      requestId: id,
      sender: 'user',
      text: `📥 [تم تقديم تفاصيل طلب السحب]\n• المبلغ: $${wdAmount.toLocaleString()} USDT\n• طريقة الدفع/الشبكة: ${wd.payoutMethod}\n• عنوان المحفظة: ${wd.payoutDetails}${
        txHash ? '\n• هاش المعاملة / Receipt: ' + txHash : ''
      }`,
      receiptUrl,
      txHash,
      timestamp: new Date().toISOString(),
    });

    wd.chatMessages.push({
      id: `msg-${Date.now()}-reply`,
      requestId: id,
      sender: 'admin',
      text: `تم استلام بيانات طلب السحب بنجاح. جاري مطابقة البيانات مع المحفظة المرفقة وإجراء التحويل المالي على الشبكة.`,
      timestamp: new Date().toISOString(),
    });

    res.json({ success: true, withdrawal: wd });
  });

  // Send Message in Withdrawal P2P Chat Thread
  app.post('/api/withdrawals/:id/chat', (req, res) => {
    const { id } = req.params;
    const { text, receiptUrl, txHash, sender } = req.body;

    const wd = withdrawalsStore.find((w) => w.id === id);
    if (!wd) {
      return res.status(404).json({ error: 'Withdrawal request not found' });
    }

    if (!wd.chatMessages) wd.chatMessages = [];

    const newMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      requestId: id,
      sender: sender || 'user',
      text: text || '',
      receiptUrl,
      txHash,
      timestamp: new Date().toISOString(),
    };

    if (txHash) wd.txHash = txHash;
    if (receiptUrl) wd.receiptUrl = receiptUrl;

    wd.chatMessages.push(newMessage);

    res.json({ success: true, withdrawal: wd, message: newMessage });
  });

  // Admin Verification & Payout Processing Status Update
  app.post('/api/withdrawals/:id/status', requireAdmin, (req, res) => {
    const { id } = req.params;
    const { status, adminNote, rejectionReason, txHash, receiptUrl } = req.body;

    const wd = withdrawalsStore.find((w) => w.id === id);
    if (!wd) return res.status(404).json({ error: 'Withdrawal request not found' });

    wd.status = status;
    wd.processedAt = new Date().toISOString();
    if (adminNote) wd.adminNote = adminNote;
    if (rejectionReason) wd.rejectionReason = rejectionReason;
    if (txHash) wd.txHash = txHash;
    if (receiptUrl) wd.receiptUrl = receiptUrl;

    if (!wd.chatMessages) wd.chatMessages = [];

    const targetUser = usersStore.find((u) => u.id === wd.userId);

    if (status === 'approved' || status === 'completed') {
      // Deduct balance from user wallet if amount > 0
      if (targetUser && wd.amount > 0) {
        targetUser.usdtBalance = Math.max(0, targetUser.usdtBalance - wd.amount);
      }

      wd.chatMessages.push({
        id: `msg-${Date.now()}`,
        requestId: id,
        sender: 'admin',
        text: `✅ [قسم المالية] تم اعتماد وإكمال تسوية طلب السحب بقيمة $${wd.amount.toLocaleString()} USDT بنجاح عبر (${wd.payoutMethod})! ${
          txHash ? 'رقم المعاملة (TXID/Receipt): ' + txHash : ''
        }`,
        receiptUrl,
        txHash,
        timestamp: new Date().toISOString(),
      });

      createNotification({
        userId: wd.userId,
        type: 'withdrawal',
        status: 'success',
        title: {
          ar: 'تم تنفيذ وصرف السحب بنجاح',
          en: 'Withdrawal Successfully Processed',
          ckb: 'ڕاکێشانی پارە بە سەرکەوتوویی جێبەجێکرا',
        },
        message: {
          ar: `تمت معالجة وصرف مبلغ $${wd.amount.toLocaleString()} USDT إلى حسابك/محفظتك عبر (${wd.payoutMethod}).`,
          en: `Your withdrawal of $${wd.amount.toLocaleString()} USDT via (${wd.payoutMethod}) has been completed and sent.`,
          ckb: `بڕی $${wd.amount.toLocaleString()} USDT لە ڕێگەی (${wd.payoutMethod}) ڕەوانەی هەژمارەکەت کرا.`,
        },
        amount: wd.amount,
        referenceId: id,
        linkAction: 'withdrawal',
      });
    } else if (status === 'rejected') {
      wd.chatMessages.push({
        id: `msg-${Date.now()}`,
        requestId: id,
        sender: 'admin',
        text: `❌ [قسم المالية] تم رفض طلب السحب: ${rejectionReason || adminNote || 'تعذر استكمال التدقيق'}`,
        timestamp: new Date().toISOString(),
      });

      createNotification({
        userId: wd.userId,
        type: 'withdrawal',
        status: 'rejected',
        title: {
          ar: 'تم رفض طلب السحب المالي',
          en: 'Withdrawal Request Declined',
          ckb: 'داواکاری ڕاکێشانی پارە ڕەتکرایەوە',
        },
        message: {
          ar: `تم رفض طلب السحب: ${rejectionReason || adminNote || 'يرجى التواصل مع ممثل الدعم المالي'}.`,
          en: `Withdrawal request declined: ${rejectionReason || adminNote || 'Please contact financial support'}.`,
          ckb: `داواکاری ڕاکێشان ڕەتکرایەوە: ${rejectionReason || adminNote || 'تکایە پەیوەندی بە بەشی داراییەوە بکە'}.`,
        },
        amount: wd.amount,
        referenceId: id,
        linkAction: 'withdrawal',
      });
    }

    const currentUser = usersStore.find((u) => u.id === activeUserId);
    const safeUser = currentUser ? ({ ...currentUser, password: '' } as User) : null;

    res.json({ success: true, withdrawal: wd, user: safeUser });
  });

  // Capital Exit / Legacy Withdrawal Endpoint
  app.post('/api/withdraw', (req, res) => {
    const { investmentId, destinationWallet, network, amount, payoutMethod, payoutDetails } = req.body;
    const currentUser = usersStore.find((u) => u.id === activeUserId);
    if (!currentUser) return res.status(401).json({ error: 'Unauthenticated' });

    const wdAmount = Number(amount) || 1000;
    const reqId = `wd-${Date.now()}`;

    const systemInitMsg: ChatMessage = {
      id: `msg-${Date.now()}-1`,
      requestId: reqId,
      sender: 'system',
      text: `[طلب سحب #${reqId}] المبلغ: $${wdAmount.toLocaleString()} USDT`,
      timestamp: new Date().toISOString(),
    };

    const withdrawal: WithdrawalRequest = {
      id: reqId,
      userId: currentUser.id,
      userName: currentUser.name,
      userEmail: currentUser.email,
      investmentId: investmentId || undefined,
      amount: wdAmount,
      payoutMethod: payoutMethod || 'USDT_TRC20',
      payoutDetails: payoutDetails || destinationWallet || '',
      destinationWallet: destinationWallet || payoutDetails || '',
      network: network || 'TRC20',
      requestedAt: new Date().toISOString(),
      status: 'pending',
      lockupCompleted: true,
      chatMessages: [systemInitMsg],
    };

    withdrawalsStore.unshift(withdrawal);
    res.json({ success: true, withdrawal, message: 'Withdrawal request submitted to admin' });
  });

  // Admin approve withdrawal (Legacy endpoint)
  app.post('/api/withdrawals/:id/approve', requireAdmin, (req, res) => {
    const { id } = req.params;
    const wd = withdrawalsStore.find((w) => w.id === id);
    if (!wd) return res.status(404).json({ error: 'Withdrawal request not found' });

    wd.status = 'approved';
    wd.processedAt = new Date().toISOString();

    const targetUser = usersStore.find((u) => u.id === wd.userId);
    if (targetUser) {
      targetUser.usdtBalance = Math.max(0, targetUser.usdtBalance - wd.amount);
    }

    res.json({ success: true, withdrawal: wd });
  });

  // Plan Upgrade / Re-investment Endpoint
  app.post('/api/invest/upgrade', (req, res) => {
    const { investmentId, projectId, additionalAmount } = req.body;
    const currentUser = usersStore.find((u) => u.id === activeUserId);
    if (!currentUser) return res.status(401).json({ error: 'Unauthenticated' });

    if (currentUser.kycStatus !== 'approved') {
      return res.status(400).json({ error: 'KYC identity verification required before upgrading plans.' });
    }

    const amount = Number(additionalAmount);
    if (isNaN(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Invalid upgrade amount' });
    }

    if (currentUser.usdtBalance < amount) {
      return res.status(400).json({ error: 'Insufficient USDT wallet balance for upgrade' });
    }

    const targetProject = projectsStore.find((p) => p.id === projectId);
    if (!targetProject) {
      return res.status(404).json({ error: 'Target transport offer not found' });
    }

    // Deduct user balance & increase invested
    currentUser.usdtBalance -= amount;
    currentUser.totalInvested += amount;
    targetProject.raisedAmount += amount;

    let updatedInvestment: Investment;

    // Check if upgrading an existing active plan or creating upgraded plan
    const existingInv = investmentId ? investmentsStore.find((i) => i.id === investmentId && i.userId === currentUser.id) : null;

    if (existingInv) {
      existingInv.amount += amount;
      if (targetProject.monthlyRoiPercent > existingInv.monthlyRoiPercent) {
        existingInv.monthlyRoiPercent = targetProject.monthlyRoiPercent;
      }
      updatedInvestment = existingInv;
    } else {
      // Create new upgraded plan tier entry
      const startDate = new Date();
      const endDate = new Date(startDate);
      endDate.setMonth(endDate.getMonth() + 5);

      updatedInvestment = {
        id: `inv-${Date.now()}`,
        userId: currentUser.id,
        projectId: targetProject.id,
        projectTitle: targetProject.title.ar,
        category: targetProject.category,
        amount,
        monthlyRoiPercent: targetProject.monthlyRoiPercent,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        lockupMonths: 5,
        status: 'active',
        accruedRoi: 0,
        lastPayoutDate: startDate.toISOString(),
      };
      investmentsStore.unshift(updatedInvestment);
    }

    createNotification({
      userId: currentUser.id,
      type: 'subscription',
      status: 'success',
      title: {
        ar: 'تم ترقية الخطة الاستثمارية بنجاح',
        en: 'Fleet Tier Upgraded Successfully',
        ckb: 'پلانی وەبەرهێنان بە سەرکەوتوویی بەرزکرایەوە',
      },
      message: {
        ar: `تمت ترقية خطة (${typeof targetProject.title === 'string' ? targetProject.title : targetProject.title.ar}) بزيادة استثمار قدرها $${amount.toLocaleString()} USDT.`,
        en: `Upgraded plan (${typeof targetProject.title === 'string' ? targetProject.title : targetProject.title.en}) with +$${amount.toLocaleString()} USDT.`,
        ckb: `پلانی (${typeof targetProject.title === 'string' ? targetProject.title : targetProject.title.ckb}) بە بڕی $${amount.toLocaleString()} USDT بەرزکرایەوە.`,
      },
      amount,
      referenceId: updatedInvestment.id,
      linkAction: 'portfolio',
    });

    const { password, ...safeUser } = currentUser;
    res.json({
      success: true,
      user: safeUser,
      investment: updatedInvestment,
      message: 'Plan upgraded successfully',
    });
  });

  // Admin Investors List (Protected by requireAdmin)
  app.get('/api/admin/users', requireAdmin, async (req, res) => {
    // Sync profiles directly from Supabase DB if available & configured
    if (supabaseServer && isSupabaseServerConfigured()) {
      try {
        const { data: dbProfiles, error } = await supabaseServer.from('profiles').select('*');
        if (!error && dbProfiles && dbProfiles.length > 0) {
          dbProfiles.forEach((p: any) => {
            const existing = usersStore.find((u) => u.id === p.id || u.email.toLowerCase() === (p.email || '').toLowerCase());
            if (existing) {
              existing.name = p.name || existing.name;
              existing.email = p.email || existing.email;
              existing.usdtBalance = Number(p.usdt_balance ?? p.balance ?? existing.usdtBalance);
              existing.kycStatus = p.kyc_status || existing.kycStatus;
              existing.accountStatus = p.account_status || existing.accountStatus;
              existing.phone = p.phone || existing.phone;
              existing.governorate = p.governorate || existing.governorate;
            } else if (p.id && p.email) {
              usersStore.push({
                id: p.id,
                name: p.name || p.email,
                email: p.email,
                password: '',
                role: p.role || 'investor',
                usdtBalance: Number(p.usdt_balance ?? p.balance ?? 0),
                kycStatus: p.kyc_status || 'not_submitted',
                accountStatus: p.account_status || 'active',
                totalInvested: Number(p.total_invested || 0),
                totalRoiEarned: Number(p.total_roi_earned || 0),
                joinedDate: p.joined_date || new Date().toISOString().split('T')[0],
                phone: p.phone,
                governorate: p.governorate,
              });
            }
          });
        }
      } catch (err) {
        console.warn('⚠️ Exception fetching Supabase profiles for admin users list:', err);
      }
    }

    const clients = usersStore
      .filter((u) => u.role === 'investor')
      .map((u) => {
        const { password, ...userWithoutPassword } = u;
        const userPlans = investmentsStore.filter((i) => i.userId === u.id);
        const userDeposits = depositRequestsStore.filter((d) => d.userId === u.id);
        const userWds = withdrawalsStore.filter((w) => w.userId === u.id);

        const totalDeposits = userDeposits
          .filter((d) => d.status === 'approved')
          .reduce((sum, d) => sum + d.amount, 0);

        return {
          ...userWithoutPassword,
          activePlansCount: userPlans.filter((i) => i.status === 'active').length,
          totalPlansCount: userPlans.length,
          totalApprovedDeposits: totalDeposits,
          pendingDepositsCount: userDeposits.filter((d) => d.status === 'pending').length,
          pendingWithdrawalsCount: userWds.filter((w) => w.status === 'pending').length,
        };
      });

    res.json({ success: true, investors: clients });
  });

  // Admin Get Single Client Full Dossier (Protected by requireAdmin)
  app.get('/api/admin/users/:userId/dossier', requireAdmin, (req, res) => {
    const { userId } = req.params;
    const client = usersStore.find((u) => u.id === userId);
    if (!client) return res.status(404).json({ error: 'Investor not found' });

    const { password, ...safeClient } = client;
    const clientPlans = investmentsStore.filter((i) => i.userId === userId);
    const clientDeposits = depositRequestsStore.filter((d) => d.userId === userId);
    const clientWithdrawals = withdrawalsStore.filter((w) => w.userId === userId);
    const clientKyc = kycStore.userId === userId ? kycStore : null;

    res.json({
      success: true,
      client: safeClient,
      plans: clientPlans,
      deposits: clientDeposits,
      withdrawals: clientWithdrawals,
      kyc: clientKyc,
    });
  });

  // Admin Adjust / Credit Client Balance (Protected by requireAdmin)
  app.post('/api/admin/users/:userId/balance', requireAdmin, (req, res) => {
    const { userId } = req.params;
    const { newBalance, deltaAmount, note } = req.body;

    const client = usersStore.find((u) => u.id === userId);
    if (!client) return res.status(404).json({ error: 'Investor not found' });

    if (typeof newBalance === 'number') {
      client.usdtBalance = newBalance;
    } else if (typeof deltaAmount === 'number') {
      client.usdtBalance += deltaAmount;
    }

    const { password, ...safeClient } = client;
    res.json({ success: true, client: safeClient, message: 'Balance updated' });
  });

  // Admin Direct Manual Account Credit / Debit (شحن وتعديل رصيد حساب عميل)
  app.post('/api/admin/manual-credit', requireAdmin, (req, res) => {
    const { userId, amount, mode = 'credit', note = '', category = 'شحن يدوي مباشر' } = req.body;

    const client = usersStore.find((u) => u.id === userId);
    if (!client) return res.status(404).json({ error: 'Investor not found' });

    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({ error: 'Invalid amount' });
    }

    const previousBalance = client.usdtBalance;
    if (mode === 'credit') {
      client.usdtBalance += numAmount;
    } else if (mode === 'debit') {
      client.usdtBalance = Math.max(0, client.usdtBalance - numAmount);
    } else if (mode === 'set') {
      client.usdtBalance = numAmount;
    }

    const transactionId = `man-${Date.now()}`;
    const now = new Date().toISOString();

    // Also register an approved deposit request record so it appears in transaction ledger & audit trail
    if (mode === 'credit') {
      const manualDeposit: DepositRequest = {
        id: transactionId,
        userId: client.id,
        userName: client.name,
        userEmail: client.email,
        amount: numAmount,
        network: 'TRC20',
        status: 'approved',
        adminNote: `[شحن رصيد يدوي من الإدارة] ${category} - ${note || 'لا توجد ملاحظات إضافية'}`,
        createdAt: now,
        chatMessages: [
          {
            id: `msg-${Date.now()}-1`,
            depositId: transactionId,
            sender: 'admin',
            text: `✅ [شحن رصيد معتمد] تم شحن رصيد محفظتك بمبلغ $${numAmount.toLocaleString()} USDT من قبل الإدارة المالية (${category}). ${note ? `\nملاحظة: ${note}` : ''}`,
            timestamp: now,
          },
        ],
      };
      depositRequestsStore.unshift(manualDeposit);

      createNotification({
        userId: client.id,
        type: 'deposit',
        status: 'success',
        title: {
          ar: 'تم شحن رصيد المحفظة من الإدارة',
          en: 'Manual Balance Credit Received',
          ckb: 'باڵانسی هەژمارەکەت لەلایەن بەڕێوەبەرەوە پڕکرایەوە',
        },
        message: {
          ar: `تم شحن رصيدك بمبلغ $${numAmount.toLocaleString()} USDT (${category}). الرصيد الجديد: $${client.usdtBalance.toLocaleString()} USDT.`,
          en: `Your balance was credited with $${numAmount.toLocaleString()} USDT (${category}). New balance: $${client.usdtBalance.toLocaleString()} USDT.`,
          ckb: `بڕی $${numAmount.toLocaleString()} USDT بۆ باڵانسەکەت زیادکرا (${category}).`,
        },
        amount: numAmount,
        referenceId: transactionId,
        linkAction: 'portfolio',
      });
    }

    const { password, ...safeClient } = client;
    res.json({
      success: true,
      client: safeClient,
      previousBalance,
      newBalance: client.usdtBalance,
      message: `تم تحديث رصيد ${client.name} بنجاح إلى $${client.usdtBalance.toLocaleString()} USDT`,
    });
  });

  // Admin Toggle Account Status (Active, Suspended, Verified)
  app.post('/api/admin/users/:userId/status', requireAdmin, (req, res) => {
    const { userId } = req.params;
    const { accountStatus } = req.body;

    const client = usersStore.find((u) => u.id === userId);
    if (!client) return res.status(404).json({ error: 'Investor not found' });

    client.accountStatus = accountStatus;
    if (accountStatus === 'verified') {
      client.kycStatus = 'approved';
    }

    const { password, ...safeClient } = client;
    res.json({ success: true, client: safeClient });
  });

  // Admin Direct KYC Review for Specific User
  app.post('/api/admin/users/:userId/kyc', requireAdmin, (req, res) => {
    const { userId } = req.params;
    const { kycStatus, rejectionReason } = req.body;

    const client = usersStore.find((u) => u.id === userId);
    if (!client) return res.status(404).json({ error: 'Investor not found' });

    client.kycStatus = kycStatus;
    if (kycStatus === 'approved') {
      client.accountStatus = 'verified';
    }

    if (kycStore.userId === userId) {
      kycStore.status = kycStatus;
      kycStore.reviewedAt = new Date().toISOString();
      if (rejectionReason) kycStore.rejectionReason = rejectionReason;
    }

    const { password, ...safeClient } = client;
    res.json({ success: true, client: safeClient });
  });

  // Admin Delete Investor User (Protected by requireAdmin)
  app.delete('/api/admin/users/:userId', requireAdmin, (req, res) => {
    const { userId } = req.params;
    const clientIndex = usersStore.findIndex((u) => u.id === userId && u.role === 'investor');
    if (clientIndex === -1) {
      return res.status(404).json({ error: 'Investor user not found' });
    }

    usersStore.splice(clientIndex, 1);
    investmentsStore = investmentsStore.filter((i) => i.userId !== userId);

    res.json({ success: true, message: 'Investor deleted successfully' });
  });

  // Admin Settings Update (Protected by requireAdmin)
  app.post('/api/admin/settings', requireAdmin, async (req, res) => {
    const { trc20Address, bep20Address, p2pBankInstructions, announcementMessage, pauseDeposits, pauseWithdrawals } = req.body;

    adminSettingsStore = {
      ...adminSettingsStore,
      trc20Address: trc20Address !== undefined ? trc20Address : adminSettingsStore.trc20Address,
      bep20Address: bep20Address !== undefined ? bep20Address : adminSettingsStore.bep20Address,
      p2pBankInstructions: p2pBankInstructions || adminSettingsStore.p2pBankInstructions,
      announcementMessage: announcementMessage || adminSettingsStore.announcementMessage,
      pauseDeposits: pauseDeposits !== undefined ? Boolean(pauseDeposits) : adminSettingsStore.pauseDeposits,
      pauseWithdrawals: pauseWithdrawals !== undefined ? Boolean(pauseWithdrawals) : adminSettingsStore.pauseWithdrawals,
    };

    if (supabaseServer && isSupabaseServerConfigured()) {
      try {
        await supabaseServer.from('system_settings').upsert({
          id: '1',
          pause_deposits: adminSettingsStore.pauseDeposits,
          pause_withdrawals: adminSettingsStore.pauseWithdrawals,
          trc20_address: adminSettingsStore.trc20Address,
          bep20_address: adminSettingsStore.bep20Address,
          announcement_message: JSON.stringify(adminSettingsStore.announcementMessage),
          updated_at: new Date().toISOString(),
        }, { onConflict: 'id' });
        console.log('✅ [Server Supabase] Updated system_settings in Supabase.');
      } catch (sbErr) {
        console.warn('⚠️ [Server Supabase] system_settings update note:', sbErr);
      }
    }

    res.json({ success: true, settings: adminSettingsStore });
  });

  // Technical Support Ticket API Endpoints
  app.post('/api/support/connect', (req, res) => {
    const currentUser = usersStore.find((u) => u.id === activeUserId);
    if (!currentUser) return res.status(401).json({ error: 'Unauthenticated' });

    // Check if active ticket exists for user
    let activeTicket = supportTicketsStore.find(
      (t) =>
        t.userId === currentUser.id &&
        (t.status === 'pending_approval' ||
          t.status === 'pending' ||
          t.status === 'open' ||
          t.status === 'unlocked')
    );

    if (!activeTicket) {
      const ticketId = `sup-${Math.floor(100000 + Math.random() * 900000)}`;
      const now = new Date().toISOString();

      const formattedUserName = currentUser.name
        ? currentUser.name.replace(/\s*\(Investor\)/gi, '').trim() + ' (Investor)'
        : 'Investor';

      const systemLogMsg: ChatMessage = {
        id: `msg-${Date.now()}-1`,
        sender: 'system',
        text: `[طلب اتصال جديد بالدعم #${ticketId}] المستثمر: ${formattedUserName} | بانتظار ربط وتأكيد مسؤول النظام.`,
        timestamp: now,
      };

      const welcomeMsg: ChatMessage = {
        id: `msg-${Date.now()}-2`,
        sender: 'admin',
        text: `أهلاً بك ${formattedUserName}! تم استلام طلب الاتصال بقسم الدعم المالي والفني. يرجى الانتظار (حتى 3 دقائق) لحين قبول الاتصال من المسؤول لتفعيل المحادثة المباشرة.`,
        timestamp: now,
      };

      activeTicket = {
        id: ticketId,
        userId: currentUser.id,
        fullName: currentUser.name,
        phone: currentUser.phone || '',
        email: currentUser.email,
        subject: 'Financial & Technical Support',
        status: 'pending_approval',
        createdAt: now,
        updatedAt: now,
        messages: [systemLogMsg, welcomeMsg],
      };

      supportTicketsStore.unshift(activeTicket);
    }

    res.json({ success: true, ticket: activeTicket, supportTickets: supportTicketsStore });
  });

  app.post('/api/support/:id/accept', requireAdmin, (req, res) => {
    const { id } = req.params;
    const ticket = supportTicketsStore.find((t) => t.id === id);
    if (!ticket) {
      return res.status(404).json({ error: 'Support ticket not found' });
    }

    ticket.status = 'open';
    ticket.updatedAt = new Date().toISOString();

    const unlockMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'system',
      text: '[النظام] تم قبول طلب الاتصال من قبل ممثل الدعم الفني. المحادثة المباشرة نشطة ومفتوحة الآن.',
      timestamp: new Date().toISOString(),
    };

    ticket.messages.push(unlockMsg);

    res.json({ success: true, ticket, supportTickets: supportTicketsStore });
  });

  app.post('/api/support/start', (req, res) => {
    let { fullName, phone, email, initialMessage, subject } = req.body;

    if (typeof fullName === 'object' && fullName !== null) {
      phone = fullName.phone || phone;
      email = fullName.email || email;
      subject = fullName.subject || subject;
      initialMessage = fullName.initialMessage || initialMessage;
      fullName = fullName.fullName || '';
    }

    fullName = typeof fullName === 'string' ? fullName : String(fullName || '');
    phone = typeof phone === 'string' ? phone : String(phone || '');
    email = typeof email === 'string' ? email : String(email || '');
    subject = typeof subject === 'string' ? subject : String(subject || 'general');

    const currentUser = usersStore.find((u) => u.id === activeUserId);

    const ticketId = `TICKET-${Math.floor(100000 + Math.random() * 900000)}`;
    const now = new Date().toISOString();

    const welcomeMsg: ChatMessage = {
      id: `msg-${Date.now()}-2`,
      sender: 'admin',
      text: `أهلاً بك ${fullName || 'عزيزي المستثمر'}! تم استلام طلب الدعم الفني وتوليد التذكرة رقم (${ticketId}). ممثل الخدمة متواجد معك في هذه المحادثة المباشرة. كيف يمكننا مساعدتك اليوم؟`,
      timestamp: now,
    };

    const initialMsgs: ChatMessage[] = [
      ...(initialMessage && initialMessage.trim() ? [{
        id: `msg-${Date.now()}-1`,
        sender: 'user' as const,
        text: initialMessage.trim(),
        timestamp: now,
      }] : []),
      welcomeMsg,
    ];

    const newTicket: SupportTicket = {
      id: ticketId,
      userId: currentUser ? currentUser.id : `guest-${Date.now()}`,
      fullName: fullName || (currentUser ? currentUser.name : 'مستثمر'),
      phone: phone || (currentUser ? currentUser.phone || '' : ''),
      email: email || (currentUser ? currentUser.email : ''),
      subject: subject || 'general',
      status: 'open',
      createdAt: now,
      updatedAt: now,
      messages: initialMsgs,
    };

    supportTicketsStore.unshift(newTicket);
    res.json({ success: true, ticket: newTicket });
  });

  app.post('/api/support/:id/chat', (req, res) => {
    const { id } = req.params;
    const { text, sender } = req.body;

    const ticket = supportTicketsStore.find((t) => t.id === id);
    if (!ticket) {
      return res.status(404).json({ error: 'Support ticket not found' });
    }

    const newMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: sender || 'user',
      text: text || '',
      timestamp: new Date().toISOString(),
    };

    ticket.messages.push(newMessage);
    ticket.updatedAt = new Date().toISOString();

    res.json({ success: true, ticket, message: newMessage });
  });

  app.post('/api/support/:id/close', (req, res) => {
    const { id } = req.params;
    const ticket = supportTicketsStore.find((t) => t.id === id);
    if (!ticket) {
      return res.status(404).json({ error: 'Support ticket not found' });
    }

    ticket.status = ticket.status === 'open' ? 'closed' : 'open';
    ticket.updatedAt = new Date().toISOString();

    ticket.messages.push({
      id: `msg-${Date.now()}`,
      sender: 'system',
      text: ticket.status === 'closed' ? '🔒 تم إغلاق تذكرة الدعم الفني.' : '🔓 تم إعادة فتح تذكرة الدعم الفني.',
      timestamp: new Date().toISOString(),
    });

    res.json({ success: true, ticket });
  });

  // Interactive P2P Deposit Requests Endpoints
  app.post('/api/deposits/connect', (req, res) => {
    if (adminSettingsStore.pauseDeposits) {
      return res.status(400).json({ error: 'Deposits are temporarily suspended.' });
    }

    const currentUser = usersStore.find((u) => u.id === activeUserId);
    if (!currentUser) return res.status(401).json({ error: 'Unauthenticated' });

    const active = depositRequestsStore.find(
      (d) =>
        d.userId === currentUser.id &&
        (d.status === 'pending_approval' ||
          d.status === 'pending' ||
          d.status === 'unlocked' ||
          d.status === 'in_discussion' ||
          d.status === 'submitted')
    );

    if (active) {
      return res.json({ success: true, deposit: active });
    }

    const reqId = `dep-${Date.now()}`;
    const now = new Date().toISOString();

    const formattedDepositUserName = currentUser.name
      ? currentUser.name.replace(/\s*\(Investor\)/gi, '').trim()
      : 'المستثمر';

    const defaultAmt = 1000;
    const targetWallet = adminSettingsStore.trc20Address;

    const newDeposit: DepositRequest = {
      id: reqId,
      userId: currentUser.id,
      userName: currentUser.name,
      userEmail: currentUser.email,
      amount: defaultAmt,
      network: 'TRC20',
      status: 'pending_approval',
      createdAt: now,
      chatMessages: [
        {
          id: `msg-${Date.now()}-1`,
          depositId: reqId,
          sender: 'system',
          text: `📋 [طلب إيداع جديد #${reqId}]\n• المستثمر: ${formattedDepositUserName}\n• المبلغ المقترح: $${defaultAmt.toLocaleString()} USDT\n• الشبكة: TRC20 (USDT)\n\nبانتظار موافقة وقبول مسؤول النظام لفتح وتفعيل بطاقة الدفع وتفاصيل المحفظة الرسمية.`,
          timestamp: now,
        },
        {
          id: `msg-${Date.now()}-2`,
          depositId: reqId,
          sender: 'admin',
          text: `أهلاً بك ${formattedDepositUserName}! تم استلام طلب الإيداع. يرجى الانتظار حتى يقوم المسؤول بالموافقة على الطلب وتفعيل بوابة الدفع وتزويدك ببيانات المحفظة الرسمية.`,
          timestamp: now,
        },
      ],
    };

    depositRequestsStore.unshift(newDeposit);
    res.json({ success: true, deposit: newDeposit });
  });

  app.post('/api/deposits/start', (req, res) => {
    if (adminSettingsStore.pauseDeposits) {
      return res.status(400).json({ error: 'Deposits are temporarily suspended.' });
    }

    const { amount, network, userNote } = req.body;
    const currentUser = usersStore.find((u) => u.id === activeUserId);
    if (!currentUser) return res.status(401).json({ error: 'Unauthenticated' });

    const numAmount = Number(amount);
    const depAmount = isNaN(numAmount) || numAmount < 0 ? 0 : numAmount;
    const depNetwork = (network as NetworkType) || 'TRC20';
    const reqId = `dep-${Date.now()}`;
    const now = new Date().toISOString();

    const formattedDepositUserName = currentUser.name
      ? currentUser.name.replace(/\s*\(Investor\)/gi, '').trim()
      : 'المستثمر';

    const amountDisplayStr =
      depAmount > 0 ? `$${depAmount.toLocaleString()} USDT` : 'مبلغ مفتوح (يتم تحديده لاحقاً)';

    const newDeposit: DepositRequest = {
      id: reqId,
      userId: currentUser.id,
      userName: currentUser.name,
      userEmail: currentUser.email,
      amount: depAmount,
      network: depNetwork,
      status: 'pending_approval',
      createdAt: now,
      userNote: userNote || '',
      chatMessages: [
        {
          id: `msg-${Date.now()}-1`,
          depositId: reqId,
          sender: 'system',
          text: `📋 [طلب إيداع يدوي جديد #${reqId}]\n• المستثمر: ${formattedDepositUserName}\n• المبلغ التقديري: ${amountDisplayStr}\n• الشبكة: ${depNetwork} (USDT)${
            userNote ? `\n• ملاحظات المستثمر: ${userNote}` : ''
          }\n\nتم استلام طلبك وهو الآن في انتظار مراجعة وقبول مسؤول التسويات (Admin Review) لفتح جلسة المحادثة وتزويدك ببيانات المحفظة الرسمية.`,
          timestamp: now,
        },
        {
          id: `msg-${Date.now()}-2`,
          depositId: reqId,
          sender: 'admin',
          text: `مرحباً بك ${formattedDepositUserName}! تم استلام طلب الإيداع اليدوي بنجاح. نقوم حالياً بمراجعة الطلب وسيتم فتح جلسة المحادثة وعنوان المحفظة الرسمي فور الموافقة.`,
          timestamp: now,
        },
      ],
    };

    depositRequestsStore.unshift(newDeposit);

    createNotification({
      userId: currentUser.id,
      type: 'deposit',
      status: 'pending',
      title: {
        ar: 'تم تقديم طلب إيداع رصيد جديد',
        en: 'Deposit Request Submitted',
        ckb: 'داواکاری پڕکردنەوەی باڵانس تۆمارکرا',
      },
      message: {
        ar: `تم استلام طلب الإيداع بقيمة $${depAmount > 0 ? depAmount.toLocaleString() : '---'} USDT عبر (${depNetwork}). بانتظار موافقة الإدارة وتفعيل المحفظة.`,
        en: `Deposit request of $${depAmount > 0 ? depAmount.toLocaleString() : '---'} USDT via (${depNetwork}) submitted. Awaiting gateway activation.`,
        ckb: `داواکاری پڕکردنەوەی $${depAmount > 0 ? depAmount.toLocaleString() : '---'} USDT لە ڕێگەی (${depNetwork}) تۆمارکرا.`,
      },
      amount: depAmount > 0 ? depAmount : undefined,
      referenceId: reqId,
      linkAction: 'deposit',
    });

    res.json({ success: true, deposit: newDeposit });
  });

  // Dynamic Amount & Network update endpoint (from user or admin inside chat)
  app.post('/api/deposits/:id/update-amount', (req, res) => {
    const { id } = req.params;
    const { amount, network, updatedBy } = req.body;

    const deposit = depositRequestsStore.find((d) => d.id === id);
    if (!deposit) return res.status(404).json({ error: 'Deposit request not found' });

    const newAmount = Math.max(0, Number(amount) || deposit.amount);
    deposit.amount = newAmount;
    if (network) deposit.network = network as NetworkType;

    const updaterRole = updatedBy === 'admin' ? 'مسؤول النظام' : 'المستثمر';
    deposit.chatMessages.push({
      id: `msg-${Date.now()}`,
      depositId: id,
      sender: updatedBy === 'admin' ? 'admin' : 'user',
      text: `💰 [تحديث مبلغ الإيداع] قام ${updaterRole} بتعيين مبلغ الإيداع إلى: $${newAmount.toLocaleString()} USDT${network ? ` عبر شبكة (${network})` : ''}.`,
      timestamp: new Date().toISOString(),
    });

    res.json({ success: true, deposit });
  });

  // Admin Unlock Deposit Gateway for P2P Transfer (Step 1: Admin Approval)
  app.post('/api/deposits/:id/unlock', requireAdmin, (req, res) => {
    const { id } = req.params;
    const deposit = depositRequestsStore.find((d) => d.id === id);
    if (!deposit) return res.status(404).json({ error: 'Deposit request not found' });

    deposit.status = 'unlocked';
    const targetWallet =
      deposit.network === 'BEP20'
        ? adminSettingsStore.bep20Address
        : deposit.network === 'P2P_BANK'
        ? (adminSettingsStore.p2pBankInstructions?.ar || 'Direct Bank Wire')
        : adminSettingsStore.trc20Address;

    deposit.chatMessages.push({
      id: `msg-${Date.now()}`,
      depositId: id,
      sender: 'admin',
      walletAddress: targetWallet,
      text: `🔓 [تم قبول الطلب وتفعيل المحفظة الرسمية]\nأهلاً بك! تمت الموافقة على طلب الإيداع اليدوي وتفعيل جلسة المحادثة وبوابة الدفع.\n\n📍 عنوان المحفظة الرسمي (${deposit.network}):\n${targetWallet}\n\nيرجى تحويل المبلغ المطلوب إلى هذا العنوان، ثم إدخال رقم المعاملة الرمزية (TXID / Hash) وإرفاق صورة الإيصال في الحقول أدناه لاعتماد المبلغ فورياً في محفظتك.`,
      timestamp: new Date().toISOString(),
    });

    createNotification({
      userId: deposit.userId,
      type: 'deposit',
      status: 'info',
      title: {
        ar: 'تمت الموافقة وتفعيل بوابة الإيداع',
        en: 'Deposit Gateway Unlocked',
        ckb: 'دەروازەی پڕکردنەوەی باڵانس کرایەوە',
      },
      message: {
        ar: `تم قبول طلب الإيداع وتفعيل عنوان المحفظة الرسمي (${deposit.network}). يرجى التحويل ورفع الإيصال.`,
        en: `Your deposit request has been approved. Official wallet address is ready for transfer.`,
        ckb: `داواکاری پڕکردنەوە پەسەندکرا و ناونیشانی فەرمی جزدان ئامادەیە بۆ گواستنەوە.`,
      },
      amount: deposit.amount,
      referenceId: id,
      linkAction: 'deposit',
    });

    res.json({ success: true, deposit });
  });

  // User Submit Proof (TXID & Receipt Screenshot) (Step 2: User Submission)
  app.post('/api/deposits/:id/submit-proof', (req, res) => {
    const { id } = req.params;
    const { amount, txHash, receiptUrl } = req.body;

    const deposit = depositRequestsStore.find((d) => d.id === id);
    if (!deposit) return res.status(404).json({ error: 'Deposit request not found' });

    if (amount !== undefined && Number(amount) > 0) {
      deposit.amount = Number(amount);
    }
    if (txHash) deposit.txHash = txHash;
    if (receiptUrl) deposit.receiptUrl = receiptUrl;
    deposit.status = 'submitted';

    deposit.chatMessages.push({
      id: `msg-${Date.now()}`,
      depositId: id,
      sender: 'user',
      text: `📤 [تم إرسال إثبات التحويل والمعاملة]\n• المبلغ: $${deposit.amount.toLocaleString()} USDT\n• الشبكة: ${deposit.network}\n• رقم المعاملة (TXID): ${txHash || 'مرفق بالإيصال'}\n\nتم إرسال إشعار فوري لمسؤول المالية للتحقق من البلوكشين وتدقيق الإيصال لاعتماد الرصيد وشحن المحفظة.`,
      receiptUrl,
      txHash,
      timestamp: new Date().toISOString(),
    });

    createNotification({
      userId: deposit.userId,
      type: 'deposit',
      status: 'pending',
      title: {
        ar: 'تم رفع إثبات وإيصال التحويل',
        en: 'Deposit Proof Submitted',
        ckb: 'بەڵگەی پارەدان بە سەرکەوتوویی نێردرا',
      },
      message: {
        ar: `تم استلام تفاصيل التحويل المالي ($${deposit.amount.toLocaleString()} USDT). جاري تدقيق المعاملة من قسم المالية.`,
        en: `Transfer proof received for $${deposit.amount.toLocaleString()} USDT. Verification in progress.`,
        ckb: `بەڵگەی گواستنەوە بۆ $${deposit.amount.toLocaleString()} USDT وەرگیرا و لەژێر وردبینیدایە.`,
      },
      amount: deposit.amount,
      referenceId: id,
      linkAction: 'deposit',
    });

    res.json({ success: true, deposit });
  });

  // Admin Verification & Real-time Manual Approval/Rejection (Step 3: Manual Credit with Amount Override)
  app.post('/api/deposits/:id/verify', requireAdmin, (req, res) => {
    const { id } = req.params;
    const { status, amount, adminNote, rejectionReason, txHash, receiptUrl } = req.body;

    const deposit = depositRequestsStore.find((d) => d.id === id);
    if (!deposit) return res.status(404).json({ error: 'Deposit request not found' });

    if (amount !== undefined && Number(amount) > 0) {
      deposit.amount = Number(amount);
    }
    deposit.status = status;
    if (adminNote) deposit.adminNote = adminNote;
    if (txHash) deposit.txHash = txHash;
    if (receiptUrl) deposit.receiptUrl = receiptUrl;

    const targetUser = usersStore.find((u) => u.id === deposit.userId);

    if (status === 'approved') {
      const creditedAmount = deposit.amount;
      if (targetUser) {
        targetUser.usdtBalance = (Number(targetUser.usdtBalance) || 0) + creditedAmount;
      }
      deposit.chatMessages.push({
        id: `msg-${Date.now()}`,
        depositId: id,
        sender: 'admin',
        text: `✅ [اعتماد مالي فوري وإضافة رصيد] تم التحقق من الإيصال والبلوكشين بنجاح! تم اعتماد مبلغ $${creditedAmount.toLocaleString()} USDT وإضافته فورياً إلى رصيد المحفظة. الرصيد الإجمالي الحالي للمستثمر: $${targetUser ? targetUser.usdtBalance.toLocaleString() : creditedAmount.toLocaleString()} USDT.`,
        timestamp: new Date().toISOString(),
      });

      createNotification({
        userId: deposit.userId,
        type: 'deposit',
        status: 'success',
        title: {
          ar: 'تم اعتماد الإيداع وشحن الرصيد بنجاح',
          en: 'Deposit Approved & Credited',
          ckb: 'پڕکردنەوەی باڵانس پەسەندکرا و زیادکرا',
        },
        message: {
          ar: `تهانينا! تم اعتماد إيداعك بقيمة $${creditedAmount.toLocaleString()} USDT وإضافته فورياً إلى رصيد محفظتك.`,
          en: `Congratulations! Your deposit of $${creditedAmount.toLocaleString()} USDT has been verified and credited to your wallet.`,
          ckb: `پیرۆزە! بڕی $${creditedAmount.toLocaleString()} USDT بە سەرکەوتوویی خرایە سەر باڵانسەکەت.`,
        },
        amount: creditedAmount,
        referenceId: id,
        linkAction: 'deposit',
      });
    } else if (status === 'rejected') {
      deposit.chatMessages.push({
        id: `msg-${Date.now()}`,
        depositId: id,
        sender: 'admin',
        text: `❌ [قسم المالية P2P] تعذر اعتماد الإيداع: ${rejectionReason || adminNote || 'تعذر مطابقة رقم المعاملة مع السجل الرمزي'}. يرجى مراجعة التفاصيل وإعادة المحاولة.`,
        timestamp: new Date().toISOString(),
      });

      createNotification({
        userId: deposit.userId,
        type: 'deposit',
        status: 'rejected',
        title: {
          ar: 'تعذر اعتماد وتأكيد الإيداع',
          en: 'Deposit Request Declined',
          ckb: 'داواکاری پڕکردنەوە پەسەند نەکرا',
        },
        message: {
          ar: `تم رفض الإيداع: ${rejectionReason || adminNote || 'تعذر التحقق من الإيصال أو هاش المعاملة'}.`,
          en: `Deposit declined: ${rejectionReason || adminNote || 'Could not verify the transaction receipt or hash'}.`,
          ckb: `داواکاری ڕەتکرایەوە: ${rejectionReason || adminNote || 'نەتوانرا بەڵگەکە پشتڕاست بکرێتەوە'}.`,
        },
        amount: deposit.amount,
        referenceId: id,
        linkAction: 'deposit',
      });
    } else if (status === 'unlocked' || status === 'in_discussion') {
      deposit.status = 'unlocked';
      deposit.chatMessages.push({
        id: `msg-${Date.now()}`,
        depositId: id,
        sender: 'admin',
        text: `🔓 [موافقة المسؤول] تم قبول وتأكيد طلب الإيداع! تم تفعيل بطاقة الدفع وبيانات المحفظة للمستثمر.`,
        timestamp: new Date().toISOString(),
      });

      createNotification({
        userId: deposit.userId,
        type: 'deposit',
        status: 'info',
        title: {
          ar: 'تم فتح بطاقة ومحفظة الإيداع',
          en: 'Deposit Gateway Unlocked',
          ckb: 'دەروازەی پڕکردنەوە کرایەوە',
        },
        message: {
          ar: `تم قبول طلب الإيداع من قبل المسؤول ويمكنك الآن إرسال الحوالة وإرفاق الإيصال.`,
          en: `Your deposit request has been unlocked. You can now transfer funds and attach the receipt.`,
          ckb: `داواکارییەکەت کرایەوە و ئێستا دەتوانی پارەکە بگوازیتەوە.`,
        },
        amount: deposit.amount,
        referenceId: id,
        linkAction: 'deposit',
      });
    }

    const safeUser = targetUser ? ({ ...targetUser, password: '' } as User) : null;
    res.json({ success: true, deposit, user: safeUser });
  });

  // Live Deposit Chat Thread Endpoint
  app.post('/api/deposits/:id/chat', (req, res) => {
    const { id } = req.params;
    const { text, receiptUrl, txHash, sender } = req.body;

    const deposit = depositRequestsStore.find((d) => d.id === id);
    if (!deposit) return res.status(404).json({ error: 'Deposit request not found' });

    const newMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      depositId: id,
      sender: sender || 'user',
      text: text || '',
      receiptUrl,
      txHash,
      timestamp: new Date().toISOString(),
    };

    deposit.chatMessages.push(newMessage);
    res.json({ success: true, deposit, message: newMessage });
  });

  // Reset state
  app.post('/api/reset', (req, res) => {
    usersStore = [...initialUsersList];
    activeUserId = 'user-investor-1';
    projectsStore = [...initialProjects];
    adminSettingsStore = { ...initialAdminSettings };
    investmentsStore = [...initialInvestments];
    depositRequestsStore = [...initialDepositRequests];
    kycStore = { ...initialKYC };
    withdrawalsStore = [];
    supportTicketsStore = [...initialSupportTicketsList];
    res.json({ success: true });
  });

  // Vite middleware for dev or static server in prod
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
