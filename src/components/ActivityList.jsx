import { useState, useEffect } from 'react';
import { Calendar, X, Pencil, Trash2, Filter, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getRelativeTime } from '../utils/dateUtils';
import CalendarFilter from './CalendarFilter';
import ConfirmDialog from './ConfirmDialog';

const categories = ['All', 'Food', 'Entertainment', 'Transport', 'Shopping', 'Bills', 'Essentials', 'Health', 'Work', 'Freelance', 'Gift', 'Investments', 'Other'];

export default function ActivityList({ transactions, onDelete, onEdit }) {
    const [activeCategory, setActiveCategory] = useState('All');
    const [typeFilter, setTypeFilter] = useState('All'); // 'All', 'Spends', 'Income'
    const [dateFilter, setDateFilter] = useState(''); // empty = all time
    const [showCalendar, setShowCalendar] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState({ isOpen: false, txId: null, txData: null });
    const [, setTick] = useState(0);

    useEffect(() => {
        const timer = setInterval(() => {
            setTick(tick => tick + 1);
        }, 60000);
        return () => clearInterval(timer);
    }, []);

    // Sort newest first, then apply filters
    const filteredTransactions = [...(transactions || [])]
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .filter(tx => {
            if (dateFilter) {
                const txDate = new Date(tx.date).toISOString().split('T')[0];
                if (txDate !== dateFilter) return false;
            }
            if (typeFilter === 'Income' && !tx.amount.startsWith('+')) return false;
            if (typeFilter === 'Spends' && !tx.amount.startsWith('-')) return false;
            
            if (activeCategory === 'All') return true;
            if (activeCategory === 'Food' && tx.category?.includes('Food')) return true;
            if (activeCategory === 'Work' && tx.category === 'Work') return true;
            return tx.category === activeCategory;
        });

    return (
        <div className="flex flex-col h-full">
            <div className="flex justify-between items-end mb-3 md:mb-4">
                <div>
                    <h2 className="text-lg md:text-xl font-black text-white uppercase tracking-tight">Transactions Activity</h2>
                    <p className="text-gray-500 text-[8px] md:text-[10px] font-black uppercase tracking-widest mt-1">
                        {dateFilter
                            ? new Date(dateFilter).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' })
                            : `${filteredTransactions.length} ${filteredTransactions.length === 1 ? 'entry' : 'entries'}`
                        }
                    </p>
                </div>
                <div className="flex items-center gap-1.5 md:gap-2">
                    <button
                        onClick={() => setDateFilter('')}
                        className={`p-2 md:p-2.5 rounded-lg md:rounded-xl border transition-all ${!dateFilter ? 'opacity-0 pointer-events-none' : 'glass border-white/5 text-neon-red hover:bg-neon-red/10'}`}
                        title="Clear Date Filter"
                    >
                        <X size={16} md:size={18} />
                    </button>

                    <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setShowCalendar(!showCalendar)}
                        className={`p-2 md:p-2.5 rounded-lg md:rounded-xl border transition-all ${dateFilter || showCalendar ? 'bg-neon-green border-neon-green text-black shadow-neon' : 'glass border-white/5 text-gray-400 hover:text-white'}`}
                        title="Filter by Date"
                    >
                        <Calendar size={16} md:size={18} />
                    </motion.button>
                </div>
            </div>

            {showCalendar && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-4 relative z-50"
                >
                    <CalendarFilter
                        transactions={transactions}
                        selectedDate={dateFilter}
                        onSelectDate={(date) => {
                            setDateFilter(date);
                            if (date) setShowCalendar(false);
                        }}
                        onClose={() => setShowCalendar(false)}
                    />
                </motion.div>
            )}

            {/* Type Toggle + Category Dropdown */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex gap-1 bg-white/5 p-1 rounded-xl border border-white/5 w-fit">
                    {['All', 'Spends', 'Income'].map((type) => (
                        <button
                            key={type}
                            onClick={() => setTypeFilter(type)}
                            className={`px-3.5 py-1.5 rounded-lg text-[9px] md:text-[10px] font-black uppercase tracking-widest transition-all ${
                                typeFilter === type
                                    ? (type === 'Spends' ? 'bg-neon-red text-white' : type === 'Income' ? 'bg-neon-green text-black' : 'bg-white text-black')
                                    : 'text-gray-400 hover:text-white'
                            }`}
                        >
                            {type}
                        </button>
                    ))}
                </div>

                <div className="relative">
                    <Filter size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-neon-green pointer-events-none" />
                    <select
                        value={activeCategory}
                        onChange={(e) => setActiveCategory(e.target.value)}
                        aria-label="Filter by category"
                        className={`bg-white/5 border rounded-xl pl-8 pr-8 py-2 text-[9px] md:text-[10px] font-black uppercase tracking-widest focus:outline-none focus:border-neon-green/50 transition-all appearance-none cursor-pointer ${
                            activeCategory !== 'All'
                                ? 'border-neon-green/40 text-neon-green'
                                : 'border-white/5 text-gray-300 hover:text-white hover:bg-white/10'
                        }`}
                    >
                        {categories.map((cat) => (
                            <option key={cat} value={cat} className="bg-[#0a0a0a] text-white">
                                {cat === 'All' ? 'All Categories' : cat}
                            </option>
                        ))}
                    </select>
                    <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                </div>
            </div>

            {/* Compact Scrollable List */}
            <div className="space-y-2 flex-1 max-h-[340px] md:max-h-[380px] overflow-y-auto pr-1.5 scrollbar-premium">
                <AnimatePresence mode="popLayout">
                    {filteredTransactions.length > 0 ? (
                        filteredTransactions.map((tx) => (
                            <motion.div
                                key={tx.id}
                                layout
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.12 }}
                                className="group relative flex items-center justify-between gap-2 glass-card p-2.5 md:p-3 rounded-2xl border-white/5 hover:bg-white/5 transition-all cursor-pointer"
                            >
                                <div className="flex items-center gap-2.5 md:gap-3 min-w-0 flex-1">
                                    <div className={`p-2 rounded-xl shadow-lg shrink-0 ${tx.bg} ${tx.color} group-hover:scale-105 transition-transform duration-300`}>
                                        <tx.icon size={16} />
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="text-white font-black text-xs md:text-sm tracking-tight truncate">{tx.title}</h3>
                                        <div className="flex items-center gap-1.5 md:gap-2 mt-0.5">
                                            <span className="text-gray-500 text-[8px] md:text-[9px] font-black uppercase tracking-widest shrink-0">{tx.category}</span>
                                            <span className="w-1 h-1 bg-gray-700 rounded-full shrink-0"></span>
                                            <span className="text-gray-600 text-[8px] md:text-[9px] font-black uppercase tracking-widest truncate">{getRelativeTime(tx.date)}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    <p className={`font-black text-sm md:text-base tracking-tighter tabular-nums md:mr-1 md:group-hover:opacity-0 transition-opacity ${tx.amount.startsWith('+') ? 'text-neon-green' : 'text-white'}`}>
                                        {tx.amount}
                                    </p>

                                    {/* Always-visible compact actions on mobile */}
                                    <div className="flex items-center gap-1 md:hidden">
                                        <button
                                            onClick={(e) => { e.stopPropagation(); onEdit(tx); }}
                                            className="p-1.5 glass text-gray-400 active:text-white rounded-lg"
                                            aria-label={`Edit ${tx.title}`}
                                        >
                                            <Pencil size={13} />
                                        </button>
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setConfirmDelete({ isOpen: true, txId: tx.id, txData: tx });
                                            }}
                                            className="p-1.5 glass text-neon-red/80 active:text-neon-red rounded-lg"
                                            aria-label={`Delete ${tx.title}`}
                                        >
                                            <Trash2 size={13} />
                                        </button>
                                    </div>
                                </div>

                                {/* Hover actions overlay on desktop */}
                                <div className="hidden md:flex absolute right-2.5 top-1/2 -translate-y-1/2 gap-1.5 opacity-0 group-hover:opacity-100 transition-all">
                                    <button
                                        onClick={(e) => { e.stopPropagation(); onEdit(tx); }}
                                        className="p-2 glass text-gray-400 hover:text-white rounded-xl hover:bg-white/10 transition-all"
                                        title="Edit"
                                    >
                                        <Pencil size={14} />
                                    </button>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setConfirmDelete({ isOpen: true, txId: tx.id, txData: tx });
                                        }}
                                        className="p-2 glass text-neon-red/80 hover:text-neon-red rounded-xl hover:bg-neon-red/10 transition-all"
                                        title="Delete"
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            </motion.div>
                        ))
                    ) : (
                        <div className="flex flex-col items-center justify-center py-12 text-center glass-card border-dashed border-white/10">
                            <div className="p-4 rounded-full bg-white/5 text-gray-600 mb-4">
                                <Filter size={32} />
                            </div>
                            <p className="text-gray-500 text-[10px] font-black uppercase tracking-[0.2em]">Silence in the stream</p>
                            <p className="text-gray-600 text-[10px] mt-1">No data matching your current filters</p>
                        </div>
                    )}
                </AnimatePresence>
            </div>

            <ConfirmDialog
                isOpen={confirmDelete.isOpen}
                onClose={() => setConfirmDelete({ isOpen: false, txId: null, txData: null })}
                onConfirm={() => {
                    if (confirmDelete.txId) {
                        onDelete(confirmDelete.txId, confirmDelete.txData);
                    }
                }}
                title="Delete Activity?"
                message={`Are you sure you want to delete "${confirmDelete.txData?.title || 'this transaction'}"? This will permanently remove it from your history.`}
                confirmText="Delete Now"
            />
        </div>
    );
}
