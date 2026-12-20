import { useState, useEffect, useMemo } from 'react';
import { X, HandCoins, Calendar, Info, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { normalizeHolderName, formatAmount } from '../utils/debtUtils';

export default function AddDebtHolderModal({
    isOpen,
    onClose,
    onSave,
    currency,
    initialData = null,
    existingHolders = [],
    presetName = '',
}) {
    const [name, setName] = useState('');
    const [amount, setAmount] = useState('');
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [note, setNote] = useState('');
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const symbol = currency?.symbol || '₹';

    useEffect(() => {
        if (isOpen) {
            setError('');
            setIsSubmitting(false);
            if (initialData) {
                setName(initialData.name || '');
                setAmount(initialData.amount != null ? String(initialData.amount) : '');
                setNote(initialData.note || '');
                if (initialData.date) {
                    const parsed = new Date(initialData.date);
                    setDate(!isNaN(parsed.getTime()) ? parsed.toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
                } else {
                    setDate(new Date().toISOString().split('T')[0]);
                }
            } else {
                setName(presetName || '');
                setAmount('');
                setNote('');
                setDate(new Date().toISOString().split('T')[0]);
            }
        }
    }, [isOpen, initialData, presetName]);

    const sortedExistingHolders = useMemo(
        () => [...existingHolders].sort((a, b) => (a.name || '').localeCompare(b.name || '')),
        [existingHolders]
    );

    const matchedHolder = useMemo(() => {
        if (initialData) return null;
        const key = normalizeHolderName(name);
        if (!key) return null;
        return existingHolders.find((h) => normalizeHolderName(h.name) === key) || null;
    }, [name, existingHolders, initialData]);

    const selectedDropdownValue = matchedHolder ? matchedHolder.name : '';

    const previewTotal = useMemo(() => {
        const added = parseFloat(amount);
        if (!matchedHolder || isNaN(added) || added <= 0) return null;
        if (matchedHolder.settled) return added;
        return (Number(matchedHolder.amount) || 0) + added;
    }, [matchedHolder, amount]);

    const handleSelectExisting = (e) => {
        const chosen = e.target.value;
        setName(chosen);
        setError('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const trimmedName = name.trim();
        const numericAmount = parseFloat(amount);

        if (!trimmedName) {
            setError('Please enter or select the debt holder name.');
            return;
        }
        if (isNaN(numericAmount) || numericAmount <= 0) {
            setError('Please enter a valid amount greater than 0.');
            return;
        }

        let isoDate;
        if (date) {
            const [y, m, d] = date.split('-').map(Number);
            isoDate = new Date(y, m - 1, d, 12, 0, 0).toISOString();
        } else {
            isoDate = new Date().toISOString();
        }

        setIsSubmitting(true);
        setError('');
        try {
            await onSave({
                name: trimmedName,
                amount: numericAmount,
                date: isoDate,
                note: note.trim(),
            });
            onClose();
        } catch (err) {
            console.error('Failed to save debt holder:', err);
            setError('Could not save entry. Please check your connection or Firestore rules.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4">
                    <div
                        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
                        onClick={onClose}
                    />

                    <motion.div
                        initial={{ opacity: 0, y: 40 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 30 }}
                        transition={{ duration: 0.18, ease: 'easeOut' }}
                        className="relative glass-card w-full sm:max-w-md max-h-[90dvh] overflow-y-auto scrollbar-premium p-5 sm:p-6 border-t border-white/10 sm:border sm:border-white/10 shadow-[0_-20px_60px_rgba(0,0,0,0.6)] sm:shadow-[0_50px_100px_rgba(0,0,0,0.5)] z-20 rounded-t-3xl sm:rounded-3xl"
                    >
                        {/* Mobile drag indicator */}
                        <div className="w-8 h-1 bg-white/20 rounded-full mx-auto mb-3 sm:hidden" />

                        {/* Header */}
                        <div className="flex justify-between items-center mb-5">
                            <h2 className="text-sm font-black text-white uppercase tracking-tight flex items-center gap-2">
                                <div className="p-1.5 rounded-lg bg-neon-green/10 text-neon-green">
                                    <HandCoins size={15} />
                                </div>
                                {initialData ? 'Edit Debt Holder' : 'Add Debt Transaction'}
                            </h2>
                            <button
                                onClick={onClose}
                                className="p-1.5 hover:bg-white/10 rounded-lg transition-all text-gray-400 hover:text-white"
                                aria-label="Close modal"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            {/* Amount */}
                            <div>
                                <label className="block text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1.5">
                                    Amount Given
                                </label>
                                <div className="relative">
                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white font-black opacity-30 text-lg">
                                        {symbol}
                                    </span>
                                    <input
                                        type="number"
                                        inputMode="decimal"
                                        placeholder="0.00"
                                        step="0.01"
                                        min="0.01"
                                        value={amount}
                                        onChange={(e) => setAmount(e.target.value)}
                                        className="w-full bg-white/5 rounded-xl pl-10 pr-4 py-3 text-2xl font-black tracking-tighter text-white focus:outline-none focus:bg-white/10 focus:ring-1 focus:ring-neon-green/40 transition-all placeholder:text-gray-700 border border-white/5"
                                        autoFocus
                                    />
                                </div>
                            </div>

                            {/* Existing Debt Holder Dropdown (only when adding) */}
                            {!initialData && sortedExistingHolders.length > 0 && (
                                <div>
                                    <label className="block text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1.5">
                                        Select Existing User
                                    </label>
                                    <div className="relative">
                                        <select
                                            value={selectedDropdownValue}
                                            onChange={handleSelectExisting}
                                            className="w-full bg-white/5 border border-white/5 rounded-xl px-4 pr-10 py-3 text-sm text-white font-bold focus:outline-none focus:bg-white/10 focus:ring-1 focus:ring-neon-green/40 transition-all appearance-none cursor-pointer"
                                        >
                                            <option value="" className="bg-[#0a0a0a] text-gray-300">
                                                + New Debt Holder
                                            </option>
                                            {sortedExistingHolders.map((holder) => (
                                                <option
                                                    key={holder.id}
                                                    value={holder.name}
                                                    className="bg-[#0a0a0a] text-white"
                                                >
                                                    {holder.name} ({holder.settled ? 'Settled' : `${symbol}${formatAmount(holder.amount)} pending`})
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown
                                            size={16}
                                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Debt User Name */}
                            <div>
                                <label className="block text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1.5">
                                    Debt User Name
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Rahul Sharma"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    maxLength={80}
                                    className="w-full bg-white/5 rounded-xl px-4 py-3 text-sm text-white font-bold tracking-tight focus:outline-none focus:bg-white/10 focus:ring-1 focus:ring-neon-green/40 transition-all placeholder:text-gray-600 border border-white/5"
                                />
                                {matchedHolder && (
                                    <div className="mt-2 p-2.5 rounded-xl bg-neon-green/10 border border-neon-green/20 flex items-start gap-2">
                                        <Info size={14} className="text-neon-green shrink-0 mt-0.5" />
                                        <p className="text-[11px] text-gray-200 leading-snug">
                                            {matchedHolder.settled ? (
                                                <>
                                                    <span className="font-bold text-white">{matchedHolder.name}</span> is settled. This will be saved in their history and reopen their balance
                                                    {previewTotal != null ? ` at ${symbol}${formatAmount(previewTotal)}.` : '.'}
                                                </>
                                            ) : (
                                                <>
                                                    <span className="font-bold text-white">{matchedHolder.name}</span> currently holds {symbol}{formatAmount(matchedHolder.amount)}.
                                                    {previewTotal != null
                                                        ? ` This entry will be added to their history (new total: ${symbol}${formatAmount(previewTotal)}).`
                                                        : ' This entry will be recorded in their history.'}
                                                </>
                                            )}
                                        </p>
                                    </div>
                                )}
                                {initialData && (initialData.history?.length || 0) > 1 && (
                                    <p className="mt-1.5 text-[10px] text-gray-500">
                                        Changing the amount records a balance adjustment in this user&apos;s history.
                                    </p>
                                )}
                            </div>

                            {/* Date */}
                            <div>
                                <label className="block text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1.5">
                                    Date Given
                                </label>
                                <div className="relative">
                                    <Calendar size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-neon-green pointer-events-none" />
                                    <input
                                        type="date"
                                        value={date}
                                        onChange={(e) => setDate(e.target.value)}
                                        className="w-full bg-white/5 rounded-xl pl-10 pr-4 py-3 text-xs text-white font-bold focus:outline-none focus:bg-white/10 focus:ring-1 focus:ring-neon-green/40 transition-all border border-white/5 [color-scheme:dark]"
                                    />
                                </div>
                            </div>

                            {/* Optional Note */}
                            <div>
                                <label className="block text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1.5">
                                    Note <span className="text-gray-600">(Optional)</span>
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Rent split, trip advance"
                                    value={note}
                                    onChange={(e) => setNote(e.target.value)}
                                    maxLength={120}
                                    className="w-full bg-white/5 rounded-xl px-4 py-3 text-sm text-white font-medium focus:outline-none focus:bg-white/10 focus:ring-1 focus:ring-neon-green/40 transition-all placeholder:text-gray-600 border border-white/5"
                                />
                            </div>

                            {error && (
                                <p className="text-neon-red text-[10px] font-bold uppercase tracking-wide">
                                    {error}
                                </p>
                            )}

                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="w-full py-3.5 rounded-2xl bg-neon-green text-black font-black uppercase tracking-[0.15em] text-[10px] transition-all shadow-lg shadow-neon-green/20 hover:bg-neon-green/90 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                                {isSubmitting
                                    ? 'Saving...'
                                    : initialData
                                        ? 'Save Changes'
                                        : matchedHolder
                                            ? matchedHolder.settled
                                                ? 'Reopen & Record'
                                                : 'Add to History'
                                            : 'Add Debt Holder'}
                            </button>
                        </form>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
