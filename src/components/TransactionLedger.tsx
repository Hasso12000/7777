import React, { useState } from 'react';
import {
  DepositRequest,
  WithdrawalRequest,
  Investment,
  Language,
} from '../types';
import { translations } from '../i18n/translations';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  XCircle,
  TrendingUp,
  Receipt,
  Search,
  Filter,
  DollarSign,
  Download,
  Calendar,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';

interface LedgerItem {
  id: string;
  type: 'deposit' | 'withdrawal' | 'investment' | 'roi_payout';
  amount: number;
  status: string;
  date: string;
  txHashOrRef: string;
  details: string;
  categoryOrNetwork?: string;
}

interface TransactionLedgerProps {
  currentLang: Language;
  deposits: DepositRequest[];
  withdrawals: WithdrawalRequest[];
  investments: Investment[];
  usdtBalance: number;
}

export const TransactionLedger: React.FC<TransactionLedgerProps> = ({
  currentLang,
  deposits,
  withdrawals,
  investments,
  usdtBalance,
}) => {
  const t = translations[currentLang] || translations.ar;

  const [activeTab, setActiveTab] = useState<'all' | 'deposits' | 'withdrawals' | 'investments'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<LedgerItem | null>(null);

  // Combine deposits, withdrawals, and investments into unified ledger items
  const ledgerItems: LedgerItem[] = [
    // Deposits
    ...deposits.map((d) => ({
      id: d.id,
      type: 'deposit' as const,
      amount: d.amount,
      status: d.status,
      date: d.createdAt,
      txHashOrRef: d.txHash || d.id,
      details: `${t.depositTitle} (${d.network})`,
      categoryOrNetwork: d.network,
    })),
    // Withdrawals
    ...withdrawals.map((w) => ({
      id: w.id,
      type: 'withdrawal' as const,
      amount: w.amount,
      status: w.status,
      date: w.requestedAt,
      txHashOrRef: w.destinationWallet || w.id,
      details: `طلب سحب أرباح / رأس المال (${w.projectTitle})`,
      categoryOrNetwork: w.network,
    })),
    // Investments (Capital Allocations)
    ...investments.map((inv) => ({
      id: inv.id,
      type: 'investment' as const,
      amount: inv.amount,
      status: (inv.status === 'active' ? 'completed' : inv.status) as any,
      date: inv.startDate,
      txHashOrRef: inv.id,
      details: `استثمار في أسطول: ${inv.projectTitle}`,
      categoryOrNetwork: `${inv.monthlyRoiPercent}% شهرياً`,
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Calculations
  const totalApprovedDeposits = deposits
    .filter((d) => d.status === 'approved')
    .reduce((sum, d) => sum + d.amount, 0);

  const totalActiveCapital = investments
    .filter((i) => i.status === 'active')
    .reduce((sum, i) => sum + i.amount, 0);

  const totalApprovedWithdrawals = withdrawals
    .filter((w) => w.status === 'approved')
    .reduce((sum, w) => sum + w.amount, 0);

  // Filtered Items
  const filteredItems = ledgerItems.filter((item) => {
    if (activeTab === 'deposits' && item.type !== 'deposit') return false;
    if (activeTab === 'withdrawals' && item.type !== 'withdrawal') return false;
    if (activeTab === 'investments' && item.type !== 'investment') return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        item.id.toLowerCase().includes(q) ||
        item.details.toLowerCase().includes(q) ||
        item.txHashOrRef.toLowerCase().includes(q) ||
        item.amount.toString().includes(q)
      );
    }
    return true;
  });

  const getStatusBadge = (status: LedgerItem['status']) => {
    switch (status) {
      case 'approved':
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {currentLang === 'ar' ? 'مكتمل / معتمد' : currentLang === 'ckb' ? 'پەسەندکراو' : 'Approved'}
          </span>
        );
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Clock className="w-3.5 h-3.5 animate-pulse" />
            {currentLang === 'ar' ? 'قيد المراجعة' : currentLang === 'ckb' ? 'لە چاوەڕوانیدا' : 'Pending'}
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <XCircle className="w-3.5 h-3.5" />
            {currentLang === 'ar' ? 'مرفوض' : currentLang === 'ckb' ? 'ڕەتکراوە' : 'Rejected'}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
            <ShieldCheck className="w-3.5 h-3.5" />
            {status}
          </span>
        );
    }
  };

  const getTypeIcon = (type: LedgerItem['type']) => {
    switch (type) {
      case 'deposit':
        return (
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
            <ArrowDownLeft className="w-5 h-5" />
          </div>
        );
      case 'withdrawal':
        return (
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center">
            <ArrowUpRight className="w-5 h-5" />
          </div>
        );
      case 'investment':
        return (
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
        );
      default:
        return (
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center">
            <Receipt className="w-5 h-5" />
          </div>
        );
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold mb-3">
              <Receipt className="w-3.5 h-3.5" />
              {currentLang === 'ar' ? 'سجل العمليات المالية والشفافية' : currentLang === 'ckb' ? 'تۆماری دارایی و ڕوونبوونەوە' : 'Client Financial Ledger'}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {currentLang === 'ar' ? 'السجل المالي لكافة الإيداعات والسحوبات' : currentLang === 'ckb' ? 'تۆماری گشتی دارایی و مامەڵەکان' : 'Financial Ledger & Transaction History'}
            </h1>
            <p className="text-slate-400 text-sm mt-1 max-w-2xl">
              {currentLang === 'ar'
                ? 'تتبع كامل وتدقيق شفاف لجميع عمليات الإيداع، استثمار الأسطول، وسحوبات الأرباح مع أرقام المرجعية والحالة.'
                : currentLang === 'ckb'
                ? 'بەدواداچوونی تەواو بۆ هەموو دابەزاندنەکان، وەبەرهێنانەکان و ڕاکێشانەکان بە ڕوونی.'
                : 'Complete transparent audit log of all deposit transfers, fleet capital allocations, and withdrawal payouts.'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                const textData = JSON.stringify(ledgerItems, null, 2);
                const blob = new Blob([textData], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `aseel-financial-ledger-${new Date().toISOString().split('T')[0]}.json`;
                a.click();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition cursor-pointer"
            >
              <Download className="w-4 h-4 text-amber-400" />
              {currentLang === 'ar' ? 'تصدير كشف حساب' : 'Export Statement'}
            </button>
          </div>
        </div>

        {/* Summary Stat Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-800/80">
          <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-800/80">
            <p className="text-xs text-slate-400 mb-1">{t.usdtBalance}</p>
            <p className="text-xl font-bold text-amber-400">${usdtBalance.toLocaleString()} USDT</p>
          </div>
          <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-800/80">
            <p className="text-xs text-slate-400 mb-1">{currentLang === 'ar' ? 'إجمالي الإيداعات المعتمدة' : 'Total Approved Deposits'}</p>
            <p className="text-xl font-bold text-emerald-400">${totalApprovedDeposits.toLocaleString()} USDT</p>
          </div>
          <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-800/80">
            <p className="text-xs text-slate-400 mb-1">{t.totalInvestedVal}</p>
            <p className="text-xl font-bold text-blue-400">${totalActiveCapital.toLocaleString()} USDT</p>
          </div>
          <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-800/80">
            <p className="text-xs text-slate-400 mb-1">{currentLang === 'ar' ? 'إجمالي المسحوبات' : 'Total Withdrawals'}</p>
            <p className="text-xl font-bold text-slate-200">${totalApprovedWithdrawals.toLocaleString()} USDT</p>
          </div>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 md:pb-0">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('all');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'all'
                ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20'
                : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {currentLang === 'ar' ? 'جميع المعاملات' : currentLang === 'ckb' ? 'هەموو مامەڵەکان' : 'All Transactions'} ({ledgerItems.length})
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('deposits');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'deposits'
                ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20'
                : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {currentLang === 'ar' ? 'الإيداعات' : currentLang === 'ckb' ? 'دابەزاندنەکان' : 'Deposits'} ({deposits.length})
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('investments');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'investments'
                ? 'bg-blue-500 text-slate-950 shadow-lg shadow-blue-500/20'
                : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {currentLang === 'ar' ? 'استثمارات الأسطول' : currentLang === 'ckb' ? 'وەبەرهێنانەکان' : 'Fleet Capital'} ({investments.length})
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('withdrawals');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              activeTab === 'withdrawals'
                ? 'bg-rose-500 text-slate-950 shadow-lg shadow-rose-500/20'
                : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {currentLang === 'ar' ? 'السحوبات' : currentLang === 'ckb' ? 'ڕاکێشانەکان' : 'Withdrawals'} ({withdrawals.length})
          </button>
        </div>

        {/* Search */}
        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 rtl:right-3 rtl:left-auto" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={currentLang === 'ar' ? 'بحث برقم المعاملة أو التفاصيل...' : 'Search TXID or title...'}
            className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs rounded-xl pl-9 pr-4 rtl:pr-9 rtl:pl-4 py-2.5 focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        {filteredItems.length === 0 ? (
          <div className="text-center py-16 px-4">
            <Receipt className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-300 font-bold text-base">
              {currentLang === 'ar' ? 'لا توجد معاملات مسجلة' : 'No Financial Ledger Entries Found'}
            </p>
            <p className="text-slate-500 text-xs mt-1">
              {currentLang === 'ar' ? 'قم بإجراء إيداع أو استثمار لعرض السجل المالي.' : 'Initiate a deposit or investment to populate your financial ledger.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right rtl:text-right ltr:text-left text-xs">
              <thead>
                <tr className="bg-slate-950/80 border-b border-slate-800 text-slate-400 uppercase font-semibold">
                  <th className="p-4">{currentLang === 'ar' ? 'نوع المعاملة' : 'Type'}</th>
                  <th className="p-4">{currentLang === 'ar' ? 'التفاصيل والوصف' : 'Details'}</th>
                  <th className="p-4">{currentLang === 'ar' ? 'المبلغ (USDT)' : 'Amount'}</th>
                  <th className="p-4">{currentLang === 'ar' ? 'التاريخ والوقت' : 'Date & Time'}</th>
                  <th className="p-4">{currentLang === 'ar' ? 'المرجع / TXID' : 'Reference / TXID'}</th>
                  <th className="p-4">{currentLang === 'ar' ? 'الحالة' : 'Status'}</th>
                  <th className="p-4 text-center">{currentLang === 'ar' ? 'تفاصيل' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-800/40 transition">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        {getTypeIcon(item.type)}
                        <div>
                          <p className="font-bold text-slate-200 capitalize">
                            {item.type === 'deposit'
                              ? currentLang === 'ar'
                                ? 'إيداع USDT'
                                : 'USDT Deposit'
                              : item.type === 'withdrawal'
                              ? currentLang === 'ar'
                                ? 'سحب أرباح/رأس مال'
                                : 'Withdrawal'
                              : currentLang === 'ar'
                              ? 'تخصيص استثمار'
                              : 'Investment'}
                          </p>
                          <span className="text-[10px] text-slate-500 font-mono">{item.id}</span>
                        </div>
                      </div>
                    </td>

                    <td className="p-4 max-w-xs truncate text-slate-300 font-medium">
                      {item.details}
                      {item.categoryOrNetwork && (
                        <span className="block text-[10px] text-slate-500 mt-0.5">{item.categoryOrNetwork}</span>
                      )}
                    </td>

                    <td className="p-4">
                      <span
                        className={`font-mono font-bold text-sm ${
                          item.type === 'deposit'
                            ? 'text-emerald-400'
                            : item.type === 'withdrawal'
                            ? 'text-rose-400'
                            : 'text-blue-400'
                        }`}
                      >
                        {item.type === 'deposit' ? '+' : item.type === 'withdrawal' ? '-' : ''}${item.amount.toLocaleString()} USDT
                      </span>
                    </td>

                    <td className="p-4 text-slate-400 font-mono text-[11px]">
                      {new Date(item.date).toLocaleDateString()}
                      <span className="block text-[10px] text-slate-500">
                        {new Date(item.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </td>

                    <td className="p-4 font-mono text-[11px] text-slate-400">
                      <div className="max-w-[140px] truncate" title={item.txHashOrRef}>
                        {item.txHashOrRef}
                      </div>
                    </td>

                    <td className="p-4">{getStatusBadge(item.status)}</td>

                    <td className="p-4 text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          setSelectedItem(item);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer"
                      >
                        {currentLang === 'ar' ? 'عرض' : 'Inspect'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inspection Modal for Individual Ledger Entry */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-6 relative animate-fadeIn">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setSelectedItem(null);
              }}
              className="absolute top-4 left-4 rtl:right-4 rtl:left-auto text-slate-400 hover:text-white text-lg font-bold cursor-pointer"
            >
              ✕
            </button>

            <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
              {getTypeIcon(selectedItem.type)}
              <div>
                <h3 className="text-lg font-bold text-white capitalize">{selectedItem.details}</h3>
                <p className="text-xs text-slate-400 font-mono">Reference ID: {selectedItem.id}</p>
              </div>
            </div>

            <div className="space-y-3 bg-slate-950/80 p-4 rounded-2xl border border-slate-800 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">{currentLang === 'ar' ? 'نوع العملية' : 'Type'}</span>
                <span className="text-slate-200 font-bold capitalize">{selectedItem.type}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">{currentLang === 'ar' ? 'المبلغ' : 'Amount'}</span>
                <span className="text-emerald-400 font-mono font-bold">${selectedItem.amount.toLocaleString()} USDT</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">{currentLang === 'ar' ? 'الحالة' : 'Status'}</span>
                <div>{getStatusBadge(selectedItem.status)}</div>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">{currentLang === 'ar' ? 'التاريخ والوقت' : 'Timestamp'}</span>
                <span className="text-slate-200 font-mono">{new Date(selectedItem.date).toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-400">{currentLang === 'ar' ? 'معرف المرجع / TXID' : 'TXID / Ref'}</span>
                <span className="text-amber-400 font-mono text-[11px] truncate max-w-[200px]" title={selectedItem.txHashOrRef}>
                  {selectedItem.txHashOrRef}
                </span>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setSelectedItem(null);
                }}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition cursor-pointer"
              >
                {currentLang === 'ar' ? 'إغلاق النافذة' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
