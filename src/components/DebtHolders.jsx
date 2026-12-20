import { Fragment, useState, useMemo } from 'react';
import {
    HandCoins,
    Plus,
    Search,
    CheckCircle2,
    RotateCcw,
    Pencil,
    Trash2,
    Users,
    Clock,
    AlertCircle,
    GitMerge,
    ChevronDown,
    History,
    Calendar,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { containerVariants, itemVariants } from '../utils/motionConfig';
import { formatShortDate } from '../utils/dateUtils';
import {
    normalizeHolderName,
    formatAmount,
    getHolderHistory,
    sortHistoryNewest,
    computeBalanceFromHistory,
} from '../utils/debtUtils';
import AddDebtHolderModal from './AddDebtHolderModal';
import ConfirmDialog from './ConfirmDialog';

const formatHistoryDate = (dateString) => {
    if (!dateString) return '—';
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
};

export default function DebtHolders({
    currency,
    debtHolders = [],
    onAddDebtHolder,
    onUpdateDebtHolder,
    onDeleteDebtHolder,
    onDeleteHistoryEntry,
    onToggleHistoryEntrySettled,
    onMergeDuplicates,
    error,
}) {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingHolder, setEditingHolder] = useState(null);
    const [presetName, setPresetName] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pending' | 'settled'
    const [expandedIds, setExpandedIds] = useState({});
    const [confirmDelete, setConfirmDelete] = useState({
        isOpen: false,
        mode: 'holder', // 'holder' | 'entry'
        holder: null,
        entry: null,
    });
    const [isMerging, setIsMerging] = useState(false);

    const symbol = currency?.symbol || '₹';

    // Group entries by normalized name and combine their dated transaction history
    const { groupedHolders, duplicateCount } = useMemo(() => {
        const groups = new Map();

        debtHolders.forEach((item) => {
            const key = normalizeHolderName(item.name);
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(item);
        });

        let dupCount = 0;
        const consolidated = [];

        groups.forEach((items) => {
            const sorted = [...items].sort(
                (a, b) => Number(Boolean(a.settled)) - Number(Boolean(b.settled))
            );
            const primary = sorted[0];
            const duplicateIds = sorted.slice(1).map((d) => d.id);
            dupCount += duplicateIds.length;

            const mergedHistory = sortHistoryNewest(
                items.flatMap((i) => getHolderHistory(i))
            );
            const { amount: totalAmount, settled: isSettled } =
                computeBalanceFromHistory(mergedHistory);

            const latestNote =
                mergedHistory.find((e) => (e.note || '').trim())?.note || '';

            const latestDate =
                mergedHistory[0]?.date || primary.date || primary.createdAt;

            consolidated.push({
                ...primary,
                amount: totalAmount,
                note: latestNote,
                date: latestDate,
                settled: isSettled,
                history: mergedHistory,
                duplicateIds,
            });
        });

        consolidated.sort((a, b) => {
            if (Boolean(a.settled) !== Boolean(b.settled)) {
                return Number(Boolean(a.settled)) - Number(Boolean(b.settled));
            }
            return (
                new Date(b.date || b.createdAt || 0) -
                new Date(a.date || a.createdAt || 0)
            );
        });

        return { groupedHolders: consolidated, duplicateCount: dupCount };
    }, [debtHolders]);

    const stats = useMemo(() => {
        return groupedHolders.reduce(
            (acc, item) => {
                if (!item.settled) {
                    acc.pendingCount += 1;
                    acc.pendingTotal += Number(item.amount) || 0;
                }
                (item.history || []).forEach((entry) => {
                    if (entry.settled) {
                        acc.settledCount += 1;
                        acc.settledTotal += Number(entry.amount) || 0;
                    }
                });
                return acc;
            },
            { pendingCount: 0, pendingTotal: 0, settledCount: 0, settledTotal: 0 }
        );
    }, [groupedHolders]);

    const filteredHolders = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return groupedHolders.filter((item) => {
            const matchesStatus =
                statusFilter === 'all' ||
                (statusFilter === 'pending' && !item.settled) ||
                (statusFilter === 'settled' && item.settled);

            const matchesSearch =
                !q ||
                (item.name || '').toLowerCase().includes(q) ||
                (item.note || '').toLowerCase().includes(q) ||
                (item.history || []).some((e) =>
                    (e.note || '').toLowerCase().includes(q)
                );

            return matchesStatus && matchesSearch;
        });
    }, [groupedHolders, searchQuery, statusFilter]);

    const toggleExpand = (id) => {
        setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const handleOpenAdd = (initialName = '') => {
        setEditingHolder(null);
        setPresetName(initialName);
        setIsModalOpen(true);
    };

    const handleOpenEdit = (holder) => {
        setPresetName('');
        setEditingHolder(holder);
        setIsModalOpen(true);
    };

    const handleSave = async (data) => {
        if (editingHolder) {
            await onUpdateDebtHolder(
                editingHolder.id,
                {
                    ...data,
                    settled: Boolean(editingHolder.settled),
                },
                editingHolder.duplicateIds || []
            );
        } else {
            await onAddDebtHolder(data);
        }
    };

    const handleToggleSettled = async (holder) => {
        try {
            await onUpdateDebtHolder(
                holder.id,
                {
                    settled: !holder.settled,
                    toggleSettled: true,
                },
                holder.duplicateIds || []
            );
        } catch (err) {
            console.error('Failed to update status:', err);
        }
    };

    const handleMergeAll = async () => {
        if (!onMergeDuplicates || isMerging) return;
        setIsMerging(true);
        try {
            await onMergeDuplicates();
        } catch (err) {
            console.error('Failed to merge duplicates:', err);
        } finally {
            setIsMerging(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!confirmDelete.holder?.id) return;
        if (confirmDelete.mode === 'entry' && confirmDelete.entry?.id && onDeleteHistoryEntry) {
            await onDeleteHistoryEntry(
                confirmDelete.holder.id,
                confirmDelete.entry.id,
                confirmDelete.holder.duplicateIds || []
            );
            return;
        }
        await onDeleteDebtHolder(
            confirmDelete.holder.id,
            confirmDelete.holder.duplicateIds || []
        );
    };

    const renderHistoryPanel = (holder) => {
        const history = holder.history || [];
        return (
            <div className="rounded-2xl border border-white/5 bg-white/[0.02] overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 sm:px-4 py-3 border-b border-white/5">
                    <div className="flex items-center gap-2 min-w-0">
                        <History size={13} className="text-neon-green shrink-0" />
                        <span className="text-[9px] font-black text-gray-300 uppercase tracking-widest truncate">
                            History for {holder.name} ({history.length})
                        </span>
                    </div>
                    <button
                        onClick={() => handleOpenAdd(holder.name)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-neon-green/10 border border-neon-green/20 text-neon-green text-[9px] font-black uppercase tracking-widest hover:bg-neon-green/20 transition-all shrink-0"
                    >
                        <Plus size={11} />
                        Add Entry
                    </button>
                </div>

                <div className="divide-y divide-white/5">
                    {history.map((entry) => {
                        const isNegative = Number(entry.amount) < 0;
                        const entrySettled = Boolean(entry.settled);

                        return (
                            <div
                                key={entry.id}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 px-3.5 sm:px-4 py-3 hover:bg-white/[0.02] transition-colors"
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="p-1.5 rounded-lg bg-white/5 text-gray-400 shrink-0">
                                        <Calendar size={12} />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-xs font-bold text-white">
                                                {formatHistoryDate(entry.date)}
                                            </span>
                                            <span
                                                className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider ${entrySettled
                                                    ? 'bg-brand-blue/10 text-brand-blue'
                                                    : 'bg-brand-yellow/10 text-brand-yellow'
                                                    }`}
                                            >
                                                {entrySettled ? 'Settled' : 'Pending'}
                                            </span>
                                            {entry.isAdjustment && (
                                                <span className="px-1.5 py-0.5 rounded bg-white/5 text-gray-400 text-[8px] font-black uppercase tracking-wider">
                                                    Adjustment
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-[11px] text-gray-500 truncate mt-0.5">
                                            {entry.note || 'No note added'}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between sm:justify-end gap-2.5 sm:gap-3 shrink-0 pl-9 sm:pl-0">
                                    <span
                                        className={`text-sm font-black tabular-nums ${entrySettled
                                            ? 'text-gray-400 line-through'
                                            : isNegative
                                                ? 'text-neon-red'
                                                : 'text-neon-green'
                                            }`}
                                    >
                                        {isNegative ? '−' : ''}
                                        {symbol}
                                        {formatAmount(Math.abs(entry.amount))}
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                        {onToggleHistoryEntrySettled && (
                                            <button
                                                onClick={() =>
                                                    onToggleHistoryEntrySettled(
                                                        holder.id,
                                                        entry.id,
                                                        holder.duplicateIds || []
                                                    )
                                                }
                                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all border ${entrySettled
                                                    ? 'bg-white/5 border-white/5 text-gray-300 hover:bg-white/10'
                                                    : 'bg-neon-green/10 border-neon-green/20 text-neon-green hover:bg-neon-green/20'
                                                    }`}
                                                title={entrySettled ? 'Reopen this transaction' : 'Settle this transaction'}
                                            >
                                                {entrySettled ? (
                                                    <>
                                                        <RotateCcw size={10} />
                                                        Reopen
                                                    </>
                                                ) : (
                                                    <>
                                                        <CheckCircle2 size={10} />
                                                        Settle
                                                    </>
                                                )}
                                            </button>
                                        )}
                                        {onDeleteHistoryEntry && (
                                            <button
                                                onClick={() =>
                                                    setConfirmDelete({
                                                        isOpen: true,
                                                        mode: 'entry',
                                                        holder,
                                                        entry,
                                                    })
                                                }
                                                className="p-1.5 rounded-lg text-gray-500 hover:text-neon-red hover:bg-neon-red/10 transition-all"
                                                aria-label="Delete transaction entry"
                                                title="Delete this entry"
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    return (
        <div className="pt-4 md:pt-8 px-4 md:px-6 pb-32 md:pb-12 max-w-7xl mx-auto min-h-screen">
            <AddDebtHolderModal
                isOpen={isModalOpen}
                onClose={() => {
                    setIsModalOpen(false);
                    setEditingHolder(null);
                    setPresetName('');
                }}
                onSave={handleSave}
                currency={currency}
                initialData={editingHolder}
                existingHolders={groupedHolders}
                presetName={presetName}
            />

            <ConfirmDialog
                isOpen={confirmDelete.isOpen}
                onClose={() =>
                    setConfirmDelete({ isOpen: false, mode: 'holder', holder: null, entry: null })
                }
                onConfirm={handleConfirmDelete}
                title={confirmDelete.mode === 'entry' ? 'Delete Transaction?' : 'Delete Entry?'}
                message={
                    confirmDelete.mode === 'entry'
                        ? `Remove the ${symbol}${formatAmount(confirmDelete.entry?.amount)} entry dated ${formatHistoryDate(confirmDelete.entry?.date)} from ${confirmDelete.holder?.name || 'this user'}'s history?`
                        : `Remove "${confirmDelete.holder?.name || 'this debt holder'}" (${symbol}${formatAmount(confirmDelete.holder?.amount)}) and all ${confirmDelete.holder?.history?.length || 1} history entries?`
                }
                confirmText="Delete Now"
            />

            {/* Header */}
            <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 md:gap-0 mb-8 md:mb-10">
                <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
                    <h1 className="text-xl md:text-3xl font-black tracking-tight text-white uppercase flex items-center gap-3">
                        <HandCoins className="text-neon-green" size={26} />
                        Debt Holder
                    </h1>
                    <p className="text-gray-400 text-[8px] md:text-[10px] font-black uppercase tracking-[0.3em] mt-1">
                        Track Money You&apos;ve Given Out
                    </p>
                </motion.div>

                <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleOpenAdd('')}
                    className="flex items-center justify-center w-full md:w-auto gap-2 bg-white text-black px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl hover:bg-gray-200 transition-all"
                >
                    <Plus size={16} />
                    Add Debt Holder
                </motion.button>
            </header>

            {/* Permission / Sync Error Banner */}
            {error && (
                <div className="mb-6 p-4 rounded-2xl bg-neon-red/10 border border-neon-red/20 flex items-start gap-3">
                    <AlertCircle className="text-neon-red shrink-0 mt-0.5" size={18} />
                    <div>
                        <p className="text-xs font-black text-white uppercase tracking-wide">
                            Unable to sync debt holders
                        </p>
                        <p className="text-xs text-gray-300 mt-0.5">{error}</p>
                    </div>
                </div>
            )}

            {/* Existing duplicate records notice */}
            {duplicateCount > 0 && onMergeDuplicates && (
                <div className="mb-6 p-4 rounded-2xl bg-brand-yellow/10 border border-brand-yellow/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                        <GitMerge className="text-brand-yellow shrink-0 mt-0.5" size={18} />
                        <div>
                            <p className="text-xs font-black text-white uppercase tracking-wide">
                                Duplicate entries combined
                            </p>
                            <p className="text-xs text-gray-300 mt-0.5">
                                {duplicateCount} older duplicate {duplicateCount === 1 ? 'record is' : 'records are'} combined into history below. Merge them permanently in the database.
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={handleMergeAll}
                        disabled={isMerging}
                        className="px-4 py-2 rounded-xl bg-brand-yellow text-black text-[9px] font-black uppercase tracking-widest hover:opacity-90 transition-all shrink-0 disabled:opacity-60"
                    >
                        {isMerging ? 'Merging...' : 'Merge Now'}
                    </button>
                </div>
            )}

            {/* Summary KPI Cards */}
            <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="show"
                className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 md:mb-8"
            >
                <motion.div
                    variants={itemVariants}
                    className="glass-card p-5 md:p-6 border-white/5 relative overflow-hidden"
                >
                    <div className="hidden md:block absolute -top-10 -right-10 w-24 h-24 bg-neon-green/10 blur-3xl rounded-full pointer-events-none" />
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-[9px] md:text-[10px] font-black text-gray-400 uppercase tracking-widest">
                            Total Receivable
                        </span>
                        <div className="p-2 rounded-xl bg-neon-green/10 text-neon-green">
                            <HandCoins size={16} />
                        </div>
                    </div>
                    <p className="text-2xl md:text-3xl font-black text-white tracking-tighter">
                        {symbol}{formatAmount(stats.pendingTotal)}
                    </p>
                    <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest mt-1">
                        Outstanding balance
                    </p>
                </motion.div>

                <motion.div
                    variants={itemVariants}
                    className="glass-card p-5 md:p-6 border-white/5"
                >
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-[9px] md:text-[10px] font-black text-gray-400 uppercase tracking-widest">
                            Active Holders
                        </span>
                        <div className="p-2 rounded-xl bg-brand-yellow/10 text-brand-yellow">
                            <Users size={16} />
                        </div>
                    </div>
                    <p className="text-2xl md:text-3xl font-black text-white tracking-tighter">
                        {stats.pendingCount}
                    </p>
                    <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest mt-1">
                        {stats.pendingCount === 1 ? 'Person owes you' : 'People owe you'}
                    </p>
                </motion.div>

                <motion.div
                    variants={itemVariants}
                    className="glass-card p-5 md:p-6 border-white/5"
                >
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-[9px] md:text-[10px] font-black text-gray-400 uppercase tracking-widest">
                            Settled Amount
                        </span>
                        <div className="p-2 rounded-xl bg-brand-blue/10 text-brand-blue">
                            <CheckCircle2 size={16} />
                        </div>
                    </div>
                    <p className="text-2xl md:text-3xl font-black text-white tracking-tighter">
                        {symbol}{formatAmount(stats.settledTotal)}
                    </p>
                    <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest mt-1">
                        {stats.settledCount} settled {stats.settledCount === 1 ? 'entry' : 'entries'}
                    </p>
                </motion.div>
            </motion.div>

            {/* Search & Filter Controls */}
            {groupedHolders.length > 0 && (
                <div className="flex flex-col sm:flex-row gap-3 mb-6">
                    <div className="relative flex-1">
                        <Search
                            size={15}
                            className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
                        />
                        <input
                            type="text"
                            placeholder="Search by name or note..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full bg-surface-dark/80 border border-white/5 rounded-2xl pl-11 pr-4 py-3 text-sm text-white placeholder:text-gray-600 focus:outline-none focus:border-neon-green/40 transition-all"
                        />
                    </div>

                    <div className="flex gap-2 bg-surface-dark/80 border border-white/5 p-1.5 rounded-2xl self-start sm:self-auto">
                        {[
                            { id: 'all', label: 'All' },
                            { id: 'pending', label: 'Pending' },
                            { id: 'settled', label: 'Settled' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setStatusFilter(tab.id)}
                                className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${statusFilter === tab.id
                                    ? 'bg-neon-green text-black shadow-neon'
                                    : 'text-gray-500 hover:text-white'
                                    }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* Table View of Debt Holders with Expandable History */}
            {filteredHolders.length > 0 ? (
                <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    className="glass-card border-white/5 overflow-hidden"
                >
                    {/* Mobile Compact Expandable List (no horizontal scroll) */}
                    <div className="md:hidden divide-y divide-white/5">
                        {filteredHolders.map((holder) => {
                            const initial = (holder.name || '?').trim().charAt(0).toUpperCase();
                            const isSettled = Boolean(holder.settled);
                            const isExpanded = Boolean(expandedIds[holder.id]);
                            const history = holder.history || [];

                            return (
                                <div key={holder.id} className={isExpanded ? 'bg-white/[0.025]' : ''}>
                                    <div
                                        onClick={() => toggleExpand(holder.id)}
                                        className={`p-4 cursor-pointer ${isSettled && !isExpanded ? 'opacity-70' : ''}`}
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <ChevronDown
                                                    size={15}
                                                    className={`shrink-0 text-gray-500 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-neon-green' : ''}`}
                                                />
                                                <div
                                                    className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs shrink-0 border ${isSettled
                                                        ? 'bg-white/5 border-white/10 text-gray-400'
                                                        : 'bg-neon-green/10 border-neon-green/20 text-neon-green'
                                                        }`}
                                                >
                                                    {initial}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className={`text-sm font-black tracking-tight truncate ${isSettled ? 'line-through text-gray-400' : 'text-white'}`}>
                                                        {holder.name}
                                                    </p>
                                                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                                        <span className="text-[9px] font-bold text-gray-500 uppercase tracking-wider">
                                                            {history.length} {history.length === 1 ? 'entry' : 'entries'}
                                                        </span>
                                                        <span className="text-gray-700">•</span>
                                                        <span className="text-[9px] font-bold text-gray-500">
                                                            {formatShortDate(holder.date || holder.createdAt)}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="text-right shrink-0">
                                                <p className={`text-base font-black tracking-tight tabular-nums ${isSettled ? 'text-gray-400' : 'text-neon-green'}`}>
                                                    {symbol}{formatAmount(holder.amount)}
                                                </p>
                                                <span
                                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider mt-0.5 ${isSettled
                                                        ? 'bg-brand-blue/10 text-brand-blue'
                                                        : 'bg-brand-yellow/10 text-brand-yellow'
                                                        }`}
                                                >
                                                    {isSettled ? 'Settled' : 'Pending'}
                                                </span>
                                            </div>
                                        </div>

                                        <div
                                            className="flex items-center gap-2 mt-3"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <button
                                                onClick={() => handleToggleSettled(holder)}
                                                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all border ${isSettled
                                                    ? 'bg-white/5 border-white/5 text-gray-300'
                                                    : 'bg-neon-green/10 border-neon-green/20 text-neon-green'
                                                    }`}
                                            >
                                                {isSettled ? (
                                                    <>
                                                        <RotateCcw size={12} />
                                                        Reopen
                                                    </>
                                                ) : (
                                                    <>
                                                        <CheckCircle2 size={12} />
                                                        Settle All
                                                    </>
                                                )}
                                            </button>
                                            <button
                                                onClick={() => handleOpenEdit(holder)}
                                                className="p-2 rounded-xl bg-white/5 border border-white/5 text-gray-400"
                                                aria-label={`Edit ${holder.name}`}
                                            >
                                                <Pencil size={14} />
                                            </button>
                                            <button
                                                onClick={() =>
                                                    setConfirmDelete({
                                                        isOpen: true,
                                                        mode: 'holder',
                                                        holder,
                                                        entry: null,
                                                    })
                                                }
                                                className="p-2 rounded-xl bg-white/5 border border-white/5 text-gray-400 active:text-neon-red"
                                                aria-label={`Delete ${holder.name}`}
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </div>

                                    {isExpanded && (
                                        <motion.div
                                            initial={{ opacity: 0, y: -4 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                                            className="px-3 pb-4 bg-black/40 pt-3 will-change-[transform,opacity]"
                                        >
                                            {renderHistoryPanel(holder)}
                                        </motion.div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {/* Desktop Table View */}
                    <div className="hidden md:block overflow-x-auto scrollbar-premium">
                        <table className="w-full text-left border-collapse min-w-[720px]">
                            <thead>
                                <tr className="border-b border-white/5 bg-white/[0.02]">
                                    <th className="py-3.5 px-5 text-[9px] font-black text-gray-500 uppercase tracking-widest">
                                        Debt Holder
                                    </th>
                                    <th className="py-3.5 px-5 text-[9px] font-black text-gray-500 uppercase tracking-widest text-right">
                                        Amount Held
                                    </th>
                                    <th className="py-3.5 px-5 text-[9px] font-black text-gray-500 uppercase tracking-widest">
                                        Last Given
                                    </th>
                                    <th className="py-3.5 px-5 text-[9px] font-black text-gray-500 uppercase tracking-widest">
                                        Status
                                    </th>
                                    <th className="py-3.5 px-5 text-[9px] font-black text-gray-500 uppercase tracking-widest text-right">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {filteredHolders.map((holder) => {
                                    const initial = (holder.name || '?').trim().charAt(0).toUpperCase();
                                    const isSettled = Boolean(holder.settled);
                                    const isExpanded = Boolean(expandedIds[holder.id]);
                                    const history = holder.history || [];

                                    return (
                                        <Fragment key={holder.id}>
                                            <tr
                                                onClick={() => toggleExpand(holder.id)}
                                                className={`transition-colors hover:bg-white/[0.03] cursor-pointer ${isExpanded ? 'bg-white/[0.025]' : ''} ${isSettled && !isExpanded ? 'opacity-70' : ''}`}
                                            >
                                                {/* Name, History Count & Note */}
                                                <td className="py-4 px-5">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                toggleExpand(holder.id);
                                                            }}
                                                            aria-label={`${isExpanded ? 'Hide' : 'Show'} history for ${holder.name}`}
                                                            className="p-1 rounded-lg text-gray-500 hover:text-white hover:bg-white/10 transition-all shrink-0"
                                                        >
                                                            <ChevronDown
                                                                size={15}
                                                                className={`transition-transform duration-200 ${isExpanded ? 'rotate-180 text-neon-green' : ''}`}
                                                            />
                                                        </button>
                                                        <div
                                                            className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs shrink-0 border ${isSettled
                                                                ? 'bg-white/5 border-white/10 text-gray-400'
                                                                : 'bg-neon-green/10 border-neon-green/20 text-neon-green'
                                                                }`}
                                                        >
                                                            {initial}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-2">
                                                                <p
                                                                    className={`text-sm font-black tracking-tight truncate ${isSettled ? 'line-through text-gray-400' : 'text-white'
                                                                        }`}
                                                                >
                                                                    {holder.name}
                                                                </p>
                                                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/5 border border-white/5 text-[8px] font-black text-gray-400 uppercase tracking-wider shrink-0">
                                                                    <History size={9} />
                                                                    {history.length} {history.length === 1 ? 'entry' : 'entries'}
                                                                </span>
                                                            </div>
                                                            {holder.note && (
                                                                <p className="text-[11px] text-gray-500 truncate max-w-[260px]">
                                                                    {holder.note}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* Amount Held */}
                                                <td className="py-4 px-5 text-right whitespace-nowrap">
                                                    <span
                                                        className={`text-base font-black tracking-tight tabular-nums ${isSettled ? 'text-gray-400' : 'text-neon-green'
                                                            }`}
                                                    >
                                                        {symbol}{formatAmount(holder.amount)}
                                                    </span>
                                                </td>

                                                {/* Last Date Given */}
                                                <td className="py-4 px-5 whitespace-nowrap">
                                                    <span className="text-xs font-bold text-gray-400">
                                                        {formatShortDate(holder.date || holder.createdAt)}
                                                    </span>
                                                </td>

                                                {/* Status */}
                                                <td className="py-4 px-5 whitespace-nowrap">
                                                    <span
                                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${isSettled
                                                            ? 'bg-brand-blue/10 text-brand-blue'
                                                            : 'bg-brand-yellow/10 text-brand-yellow'
                                                            }`}
                                                    >
                                                        {isSettled ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                                                        {isSettled ? 'Settled' : 'Pending'}
                                                    </span>
                                                </td>

                                                {/* Actions */}
                                                <td
                                                    className="py-4 px-5 whitespace-nowrap"
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    <div className="flex items-center justify-end gap-2">
                                                        <button
                                                            onClick={() => handleToggleSettled(holder)}
                                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all border ${isSettled
                                                                ? 'bg-white/5 border-white/5 text-gray-300 hover:bg-white/10'
                                                                : 'bg-neon-green/10 border-neon-green/20 text-neon-green hover:bg-neon-green/20'
                                                                }`}
                                                        >
                                                            {isSettled ? (
                                                                <>
                                                                    <RotateCcw size={12} />
                                                                    Reopen
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <CheckCircle2 size={12} />
                                                                    Settle
                                                                </>
                                                            )}
                                                        </button>
                                                        <button
                                                            onClick={() => handleOpenEdit(holder)}
                                                            className="p-2 rounded-xl bg-white/5 border border-white/5 text-gray-400 hover:text-white hover:bg-white/10 transition-all"
                                                            aria-label={`Edit ${holder.name}`}
                                                            title="Edit"
                                                        >
                                                            <Pencil size={13} />
                                                        </button>
                                                        <button
                                                            onClick={() =>
                                                                setConfirmDelete({
                                                                    isOpen: true,
                                                                    mode: 'holder',
                                                                    holder,
                                                                    entry: null,
                                                                })
                                                            }
                                                            className="p-2 rounded-xl bg-white/5 border border-white/5 text-gray-400 hover:text-neon-red hover:bg-neon-red/10 hover:border-neon-red/20 transition-all"
                                                            aria-label={`Delete ${holder.name}`}
                                                            title="Delete"
                                                        >
                                                            <Trash2 size={13} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>

                                            {/* Expanded Transaction History */}
                                            {isExpanded && (
                                                <tr className="bg-black/40">
                                                    <td colSpan={5} className="px-5 py-4 md:px-10">
                                                        {renderHistoryPanel(holder)}
                                                    </td>
                                                </tr>
                                            )}
                                        </Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Footer Total Row */}
                    <div className="px-4 sm:px-5 py-3.5 border-t border-white/5 bg-white/[0.02] flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[10px] font-black uppercase tracking-widest">
                        <span className="text-gray-500">
                            Showing {filteredHolders.length} {filteredHolders.length === 1 ? 'holder' : 'holders'} · Tap any row for history
                        </span>
                        <span className="text-gray-300">
                            Total:{' '}
                            <span className="text-neon-green tabular-nums">
                                {symbol}{formatAmount(filteredHolders.reduce((sum, h) => sum + (Number(h.amount) || 0), 0))}
                            </span>
                        </span>
                    </div>
                </motion.div>
            ) : groupedHolders.length > 0 ? (
                <div className="text-center py-16 glass-card border-dashed border-white/10">
                    <Search size={28} className="text-gray-600 mx-auto mb-3" />
                    <h3 className="text-base font-black text-white uppercase tracking-tight">
                        No Matching Entries
                    </h3>
                    <p className="text-gray-500 text-xs mt-1">
                        Try adjusting your search or filter.
                    </p>
                </div>
            ) : (
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-center py-20 md:py-28 glass-card border-dashed border-white/10"
                >
                    <div className="w-16 h-16 md:w-20 md:h-20 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-6">
                        <HandCoins size={32} className="text-gray-600" />
                    </div>
                    <h3 className="text-xl md:text-2xl font-black text-white uppercase tracking-tight">
                        No Debt Holders Yet
                    </h3>
                    <p className="text-gray-400 text-[9px] md:text-[10px] font-black uppercase tracking-widest mt-2 mb-8">
                        Add someone&apos;s name and the amount they hold to keep track
                    </p>
                    <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => handleOpenAdd('')}
                        className="bg-white text-black px-8 md:px-10 py-3 md:py-4 rounded-xl md:rounded-2xl text-[9px] md:text-[10px] font-black uppercase tracking-[0.2em] shadow-2xl"
                    >
                        Add Your First Debt Holder
                    </motion.button>
                </motion.div>
            )}
        </div>
    );
}
