import { Home, BarChart2, CreditCard, HandCoins, User } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link, useLocation } from 'react-router-dom';
import { FEATURES } from '../utils/featureFlags';
import { SNAPPY_SPRING } from '../utils/motionConfig';

export default function BottomNav() {
    const location = useLocation();
    const navItems = [
        { id: 'home', icon: Home, label: 'Home', path: '/dashboard' },
        { id: 'stats', icon: BarChart2, label: 'Stats', path: '/analytics' },
        ...(FEATURES.CARDS ? [{ id: 'cards', icon: CreditCard, label: 'Cards', path: '/cards' }] : []),
        { id: 'debts', icon: HandCoins, label: 'Debts', path: '/debt-holders' },
        { id: 'profile', icon: User, label: 'Profile', path: '/profile' },
    ];

    return (
        <div className="fixed bottom-4 pb-[env(safe-area-inset-bottom)] left-4 right-4 max-w-lg mx-auto md:hidden z-50">
            <div className="bg-surface-dark/90 backdrop-blur-lg border border-white/10 rounded-3xl flex justify-around items-center px-2 py-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
                {navItems.map((item) => {
                    const isActive = location.pathname === item.path;
                    return (
                        <Link
                            key={item.id}
                            to={item.path}
                            className="relative flex flex-col items-center gap-1 py-1 px-2 min-w-[60px] active:scale-95 transition-transform duration-100"
                        >
                            <div className="relative p-2 rounded-2xl">
                                {isActive && (
                                    <motion.div
                                        layoutId="bottom-nav-pill"
                                        transition={SNAPPY_SPRING}
                                        className="absolute inset-0 bg-neon-green rounded-2xl shadow-neon"
                                    />
                                )}
                                <item.icon
                                    size={20}
                                    className={`relative z-10 transition-colors duration-150 ${isActive ? 'text-black' : 'text-gray-500'}`}
                                />
                            </div>
                            <span
                                className={`text-[10px] font-black uppercase tracking-tight transition-colors duration-150 ${isActive ? 'text-neon-green' : 'text-gray-500'}`}
                            >
                                {item.label}
                            </span>
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
