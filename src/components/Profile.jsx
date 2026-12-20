import { User, Settings, Key, HelpCircle, LogOut, ChevronRight, Moon, Globe, Crown, Mail, Fingerprint, Trash2, Smartphone, RotateCcw, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { containerVariants, itemVariants, modalVariants } from '../utils/motionConfig';
import EditProfileModal from './EditProfileModal';
import CurrencySelectionModal from './CurrencySelectionModal';
import AppearanceModal from './AppearanceModal';
import ChangePasswordModal from './ChangePasswordModal';
import HelpSupportModal from './HelpSupportModal';
import { FEATURES } from '../utils/featureFlags';

export default function Profile({ currency, setCurrency, theme, setTheme, user, setUser, onClearAllData }) {
    const auth = useAuth();
    const logout = auth?.logout;
    const deleteAccount = auth?.deleteAccount;

    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isCurrencyModalOpen, setIsCurrencyModalOpen] = useState(false);
    const [isAppearanceModalOpen, setIsAppearanceModalOpen] = useState(false);
    const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
    const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
    const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
    const [isClearDataConfirmOpen, setIsClearDataConfirmOpen] = useState(false);
    const [isClearingData, setIsClearingData] = useState(false);
    const [clearStatus, setClearStatus] = useState(null); // { type: 'success' | 'error', message: string }
    const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
    const [imgError, setImgError] = useState(false);

    if (!user) {
        return <div className="p-8 text-center text-gray-500 font-black uppercase tracking-widest animate-pulse">Loading Profile...</div>;
    }

    const handleUpdateProfile = (updatedData) => {
        if (setUser) setUser({ ...user, ...updatedData });
    };

    const handleLogout = async () => {
        if (logout) {
            try { await logout(); }
            catch (error) { console.error("Logout failed", error); }
        }
    };

    const handleClearData = async () => {
        if (!onClearAllData) return;
        setIsClearingData(true);
        setClearStatus(null);
        try {
            await onClearAllData();
            setIsClearDataConfirmOpen(false);
            setClearStatus({ type: 'success', message: 'All transactions and debt records have been deleted.' });
        } catch (err) {
            console.error('Failed to clear all data:', err);
            setIsClearDataConfirmOpen(false);
            setClearStatus({ type: 'error', message: 'Could not clear all data. Please try again.' });
        } finally {
            setIsClearingData(false);
        }
    };

    const handleDeleteAccount = async () => {
        if (deleteAccount) {
            try { await deleteAccount(); }
            catch (error) {
                if (error.code === 'auth/requires-recent-login') {
                    alert("Please log out and log back in before deleting your account.");
                    setIsDeleteConfirmOpen(false);
                }
            }
        }
    };

    const showBio = user.bio && user.bio !== 'Initialising financial trajectory...';

    return (
        <div className="pt-4 md:pt-8 px-4 md:px-6 pb-32 md:pb-12 max-w-5xl mx-auto min-h-screen">
            {/* Confirm Modals */}
            <AnimatePresence>
                {isLogoutConfirmOpen && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 backdrop-blur-md bg-black/40">
                        <motion.div
                            initial={modalVariants.initial}
                            animate={modalVariants.animate}
                            exit={modalVariants.exit}
                            transition={modalVariants.animate?.transition || { duration: 0.15 }}
                            className="glass-card w-full max-w-sm p-8 border-white/10 shadow-[0_50px_100px_rgba(0,0,0,0.5)]"
                        >
                            <h3 className="text-2xl font-black text-white mb-2 uppercase tracking-tight">Log Out?</h3>
                            <p className="text-gray-400 text-[10px] font-black uppercase tracking-widest mb-8">Are you sure you want to log out?</p>
                            <div className="flex gap-3">
                                <button onClick={() => setIsLogoutConfirmOpen(false)} className="flex-1 py-4 glass text-gray-400 rounded-2xl font-black uppercase tracking-widest hover:text-white transition-all">Cancel</button>
                                <button onClick={handleLogout} className="flex-1 py-4 bg-white text-black rounded-2xl font-black uppercase tracking-widest shadow-xl hover:bg-gray-200 transition-all">Log Out</button>
                            </div>
                        </motion.div>
                    </div>
                )}
                {isClearDataConfirmOpen && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 backdrop-blur-md bg-black/40">
                        <motion.div
                            initial={modalVariants.initial}
                            animate={modalVariants.animate}
                            exit={modalVariants.exit}
                            transition={modalVariants.animate?.transition || { duration: 0.15 }}
                            className="glass-card w-full max-w-md p-8 border-brand-yellow/20 shadow-[0_50px_100px_rgba(0,0,0,0.5)]"
                        >
                            <h3 className="text-2xl font-black text-brand-yellow mb-2 uppercase tracking-tight">Clear All Data?</h3>
                            <p className="text-gray-400 text-[10px] font-black uppercase tracking-widest mb-8 leading-relaxed">
                                This permanently deletes all your all-time transactions, debt holder records, and saved cards. Your account, profile, and settings will stay intact.
                            </p>
                            <div className="flex gap-3">
                                <button
                                    onClick={() => setIsClearDataConfirmOpen(false)}
                                    disabled={isClearingData}
                                    className="flex-1 py-4 glass text-gray-400 rounded-2xl font-black uppercase tracking-widest hover:text-white transition-all disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleClearData}
                                    disabled={isClearingData}
                                    className="flex-1 py-4 bg-brand-yellow text-black rounded-2xl font-black uppercase tracking-widest shadow-xl hover:opacity-90 transition-all disabled:opacity-50"
                                >
                                    {isClearingData ? 'Clearing...' : 'Clear Everything'}
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
                {isDeleteConfirmOpen && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 backdrop-blur-md bg-black/40">
                        <motion.div
                            initial={modalVariants.initial}
                            animate={modalVariants.animate}
                            exit={modalVariants.exit}
                            transition={modalVariants.animate?.transition || { duration: 0.15 }}
                            className="glass-card w-full max-w-md p-8 border-neon-red/20 shadow-[0_50px_100px_rgba(255,0,0,0.2)]"
                        >
                            <h3 className="text-2xl font-black text-neon-red mb-2 uppercase tracking-tight">Delete Account?</h3>
                            <p className="text-gray-400 text-[10px] font-black uppercase tracking-widest mb-8">This action is permanent. All your transactions and debt records will be deleted across all devices.</p>
                            <div className="flex gap-3">
                                <button onClick={() => setIsDeleteConfirmOpen(false)} className="flex-1 py-4 glass text-gray-400 rounded-2xl font-black uppercase tracking-widest hover:text-white transition-all">Cancel</button>
                                <button onClick={handleDeleteAccount} className="flex-1 py-4 bg-neon-red text-white rounded-2xl font-black uppercase tracking-widest shadow-xl hover:bg-neon-red/80 transition-all">Delete Forever</button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            <EditProfileModal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} user={user} onSave={handleUpdateProfile} />
            <CurrencySelectionModal isOpen={isCurrencyModalOpen} onClose={() => setIsCurrencyModalOpen(false)} currentCurrency={currency} onSelect={setCurrency} />
            <AppearanceModal isOpen={isAppearanceModalOpen} onClose={() => setIsAppearanceModalOpen(false)} currentTheme={theme || { id: 'green' }} onSelect={setTheme} />
            <ChangePasswordModal isOpen={isChangePasswordOpen} onClose={() => setIsChangePasswordOpen(false)} />
            <HelpSupportModal isOpen={isHelpModalOpen} onClose={() => setIsHelpModalOpen(false)} />

            {/* Header */}
            <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 md:gap-0 mb-8 md:mb-10">
                <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
                    <h1 className="text-xl md:text-3xl font-black tracking-tight text-white uppercase flex items-center gap-3">
                        <Fingerprint className="text-neon-green" size={24} />
                        Settings
                    </h1>
                    <p className="text-gray-400 text-[8px] md:text-[10px] font-black uppercase tracking-[0.3em] mt-1">Profile & preferences</p>
                </motion.div>

                {FEATURES.PREMIUM_GATES && (
                    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="w-full md:w-auto">
                        <div className={`px-4 py-2 rounded-xl border flex items-center justify-center md:justify-start gap-2 ${user.isPremium ? 'bg-brand-yellow/10 border-brand-yellow text-brand-yellow shadow-[0_0_20px_rgba(245,158,11,0.2)]' : 'glass border-white/5 text-gray-500'}`}>
                            {user.isPremium && <Crown size={14} className="fill-current" />}
                            <span className="text-[10px] font-black uppercase tracking-widest">{user.isPremium ? 'Premium Member' : 'Free Member'}</span>
                        </div>
                    </motion.div>
                )}
            </header>

            <motion.div variants={containerVariants} initial="hidden" animate="show" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Profile Summary Card */}
                <motion.div variants={itemVariants} className="lg:col-span-12 glass-card p-5 md:p-8 flex flex-col md:flex-row items-center gap-6 md:gap-8 relative overflow-hidden">
                    <div className="absolute -right-20 -top-20 w-72 h-72 bg-neon-green/5 blur-[100px] rounded-full pointer-events-none" />

                    <div className="relative">
                        <div className="w-24 h-24 md:w-28 md:h-28 rounded-[2rem] bg-gradient-to-br from-neon-green via-brand-blue to-brand-purple p-1 shadow-2xl">
                            <div className="w-full h-full rounded-[1.8rem] bg-black flex items-center justify-center overflow-hidden border-4 border-black">
                                {!imgError && user.photoURL ? (
                                    <img src={user.photoURL} alt="Profile" className="w-full h-full object-cover" onError={() => setImgError(true)} />
                                ) : (
                                    <User size={36} className="text-gray-400" />
                                )}
                            </div>
                        </div>
                        <button
                            onClick={() => setIsEditModalOpen(true)}
                            className="absolute -bottom-1 -right-1 bg-white text-black p-2 rounded-xl shadow-xl hover:scale-105 transition-transform"
                            aria-label="Edit profile"
                        >
                            <Settings size={14} />
                        </button>
                    </div>

                    <div className="text-center md:text-left flex-1 z-10 min-w-0">
                        <div className="flex flex-col md:flex-row items-center gap-2 md:gap-3 mb-2">
                            <h2 className="text-xl md:text-2xl font-black text-white tracking-tighter uppercase truncate">{user.name}</h2>
                            {FEATURES.PREMIUM_GATES && user.isPremium && <div className="px-2 py-0.5 bg-brand-yellow text-black text-[8px] font-black rounded uppercase">PRO</div>}
                        </div>
                        <div className="flex flex-col md:flex-row flex-wrap justify-center md:justify-start gap-2 md:gap-5">
                            <div className="flex items-center justify-center md:justify-start gap-2">
                                <Mail size={12} className="text-gray-500" />
                                <span className="text-gray-400 text-xs font-bold">{user.email}</span>
                            </div>
                            {user.phone && (
                                <div className="flex items-center justify-center md:justify-start gap-2">
                                    <Smartphone size={12} className="text-gray-500" />
                                    <span className="text-gray-400 text-xs font-bold">{user.phone}</span>
                                </div>
                            )}
                        </div>
                        {showBio && (
                            <p className="mt-3 text-gray-400 text-xs leading-relaxed max-w-md">{user.bio}</p>
                        )}
                    </div>

                    <button onClick={() => setIsEditModalOpen(true)} className="w-full md:w-auto px-6 py-3 bg-white text-black rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl hover:bg-gray-200 transition-all z-10">
                        Edit Profile
                    </button>
                </motion.div>

                {/* Preferences */}
                <motion.div variants={itemVariants} className="lg:col-span-6 glass-card p-0 overflow-hidden">
                    <div className="p-5 md:p-6 border-b border-white/5">
                        <h3 className="text-white font-black text-base uppercase tracking-tight">Preferences</h3>
                    </div>
                    <div className="divide-y divide-white/5">
                        <button onClick={() => setIsCurrencyModalOpen(true)} className="w-full flex items-center justify-between p-4 md:p-5 hover:bg-white/5 transition-all group">
                            <div className="flex items-center gap-4">
                                <div className="p-2.5 rounded-xl bg-white/5 text-brand-blue">
                                    <Globe size={18} />
                                </div>
                                <div className="text-left">
                                    <p className="text-gray-400 text-[9px] font-black uppercase tracking-widest">Currency</p>
                                    <p className="text-white text-sm font-black mt-0.5 uppercase tracking-tight">{currency?.code} ({currency?.symbol})</p>
                                </div>
                            </div>
                            <ChevronRight size={16} className="text-gray-600 group-hover:text-white transition-all group-hover:translate-x-1" />
                        </button>

                        <button onClick={() => setIsAppearanceModalOpen(true)} className="w-full flex items-center justify-between p-4 md:p-5 hover:bg-white/5 transition-all group">
                            <div className="flex items-center gap-4">
                                <div className="p-2.5 rounded-xl bg-white/5 text-brand-purple">
                                    <Moon size={18} />
                                </div>
                                <div className="text-left">
                                    <p className="text-gray-400 text-[9px] font-black uppercase tracking-widest">Accent Color</p>
                                    <p className="text-white text-sm font-black mt-0.5 uppercase tracking-tight">{theme?.name || 'Neon Green'}</p>
                                </div>
                            </div>
                            <ChevronRight size={16} className="text-gray-600 group-hover:text-white transition-all group-hover:translate-x-1" />
                        </button>
                    </div>
                </motion.div>

                {/* Account */}
                <motion.div variants={itemVariants} className="lg:col-span-6 glass-card p-0 overflow-hidden">
                    <div className="p-5 md:p-6 border-b border-white/5">
                        <h3 className="text-white font-black text-base uppercase tracking-tight">Account</h3>
                    </div>
                    <div className="divide-y divide-white/5">
                        <button onClick={() => setIsChangePasswordOpen(true)} className="w-full flex items-center justify-between p-4 md:p-5 hover:bg-white/5 transition-all group">
                            <div className="flex items-center gap-4">
                                <div className="p-2.5 rounded-xl bg-neon-green/10 text-neon-green">
                                    <Key size={18} />
                                </div>
                                <div className="text-left">
                                    <p className="text-white text-sm font-black uppercase tracking-tight">Change Password</p>
                                    <p className="text-gray-500 text-[10px] font-bold mt-0.5">Update your sign-in password</p>
                                </div>
                            </div>
                            <ChevronRight size={16} className="text-gray-600 group-hover:text-white transition-all group-hover:translate-x-1" />
                        </button>

                        <button onClick={() => setIsHelpModalOpen(true)} className="w-full flex items-center justify-between p-4 md:p-5 hover:bg-white/5 transition-all group">
                            <div className="flex items-center gap-4">
                                <div className="p-2.5 rounded-xl bg-white/5 text-gray-400">
                                    <HelpCircle size={18} />
                                </div>
                                <div className="text-left">
                                    <p className="text-white text-sm font-black uppercase tracking-tight">Help & Support</p>
                                    <p className="text-gray-500 text-[10px] font-bold mt-0.5">FAQs, terms & contact</p>
                                </div>
                            </div>
                            <ChevronRight size={16} className="text-gray-600 group-hover:text-white transition-all group-hover:translate-x-1" />
                        </button>

                        <button onClick={() => setIsLogoutConfirmOpen(true)} className="w-full flex items-center gap-4 p-4 md:p-5 hover:bg-white/5 transition-all group">
                            <div className="p-2.5 rounded-xl bg-white/5 text-gray-400 group-hover:text-white transition-all">
                                <LogOut size={18} />
                            </div>
                            <p className="text-white text-sm font-black uppercase tracking-tight">Log Out</p>
                        </button>
                    </div>
                </motion.div>

                {/* Clear All Data Status Banner */}
                {clearStatus && (
                    <div className={`lg:col-span-12 p-4 rounded-2xl border flex items-center justify-between gap-3 ${clearStatus.type === 'success' ? 'bg-neon-green/10 border-neon-green/20 text-neon-green' : 'bg-neon-red/10 border-neon-red/20 text-neon-red'}`}>
                        <div className="flex items-center gap-3">
                            {clearStatus.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
                            <span className="text-xs font-black uppercase tracking-wider">{clearStatus.message}</span>
                        </div>
                        <button
                            onClick={() => setClearStatus(null)}
                            className="text-[10px] font-black uppercase tracking-widest opacity-70 hover:opacity-100"
                        >
                            Dismiss
                        </button>
                    </div>
                )}

                {/* Danger Zone */}
                <motion.div variants={itemVariants} className="lg:col-span-12 glass-card p-0 overflow-hidden border-neon-red/10 bg-neon-red/5 divide-y divide-white/5">
                    {onClearAllData && (
                        <div className="p-5 md:p-6 flex flex-col md:flex-row items-center justify-between gap-4">
                            <div className="flex items-center gap-4 w-full md:w-auto">
                                <div className="w-12 h-12 bg-brand-yellow/10 text-brand-yellow rounded-2xl flex items-center justify-center border border-brand-yellow/20 shrink-0">
                                    <RotateCcw size={20} />
                                </div>
                                <div>
                                    <h4 className="text-white font-black uppercase tracking-tight text-base">Clear All Time Data</h4>
                                    <p className="text-gray-400 text-[9px] font-black uppercase tracking-widest mt-0.5">Delete all transactions & debt records, keep your account</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsClearDataConfirmOpen(true)}
                                className="w-full md:w-auto px-6 py-3 glass border-brand-yellow/20 rounded-2xl text-[10px] font-black uppercase tracking-widest text-brand-yellow hover:bg-brand-yellow hover:text-black transition-all"
                            >
                                Clear All Data
                            </button>
                        </div>
                    )}

                    <div className="p-5 md:p-6 flex flex-col md:flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-4 w-full md:w-auto">
                            <div className="w-12 h-12 bg-neon-red/10 text-neon-red rounded-2xl flex items-center justify-center border border-neon-red/20 shrink-0">
                                <Trash2 size={20} />
                            </div>
                            <div>
                                <h4 className="text-white font-black uppercase tracking-tight text-base">Delete Account</h4>
                                <p className="text-gray-400 text-[9px] font-black uppercase tracking-widest mt-0.5">Permanently removes your account and data</p>
                            </div>
                        </div>
                        <button onClick={() => setIsDeleteConfirmOpen(true)} className="w-full md:w-auto px-6 py-3 glass border-white/10 rounded-2xl text-[10px] font-black uppercase tracking-widest text-neon-red hover:bg-neon-red hover:text-white transition-all">
                            Delete Account
                        </button>
                    </div>
                </motion.div>
            </motion.div>
        </div>
    );
}
