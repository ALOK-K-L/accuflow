// web/app/dashboard/components/ChurchClient.tsx
"use client";
import { useState, useEffect } from "react";

const INCOME_CATEGORIES = [
  "Monthly Subscription", "Holi Mass", "Sunday Collection", "Auctions", "Vault", 
  "Agricultural Income", "Rent", "Donation- Specific purpose", "Grant - Church, School etc.", 
  "Bank intrest , Savings & FD", "Exclusive Income", "Capital Income. Loan, Land sale", 
  "Bank Withdrawal", "Mision Sunday/ Good Friday, Specific Collection", "Other Income"
];

const EXPENSE_CATEGORIES = [
  "Pastoral Ministry", "Church Feast", "Family Ministry", "BCC", "Youth Ministry", 
  "Laity Ministry", "Social Service Ministry", "Education Ministry", "Fisheries", 
  "Maintenance", "Agricultural Expenses", "Capital Expenses", "Salary & Allowances", 
  "Tax and Fees", "Contribution to Dioces/Forane", "Other Expenses", "Bank Deposit"
];

// Generates an array of Financial Years from 2023 to 2030 dynamically
const DYNAMIC_YEARS = Array.from({ length: 8 }, (_, i) => {
  const start = 2023 + i;
  return `${start}-${(start + 1).toString().slice(-2)}`;
}).reverse();

export function ChurchClient({ groupedLedger, bankStatements, isViewOnly, role, initialTotalIncome, initialTotalExpense, onBulkEntry, onBankStatement, onRequestEdit, onRequestBankEdit }: any) {
  
  // Ledger State
  const [editData, setEditData] = useState<any>(null);
  const isLocked = editData && editData.status !== "DRAFT";

  // Bank Statement State
  const [bankEditData, setBankEditData] = useState<any>(null);
  const isBankLocked = bankEditData && bankEditData.status !== "DRAFT";

  const [historyTab, setHistoryTab] = useState("LEDGER");

  const [filterYear, setFilterYear] = useState("ALL");
  const [filterForane, setFilterForane] = useState("ALL");
  const [filterSource, setFilterSource] = useState("ALL");
  
  // --- NEW: CATEGORY FILTER STATE ---
  const [filterCategory, setFilterCategory] = useState("ALL");

  const [selectedMetricsSource, setSelectedMetricsSource] = useState<string | null>(null);
  const [isZoomed, setIsZoomed] = useState(false);

  const [liveIncTotal, setLiveIncTotal] = useState(0);
  const [liveExpTotal, setLiveExpTotal] = useState(0);

  useEffect(() => {
    if (editData) {
      setLiveIncTotal(editData.totalIncome);
      setLiveExpTotal(editData.totalExpense);
    } else {
      setLiveIncTotal(0);
      setLiveExpTotal(0);
    }
  }, [editData]);

  const handleLedgerChange = (e: React.FormEvent<HTMLFormElement>) => {
    const fd = new FormData(e.currentTarget);
    let iTotal = 0; let eTotal = 0;
    INCOME_CATEGORIES.forEach(cat => { iTotal += Number(fd.get(`inc_${cat}`)) || 0; });
    EXPENSE_CATEGORIES.forEach(cat => { eTotal += Number(fd.get(`exp_${cat}`)) || 0; });
    setLiveIncTotal(iTotal);
    setLiveExpTotal(eTotal);
  };

  const availableForanes = Array.from(new Set(groupedLedger.map((g: any) => g.forane))).filter(Boolean).sort() as string[];
  const availableSources = Array.from(new Set(groupedLedger.filter((g: any) => filterForane === "ALL" || g.forane === filterForane).map((g: any) => g.source))).filter(Boolean).sort() as string[];

  // --- NEW: Category Filtration Logic ---
  const filteredLedger = groupedLedger.filter((g: any) => {
    if (filterYear !== "ALL" && g.financialYear !== filterYear) return false;
    if (filterForane !== "ALL" && g.forane !== filterForane) return false;
    if (filterSource !== "ALL" && g.source !== filterSource) return false;
    if (filterCategory !== "ALL") {
       const hasCategory = g.items.some((i: any) => i.category === filterCategory && Number(i.amount) > 0);
       if (!hasCategory) return false;
    }
    return true;
  });

  const filteredBankStatements = (bankStatements || []).filter((bs: any) => {
    if (filterYear !== "ALL" && bs.financialYear !== filterYear) return false;
    if (filterForane !== "ALL" && bs.forane !== filterForane) return false;
    if (filterSource !== "ALL" && bs.source !== filterSource) return false;
    // Bank statements don't have categories, so if a user is searching for a specific expense, hide the bank statements
    if (filterCategory !== "ALL") return false; 
    return true;
  });

  // Re-calculate totals based on category filter
  let displayIncome = 0;
  let displayExpense = 0;

  if (!isViewOnly && filterCategory === "ALL") {
    displayIncome = initialTotalIncome;
    displayExpense = initialTotalExpense;
  } else {
    filteredLedger.forEach((g: any) => {
      if (filterCategory === "ALL") {
        displayIncome += g.totalIncome;
        displayExpense += g.totalExpense;
      } else {
        g.items.forEach((i: any) => {
          if (i.category === filterCategory) {
            if (i.type === 'INCOME') displayIncome += Number(i.amount);
            if (i.type === 'EXPENSE') displayExpense += Number(i.amount);
          }
        });
      }
    });
  }

  const displayBalance = displayIncome - displayExpense;

  const sourceStats = availableSources.map(src => {
    const srcLedger = filteredLedger.filter((g: any) => g.source === src);
    let inc = 0; let exp = 0;

    srcLedger.forEach((g: any) => {
      if (filterCategory === "ALL") {
        inc += g.totalIncome;
        exp += g.totalExpense;
      } else {
        g.items.forEach((i: any) => {
          if (i.category === filterCategory) {
            if (i.type === 'INCOME') inc += Number(i.amount);
            if (i.type === 'EXPENSE') exp += Number(i.amount);
          }
        });
      }
    });

    const hierarchy = srcLedger[0]?.hierarchy;
    const sourceBankStatements = filteredBankStatements.filter((bs: any) => bs.source === src);
    return { name: src, income: inc, expense: exp, count: srcLedger.length, ledger: srcLedger, hierarchy, bankStatements: sourceBankStatements };
  }).filter(s => s.count > 0 || s.bankStatements.length > 0);

  const activeModalData = selectedMetricsSource ? sourceStats.find(s => s.name === selectedMetricsSource) : null;
  const handleCloseModal = () => { setSelectedMetricsSource(null); setIsZoomed(false); };

  return (
    <>
      <div className="grid gap-6 md:grid-cols-3 mb-8">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
          <p className="text-xs text-zinc-400 uppercase tracking-wider mb-1">Total {filterCategory !== "ALL" && filterCategory}</p>
          <p className="text-3xl font-bold text-emerald-400">₹{displayIncome.toLocaleString('en-IN')}</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
          <p className="text-xs text-zinc-400 uppercase tracking-wider mb-1">Total {filterCategory !== "ALL" && filterCategory}</p>
          <p className="text-3xl font-bold text-rose-400">₹{displayExpense.toLocaleString('en-IN')}</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
          <p className="text-xs text-zinc-400 uppercase tracking-wider mb-1">{filterCategory !== "ALL" ? "Category Difference" : "Net Treasury Balance"}</p>
          <p className={`text-3xl font-bold ${displayBalance >= 0 ? 'text-blue-400' : 'text-amber-500'}`}>₹{displayBalance.toLocaleString('en-IN')}</p>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        
        {/* SCENARIO A: Data Entry Role */}
        {!isViewOnly && (
          <div className="lg:col-span-2 space-y-6">
            
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-6 relative">
              <div className="flex justify-between items-end mb-6 border-b border-zinc-800 pb-4">
                <div>
                  <h3 className="text-lg font-bold text-zinc-100">{editData ? "Viewing Ledger Record" : "Bulk Ledger Entry"}</h3>
                  <p className="text-xs text-zinc-400">{editData ? "Reviewing previously saved data." : "Fill in multiple categories at once."}</p>
                </div>
                {editData && (
                  <button onClick={() => setEditData(null)} className="text-xs bg-zinc-800 text-zinc-300 px-3 py-1.5 rounded hover:bg-zinc-700">Cancel / New Entry</button>
                )}
              </div>

              <form key={editData?.groupId || 'new'} onChange={handleLedgerChange} action={async (formData) => {
                if (editData) formData.append("existingGroupId", editData.groupId);
                await onBulkEntry(formData);
                setEditData(null); 
              }} className="space-y-6">
                
                <div className="grid grid-cols-4 gap-4 bg-zinc-950/50 p-4 rounded-lg border border-zinc-800/60">
                  <div>
                    <label className="block text-[10px] text-zinc-400 mb-1 uppercase">Financial Year</label>
                    <select name="financialYear" disabled={isLocked} defaultValue={editData?.financialYear || "2025-26"} className="w-full bg-zinc-900 border border-zinc-800 text-xs rounded p-2 text-white disabled:opacity-50">
                      {DYNAMIC_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-zinc-400 mb-1 uppercase">Date</label>
                    <input suppressHydrationWarning name="date" type="date" disabled={isLocked} required defaultValue={editData?.date ? new Date(editData.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]} className="w-full bg-zinc-900 border border-zinc-800 text-xs rounded p-2 text-white [color-scheme:dark] disabled:opacity-50" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-zinc-400 mb-1 uppercase">Voucher No.</label>
                    <input name="voucherNumber" type="text" disabled={isLocked} defaultValue={editData?.voucherNumber || ""} placeholder="Optional" className="w-full bg-zinc-900 border border-zinc-800 text-xs rounded p-2 text-white disabled:opacity-50" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-zinc-400 mb-1 uppercase">Mode</label>
                    <select name="transactionMode" disabled={isLocked} defaultValue={editData?.transactionMode || "Cash"} className="w-full bg-zinc-900 border border-zinc-800 text-xs rounded p-2 text-white disabled:opacity-50">
                      <option>Cash</option><option>Bank Transfer</option><option>Cheque</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-8">
                  <div className="flex flex-col bg-emerald-950/10 p-4 rounded-lg border border-emerald-900/30">
                    <h4 className="text-xs font-bold text-emerald-400 border-b border-zinc-800 pb-2 mb-3">INCOME ACCOUNTS</h4>
                    <div className="h-64 overflow-y-auto pr-2 space-y-3 scrollbar-thin scrollbar-thumb-zinc-700 pb-2">
                      {INCOME_CATEGORIES.map(cat => {
                        const savedValue = editData?.items.find((i: any) => i.category === cat && i.type === 'INCOME')?.amount;
                        return (
                          <div key={cat} className="flex flex-col xl:flex-row xl:justify-between xl:items-center gap-1 xl:gap-4">
                            <label className="text-[11px] text-zinc-300 w-full xl:w-1/2 leading-tight">{cat}</label>
                            <input name={`inc_${cat}`} type="number" step="0.01" min="0" disabled={isLocked} defaultValue={savedValue || ""} placeholder="₹0.00" className="w-full xl:w-1/2 bg-zinc-950 border border-zinc-800 text-sm rounded px-2 py-1 text-white focus:border-emerald-500 outline-none disabled:opacity-50" />
                          </div>
                        );
                      })}
                    </div>
                    <div className="mt-auto pt-3 border-t border-emerald-900/40 flex justify-between items-center bg-emerald-900/20 px-3 py-2 rounded">
                      <span className="text-xs font-bold text-emerald-500 uppercase tracking-widest">Total</span>
                      <span className="text-lg font-bold text-emerald-400">₹{liveIncTotal.toLocaleString('en-IN')}</span>
                    </div>
                  </div>

                  <div className="flex flex-col bg-rose-950/10 p-4 rounded-lg border border-rose-900/30">
                    <h4 className="text-xs font-bold text-rose-400 border-b border-zinc-800 pb-2 mb-3">EXPENSE ACCOUNTS</h4>
                    <div className="h-64 overflow-y-auto pr-2 space-y-3 scrollbar-thin scrollbar-thumb-zinc-700 pb-2">
                      {EXPENSE_CATEGORIES.map(cat => {
                        const savedValue = editData?.items.find((i: any) => i.category === cat && i.type === 'EXPENSE')?.amount;
                        return (
                          <div key={cat} className="flex flex-col xl:flex-row xl:justify-between xl:items-center gap-1 xl:gap-4">
                            <label className="text-[11px] text-zinc-300 w-full xl:w-1/2 leading-tight">{cat}</label>
                            <input name={`exp_${cat}`} type="number" step="0.01" min="0" disabled={isLocked} defaultValue={savedValue || ""} placeholder="₹0.00" className="w-full xl:w-1/2 bg-zinc-950 border border-zinc-800 text-sm rounded px-2 py-1 text-white focus:border-rose-500 outline-none disabled:opacity-50" />
                          </div>
                        );
                      })}
                    </div>
                    <div className="mt-auto pt-3 border-t border-rose-900/40 flex justify-between items-center bg-rose-900/20 px-3 py-2 rounded">
                      <span className="text-xs font-bold text-rose-500 uppercase tracking-widest">Total</span>
                      <span className="text-lg font-bold text-rose-400">₹{liveExpTotal.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                </div>

                {!isLocked && (
                  <div className="flex gap-4 pt-4 border-t border-zinc-800">
                    <button type="submit" name="submitAction" value="DRAFT" className="w-1/2 bg-zinc-900 text-zinc-300 border border-zinc-700 font-semibold text-sm rounded py-3 hover:bg-zinc-800 transition-colors">
                      💾 {editData ? "Update Draft" : "Save as Draft (Editable)"}
                    </button>
                    <button type="submit" name="submitAction" value="SUBMITTED" className="w-1/2 bg-zinc-100 text-black font-semibold text-sm rounded py-3 hover:bg-zinc-200 transition-colors">
                      🚀 Final Submit to Ledger
                    </button>
                  </div>
                )}
              </form>

              {isLocked && (
                <div className="pt-6 border-t border-zinc-800 mt-6">
                  <p className="text-xs text-center text-zinc-500 mb-4">This record is securely locked. You must request edit access from the Master Admin to make changes.</p>
                  {editData.status === "SUBMITTED" && (
                    <form action={async (formData) => { formData.append('groupId', editData.groupId); await onRequestEdit(formData); setEditData(null); }} className="flex gap-2">
                      <input name="reason" required placeholder="State reason for edit request..." className="flex-1 bg-zinc-950 border border-zinc-800 text-xs rounded px-3 py-2 text-white outline-none focus:border-amber-500" />
                      <button type="submit" className="bg-amber-950/50 text-amber-500 border border-amber-900/50 px-4 py-2 text-xs rounded hover:bg-amber-900/50 font-bold">Request Edit Access</button>
                    </form>
                  )}
                  {editData.status === "EDIT_REQUESTED" && (
                    <div className="bg-amber-950/30 border border-amber-900/40 text-amber-400 text-center py-3 rounded text-sm font-semibold animate-pulse">
                      ⏳ Unlock Request Pending Admin Approval
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* BANK STATEMENT ENTRY */}
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-6">
              <div className="flex justify-between items-end mb-6 border-b border-zinc-800 pb-4">
                <div>
                  <h3 className="text-lg font-bold text-zinc-100">{bankEditData ? "Viewing Bank Statement" : "Bank Statement Entry"}</h3>
                  <p className="text-[11px] text-zinc-400">Manually record exactly what is on your official Bank & FD statements.</p>
                </div>
                {bankEditData && (
                  <button onClick={() => setBankEditData(null)} className="text-xs bg-zinc-800 text-zinc-300 px-3 py-1.5 rounded hover:bg-zinc-700">Cancel / New Entry</button>
                )}
              </div>
              
              <form key={bankEditData?.id || 'new_bank'} action={async (formData) => {
                if (bankEditData) formData.append("existingBankId", bankEditData.id);
                await onBankStatement(formData);
                setBankEditData(null);
              }} className="space-y-6">
                
                <div className="grid grid-cols-2 gap-4 border-b border-zinc-800 pb-4">
                  <div>
                    <label className="block text-[10px] text-zinc-400 mb-1 uppercase">Financial Year</label>
                    <select name="financialYear" disabled={isBankLocked} defaultValue={bankEditData?.financialYear || "2025-26"} className="w-full bg-zinc-950 border border-zinc-800 text-xs rounded p-2 text-white outline-none disabled:opacity-50">
                      {DYNAMIC_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-zinc-400 mb-1 uppercase">Statement Date</label>
                    <input suppressHydrationWarning name="date" type="date" disabled={isBankLocked} required defaultValue={bankEditData?.date ? new Date(bankEditData.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]} className="w-full bg-zinc-950 border border-zinc-800 text-xs rounded p-2 text-white [color-scheme:dark] disabled:opacity-50" />
                  </div>
                </div>

                <div className="bg-blue-950/10 p-4 border border-blue-900/30 rounded-lg">
                  <h4 className="text-xs font-bold text-blue-400 uppercase tracking-widest mb-3">1. Savings Account</h4>
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <input name="savingsBankName" type="text" disabled={isBankLocked} defaultValue={bankEditData?.savingsBankName || ""} placeholder="Bank Name (e.g. SIB)" className="w-full bg-zinc-950 border border-zinc-800 text-xs rounded p-2 text-white disabled:opacity-50" />
                    <input name="savingsAccountNo" type="text" disabled={isBankLocked} defaultValue={bankEditData?.savingsAccountNo || ""} placeholder="Account No. (Last 4)" className="w-full bg-zinc-950 border border-zinc-800 text-xs rounded p-2 text-white disabled:opacity-50" />
                  </div>
                  <div className="grid grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[9px] text-zinc-400 font-bold mb-1 uppercase">1) Balance</label>
                      <input name="savingsBalance" type="number" step="0.01" disabled={isBankLocked} defaultValue={bankEditData?.savingsBalance || ""} placeholder="₹0.00" className="w-full bg-zinc-950 border border-zinc-800 text-xs rounded p-2 text-white focus:border-blue-500 outline-none disabled:opacity-50" />
                    </div>
                    <div>
                      <label className="block text-[9px] text-emerald-500/70 font-bold mb-1 uppercase">2) Deposit</label>
                      <input name="savingsDeposit" type="number" step="0.01" disabled={isBankLocked} defaultValue={bankEditData?.savingsDeposit || ""} placeholder="₹0.00" className="w-full bg-zinc-950 border border-zinc-800 text-xs rounded p-2 text-white focus:border-blue-500 outline-none disabled:opacity-50" />
                    </div>
                    <div>
                      <label className="block text-[9px] text-rose-500/70 font-bold mb-1 uppercase">3) Withdrawal</label>
                      <input name="savingsWithdrawal" type="number" step="0.01" disabled={isBankLocked} defaultValue={bankEditData?.savingsWithdrawal || ""} placeholder="₹0.00" className="w-full bg-zinc-950 border border-zinc-800 text-xs rounded p-2 text-white focus:border-blue-500 outline-none disabled:opacity-50" />
                    </div>
                    <div>
                      <label className="block text-[9px] text-blue-400 font-bold mb-1 uppercase">4) Total</label>
                      <input name="savingsTotal" type="number" step="0.01" disabled={isBankLocked} defaultValue={bankEditData?.savingsTotal || ""} placeholder="₹0.00" className="w-full bg-zinc-950 border border-zinc-800 text-xs rounded p-2 text-white focus:border-blue-500 outline-none disabled:opacity-50" />
                    </div>
                  </div>
                </div>

                <div className="bg-purple-950/10 p-4 border border-purple-900/30 rounded-lg">
                  <h4 className="text-xs font-bold text-purple-400 uppercase tracking-widest mb-3">2. Fixed Deposit (FD)</h4>
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <input name="fdBankName" type="text" disabled={isBankLocked} defaultValue={bankEditData?.fdBankName || ""} placeholder="Bank Name (e.g. SIB)" className="w-full bg-zinc-950 border border-zinc-800 text-xs rounded p-2 text-white disabled:opacity-50" />
                    <input name="fdAccountNo" type="text" disabled={isBankLocked} defaultValue={bankEditData?.fdAccountNo || ""} placeholder="Account/FD No." className="w-full bg-zinc-950 border border-zinc-800 text-xs rounded p-2 text-white disabled:opacity-50" />
                  </div>
                  <div className="grid grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[9px] text-zinc-400 font-bold mb-1 uppercase">1) Balance</label>
                      <input name="fdBalance" type="number" step="0.01" disabled={isBankLocked} defaultValue={bankEditData?.fdBalance || ""} placeholder="₹0.00" className="w-full bg-zinc-950 border border-zinc-800 text-xs rounded p-2 text-white focus:border-purple-500 outline-none disabled:opacity-50" />
                    </div>
                    <div>
                      <label className="block text-[9px] text-emerald-500/70 font-bold mb-1 uppercase">2) Deposit</label>
                      <input name="fdDeposit" type="number" step="0.01" disabled={isBankLocked} defaultValue={bankEditData?.fdDeposit || ""} placeholder="₹0.00" className="w-full bg-zinc-950 border border-zinc-800 text-xs rounded p-2 text-white focus:border-purple-500 outline-none disabled:opacity-50" />
                    </div>
                    <div>
                      <label className="block text-[9px] text-rose-500/70 font-bold mb-1 uppercase">3) Withdrawal</label>
                      <input name="fdWithdrawal" type="number" step="0.01" disabled={isBankLocked} defaultValue={bankEditData?.fdWithdrawal || ""} placeholder="₹0.00" className="w-full bg-zinc-950 border border-zinc-800 text-xs rounded p-2 text-white focus:border-purple-500 outline-none disabled:opacity-50" />
                    </div>
                    <div>
                      <label className="block text-[9px] text-purple-400 font-bold mb-1 uppercase">4) Total</label>
                      <input name="fdTotal" type="number" step="0.01" disabled={isBankLocked} defaultValue={bankEditData?.fdTotal || ""} placeholder="₹0.00" className="w-full bg-zinc-950 border border-zinc-800 text-xs rounded p-2 text-white focus:border-purple-500 outline-none disabled:opacity-50" />
                    </div>
                  </div>
                </div>

                {!isBankLocked && (
                  <div className="flex gap-4 pt-2">
                    <button type="submit" name="submitAction" value="DRAFT" className="w-1/2 bg-zinc-900 text-zinc-300 border border-zinc-700 font-semibold text-sm rounded py-2 hover:bg-zinc-800 transition-colors">
                      💾 {bankEditData ? "Update Draft" : "Save Draft"}
                    </button>
                    <button type="submit" name="submitAction" value="SUBMITTED" className="w-1/2 bg-blue-600 text-white font-semibold text-sm rounded py-2 hover:bg-blue-500 transition-colors">
                      🏦 Submit Statements
                    </button>
                  </div>
                )}
              </form>

              {/* REQUEST EDIT FOR BANK STATEMENT */}
              {isBankLocked && (
                <div className="pt-6 border-t border-zinc-800 mt-6">
                  <p className="text-xs text-center text-zinc-500 mb-4">This bank statement is securely locked. You must request edit access from the Master Admin.</p>
                  {bankEditData.status === "SUBMITTED" && (
                    <form action={async (formData) => { formData.append('id', bankEditData.id); await onRequestBankEdit(formData); setBankEditData(null); }} className="flex gap-2">
                      <input name="reason" required placeholder="State reason for edit request..." className="flex-1 bg-zinc-950 border border-zinc-800 text-xs rounded px-3 py-2 text-white outline-none focus:border-amber-500" />
                      <button type="submit" className="bg-amber-950/50 text-amber-500 border border-amber-900/50 px-4 py-2 text-xs rounded hover:bg-amber-900/50 font-bold">Request Edit Access</button>
                    </form>
                  )}
                  {bankEditData.status === "EDIT_REQUESTED" && (
                    <div className="bg-amber-950/30 border border-amber-900/40 text-amber-400 text-center py-3 rounded text-sm font-semibold animate-pulse">
                      ⏳ Unlock Request Pending Admin Approval
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        )}

        {/* SCENARIO B: View-Only Dashboard */}
        {isViewOnly && (
          <section className="lg:col-span-2 rounded-xl border border-zinc-800 bg-zinc-900/30 p-6 flex flex-col h-[750px]">
            <div>
              <h3 className="text-xl font-bold text-blue-400 mb-1">Regional Analytics Dashboard</h3>
              <p className="text-xs text-zinc-400 mb-6">Filter and analyze compiled ledger data across your jurisdiction.</p>

              {/* --- NEW: CATEGORY FILTERS & SMART YEARS --- */}
              <div className={`grid gap-4 bg-zinc-950/50 p-4 rounded-lg border border-zinc-800/60 mb-6 ${role === 'ARCHDIOCESE_ADMIN' ? 'grid-cols-4' : 'grid-cols-3'}`}>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 mb-1 uppercase tracking-wider">Financial Year</label>
                  <select value={filterYear} onChange={(e) => setFilterYear(e.target.value)} className="w-full bg-zinc-900 border border-zinc-700 text-xs rounded p-2 text-white outline-none focus:border-blue-500">
                    <option value="ALL">All Years</option>
                    {DYNAMIC_YEARS.map(yr => <option key={yr} value={yr}>{yr}</option>)}
                  </select>
                </div>

                {role === "ARCHDIOCESE_ADMIN" && (
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 mb-1 uppercase tracking-wider">Forane District</label>
                    <select value={filterForane} onChange={(e) => { setFilterForane(e.target.value); setFilterSource("ALL"); }} className="w-full bg-zinc-900 border border-zinc-700 text-xs rounded p-2 text-white outline-none focus:border-blue-500">
                      <option value="ALL">Entire Archdiocese</option>
                      {availableForanes.map(f => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 mb-1 uppercase tracking-wider">Parish / Substation</label>
                  <select value={filterSource} onChange={(e) => setFilterSource(e.target.value)} className="w-full bg-zinc-900 border border-zinc-700 text-xs rounded p-2 text-white outline-none focus:border-blue-500">
                    <option value="ALL">All Network Sources</option>
                    {availableSources.map(src => <option key={src} value={src}>{src}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-amber-500 mb-1 uppercase tracking-wider">Category Filter</label>
                  <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="w-full bg-amber-950/20 border border-amber-900/50 text-xs rounded p-2 text-amber-100 outline-none focus:border-amber-500">
                    <option value="ALL">All Categories</option>
                    <optgroup label="Income Categories">
                      {INCOME_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                    </optgroup>
                    <optgroup label="Expense Categories">
                      {EXPENSE_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                    </optgroup>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto pr-2 space-y-3">
              <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-3 border-b border-zinc-800 pb-2">Network Entities</h4>
              
              {sourceStats.map(stat => (
                <div key={stat.name} className="bg-zinc-950/50 border border-zinc-800 p-4 rounded-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:bg-zinc-900/50 transition-colors">
                  <div>
                    <h5 className="font-bold text-zinc-200">{stat.name}</h5>
                    <p className="text-[10px] text-zinc-500 mt-1">{stat.count} Ledgers • {stat.bankStatements.length} Bank Statements</p>
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="text-right hidden sm:block">
                      <p className="text-[10px] text-emerald-500 font-bold uppercase">In: ₹{stat.income.toLocaleString('en-IN')}</p>
                      <p className="text-[10px] text-rose-500 font-bold uppercase">Ex: ₹{stat.expense.toLocaleString('en-IN')}</p>
                    </div>
                    <button 
                      onClick={() => setSelectedMetricsSource(stat.name)}
                      className="bg-blue-600/10 text-blue-400 border border-blue-600/30 px-4 py-2 text-xs font-bold rounded hover:bg-blue-600/20 transition-colors"
                    >
                      View Metrics →
                    </button>
                  </div>
                </div>
              ))}
              {sourceStats.length === 0 && <div className="text-center py-10 text-zinc-600 text-sm">No data entries match your current filters.</div>}
            </div>
          </section>
        )}

        {/* RIGHT SIDE: Grouped Ledger History / Bank Statements */}
        <section className={`${isViewOnly ? 'lg:col-span-1' : 'lg:col-span-1'} rounded-xl border border-zinc-800 bg-zinc-900/10 p-6 flex flex-col h-[750px]`}>
          
          <div className="flex justify-between items-end mb-4 border-b border-zinc-800 pb-3">
            <h3 className="text-lg font-bold text-zinc-100">Recent Submissions</h3>
          </div>

          {/* TABS TO SEPARATE THE BANK AND LEDGER LISTS */}
          <div className="flex gap-2 mb-4 bg-zinc-950/50 p-1 rounded-lg border border-zinc-800/60">
            <button onClick={() => { setHistoryTab("LEDGER"); setEditData(null); setBankEditData(null); }} className={`flex-1 py-1.5 text-[10px] font-bold uppercase tracking-widest rounded transition-colors ${historyTab === 'LEDGER' ? 'bg-zinc-800 text-emerald-400' : 'text-zinc-500 hover:text-zinc-300'}`}>Ledgers</button>
            <button onClick={() => { setHistoryTab("BANK"); setEditData(null); setBankEditData(null); }} className={`flex-1 py-1.5 text-[10px] font-bold uppercase tracking-widest rounded transition-colors ${historyTab === 'BANK' ? 'bg-zinc-800 text-blue-400' : 'text-zinc-500 hover:text-zinc-300'}`}>Bank Stmts</button>
          </div>
          
          <div className="flex-1 overflow-y-auto pr-2 space-y-3">
            
            {/* 1. SHOW LEDGERS */}
            {historyTab === "LEDGER" && filteredLedger.map((group: any) => (
              <div key={group.groupId} onClick={() => !isViewOnly && setEditData(group)} className={`flex flex-col p-3 rounded-lg border transition-colors ${!isViewOnly && 'cursor-pointer'} ${editData?.groupId === group.groupId ? 'bg-zinc-800 border-zinc-600' : 'bg-zinc-950/50 border-zinc-800/60 hover:bg-zinc-900'}`}>
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <p className="text-[11px] text-zinc-400">Stmt: {new Date(group.date).toLocaleDateString()} • {group.voucherNumber || "No VCH"}</p>
                    <p className="text-[9px] text-zinc-500 mt-0.5">Sub: {new Date(group.createdAt).toLocaleString('en-IN')}</p>
                    {isViewOnly && group.hierarchy && (
                      <div className="flex items-center gap-1.5 flex-wrap mt-1.5 text-[9px] font-bold uppercase tracking-wider">
                        {role === "ARCHDIOCESE_ADMIN" && (<><span className="text-blue-400">{group.hierarchy.foraneName}</span><span className="text-zinc-600">›</span></>)}
                        <span className="text-emerald-500">{group.hierarchy.parishName}</span>
                        {group.hierarchy.type === 'SUBSTATION' && (<><span className="text-zinc-600">›</span><span className="text-purple-400">{group.hierarchy.substationName}</span></>)}
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="mb-1">
                      {group.status === 'DRAFT' && <span className="text-[9px] font-bold bg-zinc-800 text-zinc-300 px-1.5 py-0.5 rounded">📝 DRAFT</span>}
                      {group.status === 'SUBMITTED' && <span className="text-[9px] font-bold bg-emerald-950 text-emerald-400 border border-emerald-900 px-1.5 py-0.5 rounded">✅ SUBMITTED</span>}
                      {group.status === 'EDIT_REQUESTED' && <span className="text-[9px] font-bold bg-amber-950 text-amber-400 border border-amber-900 px-1.5 py-0.5 rounded">⏳ PENDING</span>}
                    </div>
                  </div>
                </div>
                <div className="flex justify-between text-sm font-bold bg-zinc-900/50 p-2 rounded">
                  <span className="text-emerald-400">IN: ₹{group.totalIncome.toLocaleString('en-IN')}</span>
                  <span className="text-rose-400">EX: ₹{group.totalExpense.toLocaleString('en-IN')}</span>
                </div>
              </div>
            ))}

            {/* 2. SHOW BANK STATEMENTS */}
            {historyTab === "BANK" && filteredBankStatements.map((bs: any) => (
              <div key={bs.id} onClick={() => !isViewOnly && setBankEditData(bs)} className={`flex flex-col p-3 rounded-lg border transition-colors ${!isViewOnly && 'cursor-pointer'} ${bankEditData?.id === bs.id ? 'bg-blue-950/20 border-blue-600' : 'bg-zinc-950/50 border-blue-900/30 hover:bg-zinc-900'}`}>
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <p className="text-[11px] font-bold text-blue-400">Bank Statement</p>
                    <p className="text-[10px] text-zinc-400 mt-0.5">Stmt: {new Date(bs.date).toLocaleDateString()}</p>
                    <p className="text-[9px] text-zinc-500 mt-0.5">Sub: {new Date(bs.createdAt).toLocaleString('en-IN')}</p>
                    {bs.hierarchy && isViewOnly && (
                      <div className="flex items-center gap-1.5 flex-wrap mt-1.5 text-[9px] font-bold uppercase tracking-wider">
                        {role === "ARCHDIOCESE_ADMIN" && (<><span className="text-blue-400">{bs.hierarchy.foraneName}</span><span className="text-zinc-600">›</span></>)}
                        <span className="text-emerald-500">{bs.hierarchy.parishName}</span>
                        {bs.hierarchy.type === 'SUBSTATION' && (<><span className="text-zinc-600">›</span><span className="text-purple-400">{bs.hierarchy.substationName}</span></>)}
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="mb-1">
                      {bs.status === 'DRAFT' && <span className="text-[9px] font-bold bg-zinc-800 text-zinc-300 px-1.5 py-0.5 rounded">📝 DRAFT</span>}
                      {bs.status === 'SUBMITTED' && <span className="text-[9px] font-bold bg-emerald-950 text-emerald-400 border border-emerald-900 px-1.5 py-0.5 rounded">✅ SUBMITTED</span>}
                      {bs.status === 'EDIT_REQUESTED' && <span className="text-[9px] font-bold bg-amber-950 text-amber-400 border border-amber-900 px-1.5 py-0.5 rounded">⏳ PENDING</span>}
                    </div>
                  </div>
                </div>
                <div className="flex justify-between text-[11px] font-bold bg-zinc-900/50 p-2 rounded">
                  <span className="text-blue-400">SAV: ₹{Number(bs.savingsTotal || 0).toLocaleString('en-IN')}</span>
                  <span className="text-purple-400">FD: ₹{Number(bs.fdTotal || 0).toLocaleString('en-IN')}</span>
                </div>
              </div>
            ))}

            {historyTab === "LEDGER" && filteredLedger.length === 0 && <div className="text-center py-10 text-zinc-600 text-sm">No ledger submissions found.</div>}
            {historyTab === "BANK" && filteredBankStatements.length === 0 && <div className="text-center py-10 text-zinc-600 text-sm">No bank statements found.</div>}
          </div>
        </section>
      </div>

      {/* -------------------------------------------------------------------------------- */}
      {/* THE SLIDE-OVER METRICS MODAL WITH DUAL BANK STATEMENTS                           */}
      {/* -------------------------------------------------------------------------------- */}
      {activeModalData && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
          <div className={`w-full ${isZoomed ? 'max-w-4xl' : 'max-w-3xl'} bg-zinc-950 border-l border-zinc-800 h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300 transition-all`}>
            
            <div className="flex justify-between items-start p-6 border-b border-zinc-800 bg-zinc-900/50">
              <div>
                <div className={`flex items-center gap-2 font-bold text-zinc-500 uppercase tracking-widest mb-3 flex-wrap ${isZoomed ? 'text-xs' : 'text-[10px]'}`}>
                  <span className="text-blue-500">{activeModalData.hierarchy?.foraneName}</span>
                  <span className="text-zinc-600">➔</span>
                  <span className={activeModalData.hierarchy?.type === 'PARISH' ? 'text-emerald-500' : 'text-emerald-500/60'}>
                    {activeModalData.hierarchy?.parishName}
                  </span>
                  {activeModalData.hierarchy?.type === 'SUBSTATION' && (
                    <>
                      <span className="text-zinc-600">➔</span>
                      <span className="text-purple-400">{activeModalData.hierarchy.substationName}</span>
                    </>
                  )}
                </div>
                <h2 className={`font-bold text-white transition-all ${isZoomed ? 'text-4xl' : 'text-2xl'}`}>{activeModalData.name}</h2>
                <p className={`text-zinc-400 mt-2 transition-all ${isZoomed ? 'text-sm' : 'text-xs'}`}>
                  {activeModalData.hierarchy?.type === 'SUBSTATION' ? 'Substation / Chapel Account' : 'Main Parish Account'}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={() => setIsZoomed(!isZoomed)} className={`flex items-center gap-2 border px-4 py-2 rounded font-bold transition-colors ${isZoomed ? 'bg-cyan-900/30 text-cyan-400 border-cyan-800 hover:bg-cyan-900/50' : 'bg-zinc-800 text-zinc-300 border-zinc-700 hover:bg-zinc-700'}`}>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7"></path></svg>
                  {isZoomed ? "Normal Text" : "Enlarge Text"}
                </button>
                <button onClick={handleCloseModal} className="text-zinc-400 hover:text-white bg-zinc-800 hover:bg-rose-900/80 rounded-lg w-10 h-10 flex items-center justify-center transition-colors text-lg">✕</button>
              </div>
            </div>

            <div className={`flex-1 overflow-y-auto transition-all ${isZoomed ? 'p-10' : 'p-6'}`}>
              
              <div className="grid grid-cols-2 gap-4 mb-8">
                <div className={`bg-emerald-950/20 border border-emerald-900/40 rounded-lg ${isZoomed ? 'p-6' : 'p-4'}`}>
                  <p className={`text-emerald-500 uppercase font-bold tracking-wider mb-2 ${isZoomed ? 'text-xs' : 'text-[10px]'}`}>Total Income {filterCategory !== "ALL" && `(${filterCategory})`}</p>
                  <p className={`font-bold text-emerald-400 ${isZoomed ? 'text-4xl' : 'text-2xl'}`}>₹{activeModalData.income.toLocaleString('en-IN')}</p>
                </div>
                <div className={`bg-rose-950/20 border border-rose-900/40 rounded-lg ${isZoomed ? 'p-6' : 'p-4'}`}>
                  <p className={`text-rose-500 uppercase font-bold tracking-wider mb-2 ${isZoomed ? 'text-xs' : 'text-[10px]'}`}>Total Expense {filterCategory !== "ALL" && `(${filterCategory})`}</p>
                  <p className={`font-bold text-rose-400 ${isZoomed ? 'text-4xl' : 'text-2xl'}`}>₹{activeModalData.expense.toLocaleString('en-IN')}</p>
                </div>
              </div>

              {activeModalData.bankStatements && activeModalData.bankStatements.length > 0 && filterCategory === "ALL" && (
                <>
                  <h4 className={`font-bold text-zinc-500 uppercase tracking-widest mb-4 border-b border-zinc-800 pb-2 mt-8 ${isZoomed ? 'text-sm' : 'text-xs'}`}>Audited Bank Statements</h4>
                  <div className="space-y-6 mb-10">
                    {activeModalData.bankStatements.map((bs: any) => (
                      <div key={bs.id} className={`grid grid-cols-1 xl:grid-cols-2 gap-4 bg-zinc-900/20 border border-zinc-800 rounded-lg ${isZoomed ? 'p-6' : 'p-4'}`}>
                        
                        <div className="bg-blue-950/10 border border-blue-900/30 p-4 rounded-lg">
                          <div className="flex justify-between items-start border-b border-blue-900/30 pb-3 mb-3">
                            <div>
                              <p className={`font-bold text-blue-400 ${isZoomed ? 'text-sm' : 'text-xs'}`}>Savings Account</p>
                              <p className={`text-blue-500/70 mt-1 ${isZoomed ? 'text-xs' : 'text-[10px]'}`}>{bs.savingsBankName || 'N/A'} • Acct: {bs.savingsAccountNo || 'N/A'}</p>
                            </div>
                            <div className="text-right">
                              <p className={`text-zinc-500 uppercase tracking-wider ${isZoomed ? 'text-[10px]' : 'text-[9px]'}`}>Total Balance</p>
                              <p className={`font-bold text-blue-300 mt-1 ${isZoomed ? 'text-lg' : 'text-base'}`}>₹{Number(bs.savingsTotal || 0).toLocaleString('en-IN')}</p>
                            </div>
                          </div>
                          <div className={`grid grid-cols-2 gap-3 ${isZoomed ? 'text-xs' : 'text-[10px]'}`}>
                            <div><p className="text-zinc-500 mb-1">Balance</p><p className="font-medium text-zinc-300">₹{Number(bs.savingsBalance || 0).toLocaleString('en-IN')}</p></div>
                            <div><p className="text-emerald-500/70 mb-1">Deposits</p><p className="font-medium text-emerald-400">₹{Number(bs.savingsDeposit || 0).toLocaleString('en-IN')}</p></div>
                            <div><p className="text-rose-500/70 mb-1">Withdrawals</p><p className="font-medium text-rose-400">₹{Number(bs.savingsWithdrawal || 0).toLocaleString('en-IN')}</p></div>
                          </div>
                        </div>

                        <div className="bg-purple-950/10 border border-purple-900/30 p-4 rounded-lg">
                          <div className="flex justify-between items-start border-b border-purple-900/30 pb-3 mb-3">
                            <div>
                              <p className={`font-bold text-purple-400 ${isZoomed ? 'text-sm' : 'text-xs'}`}>Fixed Deposit</p>
                              <p className={`text-purple-500/70 mt-1 ${isZoomed ? 'text-xs' : 'text-[10px]'}`}>{bs.fdBankName || 'N/A'} • Acct: {bs.fdAccountNo || 'N/A'}</p>
                            </div>
                            <div className="text-right">
                              <p className={`text-zinc-500 uppercase tracking-wider ${isZoomed ? 'text-[10px]' : 'text-[9px]'}`}>Total Balance</p>
                              <p className={`font-bold text-purple-300 mt-1 ${isZoomed ? 'text-lg' : 'text-base'}`}>₹{Number(bs.fdTotal || 0).toLocaleString('en-IN')}</p>
                            </div>
                          </div>
                          <div className={`grid grid-cols-2 gap-3 ${isZoomed ? 'text-xs' : 'text-[10px]'}`}>
                            <div><p className="text-zinc-500 mb-1">Balance</p><p className="font-medium text-zinc-300">₹{Number(bs.fdBalance || 0).toLocaleString('en-IN')}</p></div>
                            <div><p className="text-emerald-500/70 mb-1">Deposits</p><p className="font-medium text-emerald-400">₹{Number(bs.fdDeposit || 0).toLocaleString('en-IN')}</p></div>
                            <div><p className="text-rose-500/70 mb-1">Withdrawals</p><p className="font-medium text-rose-400">₹{Number(bs.fdWithdrawal || 0).toLocaleString('en-IN')}</p></div>
                          </div>
                        </div>

                      </div>
                    ))}
                  </div>
                </>
              )}

              <h4 className={`font-bold text-zinc-500 uppercase tracking-widest mb-4 border-b border-zinc-800 pb-2 ${isZoomed ? 'text-sm' : 'text-xs'}`}>Voucher History</h4>
              <div className="space-y-4">
                {activeModalData.ledger.map((group: any) => (
                  <div key={group.groupId} className={`bg-zinc-900/40 border border-zinc-800 rounded-lg ${isZoomed ? 'p-6' : 'p-4'}`}>
                    <div className="flex justify-between items-center border-b border-zinc-800/50 pb-3 mb-4">
                      <div>
                        <p className={`font-medium text-zinc-200 ${isZoomed ? 'text-base' : 'text-xs'}`}>{new Date(group.date).toLocaleDateString()}</p>
                        <p className={`text-zinc-500 mt-1 ${isZoomed ? 'text-xs' : 'text-[10px]'}`}>Voucher: {group.voucherNumber || "N/A"}</p>
                      </div>
                      <div className="text-right">
                        <p className={`font-bold text-emerald-400 ${isZoomed ? 'text-sm' : 'text-xs'}`}>IN: ₹{group.totalIncome.toLocaleString('en-IN')}</p>
                        <p className={`font-bold text-rose-400 mt-1 ${isZoomed ? 'text-sm' : 'text-xs'}`}>EX: ₹{group.totalExpense.toLocaleString('en-IN')}</p>
                      </div>
                    </div>
                    <div className={`grid grid-cols-2 gap-6 ${isZoomed ? 'text-xs' : 'text-[10px]'}`}>
                      <div className="space-y-1.5">
                        {group.items.filter((i:any)=>i.type==='INCOME').map((i:any) => (
                          <div key={i.id} className="flex justify-between text-zinc-400"><span className="truncate pr-2">{i.category}</span><span className="text-zinc-200 font-medium">₹{Number(i.amount).toLocaleString('en-IN')}</span></div>
                        ))}
                      </div>
                      <div className="space-y-1.5">
                        {group.items.filter((i:any)=>i.type==='EXPENSE').map((i:any) => (
                          <div key={i.id} className="flex justify-between text-zinc-400"><span className="truncate pr-2">{i.category}</span><span className="text-zinc-200 font-medium">₹{Number(i.amount).toLocaleString('en-IN')}</span></div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

            </div>
          </div>
        </div>
      )}
    </>
  );
}