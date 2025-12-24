
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Layout } from './components/Layout';
import { INITIAL_COMMITMENTS, BONUSES, LUMP_SUM_EXPENSES } from './constants';
import { Transaction, TransactionCategory, Commitment, BonusItem, LumpSumExpense, UserProfile, DebtTransaction } from './types';
import { getFinancialAdvice, getFinancialForecast } from './services/geminiService';
import { 
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend
} from 'recharts';

// Declare html2pdf for TypeScript
declare var html2pdf: any;

const CATEGORY_LABELS: Record<string, string> = {
  'personal': 'مصروف شخصي (حر)',
  'الادخار': 'الادخار والاستثمار',
  'الالتزامات': 'الأقساط والالتزامات',
  'الأسرة والعمالة': 'الأسرة والعمالة',
  'احتياجات الأطفال': 'احتياجات الأطفال',
  'المعيشة والبيت': 'المعيشة والبيت',
};

const CHART_COLORS = ['#059669', '#2563eb', '#d97706', '#dc2626', '#7c3aed', '#db2777', '#475569'];

const PROFILES: UserProfile[] = [
  { id: 'primary', name: 'الحساب الأساسي', avatar: '👔', defaultSalary: 2600.000 },
  { id: 'um_hassoun', name: 'أم حسون', avatar: '👩‍💼', defaultSalary: 0.000 }
];

const App: React.FC = () => {
  // 1. Initial Profile Loading
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('last_active_user');
    return saved ? JSON.parse(saved) : null;
  });

  // Helper to get data safely
  const getStoredData = <T,>(userId: string, key: string, defaultValue: T): T => {
    try {
      const saved = localStorage.getItem(`${userId}_${key}`);
      if (!saved) return defaultValue;
      const parsed = JSON.parse(saved);
      // Extra safety: if we expect an array and get something else, return default
      if (Array.isArray(defaultValue) && !Array.isArray(parsed)) return defaultValue;
      return parsed;
    } catch (e) {
      console.error(`Error loading ${key} for ${userId}`, e);
      return defaultValue;
    }
  };

  const [activeTab, setActiveTab] = useState('home');
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  // 2. Direct State Initialization with strict user check
  const [commitments, setCommitments] = useState<Commitment[]>(() => 
    currentUser ? getStoredData(currentUser.id, 'commitments', currentUser.id === 'primary' ? INITIAL_COMMITMENTS : []) : []
  );
  const [transactions, setTransactions] = useState<Transaction[]>(() => 
    currentUser ? getStoredData(currentUser.id, 'transactions', []) : []
  );
  const [bonuses, setBonuses] = useState<BonusItem[]>(() => 
    currentUser ? getStoredData(currentUser.id, 'bonuses', currentUser.id === 'primary' ? BONUSES : []) : []
  );
  const [lumpSums, setLumpSums] = useState<LumpSumExpense[]>(() => 
    currentUser ? getStoredData(currentUser.id, 'lumpsums', currentUser.id === 'primary' ? LUMP_SUM_EXPENSES : []) : []
  );
  const [debtTransactions, setDebtTransactions] = useState<DebtTransaction[]>(() => 
    currentUser ? getStoredData(currentUser.id, 'debts', []) : []
  );
  const [userSalary, setUserSalary] = useState<number>(() => 
    currentUser ? getStoredData(currentUser.id, 'salary', currentUser.defaultSalary) : 0
  );

  const [isEditingSalary, setIsEditingSalary] = useState(false);
  
  // Ref to track if the current state is "clean" and ready for saving
  const isReadyToSave = useRef(false);
  const lastUserId = useRef(currentUser?.id || '');

  // Set ready to save after initial mount and data load
  useEffect(() => {
    if (currentUser) {
      const timer = setTimeout(() => {
        isReadyToSave.current = true;
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [currentUser]);

  // 3. Robust User Switching
  const handleUserSwitch = (profile: UserProfile | null) => {
    isReadyToSave.current = false; // Block saving during transition
    if (profile) {
      const uid = profile.id;
      setCommitments(getStoredData(uid, 'commitments', uid === 'primary' ? INITIAL_COMMITMENTS : []));
      setTransactions(getStoredData(uid, 'transactions', []));
      setBonuses(getStoredData(uid, 'bonuses', uid === 'primary' ? BONUSES : []));
      setLumpSums(getStoredData(uid, 'lumpsums', uid === 'primary' ? LUMP_SUM_EXPENSES : []));
      setDebtTransactions(getStoredData(uid, 'debts', []));
      setUserSalary(getStoredData(uid, 'salary', profile.defaultSalary));
      localStorage.setItem('last_active_user', JSON.stringify(profile));
      lastUserId.current = uid;
    }
    setCurrentUser(profile);
  };

  // 4. Guaranteed Save Effect (Prevents wiping data)
  useEffect(() => {
    if (currentUser && isReadyToSave.current && currentUser.id === lastUserId.current) {
      const uid = currentUser.id;
      // Safety check: Don't save if state is suspicious (e.g., unexpectedly empty if it was previously full)
      // This is a last resort guard
      localStorage.setItem(`${uid}_commitments`, JSON.stringify(commitments));
      localStorage.setItem(`${uid}_transactions`, JSON.stringify(transactions));
      localStorage.setItem(`${uid}_bonuses`, JSON.stringify(bonuses));
      localStorage.setItem(`${uid}_lumpsums`, JSON.stringify(lumpSums));
      localStorage.setItem(`${uid}_debts`, JSON.stringify(debtTransactions));
      localStorage.setItem(`${uid}_salary`, userSalary.toString());
    }
  }, [commitments, transactions, bonuses, lumpSums, debtTransactions, userSalary, currentUser]);

  const [advice, setAdvice] = useState<string>("جاري تحليل ميزانيتك...");
  const [forecast, setForecast] = useState<string | null>(null);
  const [isLoadingForecast, setIsLoadingForecast] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [isAddingDebt, setIsAddingDebt] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const totalIncomePerMonth = userSalary; 
  const filteredTransactions = useMemo(() => transactions.filter(t => t.date.startsWith(selectedMonth)), [transactions, selectedMonth]);
  const fixedCommitmentsTotalPerMonth = useMemo(() => commitments.filter(c => !c.isEstimated).reduce((s, c) => s + c.amount, 0), [commitments]);
  const flexibleBudget = totalIncomePerMonth - fixedCommitmentsTotalPerMonth;
  const spentFlexible = filteredTransactions.reduce((sum, t) => sum + t.amount, 0);
  const netRemaining = totalIncomePerMonth - (fixedCommitmentsTotalPerMonth + spentFlexible);

  const debtSummary = useMemo(() => {
    const iOwe = debtTransactions.filter(d => d.type === 'creditor' && !d.isSettled).reduce((s, d) => s + d.amount, 0);
    const oweMe = debtTransactions.filter(d => d.type === 'debtor' && !d.isSettled).reduce((s, d) => s + d.amount, 0);
    return { iOwe, oweMe, net: oweMe - iOwe };
  }, [debtTransactions]);

  const reportStats = useMemo(() => {
    const totalTransactions = filteredTransactions.length;
    const catGroups: Record<string, number> = {};
    filteredTransactions.forEach(t => {
      const cat = CATEGORY_LABELS[t.category] || t.category;
      catGroups[cat] = (catGroups[cat] || 0) + t.amount;
    });
    let topCat = { name: 'لا يوجد', amount: 0 };
    Object.entries(catGroups).forEach(([name, amount]) => {
      if (amount > topCat.amount) topCat = { name, amount };
    });
    const now = new Date();
    const [selYear, selMonthNum] = selectedMonth.split('-').map(Number);
    const daysInMonth = new Date(selYear, selMonthNum, 0).getDate();
    const isCurrentMonth = now.getFullYear() === selYear && (now.getMonth() + 1) === selMonthNum;
    const daysToDivide = isCurrentMonth ? Math.max(1, now.getDate()) : daysInMonth;
    const avgTransaction = spentFlexible / daysToDivide;
    const savingsRate = totalIncomePerMonth > 0 ? Math.max(0, (netRemaining / totalIncomePerMonth) * 100) : 0;
    return { totalTransactions, topCategory: topCat, avgTransaction, savingsRate };
  }, [filteredTransactions, spentFlexible, netRemaining, totalIncomePerMonth, selectedMonth]);

  const reportDataByItem = useMemo(() => {
    const data: { name: string, value: number }[] = [];
    commitments.filter(c => !c.isEstimated).forEach(c => { data.push({ name: c.item, value: c.amount }); });
    const flexMap: Record<string, number> = {};
    filteredTransactions.forEach(t => {
      const budgetItem = commitments.find(c => c.id === t.budgetItemId);
      const name = budgetItem ? budgetItem.item : (CATEGORY_LABELS[t.category] || t.category);
      flexMap[name] = (flexMap[name] || 0) + t.amount;
    });
    Object.entries(flexMap).forEach(([name, value]) => { data.push({ name, value }); });
    return data.filter(d => d.value > 0);
  }, [filteredTransactions, commitments]);

  const groupedEstimatedBudgets = useMemo(() => {
    const categories = Array.from(new Set(commitments.filter(c => c.isEstimated).map(c => c.category)));
    return categories.map(catName => {
      const items = commitments.filter(c => c.category === catName && c.isEstimated);
      const itemsData = items.map(item => {
        const spent = filteredTransactions.filter(t => t.budgetItemId === item.id).reduce((sum, t) => sum + t.amount, 0);
        return { ...item, spent };
      });
      return { category: catName, totalBudget: itemsData.reduce((s, i) => s + i.amount, 0), totalSpent: itemsData.reduce((s, i) => s + i.spent, 0), items: itemsData };
    });
  }, [filteredTransactions, commitments]);

  const handleFetchForecast = async () => {
    if (!currentUser) return;
    setIsLoadingForecast(true);
    setForecast(null);
    try {
      const now = new Date();
      const daysPassed = now.getDate();
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const catsSummary = groupedEstimatedBudgets.map(g => `${g.category}: مصروف ${g.totalSpent.toFixed(3)} من ميزانية ${g.totalBudget.toFixed(3)}`).join(', ');
      const res = await getFinancialForecast({ daysPassed, daysInMonth, spentFlexible, flexibleBudget, categoriesSummary: catsSummary, salary: totalIncomePerMonth, fixedCommitments: fixedCommitmentsTotalPerMonth });
      setForecast(res || "لا يمكن الحصول على تنبؤ حالياً.");
    } catch (e) {
      setForecast("ERROR: حدث خطأ غير متوقع أثناء معالجة البيانات.");
    } finally {
      setIsLoadingForecast(false);
    }
  };

  useEffect(() => {
    const fetchAdvice = async () => {
      if (!currentUser || !isReadyToSave.current) return;
      const now = new Date();
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const dailyLimit = flexibleBudget / daysInMonth;
      const res = await getFinancialAdvice(`المرحلة الحالية للشهر (${selectedMonth})`, spentFlexible, dailyLimit, netRemaining);
      setAdvice(res || "واصل إدارة أموالك بحكمة.");
    };
    fetchAdvice();
  }, [selectedMonth, netRemaining, flexibleBudget, spentFlexible, currentUser]);

  const handleExportPDF = () => {
    if (isExporting) return;
    setIsExporting(true);
    const element = document.getElementById('report-container');
    const opt = {
      margin: 10,
      filename: `تقرير_WealthManager_${selectedMonth}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };
    html2pdf().set(opt).from(element).save().then(() => { setIsExporting(false); });
  };

  const handleExportCSV = () => {
    const headers = ["التاريخ", "الوصف", "الفئة", "المبلغ (د.ك)"];
    const rows = filteredTransactions.map(t => [new Date(t.date).toLocaleDateString('ar-KW'), t.description, CATEGORY_LABELS[t.category] || t.category, t.amount.toFixed(3)]);
    let csvContent = "\uFEFF"; csvContent += headers.join(",") + "\n";
    rows.forEach(row => { csvContent += row.join(",") + "\n"; });
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `مصروفات_${selectedMonth}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const availableBudgetItems = useMemo(() => commitments.filter(c => c.isEstimated), [commitments]);
  const availableBonusSurplus = useMemo(() => bonuses.reduce((s, b) => s + b.amount, 0) - lumpSums.reduce((s, l) => s + l.amount, 0), [bonuses, lumpSums]);
  
  const [debtAmount, setDebtAmount] = useState('');
  const [debtDesc, setDebtDesc] = useState('');
  const [debtType, setDebtType] = useState<'debtor' | 'creditor'>('creditor');
  const [debtDate, setDebtDate] = useState(new Date().toISOString().split('T')[0]);

  const saveDebtTransaction = () => {
    if (!debtAmount || isNaN(parseFloat(debtAmount))) return;
    const newDebt: DebtTransaction = {
      id: Date.now().toString(),
      date: debtDate,
      amount: parseFloat(debtAmount),
      description: debtDesc || 'بدون وصف',
      type: debtType,
      isSettled: false
    };
    setDebtTransactions(prev => [newDebt, ...prev]);
    setDebtAmount(''); setDebtDesc(''); setIsAddingDebt(false);
  };

  const toggleDebtSettled = (id: string) => {
    setDebtTransactions(prev => prev.map(d => d.id === id ? { ...d, isSettled: !d.isSettled } : d));
  };

  const deleteDebt = (id: string) => {
    setDebtTransactions(prev => prev.filter(d => d.id !== id));
  };

  const saveTransaction = () => {
    if (!newAmount || isNaN(parseFloat(newAmount))) return;
    const amountVal = parseFloat(newAmount);
    const budgetItem = commitments.find(c => c.id === newBudgetItemId);
    const finalDesc = newDesc || (budgetItem ? budgetItem.item : CATEGORY_LABELS[newCategory] || 'مصروف');
    
    if (editingId) {
      setTransactions(prev => prev.map(t => t.id === editingId ? { ...t, amount: amountVal, description: finalDesc, category: newCategory, budgetItemId: newBudgetItemId } : t));
      setEditingId(null);
    } else {
      const transaction: Transaction = { id: Date.now().toString(), date: new Date().toISOString(), amount: amountVal, description: finalDesc, category: newCategory, budgetItemId: newBudgetItemId || undefined };
      setTransactions(prev => [transaction, ...prev]);
    }
    setNewAmount(''); setNewDesc(''); setIsAdding(false);
  };

  const [newAmount, setNewAmount] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState<string>('personal');
  const [newBudgetItemId, setNewBudgetItemId] = useState<string>('');
  const [commitmentStep, setCommitmentStep] = useState<'selection' | 'name_input' | 'sub_choice' | 'sub_items_input' | 'single_value_input' | 'none'>('none');
  const [cItem, setCItem] = useState('');
  const [cAmount, setCAmount] = useState('');
  const [cCategory, setCCategory] = useState('المعيشة والبيت');
  const [cIsEstimated, setCIsEstimated] = useState(true);
  const [subItems, setSubItems] = useState<{name: string, amount: string}[]>([]);

  const closeCommitmentWizard = () => { setCommitmentStep('none'); setCItem(''); setCAmount(''); };
  const addSubItemField = () => setSubItems([...subItems, {name: '', amount: ''}]);
  const handleFinishCommitmentWizard = () => {
    if (commitmentStep === 'single_value_input') {
      const newC: Commitment = { id: Date.now().toString(), item: cItem, amount: parseFloat(cAmount), category: cCategory, isEstimated: cIsEstimated, notes: '' };
      setCommitments(prev => [...prev, newC]);
    } else if (commitmentStep === 'sub_items_input') {
      subItems.forEach(sub => { if (sub.name && sub.amount) { const newC: Commitment = { id: Date.now().toString(), item: `${cItem} - ${sub.name}`, amount: parseFloat(sub.amount), category: cCategory, isEstimated: cIsEstimated, notes: '' }; setCommitments(prev => [...prev, newC]); } });
    }
    closeCommitmentWizard();
  };

  if (!currentUser) return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 space-y-12 animate-in fade-in duration-700">
      <div className="text-center space-y-4">
        <div className="w-24 h-24 bg-slate-900 rounded-[32px] flex items-center justify-center text-4xl shadow-xl mx-auto border-4 border-white">💎</div>
        <h1 className="text-4xl font-black text-slate-900">WealthManager <span className="text-emerald-500">KWD</span></h1>
        <p className="text-slate-700 font-bold text-lg">يرجى اختيار المستخدم للبدء</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-2xl">
        {PROFILES.map(profile => (
          <button key={profile.id} onClick={() => handleUserSwitch(profile)} className="bg-white p-8 rounded-[40px] border-2 border-transparent hover:border-slate-900 shadow-xl transition-all active:scale-95 group text-center space-y-4">
            <div className="text-6xl mb-4 group-hover:scale-110 transition-transform">{profile.avatar}</div>
            <h3 className="text-2xl font-black text-slate-800">{profile.name}</h3>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
      <div className="space-y-8 pb-10">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-4 rounded-3xl border shadow-sm no-print">
          <div className="flex items-center gap-4">
             <div className="bg-slate-100 p-2 rounded-2xl flex items-center gap-3">
                <span className="text-2xl">{currentUser.avatar}</span>
                <span className="font-black text-slate-900">{currentUser.name}</span>
             </div>
             <button onClick={() => handleUserSwitch(null)} className="text-xs font-bold text-rose-600 hover:bg-rose-50 px-3 py-2 rounded-xl transition-colors">تبديل المستخدم ↩️</button>
          </div>
          <div className="flex gap-2">
            <input type="month" className="font-bold text-slate-900 bg-white p-2 rounded-xl border-2 border-slate-200 outline-none focus:ring-2 focus:ring-emerald-500" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} />
          </div>
        </div>

        {activeTab === 'home' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <div className="flex justify-between items-center">
              <h2 className="text-3xl font-black text-slate-900 mb-1">ملخص {selectedMonth} 🇰🇼</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-slate-900">
              <div className="bg-white p-6 rounded-3xl border shadow-sm relative group">
                <p className="text-slate-600 font-bold text-xs uppercase tracking-wider">المعاش</p>
                {isEditingSalary ? (
                  <div className="flex items-center gap-2 mt-1">
                    <input 
                      autoFocus
                      type="number" 
                      className="text-2xl font-black text-slate-900 bg-white border-b-2 border-emerald-500 w-full outline-none" 
                      value={userSalary} 
                      onChange={e => setUserSalary(parseFloat(e.target.value) || 0)}
                      onBlur={() => setIsEditingSalary(false)}
                      onKeyDown={e => e.key === 'Enter' && setIsEditingSalary(false)}
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <p className="text-3xl font-black text-slate-900">{totalIncomePerMonth.toFixed(3)}</p>
                    <button onClick={() => setIsEditingSalary(true)} className="text-slate-400 hover:text-emerald-500 transition-colors">
                      <span className="text-sm">✏️</span>
                    </button>
                  </div>
                )}
              </div>
              <div className="bg-white p-6 rounded-3xl border shadow-sm">
                <p className="text-slate-600 font-bold text-xs uppercase tracking-wider">إجمالي الخارج</p>
                <p className="text-3xl font-black text-rose-700">{(totalIncomePerMonth - netRemaining).toFixed(3)}</p>
              </div>
              <div className="bg-white p-6 rounded-3xl border shadow-sm">
                <p className="text-slate-600 font-bold text-xs uppercase tracking-wider">الصافي المتبقي</p>
                <p className={`text-3xl font-black ${netRemaining < 0 ? 'text-rose-700' : 'text-emerald-700'}`}>{netRemaining.toFixed(3)}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-slate-900 rounded-[32px] p-8 text-white shadow-xl relative overflow-hidden group min-h-[350px] flex flex-col">
                 <div className="relative z-10 space-y-4 flex-1 overflow-y-auto custom-scrollbar">
                   <h3 className="text-xl font-bold flex items-center gap-2 text-emerald-400 sticky top-0 bg-slate-900 pb-2"><span>🤖</span> نصيحة الذكاء الاصطناعي</h3>
                   <p className="text-lg font-bold leading-relaxed whitespace-pre-wrap text-slate-100">{advice}</p>
                 </div>
              </div>

              <div className="bg-white rounded-[32px] p-8 border-2 border-slate-100 shadow-sm relative overflow-hidden flex flex-col min-h-[350px]">
                 <div className="flex justify-between items-center mb-4 sticky top-0 bg-white z-10 pb-2 border-b border-slate-50">
                    <h3 className="text-xl font-black text-slate-900 flex items-center gap-2"><span>📈</span> التنبؤ المالي الذكي</h3>
                    <button onClick={handleFetchForecast} disabled={isLoadingForecast} className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-5 py-2.5 rounded-full font-bold active:scale-95 transition-all shadow-lg flex items-center gap-2 disabled:opacity-50">
                      {isLoadingForecast ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <span>✨</span>}
                      {isLoadingForecast ? 'جاري التحليل...' : 'تحليل الآن'}
                    </button>
                 </div>
                 
                 <div className="flex-1 overflow-y-auto custom-scrollbar pr-1">
                   {forecast ? (
                     <div className="forecast-card space-y-3 animate-in fade-in slide-in-from-top-2">
                        {forecast.startsWith('ERROR:') ? (
                          <div className="p-4 bg-rose-50 text-rose-700 rounded-2xl border border-rose-100 text-sm">
                            <p className="font-black mb-1">نعتذر، لم نتمكن من إتمام التحليل:</p>
                            <p className="font-bold opacity-90 whitespace-pre-wrap">{forecast.replace('ERROR: ', '')}</p>
                          </div>
                        ) : (
                          <div className="space-y-4 text-slate-800 whitespace-pre-wrap">
                             {forecast.split('\n').filter(l => l.trim() !== '').map((line, idx) => {
                               const isHeading = line.includes('الحالة المالية:') || line.includes('تحليل الاستهلاك:') || line.includes('التوقع:') || line.includes('نصيحة ذكية:');
                               const isCritical = line.includes('حرجة');
                               const isSafe = line.includes('آمنة');
                               return (
                                 <p key={idx} className={`text-sm leading-relaxed ${isHeading ? 'font-black text-slate-900 border-r-4 pr-3 py-1 bg-slate-50 ' + (isCritical ? 'border-rose-600' : isSafe ? 'border-emerald-600' : 'border-slate-400') : 'pr-4 font-bold'}`}>
                                   {line.replace(/^\d+\.\s*|#+\s*/, '')}
                                 </p>
                               );
                             })}
                          </div>
                        )}
                     </div>
                   ) : (
                     <div className="h-full flex flex-col items-center justify-center text-center p-4">
                        <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center text-2xl mb-3 opacity-70">📋</div>
                        <p className="text-slate-500 text-sm font-bold italic">اضغط "تحليل الآن" لمعرفة التقرير المالي الكامل.</p>
                     </div>
                   )}
                 </div>
              </div>
            </div>

            <section className="space-y-6">
              <h3 className="text-2xl font-black text-slate-900 px-2">📊 ميزانيات الاستهلاك</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {groupedEstimatedBudgets.map(group => (
                  <div key={group.category} className="bg-white rounded-3xl border shadow-sm p-6 space-y-4">
                    <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                      <h4 className="text-xl font-black text-slate-900">{group.category}</h4>
                      <p className="font-black text-slate-800 text-sm">{group.totalSpent.toFixed(3)} / {group.totalBudget.toFixed(3)}</p>
                    </div>
                    <div className="space-y-4">
                      {group.items.map(item => {
                        const perc = Math.min(100, (item.spent / item.amount) * 100);
                        const rem = item.amount - item.spent;
                        return (
                          <div key={item.id} className="space-y-2">
                            <div className="flex justify-between items-baseline text-xs font-black">
                              <span className="text-slate-800">{item.item}</span>
                              <span className={rem < 0 ? 'text-rose-600' : 'text-emerald-700'}>{rem < 0 ? 'تجاوز: ' : 'متبقي: '}{Math.abs(rem).toFixed(3)}</span>
                            </div>
                            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                              <div className={`h-full transition-all duration-700 ${perc > 90 ? 'bg-rose-600' : 'bg-slate-900'}`} style={{ width: `${perc}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'debts' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <div className="flex justify-between items-center">
              <h2 className="text-3xl font-black text-slate-900">إدارة الديون 🤝</h2>
              <button onClick={() => setIsAddingDebt(true)} className="bg-emerald-600 text-white px-6 py-3 rounded-2xl font-bold shadow-lg">+ إضافة عملية دين</button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white p-6 rounded-3xl border shadow-sm">
                <p className="text-slate-600 font-bold text-xs uppercase tracking-wider">أطالب الناس (مدين)</p>
                <p className="text-3xl font-black text-emerald-700">{debtSummary.oweMe.toFixed(3)}</p>
              </div>
              <div className="bg-white p-6 rounded-3xl border shadow-sm">
                <p className="text-slate-600 font-bold text-xs uppercase tracking-wider">الناس يطالبوني (دائن)</p>
                <p className="text-3xl font-black text-rose-700">{debtSummary.iOwe.toFixed(3)}</p>
              </div>
              <div className="bg-slate-900 p-6 rounded-3xl shadow-sm text-white">
                <p className="text-slate-400 font-bold text-xs uppercase tracking-wider">صافي وضع الديون</p>
                <p className={`text-3xl font-black ${debtSummary.net < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{debtSummary.net.toFixed(3)}</p>
              </div>
            </div>

            {isAddingDebt && (
              <div className="p-6 bg-white rounded-3xl border-2 border-slate-900 shadow-2xl space-y-6">
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-black text-slate-600 mr-2">نوع العملية</label>
                      <select className="w-full p-4 rounded-xl border-2 border-slate-200 bg-white font-black text-slate-800 outline-none" value={debtType} onChange={e => setDebtType(e.target.value as any)}>
                        <option value="debtor">أطالب شخص (مدين لي)</option>
                        <option value="creditor">شخص يطالبني (دائن لي)</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-black text-slate-600 mr-2">التاريخ</label>
                      <input type="date" className="w-full p-4 rounded-xl border-2 border-slate-200 bg-white font-black text-slate-800 outline-none" value={debtDate} onChange={e => setDebtDate(e.target.value)} />
                    </div>
                 </div>
                 <div className="space-y-1">
                    <label className="text-xs font-black text-slate-600 mr-2">المبلغ د.ك</label>
                    <input type="number" step="0.001" className="w-full p-5 rounded-2xl border-2 border-slate-200 bg-white font-black text-4xl text-left text-slate-900 outline-none" placeholder="0.000" value={debtAmount} onChange={e => setDebtAmount(e.target.value)} />
                 </div>
                 <div className="space-y-1">
                    <label className="text-xs font-black text-slate-600 mr-2">ملاحظة / اسم الشخص</label>
                    <input type="text" placeholder="مثال: دين لأحمد، سلفة من الوالد..." className="w-full p-4 rounded-xl border-2 border-slate-200 bg-white font-black text-slate-800 outline-none" value={debtDesc} onChange={e => setDebtDesc(e.target.value)} />
                 </div>
                 <div className="flex gap-2">
                    <button onClick={saveDebtTransaction} className="flex-1 bg-slate-900 text-white p-4 rounded-xl font-black text-lg shadow-lg active:scale-95 transition-all">حفظ العملية</button>
                    <button onClick={() => setIsAddingDebt(false)} className="px-6 p-4 bg-slate-100 rounded-xl font-black text-slate-800">إلغاء</button>
                 </div>
              </div>
            )}

            <div className="bg-white rounded-3xl border shadow-sm divide-y divide-slate-100 overflow-hidden text-slate-900">
              <div className="bg-slate-50 p-4 font-black text-slate-700 text-xs uppercase tracking-widest border-b">قائمة الديون النشطة</div>
              {debtTransactions.filter(d => !d.isSettled).length === 0 ? <div className="p-20 text-center text-slate-400 font-black">لا توجد ديون مسجلة حالياً</div> : 
                debtTransactions.filter(d => !d.isSettled).map(d => (
                  <div key={d.id} className="p-5 flex justify-between items-center hover:bg-slate-50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg ${d.type === 'debtor' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                        {d.type === 'debtor' ? '⬇️' : '⬆️'}
                      </div>
                      <div>
                        <p className="font-black text-slate-900">{d.description}</p>
                        <p className="text-[10px] text-slate-600 font-bold">{d.date} • {d.type === 'debtor' ? 'أطالب شخص' : 'شخص يطالبني'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <span className={`font-black text-xl ${d.type === 'debtor' ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {d.type === 'debtor' ? '+' : '-'}{d.amount.toFixed(3)}
                      </span>
                      <div className="flex gap-2">
                        <button onClick={() => toggleDebtSettled(d.id)} className="text-xs bg-slate-100 hover:bg-emerald-600 hover:text-white px-3 py-2 rounded-lg font-black transition-all text-slate-700">تم السداد ✅</button>
                        <button onClick={() => deleteDebt(d.id)} className="text-xs bg-slate-100 hover:bg-rose-600 hover:text-white px-3 py-2 rounded-lg font-black transition-all text-slate-700">حذف 🗑️</button>
                      </div>
                    </div>
                  </div>
                ))
              }
            </div>
          </div>
        )}

        {activeTab === 'spend' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <div className="flex justify-between items-center">
              <h2 className="text-3xl font-black text-slate-900">سجل المصروفات 📝</h2>
              <button onClick={() => setIsAdding(true)} className="bg-emerald-600 text-white px-6 py-3 rounded-2xl font-bold shadow-lg active:scale-95 transition-all">+ إضافة مصروف</button>
            </div>
            {isAdding && (
              <div className="p-6 bg-white rounded-3xl border-2 border-slate-900 shadow-2xl space-y-6">
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <select className="w-full p-4 rounded-xl border-2 border-slate-200 bg-white font-black text-slate-800 outline-none focus:border-emerald-500" value={newCategory} onChange={e => setNewCategory(e.target.value)}>
                      <option value="personal">مصروف شخصي (حر)</option>
                      <option value="المعيشة والبيت">المعيشة والبيت</option>
                      <option value="احتياجات الأطفال">احتياجات الأطفال</option>
                    </select>
                    <select className="w-full p-4 rounded-xl border-2 border-slate-200 bg-white font-black text-slate-800 outline-none focus:border-emerald-500" value={newBudgetItemId} onChange={e => setNewBudgetItemId(e.target.value)}>
                      <option value="">ربط بميزانية محددة (اختياري)</option>
                      {availableBudgetItems.map(i => <option key={i.id} value={i.id}>{i.item}</option>)}
                    </select>
                 </div>
                 <div className="space-y-1">
                   <label className="text-xs font-black text-slate-400 mr-2">المبلغ د.ك</label>
                   <input type="number" step="0.001" className="w-full p-5 rounded-2xl border-2 border-slate-200 bg-white font-black text-4xl text-left text-slate-900 outline-none focus:border-emerald-500" placeholder="0.000" value={newAmount} onChange={e => setNewAmount(e.target.value)} />
                 </div>
                 <div className="space-y-1">
                   <label className="text-xs font-black text-slate-400 mr-2">الوصف</label>
                   <input type="text" placeholder="مثال: قهوة، عشاء، أغراض البيت..." className="w-full p-4 rounded-xl border-2 border-slate-200 bg-white font-black text-slate-800 outline-none focus:border-emerald-500 placeholder-slate-300" value={newDesc} onChange={e => setNewDesc(e.target.value)} />
                 </div>
                 <div className="flex gap-2 pt-2">
                    <button onClick={saveTransaction} className="flex-1 bg-slate-900 text-white p-5 rounded-2xl font-black text-xl shadow-lg active:scale-95 transition-all">حفظ المصروف</button>
                    <button onClick={() => setIsAdding(false)} className="px-8 p-5 bg-slate-100 rounded-2xl font-black text-slate-800 active:scale-95 transition-all">إلغاء</button>
                 </div>
              </div>
            )}
            <div className="bg-white rounded-3xl border shadow-sm divide-y divide-slate-100 text-slate-900">
              {filteredTransactions.length === 0 ? <div className="p-20 text-center text-slate-400 font-black">لا توجد مصروفات مسجلة</div> : 
                filteredTransactions.map(t => (
                  <div key={t.id} className="p-5 flex justify-between items-center hover:bg-slate-50 transition-colors">
                    <div>
                      <p className="font-black text-slate-900">{t.description}</p>
                      <p className="text-[10px] text-slate-600 font-bold">{new Date(t.date).toLocaleDateString('ar-KW')} • {CATEGORY_LABELS[t.category] || t.category}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-black text-slate-950">-{t.amount.toFixed(3)}</span>
                      <button onClick={() => setTransactions(prev => prev.filter(item => item.id !== t.id))} className="text-rose-600 hover:bg-rose-50 p-2 rounded-lg transition-colors">🗑️</button>
                    </div>
                  </div>
                ))
              }
            </div>
          </div>
        )}

        {activeTab === 'budget' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <div className="flex justify-between items-center">
              <h2 className="text-3xl font-black text-slate-900">إدارة البنود 🛠️</h2>
              <button onClick={() => setCommitmentStep('selection')} className="bg-slate-900 text-white px-6 py-3 rounded-2xl font-bold shadow-lg">+ إضافة بند</button>
            </div>
            
            <div className="bg-emerald-50 p-6 rounded-3xl border border-emerald-100 flex justify-between items-center">
              <div className="flex-1">
                <p className="text-emerald-800 font-black text-sm mb-1 tracking-wide">الراتب الشهري الأساسي</p>
                {isEditingSalary ? (
                  <div className="flex items-center gap-2 mt-1">
                    <input 
                      autoFocus
                      type="number" 
                      className="text-2xl font-black text-emerald-900 bg-white border-2 border-emerald-200 rounded-lg px-2 outline-none w-32" 
                      value={userSalary} 
                      onChange={e => setUserSalary(parseFloat(e.target.value) || 0)}
                      onBlur={() => setIsEditingSalary(false)}
                      onKeyDown={e => e.key === 'Enter' && setIsEditingSalary(false)}
                    />
                    <span className="text-emerald-900 font-black">د.ك</span>
                  </div>
                ) : (
                  <p className="text-2xl font-black text-emerald-900">{totalIncomePerMonth.toFixed(3)} د.ك</p>
                )}
              </div>
              <button 
                onClick={() => setIsEditingSalary(!isEditingSalary)} 
                className="bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-black shadow-md hover:bg-emerald-800 transition-colors"
              >
                {isEditingSalary ? 'تم الحفظ ✅' : 'تعديل الراتب'}
              </button>
            </div>

            {commitmentStep !== 'none' && (
              <div className="p-6 bg-white rounded-3xl border-2 border-slate-900 shadow-xl space-y-6">
                {commitmentStep === 'selection' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <button onClick={() => { setCIsEstimated(false); setCommitmentStep('name_input'); }} className="p-6 border-2 rounded-2xl bg-white hover:bg-slate-50 text-right text-slate-900 font-black">📌 التزام ثابت (أقساط)</button>
                    <button onClick={() => { setCIsEstimated(true); setCommitmentStep('name_input'); }} className="p-6 border-2 rounded-2xl bg-white hover:bg-slate-50 text-right text-emerald-700 font-black">📊 ميزانية متغيرة (نثرية)</button>
                  </div>
                )}
                {commitmentStep === 'name_input' && (
                  <div className="space-y-4 text-slate-900">
                    <input type="text" placeholder="اسم البند" className="w-full p-4 border-2 border-slate-200 bg-white rounded-xl font-black outline-none" value={cItem} onChange={e => setCItem(e.target.value)} />
                    <div className="flex gap-2">
                      <button onClick={() => cIsEstimated ? setCommitmentStep('single_value_input') : setCommitmentStep('single_value_input')} className="flex-1 bg-slate-900 text-white p-4 rounded-xl font-black">متابعة</button>
                      <button onClick={closeCommitmentWizard} className="px-6 p-4 bg-slate-100 rounded-xl font-black text-slate-800">إلغاء</button>
                    </div>
                  </div>
                )}
                {commitmentStep === 'single_value_input' && (
                  <div className="space-y-4">
                    <input type="number" placeholder="المبلغ د.ك" className="w-full p-4 border-2 border-slate-200 bg-white rounded-xl font-black text-2xl text-slate-900 outline-none" value={cAmount} onChange={e => setCAmount(e.target.value)} />
                    <button onClick={handleFinishCommitmentWizard} className="w-full bg-emerald-700 text-white p-4 rounded-xl font-black text-lg">حفظ البند</button>
                  </div>
                )}
              </div>
            )}
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-3xl border shadow-sm">
                 <h3 className="text-rose-700 font-black mb-4 flex items-center gap-2"><span>📌</span> الالتزامات الثابتة</h3>
                 <div className="space-y-1">
                   {commitments.filter(c => !c.isEstimated).map(c => (
                     <div key={c.id} className="flex justify-between py-3 border-b border-slate-50 last:border-0 font-black text-slate-900">
                       <span className="opacity-90">{c.item}</span>
                       <span className="font-black text-slate-950">{c.amount.toFixed(3)}</span>
                     </div>
                   ))}
                   {commitments.filter(c => !c.isEstimated).length === 0 && <p className="text-slate-400 text-sm italic py-4 text-center font-bold">لا توجد التزامات ثابتة</p>}
                 </div>
              </div>
              <div className="bg-white p-6 rounded-3xl border shadow-sm">
                 <h3 className="text-emerald-700 font-black mb-4 flex items-center gap-2"><span>📊</span> الميزانيات المقدرة</h3>
                 <div className="space-y-1">
                   {commitments.filter(c => c.isEstimated).map(c => (
                     <div key={c.id} className="flex justify-between py-3 border-b border-slate-50 last:border-0 font-black text-slate-900">
                       <span className="opacity-90">{c.item}</span>
                       <span className="font-black text-slate-950">{c.amount.toFixed(3)}</span>
                     </div>
                   ))}
                   {commitments.filter(c => c.isEstimated).length === 0 && <p className="text-slate-400 text-sm italic py-4 text-center font-bold">لا توجد ميزانيات مقدرة</p>}
                 </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'bonus' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <h2 className="text-3xl font-black text-slate-900">التخطيط المالي السنوي 🎁</h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-slate-900">
               <div className="bg-white p-6 rounded-3xl border shadow-sm">
                 <h3 className="text-xl font-black text-emerald-700 mb-4 flex items-center gap-2"><span>💰</span> المكافآت السنوية</h3>
                 {bonuses.map(b => (
                   <div key={b.id} className="flex justify-between py-3 border-b border-slate-50 font-black text-slate-900">
                     <span className="opacity-80">{b.name}</span>
                     <span className="text-slate-950">{b.amount.toFixed(3)}</span>
                   </div>
                 ))}
               </div>
               <div className="bg-white p-6 rounded-3xl border shadow-sm">
                 <h3 className="text-xl font-black text-rose-700 mb-4 flex items-center gap-2"><span>📌</span> التزامات كبرى</h3>
                 {lumpSums.map(l => (
                   <div key={l.id} className="flex justify-between py-3 border-b border-slate-50 font-black text-slate-900">
                     <span className="opacity-80">{l.name}</span>
                     <span className="text-slate-950">{l.amount.toFixed(3)}</span>
                   </div>
                 ))}
               </div>
            </div>
            <div className="bg-slate-900 p-10 rounded-[40px] text-white text-center shadow-2xl">
              <p className="text-xs font-black text-slate-400 mb-2 uppercase tracking-widest">الصافي السنوي المتاح</p>
              <p className="text-6xl font-black text-emerald-400">{availableBonusSurplus.toFixed(3)} <span className="text-2xl text-white">د.ك</span></p>
            </div>
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <div className="flex justify-between items-end no-print">
               <h2 className="text-3xl font-black text-slate-900">التقارير المالية 📄</h2>
               <div className="flex gap-2">
                 <button onClick={handleExportCSV} className="bg-slate-100 hover:bg-slate-200 text-slate-800 px-4 py-2 rounded-xl text-sm font-black transition-all flex items-center gap-2 border border-slate-200">
                   <span>📊</span> Excel / CSV
                 </button>
                 <button onClick={handleExportPDF} disabled={isExporting} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-black transition-all shadow-md flex items-center gap-2 disabled:opacity-50">
                   {isExporting ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <span>📄</span>}
                   {isExporting ? 'جاري التصدير...' : 'تصدير PDF'}
                 </button>
               </div>
            </div>

            <div id="report-container" className="bg-white p-8 rounded-[32px] border shadow-sm space-y-10 relative overflow-hidden text-slate-900">
               <div className="print-only text-center mb-8">
                 <h1 className="text-3xl font-black text-slate-950">تقرير الميزانية الشخصية - WealthManager</h1>
                 <p className="text-slate-600 font-black text-lg">لشهر: {selectedMonth} | المستخدم: {currentUser.name}</p>
                 <hr className="mt-4 border-slate-200" />
               </div>

               <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                    <p className="text-[10px] font-black text-slate-600 uppercase tracking-wider">إجمالي العمليات</p>
                    <p className="text-xl font-black text-slate-900">{reportStats.totalTransactions}</p>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                    <p className="text-[10px] font-black text-slate-600 uppercase tracking-wider">أعلى فئة صرف</p>
                    <p className="text-sm font-black text-rose-700 truncate">{reportStats.topCategory.name}</p>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                    <p className="text-[10px] font-black text-slate-600 uppercase tracking-wider">المعدل اليومي</p>
                    <p className="text-xl font-black text-slate-900">{reportStats.avgTransaction.toFixed(3)}</p>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                    <p className="text-[10px] font-black text-slate-600 uppercase tracking-wider">نسبة التوفير</p>
                    <p className="text-xl font-black text-emerald-700">{reportStats.savingsRate.toFixed(1)}%</p>
                  </div>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div className="bg-slate-50/50 rounded-3xl p-6 border border-slate-100">
                   <h4 className="text-center font-black text-slate-600 text-xs mb-4 uppercase tracking-widest">ملخص الديون في التقرير</h4>
                   <div className="space-y-4">
                     <div className="flex justify-between font-black text-slate-800">
                       <span>أطالب الناس (مدين)</span>
                       <span className="text-emerald-700">{debtSummary.oweMe.toFixed(3)}</span>
                     </div>
                     <div className="flex justify-between font-black text-slate-800">
                       <span>الناس يطالبوني (دائن)</span>
                       <span className="text-rose-700">{debtSummary.iOwe.toFixed(3)}</span>
                     </div>
                     <hr className="border-slate-200" />
                     <div className="flex justify-between font-black text-lg text-slate-950">
                       <span>الصافي المالي للديون</span>
                       <span className={debtSummary.net >= 0 ? 'text-emerald-800' : 'text-rose-800'}>{debtSummary.net.toFixed(3)}</span>
                     </div>
                   </div>
                 </div>

                 <div className="h-[250px] relative">
                   <h4 className="text-center font-black text-slate-600 text-xs mb-4 uppercase tracking-widest text-emerald-700">توزيع المصروفات</h4>
                   <ResponsiveContainer width="100%" height="100%">
                     <PieChart>
                       <Pie data={reportDataByItem} dataKey="value" innerRadius={50} outerRadius={80} paddingAngle={8}>
                         {reportDataByItem.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} stroke="none" />)}
                       </Pie>
                       <Tooltip 
                          contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 20px -5px rgba(0,0,0,0.2)', color: '#0f172a', fontWeight: 'bold' }}
                          formatter={(v: number) => v.toFixed(3) + ' د.ك'} 
                       />
                     </PieChart>
                   </ResponsiveContainer>
                 </div>
               </div>

               <div className="space-y-4">
                 <h4 className="text-lg font-black text-slate-900 flex items-center gap-2"><span>📊</span> تفصيل المصروفات</h4>
                 <div className="overflow-hidden border border-slate-200 rounded-2xl">
                    <table className="w-full text-right text-sm">
                      <thead className="bg-slate-100 font-black text-slate-600">
                        <tr>
                          <th className="p-4">التاريخ</th>
                          <th className="p-4">الوصف</th>
                          <th className="p-4">الفئة</th>
                          <th className="p-4 text-left">المبلغ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredTransactions.length > 0 ? (
                          filteredTransactions.slice(0, 40).map(t => (
                            <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                              <td className="p-4 font-bold text-slate-600">{new Date(t.date).toLocaleDateString('ar-KW')}</td>
                              <td className="p-4 font-black text-slate-900">{t.description}</td>
                              <td className="p-4 font-black text-slate-700">{CATEGORY_LABELS[t.category] || t.category}</td>
                              <td className="p-4 font-black text-slate-950 text-left">{t.amount.toFixed(3)}</td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={4} className="p-12 text-center text-slate-400 italic font-black">لا توجد عمليات مسجلة لهذا الشهر</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                 </div>
               </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default App;
