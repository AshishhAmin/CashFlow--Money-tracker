import { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Upload, BarChart3, Scan, ChevronRight, ChevronLeft, Calendar, ChevronDown } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { motion } from 'framer-motion';
import BalanceCard from './BalanceCard';
import ActivityList from './ActivityList';
import AddTransactionModal from './AddTransactionModal';
import ScanReceiptModal from './ScanReceiptModal';

import { CATEGORY_COLORS } from '../utils/constants';
import CardFilterDropdown from './CardFilterDropdown';
import { containerVariants, itemVariants } from '../utils/motionConfig';
import { FEATURES } from '../utils/featureFlags';

const toMonthKey = (date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const formatMonthLabel = (monthKey, style = 'short') => {
    if (!monthKey || monthKey === 'all') return 'All Time';
    const [y, m] = monthKey.split('-').map(Number);
    const d = new Date(y, m - 1, 1);
    return d.toLocaleDateString('en-IN', {
        month: style === 'long' ? 'long' : 'short',
        year: 'numeric',
    });
};

const shiftMonthKey = (monthKey, delta) => {
    const [y, m] = monthKey.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return toMonthKey(d);
};

export default function Dashboard({ transactions, onAddTransaction, onDeleteTransaction, onEditTransaction, currency, user, cards, onOpenPremium }) {
    const navigate = useNavigate();
    const currentMonthKey = toMonthKey(new Date());
    const [activeModalType, setActiveModalType] = useState(null);
    const [editingTransaction, setEditingTransaction] = useState(null);
    const [isScanModalOpen, setIsScanModalOpen] = useState(false);
    const [selectedCardId, setSelectedCardId] = useState(null); // null = Overall
    const [selectedMonth, setSelectedMonth] = useState(currentMonthKey); // 'YYYY-MM' | 'all'
    const [isMonthMenuOpen, setIsMonthMenuOpen] = useState(false);
    const monthMenuRef = useRef(null);

    useEffect(() => {
        if (!isMonthMenuOpen) return;
        const handleOutside = (e) => {
            if (monthMenuRef.current && !monthMenuRef.current.contains(e.target)) {
                setIsMonthMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, [isMonthMenuOpen]);

    // Build list of available months (always includes current month)
    const availableMonths = useMemo(() => {
        const set = new Set([currentMonthKey]);
        (transactions || []).forEach((tx) => {
            if (!tx?.date) return;
            const d = new Date(tx.date);
            if (!isNaN(d.getTime())) set.add(toMonthKey(d));
        });
        return Array.from(set).sort((a, b) => b.localeCompare(a));
    }, [transactions, currentMonthKey]);

    const handleEditClick = (transaction) => {
        setEditingTransaction(transaction);
        const type = transaction.amount.startsWith('+') ? 'income' : 'expense';
        setActiveModalType(type);
    };

    const handleScanClick = () => {
        if (!FEATURES.PREMIUM_GATES || user?.isPremium) {
            setIsScanModalOpen(true);
        } else {
            onOpenPremium?.();
        }
    };

    // Filter transactions by selected card (when flag enabled)
    const cardFilteredTransactions = useMemo(() => {
        if (!FEATURES.CARDS || !selectedCardId) return transactions || [];
        return (transactions || []).filter(tx => tx.cardId === selectedCardId);
    }, [transactions, selectedCardId]);

    // Filter transactions by selected month
    const filteredTransactions = useMemo(() => {
        if (selectedMonth === 'all') return cardFilteredTransactions;
        return cardFilteredTransactions.filter((tx) => {
            if (!tx?.date) return false;
            const d = new Date(tx.date);
            return !isNaN(d.getTime()) && toMonthKey(d) === selectedMonth;
        });
    }, [cardFilteredTransactions, selectedMonth]);

    const periodData = useMemo(() => {
        return filteredTransactions.reduce((acc, tx) => {
            const amountStr = tx?.amount || '0';
            const val = parseFloat(amountStr.replace(/[^\d.-]/g, ''));
            if (isNaN(val)) return acc;
            if (val > 0) acc.income += val;
            else acc.expense += Math.abs(val);
            return acc;
        }, { income: 0, expense: 0 });
    }, [filteredTransactions]);

    const periodLabel = formatMonthLabel(selectedMonth, 'short');
    const periodLongLabel = formatMonthLabel(selectedMonth, 'long');
    const totalBalance = Number((periodData.income - periodData.expense).toFixed(2));
    const canGoNext = selectedMonth !== 'all' && selectedMonth < currentMonthKey;

    const donutData = useMemo(() => {
        const expenses = filteredTransactions.filter(t => t?.amount?.startsWith('-'));
        const catMap = {};
        expenses.forEach(tx => {
            if (!tx?.amount) return;
            const val = Math.abs(parseFloat(tx.amount.replace(/[^\d.-]/g, '')));
            const cat = tx.category || 'Other';
            catMap[cat] = (catMap[cat] || 0) + val;
        });

        return Object.entries(catMap)
            .map(([name, value]) => ({
                name,
                value,
                color: CATEGORY_COLORS[name] || CATEGORY_COLORS['Other']
            }))
            .sort((a, b) => b.value - a.value);
    }, [filteredTransactions]);

    const totalExpenseValue = periodData.expense;

    // Use shared motionConfig variants
    const container = containerVariants;
    const item = itemVariants;

    return (
        <div className="pt-4 md:pt-8 px-4 md:px-6 pb-32 md:pb-12 max-w-7xl mx-auto overflow-x-hidden min-h-screen">
            <AddTransactionModal
                isOpen={!!activeModalType}
                type={activeModalType || 'expense'}
                onClose={() => {
                    setActiveModalType(null);
                    setEditingTransaction(null);
                }}
                onAdd={editingTransaction
                    ? (data) => onEditTransaction(editingTransaction.id, data)
                    : onAddTransaction
                }
                initialData={editingTransaction}
                currency={currency}
                cards={cards}
            />
            <ScanReceiptModal
                isOpen={isScanModalOpen}
                onClose={() => setIsScanModalOpen(false)}
                onAdd={onAddTransaction}
                currency={currency}
            />

            {/* Header Decoration */}
            <div className="hidden md:block absolute top-0 right-0 w-[40%] h-[300px] bg-neon-green/10 blur-[100px] -z-10 rounded-full pointer-events-none" />

            {/* Header */}
            <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 md:mb-10">
                <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                >
                    <h1 className="text-2xl md:text-4xl font-black text-white tracking-tighter uppercase leading-none">
                        DASH<span className="text-neon-green">BOARD</span>
                    </h1>
                </motion.div>

                {/* Month Filter Control */}
                <div ref={monthMenuRef} className="relative flex items-center gap-1 bg-white/5 border border-white/10 rounded-2xl p-1 self-stretch sm:self-auto justify-between sm:justify-start">
                    <button
                        type="button"
                        onClick={() =>
                            setSelectedMonth((prev) =>
                                prev === 'all' ? currentMonthKey : shiftMonthKey(prev, -1)
                            )
                        }
                        className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-all"
                        aria-label="Previous month"
                        title="Previous month"
                    >
                        <ChevronLeft size={16} />
                    </button>

                    <button
                        type="button"
                        onClick={() => setIsMonthMenuOpen((open) => !open)}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-xl hover:bg-white/10 transition-all min-w-[132px] justify-center"
                    >
                        <Calendar size={14} className="text-neon-green shrink-0" />
                        <span className="text-[11px] font-black uppercase tracking-widest text-white">
                            {periodLabel}
                        </span>
                        <ChevronDown
                            size={13}
                            className={`text-gray-400 transition-transform ${isMonthMenuOpen ? 'rotate-180' : ''}`}
                        />
                    </button>

                    <button
                        type="button"
                        disabled={!canGoNext}
                        onClick={() =>
                            setSelectedMonth((prev) =>
                                prev === 'all' ? currentMonthKey : shiftMonthKey(prev, 1)
                            )
                        }
                        className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-all disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-gray-400"
                        aria-label="Next month"
                        title="Next month"
                    >
                        <ChevronRight size={16} />
                    </button>

                    {isMonthMenuOpen && (
                        <div className="absolute left-0 sm:left-auto right-0 top-full mt-2 w-full sm:w-48 glass-card border border-white/10 p-1.5 z-50 shadow-2xl max-h-64 overflow-y-auto scrollbar-premium">
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedMonth('all');
                                    setIsMonthMenuOpen(false);
                                }}
                                className={`w-full text-left px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${selectedMonth === 'all'
                                    ? 'bg-neon-green text-black'
                                    : 'text-gray-300 hover:bg-white/10 hover:text-white'
                                    }`}
                            >
                                All Time
                            </button>
                            <div className="h-px bg-white/5 my-1" />
                            {availableMonths.map((mk) => (
                                <button
                                    key={mk}
                                    type="button"
                                    onClick={() => {
                                        setSelectedMonth(mk);
                                        setIsMonthMenuOpen(false);
                                    }}
                                    className={`w-full text-left px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${selectedMonth === mk
                                        ? 'bg-neon-green text-black'
                                        : 'text-gray-300 hover:bg-white/10 hover:text-white'
                                        }`}
                                >
                                    {formatMonthLabel(mk, 'long')}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </header>

            {/* Card Filter Dropdown — only shows when CARDS flag is enabled and 2+ cards exist */}
            {FEATURES.CARDS && (cards || []).length > 1 && (
                <div className="mb-8 flex items-center gap-3">
                    <p className="text-[9px] font-black text-gray-600 uppercase tracking-[0.3em] shrink-0">View</p>
                    <CardFilterDropdown
                        cards={cards}
                        selectedCardId={selectedCardId}
                        onSelect={setSelectedCardId}
                    />
                </div>
            )}

            {/* Bento Grid Layout */}
            <motion.div
                variants={container}
                initial="hidden"
                animate="show"
                className="grid grid-cols-1 lg:grid-cols-12 gap-6"
            >
                {/* Balance Card - Main Span */}
                <motion.div variants={item} className="lg:col-span-8 p-1 md:p-0">
                    <div className="glass-card p-5 md:p-8 h-full relative overflow-hidden group">
                        <BalanceCard
                            totalBalance={totalBalance}
                            income={periodData.income}
                            expenses={periodData.expense}
                            currency={currency}
                            periodLabel={periodLabel}
                        />
                    </div>
                </motion.div>

                {/* Quick Actions Bento */}
                <motion.div variants={item} className="lg:col-span-4 grid grid-cols-2 gap-3 md:gap-4">
                    <button
                        onClick={() => setActiveModalType('expense')}
                        className="glass-card p-4 md:p-6 flex flex-col items-center justify-center gap-2 md:gap-3 hover:bg-neon-red/10 border-white/5 transition-all duration-500 group"
                    >
                        <div className="p-2.5 md:p-3 rounded-xl md:rounded-2xl bg-neon-red/10 text-neon-red group-hover:scale-110 group-hover:bg-neon-red group-hover:text-black transition-all">
                            <Plus size={20} md:size={24} />
                        </div>
                        <span className="text-[8px] md:text-[10px] font-black uppercase tracking-widest text-gray-400 group-hover:text-white">Expense</span>
                    </button>
                    <button
                        onClick={() => setActiveModalType('income')}
                        className="glass-card p-4 md:p-6 flex flex-col items-center justify-center gap-2 md:gap-3 hover:bg-neon-green/10 border-white/5 transition-all duration-500 group"
                    >
                        <div className="p-2.5 md:p-3 rounded-xl md:rounded-2xl bg-neon-green/10 text-neon-green group-hover:scale-110 group-hover:bg-neon-green group-hover:text-black transition-all">
                            <Upload size={20} md:size={24} />
                        </div>
                        <span className="text-[8px] md:text-[10px] font-black uppercase tracking-widest text-gray-400 group-hover:text-white">Income</span>
                    </button>
                    <button
                        onClick={handleScanClick}
                        className="glass-card p-4 md:p-6 flex flex-col items-center justify-center gap-2 md:gap-3 hover:bg-brand-blue/10 border-white/5 transition-all duration-500 group relative"
                    >
                        {FEATURES.PREMIUM_GATES && !user?.isPremium && (
                            <span className="absolute top-2 right-2 bg-brand-yellow text-black text-[6px] md:text-[8px] px-1 md:px-1.5 py-0.5 rounded-lg font-black z-10">PRO</span>
                        )}
                        <div className="p-2.5 md:p-3 rounded-xl md:rounded-2xl bg-brand-blue/10 text-brand-blue group-hover:scale-110 group-hover:bg-brand-blue group-hover:text-white transition-all">
                            <Scan size={20} md:size={24} />
                        </div>
                        <span className="text-[8px] md:text-[10px] font-black uppercase tracking-widest text-gray-400 group-hover:text-white">Scan Receipt</span>
                    </button>
                    <button
                        onClick={() => navigate('/analytics')}
                        className="glass-card p-4 md:p-6 flex flex-col items-center justify-center gap-2 md:gap-3 hover:bg-brand-purple/10 border-white/5 transition-all duration-500 group"
                    >
                        <div className="p-2.5 md:p-3 rounded-xl md:rounded-2xl bg-brand-purple/10 text-brand-purple group-hover:scale-110 group-hover:bg-brand-purple group-hover:text-white transition-all">
                            <BarChart3 size={20} md:size={24} />
                        </div>
                        <span className="text-[8px] md:text-[10px] font-black uppercase tracking-widest text-gray-400 group-hover:text-white">Stats</span>
                    </button>
                </motion.div>

                {/* Expense Breakdown Bento */}
                <motion.div variants={item} className="lg:col-span-5 glass-card p-5 md:p-8">
                    <div className="flex justify-between items-center mb-8">
                        <div>
                            <h3 className="text-xl font-black tracking-tight text-white uppercase">Expenses</h3>
                            <p className="text-gray-400 text-[10px] font-black uppercase tracking-widest">{periodLongLabel}</p>
                        </div>
                        <motion.button
                            whileHover={{ x: 5 }}
                            onClick={() => navigate('/analytics')}
                            className="w-10 h-10 rounded-xl glass flex items-center justify-center text-gray-400 hover:text-white transition-all"
                        >
                            <ChevronRight size={20} />
                        </motion.button>
                    </div>

                    <div className="flex flex-col items-center">
                        {donutData.length > 0 ? (
                            <>
                                <div className="relative w-[220px] h-[220px] mb-8">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={donutData}
                                                innerRadius={75}
                                                outerRadius={100}
                                                paddingAngle={4}
                                                dataKey="value"
                                                stroke="none"
                                                cornerRadius={8}
                                                isAnimationActive={window.innerWidth > 768}
                                            >
                                                {donutData.map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={entry.color} />
                                                ))}
                                            </Pie>
                                            <Tooltip
                                                formatter={(value) => [`${currency.symbol}${Number(value).toLocaleString()}`, 'Spent']}
                                                contentStyle={{
                                                    backgroundColor: '#0A0A0A',
                                                    border: '1px solid rgba(255,255,255,0.1)',
                                                    borderRadius: '12px',
                                                    color: '#fff',
                                                    fontSize: '10px',
                                                    fontWeight: '900',
                                                    boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
                                                    backdropFilter: window.innerWidth > 768 ? 'blur(10px)' : 'none'
                                                }}
                                                itemStyle={{ color: '#fff', padding: '0px' }}
                                                labelStyle={{ color: 'rgba(255,255,255,0.5)', marginBottom: '4px' }}
                                                wrapperStyle={{ zIndex: 100 }}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                        <span className="text-gray-500 text-[10px] font-black uppercase tracking-widest mb-1">Spent</span>
                                        <span className="text-white font-black text-3xl tracking-tighter">{currency.symbol}{totalExpenseValue.toLocaleString()}</span>
                                    </div>
                                </div>

                                <div className="w-full grid grid-cols-2 gap-3">
                                    {donutData.slice(0, 4).map((d, i) => (
                                        <div key={i} className="bg-white/5 p-3 rounded-2xl border border-white/5 flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <div className="w-2 h-2 rounded-full shadow-neon" style={{ backgroundColor: d.color }}></div>
                                                <span className="text-gray-400 text-[10px] font-black uppercase truncate max-w-[60px]">{d.name}</span>
                                            </div>
                                            <span className="text-white font-black text-xs">{totalExpenseValue > 0 ? Math.round((d.value / totalExpenseValue) * 100) : 0}%</span>
                                        </div>
                                    ))}
                                </div>
                            </>
                        ) : (
                            <div className="w-full py-16 flex flex-col items-center justify-center text-center border border-dashed border-white/10 rounded-2xl">
                                <p className="text-gray-400 text-xs font-black uppercase tracking-widest">No expenses</p>
                                <p className="text-gray-600 text-[10px] font-bold uppercase tracking-widest mt-1">{periodLongLabel}</p>
                            </div>
                        )}
                    </div>
                </motion.div>

                {/* Activity Bento */}
                <motion.div variants={item} className="lg:col-span-7 space-y-6">
                    <ActivityList
                        transactions={filteredTransactions}
                        onDelete={onDeleteTransaction}
                        onEdit={handleEditClick}
                    />
                </motion.div>

                {/* Monthly Cash Flow / Budget Bento */}
                <motion.div variants={item} className="lg:col-span-6 glass-card p-5 md:p-8">
                    {(() => {
                        let budgetLimit;
                        let isCardBased = false;
                        if (FEATURES.CARDS) {
                            isCardBased = true;
                            if (selectedCardId) {
                                const selectedCard = (cards || []).find(c => c.id === selectedCardId);
                                budgetLimit = parseFloat(selectedCard?.limit) || 50000;
                            } else {
                                const unfrozenCards = (cards || []).filter(c => !c.frozen && !c.status?.includes('frozen'));
                                const totalLimit = unfrozenCards.reduce((sum, card) => sum + (parseFloat(card.limit) || 0), 0);
                                budgetLimit = totalLimit > 0 ? totalLimit : 50000;
                            }
                        } else {
                            budgetLimit = periodData.income > 0 ? periodData.income : 0;
                        }

                        const progress = budgetLimit > 0 ? Math.min((periodData.expense / budgetLimit) * 100, 100) : 0;
                        const netPeriod = periodData.income - periodData.expense;

                        return (
                            <>
                                <div className="flex justify-between items-end mb-8 text-white">
                                    <div>
                                        <h3 className="text-lg md:text-xl font-black tracking-tight uppercase">
                                            {isCardBased ? 'Monthly Budget' : selectedMonth === 'all' ? 'Overall Cash Flow' : `${periodLabel} Cash Flow`}
                                        </h3>
                                        <p className="text-gray-500 text-[8px] md:text-[10px] font-black uppercase tracking-widest mt-1">
                                            {isCardBased ? (
                                                <>Limit: <span className="text-white">{currency.symbol}{budgetLimit.toLocaleString()}</span></>
                                            ) : (
                                                <>Cash In: <span className="text-neon-green">{currency.symbol}{periodData.income.toLocaleString()}</span></>
                                            )}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-2xl md:text-3xl font-black text-white tracking-tighter">{currency.symbol}{periodData.expense.toLocaleString()}</span>
                                        <span className="text-gray-500 text-[8px] md:text-[10px] font-black block uppercase tracking-widest mt-1 text-glow">
                                            {isCardBased ? 'Spent' : 'Cash Out'}
                                        </span>
                                    </div>
                                </div>
                                <div className="relative h-4 bg-white/5 rounded-full overflow-hidden border border-white/5">
                                    <motion.div
                                        initial={{ width: 0 }}
                                        animate={{ width: `${progress}%` }}
                                        transition={{ duration: 0.8, ease: "easeOut" }}
                                        className={`absolute top-0 left-0 h-full rounded-full ${progress > 90 ? 'bg-neon-red' : 'bg-neon-green'} shadow-neon relative`}
                                    >
                                        <div className="absolute top-0 right-0 w-8 h-full bg-white/20 animate-pulse" />
                                    </motion.div>
                                </div>
                                <div className="flex justify-between mt-4">
                                    {budgetLimit > 0 ? (
                                        <>
                                            <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
                                                {netPeriod >= 0
                                                    ? `${currency.symbol}${Math.max(0, budgetLimit - periodData.expense).toLocaleString()} remaining`
                                                    : `${currency.symbol}${Math.abs(netPeriod).toLocaleString()} over cash in`}
                                            </p>
                                            <p className={`text-[10px] font-black uppercase tracking-widest ${progress > 90 ? 'text-neon-red' : 'text-neon-green'}`}>
                                                {Math.round(progress)}% Used
                                            </p>
                                        </>
                                    ) : (
                                        <>
                                            <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
                                                Add cash in to compare against cash out
                                            </p>
                                            <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
                                                —
                                            </p>
                                        </>
                                    )}
                                </div>
                            </>
                        );
                    })()}
                </motion.div>

                {/* Subscriptions/Bills Bento */}
                <motion.div variants={item} className="lg:col-span-6 glass-card p-5 md:p-8">
                    <h3 className="text-xl font-black tracking-tight text-white mb-6 uppercase">Bills & Subs</h3>
                    <div className="space-y-4">
                        {(() => {
                            const billTx = filteredTransactions
                                .filter(t => t?.isRecurring === true)
                                .sort((a, b) => new Date(b.date) - new Date(a.date));

                            const uniqueBills = [];
                            const seenTitles = new Set();
                            billTx.forEach(tx => {
                                const key = tx.title.toLowerCase();
                                if (!seenTitles.has(key)) {
                                    seenTitles.add(key);
                                    uniqueBills.push(tx);
                                }
                            });

                            if (uniqueBills.length === 0) {
                                return <div className="h-24 flex items-center justify-center text-gray-500 text-[10px] font-black uppercase tracking-widest">No recurring bills found</div>;
                            }

                            return uniqueBills.slice(0, 3).map((bill, i) => {
                                const lastDate = new Date(bill.date);
                                const nextDate = new Date(lastDate);
                                nextDate.setMonth(nextDate.getMonth() + 1);
                                const isDue = nextDate > new Date();

                                return (
                                    <div key={i} className="flex items-center justify-between p-3 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 transition-all cursor-pointer group">
                                        <div className="flex items-center gap-4">
                                            <div className="w-12 h-12 rounded-xl bg-surface-dark flex items-center justify-center font-black text-lg text-white group-hover:bg-neon-green group-hover:text-black transition-all">
                                                {bill.title.charAt(0).toUpperCase()}
                                            </div>
                                            <div>
                                                <p className="text-white text-sm font-black truncate max-w-[120px]">{bill.title}</p>
                                                <p className="text-gray-500 text-[10px] font-black uppercase tracking-widest">
                                                    {isDue ? `Next: ${nextDate.toLocaleDateString()}` : 'Settled'}
                                                </p>
                                            </div>
                                        </div>
                                        <span className="text-neon-green font-black tracking-tight">{bill.amount}</span>
                                    </div>
                                );
                            });
                        })()}
                    </div>
                </motion.div>
            </motion.div>
        </div >
    );
}
