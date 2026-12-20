import { useState, useEffect, lazy, Suspense } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Login from './pages/Login';
import Signup from './pages/Signup';
import { db } from './firebase';
import { doc, getDoc, getDocs, onSnapshot, setDoc, updateDoc, collection, addDoc, deleteDoc, query, orderBy, writeBatch } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';
import { Music, Zap, Utensils, Briefcase, ShoppingBag, Car, Gift, TrendingUp, HelpCircle, Home, Users, Repeat, RefreshCw, Loader2 } from 'lucide-react';
import SplashScreen from './components/SplashScreen';
import { pageVariants as PV } from './utils/motionConfig';
import {
  normalizeHolderName,
  createHistoryEntry,
  getHolderHistory,
  sortHistoryNewest,
  computeBalanceFromHistory,
} from './utils/debtUtils';
import { FEATURES } from './utils/featureFlags';

// Lazy load components for performance
const Dashboard = lazy(() => import('./components/Dashboard'));
const Analytics = lazy(() => import('./components/Analytics'));
const Cards = lazy(() => import('./components/Cards'));
const DebtHolders = lazy(() => import('./components/DebtHolders'));
const Profile = lazy(() => import('./components/Profile'));

import BottomNav from './components/BottomNav';
import Sidebar from './components/Sidebar';
import PremiumModal from './components/PremiumModal';
import MobileHeader from './components/MobileHeader';
import NotificationsModal from './components/NotificationsModal';
import OnboardingModal from './components/OnboardingModal';
import { useNotifications } from './hooks/useNotifications';

// Loading Placeholder — lightweight, no scale animation
const ViewLoading = () => (
  <div className="w-full h-[60vh] flex flex-col items-center justify-center gap-4">
    <Loader2 className="text-neon-green animate-spin" size={28} />
    <p className="text-gray-500 text-[10px] font-black uppercase tracking-[0.3em]">Loading...</p>
  </div>
);

const getCategoryStyle = (category) => {
  switch (category) {
    case 'Food': return { icon: Utensils, color: 'text-neon-red', bg: 'bg-neon-red/10' };
    case 'Entertainment': return { icon: Music, color: 'text-brand-purple', bg: 'bg-brand-purple/10' };
    case 'Transport': return { icon: Car, color: 'text-neon-green', bg: 'bg-neon-green/10' };
    case 'Shopping': return { icon: ShoppingBag, color: 'text-brand-blue', bg: 'bg-brand-blue/10' };
    case 'Bills': return { icon: Zap, color: 'text-brand-yellow', bg: 'bg-brand-yellow/10' };
    case 'Essentials': return { icon: Home, color: 'text-orange-500', bg: 'bg-orange-500/10' };
    case 'Health': return { icon: TrendingUp, color: 'text-brand-yellow', bg: 'bg-brand-yellow/10' };
    case 'People': return { icon: Users, color: 'text-brand-blue', bg: 'bg-brand-blue/10' };
    case 'Transfers': return { icon: Repeat, color: 'text-gray-400', bg: 'bg-white/5' };
    case 'Rent': return { icon: Home, color: 'text-neon-red', bg: 'bg-neon-red/10' };
    case 'Utilities': return { icon: Zap, color: 'text-brand-yellow', bg: 'bg-brand-yellow/10' };
    case 'Subscriptions': return { icon: RefreshCw, color: 'text-brand-purple', bg: 'bg-brand-purple/10' };
    case 'Work': return { icon: Briefcase, color: 'text-neon-green', bg: 'bg-neon-green/10' };
    case 'Freelance': return { icon: Briefcase, color: 'text-neon-green', bg: 'bg-neon-green/10' };
    case 'Gift': return { icon: Gift, color: 'text-brand-purple', bg: 'bg-brand-purple/10' };
    case 'Investments': return { icon: TrendingUp, color: 'text-brand-blue', bg: 'bg-brand-blue/10' };
    default: return { icon: HelpCircle, color: 'text-gray-400', bg: 'bg-gray-800' };
  }
};

function AuthenticatedApp() {
  const { currentUser } = useAuth();
  const location = useLocation();
  const [currency, setCurrency] = useState({ code: 'INR', symbol: '₹' });
  const [transactions, setTransactions] = useState([]);
  const [theme, setTheme] = useState({ id: 'green', name: 'Neon Green', color: '#2ECC71', rgb: '46 204 113' });
  const [notificationPrefs, setNotificationPrefs] = useState({ push: true, transactions: true, security: true, reports: false, promotions: false });
  const [security, setSecurity] = useState({ appLock: false, biometrics: false, twoFactor: false });
  const [isPremiumModalOpen, setIsPremiumModalOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);

  const [userProfile, setUserProfile] = useState({
    uid: currentUser?.uid || '',
    name: currentUser?.displayName || 'User',
    email: currentUser?.email || '',
    photoURL: currentUser?.photoURL || '',
    phone: '',
    bio: 'Initialising financial trajectory...',
    isPremium: false
  });

  useEffect(() => {
    if (!currentUser) return;
    const userRef = doc(db, "users", currentUser.uid);
    const transactionsRef = collection(db, "users", currentUser.uid, "transactions");
    const q = query(transactionsRef, orderBy("date", "desc"));

    const unsubscribeUser = onSnapshot(userRef, (doc) => {
      if (doc.exists()) {
        const data = doc.data();
        if (data.profile) setUserProfile(prev => ({ ...prev, ...data.profile }));
        if (data.preferences?.currency) setCurrency(data.preferences.currency);
        if (data.preferences?.theme) setTheme(data.preferences.theme);
        if (data.preferences?.notifications) setNotificationPrefs(data.preferences.notifications);
        if (data.security) setSecurity(data.security);
      }
    });

    const unsubscribeTx = onSnapshot(q, (snapshot) => {
      const txs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const processedTxs = txs.map(tx => {
        const style = getCategoryStyle(tx.category);
        return { ...tx, icon: style.icon, color: style.color, bg: style.bg };
      });
      setTransactions(processedTxs);
    });

    return () => { unsubscribeUser(); unsubscribeTx(); };
  }, [currentUser]);

  const {
    notifications,
    unreadCount,
    readIds,
    markAsRead,
    markAllRead,
    clearAll
  } = useNotifications(currentUser, transactions, [], currency);

  useEffect(() => {
    document.documentElement.style.setProperty('--color-neon-primary', theme.rgb);
  }, [theme]);

  const handleUpdateProfile = async (updatedData) => {
    const nextProfile = { ...userProfile, ...updatedData };
    setUserProfile(nextProfile);
    const userRef = doc(db, "users", currentUser.uid);
    await setDoc(userRef, { profile: nextProfile }, { merge: true });
  };

  const handleAddTransaction = async (data) => {
    const isExpense = data.type === 'expense';
    const sign = isExpense ? '-' : '+';

    // Fix: parse date as LOCAL time, not UTC midnight
    let txDate;
    if (data.date) {
      const today = new Date().toISOString().split('T')[0];
      if (data.date === today) {
        // Use exact current timestamp for today's transactions
        txDate = new Date().toISOString();
      } else {
        // Parse as local midnight (avoids UTC offset shifting the day)
        const [y, m, d] = data.date.split('-').map(Number);
        txDate = new Date(y, m - 1, d, 12, 0, 0).toISOString();
      }
    } else {
      txDate = new Date().toISOString();
    }

    const newTransaction = {
      title: data.title,
      category: data.category,
      amount: `${sign}${currency.symbol}${data.amount.toLocaleString()}`,
      date: txDate,
      cardId: FEATURES.CARDS ? (data.cardId || null) : null,
      isRecurring: data.isRecurring || false,
    };
    await addDoc(collection(db, "users", currentUser.uid, "transactions"), newTransaction);
    if (FEATURES.CARDS && isExpense && data.cardId) {
      const cardRef = doc(db, "users", currentUser.uid, "cards", data.cardId);
      const cardDoc = await getDoc(cardRef);
      if (cardDoc.exists()) {
        await updateDoc(cardRef, { spent: (cardDoc.data().spent || 0) + data.amount });
      }
    }
  };

  const handleDeleteTransaction = async (transactionId) => {
    await deleteDoc(doc(db, "users", currentUser.uid, "transactions", transactionId));
  };

  const handleEditTransaction = async (id, updatedData) => {
    const txRef = doc(db, "users", currentUser.uid, "transactions", id);
    const sign = updatedData.type === 'expense' ? '-' : '+';
    await updateDoc(txRef, {
      title: updatedData.title,
      amount: `${sign}${currency.symbol}${updatedData.amount.toLocaleString()}`,
      date: updatedData.date ? new Date(updatedData.date).toISOString() : new Date().toISOString(),
      category: updatedData.category,
      cardId: FEATURES.CARDS ? (updatedData.cardId || null) : null,
      isRecurring: updatedData.isRecurring || false,
    });
  };

  const handleSetCurrency = async (newCurrency) => {
    setCurrency(newCurrency);
    const userRef = doc(db, "users", currentUser.uid);
    await setDoc(userRef, { preferences: { currency: newCurrency } }, { merge: true });
  };

  const handleSetTheme = async (newTheme) => {
    setTheme(newTheme);
    const userRef = doc(db, "users", currentUser.uid);
    await setDoc(userRef, { preferences: { theme: newTheme } }, { merge: true });
  };

  const deleteSubcollection = async (subcollectionName) => {
    const subRef = collection(db, "users", currentUser.uid, subcollectionName);
    const snapshot = await getDocs(subRef);
    const docs = snapshot.docs;
    const CHUNK_SIZE = 400;

    for (let i = 0; i < docs.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      docs.slice(i, i + CHUNK_SIZE).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    return docs.length;
  };

  const handleClearAllData = async () => {
    if (!currentUser) return;
    await deleteSubcollection("transactions");
    await deleteSubcollection("debtHolders");
    await deleteSubcollection("cards");
    try {
      await deleteDoc(doc(db, "users", currentUser.uid, "settings", "notifications"));
    } catch {
      // Ignore if notification settings doc doesn't exist or isn't permitted by rules
    }
    setTransactions([]);
    setDebtHolders([]);
    setCards([]);
  };

  const [cards, setCards] = useState([]);
  const [isCardsLoaded, setIsCardsLoaded] = useState(!FEATURES.CARDS);
  useEffect(() => {
    if (!currentUser || !FEATURES.CARDS) return;
    const cardsRef = collection(db, "users", currentUser.uid, "cards");
    const unsubscribeCards = onSnapshot(cardsRef, (snapshot) => {
      setCards(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setIsCardsLoaded(true);
    });
    return () => unsubscribeCards();
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser || !FEATURES.CARDS) return;
    // Show onboarding if data is loaded AND no cards exist AND user hasn't seen it
    const onboardingKey = `hasSeenOnboarding_${currentUser.uid}`;
    const hasSeenOnboarding = localStorage.getItem(onboardingKey);
    if (isCardsLoaded && cards && cards.length === 0 && !hasSeenOnboarding) {
      setIsOnboardingOpen(true);
    }
  }, [isCardsLoaded, cards, currentUser]);

  const handleCloseOnboarding = () => {
    setIsOnboardingOpen(false);
    if (currentUser) {
      const onboardingKey = `hasSeenOnboarding_${currentUser.uid}`;
      localStorage.setItem(onboardingKey, 'true');
    }
  };

  const handleAddCard = async (newCard) => {
    if (!FEATURES.CARDS) return;
    await addDoc(collection(db, "users", currentUser.uid, "cards"), {
      ...newCard, spent: 0, frozen: false, security: { online: true, atm: true, international: false }
    });
  };

  const handleUpdateCard = async (updatedCard) => {
    if (!FEATURES.CARDS) return;
    await updateDoc(doc(db, "users", currentUser.uid, "cards", updatedCard.id), updatedCard);
  };

  const handleDeleteCard = async (cardId) => {
    if (!FEATURES.CARDS) return;
    await deleteDoc(doc(db, "users", currentUser.uid, "cards", cardId));
  };

  const [debtHolders, setDebtHolders] = useState([]);
  const [debtHoldersError, setDebtHoldersError] = useState('');
  useEffect(() => {
    if (!currentUser) return;
    const debtHoldersRef = collection(db, "users", currentUser.uid, "debtHolders");
    const qDebts = query(debtHoldersRef, orderBy("createdAt", "desc"));
    const unsubscribeDebts = onSnapshot(
      qDebts,
      (snapshot) => {
        setDebtHolders(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        setDebtHoldersError('');
      },
      (err) => {
        console.error('DebtHolders snapshot error:', err);
        setDebtHoldersError(
          err.code === 'permission-denied'
            ? 'Firestore permission denied. Please deploy the updated firestore.rules.'
            : 'Could not load debt holders right now.'
        );
      }
    );
    return () => unsubscribeDebts();
  }, [currentUser]);

  const handleAddDebtHolder = async (data) => {
    const cleanName = data.name.trim().replace(/\s+/g, ' ');
    const targetKey = normalizeHolderName(cleanName);
    const matching = debtHolders.filter((h) => normalizeHolderName(h.name) === targetKey);
    const newEntry = createHistoryEntry({
      amount: data.amount,
      date: data.date,
      note: data.note || '',
      settled: false,
    });

    if (matching.length > 0) {
      // Prefer an unsettled entry as primary, otherwise reuse the first settled entry
      const sorted = [...matching].sort((a, b) => Number(Boolean(a.settled)) - Number(Boolean(b.settled)));
      const primary = sorted[0];
      const duplicates = sorted.slice(1);

      const combinedHistory = sortHistoryNewest([
        newEntry,
        ...matching.flatMap((h) => getHolderHistory(h)),
      ]);
      const { amount: newAmount, settled: isSettled } = computeBalanceFromHistory(combinedHistory);

      const batch = writeBatch(db);
      const primaryRef = doc(db, "users", currentUser.uid, "debtHolders", primary.id);

      batch.update(primaryRef, {
        name: primary.name || cleanName,
        amount: newAmount,
        date: combinedHistory[0]?.date || data.date,
        note: data.note || primary.note || '',
        settled: isSettled,
        settledAt: isSettled ? (primary.settledAt || new Date().toISOString()) : null,
        history: combinedHistory,
        updatedAt: new Date().toISOString(),
      });

      duplicates.forEach((dup) => {
        batch.delete(doc(db, "users", currentUser.uid, "debtHolders", dup.id));
      });

      await batch.commit();
      return;
    }

    await addDoc(collection(db, "users", currentUser.uid, "debtHolders"), {
      name: cleanName,
      amount: Number(data.amount),
      date: data.date,
      note: data.note || '',
      settled: false,
      settledAt: null,
      history: [newEntry],
      createdAt: new Date().toISOString(),
    });
  };

  const handleUpdateDebtHolder = async (debtHolderId, updatedData, duplicateIds = []) => {
    const primary = debtHolders.find((h) => h.id === debtHolderId);
    const groupDocs = debtHolders.filter(
      (h) => h.id === debtHolderId || duplicateIds.includes(h.id)
    );
    const existingHistory = sortHistoryNewest(
      groupDocs.flatMap((h) => getHolderHistory(h))
    );

    const nowIso = new Date().toISOString();
    let nextHistory = existingHistory;

    if (updatedData.toggleSettled) {
      const markAsSettled = Boolean(updatedData.settled);
      if (markAsSettled) {
        nextHistory = existingHistory.map((e) =>
          e.settled ? e : { ...e, settled: true, settledAt: nowIso }
        );
      } else {
        // Reopen the most recent settled batch (or all entries if none are active)
        const latestSettledAt = existingHistory.find((e) => e.settled)?.settledAt || null;
        nextHistory = existingHistory.map((e) => {
          if (!latestSettledAt || e.settledAt === latestSettledAt) {
            return { ...e, settled: false, settledAt: null };
          }
          return e;
        });
      }
    } else if (updatedData.amount !== undefined) {
      const targetAmount = Number(updatedData.amount);
      if (existingHistory.length === 1) {
        nextHistory = [
          {
            ...existingHistory[0],
            amount: targetAmount,
            date: updatedData.date || existingHistory[0].date,
            note: updatedData.note !== undefined ? updatedData.note : existingHistory[0].note,
          },
        ];
      } else {
        const currentTotal = computeBalanceFromHistory(existingHistory).amount;
        const diff = Number((targetAmount - currentTotal).toFixed(2));
        if (Math.abs(diff) > 0.001) {
          nextHistory = sortHistoryNewest([
            createHistoryEntry({
              amount: diff,
              date: updatedData.date || nowIso,
              note: 'Manual adjustment',
              settled: Boolean(updatedData.settled),
              isAdjustment: true,
            }),
            ...existingHistory,
          ]);
        }
      }
    }

    const cleanName = updatedData.name
      ? updatedData.name.trim().replace(/\s+/g, ' ')
      : primary?.name || '';
    const targetKey = normalizeHolderName(cleanName);
    const otherMatches = targetKey
      ? debtHolders.filter(
          (h) =>
            h.id !== debtHolderId &&
            !duplicateIds.includes(h.id) &&
            normalizeHolderName(h.name) === targetKey
        )
      : [];

    if (otherMatches.length > 0) {
      const target = otherMatches[0];
      const extraDuplicates = otherMatches.slice(1);
      const mergedHistory = sortHistoryNewest([
        ...nextHistory,
        ...otherMatches.flatMap((h) => getHolderHistory(h)),
      ]);
      const { amount: mergedAmount, settled: mergedSettled } = computeBalanceFromHistory(mergedHistory);

      const batch = writeBatch(db);
      batch.update(doc(db, "users", currentUser.uid, "debtHolders", target.id), {
        name: target.name,
        amount: mergedAmount,
        date: mergedHistory[0]?.date || updatedData.date || target.date,
        note: updatedData.note !== undefined ? updatedData.note : (target.note || ''),
        settled: mergedSettled,
        settledAt: mergedSettled ? (target.settledAt || nowIso) : null,
        history: mergedHistory,
        updatedAt: nowIso,
      });
      batch.delete(doc(db, "users", currentUser.uid, "debtHolders", debtHolderId));
      duplicateIds.forEach((dupId) => {
        batch.delete(doc(db, "users", currentUser.uid, "debtHolders", dupId));
      });
      extraDuplicates.forEach((dup) => {
        batch.delete(doc(db, "users", currentUser.uid, "debtHolders", dup.id));
      });
      await batch.commit();
      return;
    }

    const { amount: finalAmount, settled: finalSettled } = computeBalanceFromHistory(nextHistory);
    const batch = writeBatch(db);
    batch.update(doc(db, "users", currentUser.uid, "debtHolders", debtHolderId), {
      name: cleanName,
      amount: finalAmount,
      date: nextHistory[0]?.date || updatedData.date || primary?.date || nowIso,
      note: updatedData.note !== undefined ? updatedData.note : (primary?.note || ''),
      settled: finalSettled,
      settledAt: finalSettled ? (updatedData.settledAt || nowIso) : null,
      history: nextHistory,
      updatedAt: nowIso,
    });
    duplicateIds.forEach((dupId) => {
      batch.delete(doc(db, "users", currentUser.uid, "debtHolders", dupId));
    });
    await batch.commit();
  };

  const handleToggleDebtHistoryEntrySettled = async (debtHolderId, entryId, duplicateIds = []) => {
    const groupDocs = debtHolders.filter(
      (h) => h.id === debtHolderId || duplicateIds.includes(h.id)
    );
    const existingHistory = sortHistoryNewest(
      groupDocs.flatMap((h) => getHolderHistory(h))
    );
    const nowIso = new Date().toISOString();
    const nextHistory = existingHistory.map((entry) => {
      if (entry.id !== entryId) return entry;
      const nextSettled = !entry.settled;
      return {
        ...entry,
        settled: nextSettled,
        settledAt: nextSettled ? nowIso : null,
      };
    });

    const { amount: nextAmount, settled: nextSettled } = computeBalanceFromHistory(nextHistory);
    const batch = writeBatch(db);
    batch.update(doc(db, "users", currentUser.uid, "debtHolders", debtHolderId), {
      amount: nextAmount,
      settled: nextSettled,
      settledAt: nextSettled ? nowIso : null,
      history: nextHistory,
      updatedAt: nowIso,
    });
    duplicateIds.forEach((dupId) => {
      batch.delete(doc(db, "users", currentUser.uid, "debtHolders", dupId));
    });
    await batch.commit();
  };

  const handleDeleteDebtHistoryEntry = async (debtHolderId, entryId, duplicateIds = []) => {
    const groupDocs = debtHolders.filter(
      (h) => h.id === debtHolderId || duplicateIds.includes(h.id)
    );
    const existingHistory = sortHistoryNewest(
      groupDocs.flatMap((h) => getHolderHistory(h))
    );
    const remainingHistory = existingHistory.filter((entry) => entry.id !== entryId);

    const batch = writeBatch(db);
    if (remainingHistory.length === 0) {
      batch.delete(doc(db, "users", currentUser.uid, "debtHolders", debtHolderId));
      duplicateIds.forEach((dupId) => {
        batch.delete(doc(db, "users", currentUser.uid, "debtHolders", dupId));
      });
      await batch.commit();
      return;
    }

    const { amount: nextAmount, settled: nextSettled } = computeBalanceFromHistory(remainingHistory);
    const latestNote = remainingHistory.find((e) => (e.note || '').trim())?.note || '';

    batch.update(doc(db, "users", currentUser.uid, "debtHolders", debtHolderId), {
      amount: nextAmount,
      date: remainingHistory[0].date,
      note: latestNote,
      settled: nextSettled,
      settledAt: nextSettled ? new Date().toISOString() : null,
      history: remainingHistory,
      updatedAt: new Date().toISOString(),
    });
    duplicateIds.forEach((dupId) => {
      batch.delete(doc(db, "users", currentUser.uid, "debtHolders", dupId));
    });
    await batch.commit();
  };

  const handleDeleteDebtHolder = async (debtHolderId, duplicateIds = []) => {
    const batch = writeBatch(db);
    batch.delete(doc(db, "users", currentUser.uid, "debtHolders", debtHolderId));
    duplicateIds.forEach((dupId) => {
      batch.delete(doc(db, "users", currentUser.uid, "debtHolders", dupId));
    });
    await batch.commit();
  };

  const handleMergeDuplicateDebtHolders = async () => {
    const groups = new Map();
    debtHolders.forEach((h) => {
      const key = normalizeHolderName(h.name);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(h);
    });

    const batch = writeBatch(db);
    let hasMerges = false;

    groups.forEach((items) => {
      if (items.length <= 1) return;
      hasMerges = true;
      const sorted = [...items].sort((a, b) => Number(Boolean(a.settled)) - Number(Boolean(b.settled)));
      const primary = sorted[0];
      const duplicates = sorted.slice(1);
      const mergedHistory = sortHistoryNewest(items.flatMap((i) => getHolderHistory(i)));
      const { amount: mergedAmount, settled: mergedSettled } = computeBalanceFromHistory(mergedHistory);
      const latestNote = mergedHistory.find((e) => (e.note || '').trim())?.note || '';

      batch.update(doc(db, "users", currentUser.uid, "debtHolders", primary.id), {
        amount: mergedAmount,
        note: latestNote,
        date: mergedHistory[0]?.date || primary.date || new Date().toISOString(),
        settled: mergedSettled,
        settledAt: mergedSettled ? (primary.settledAt || new Date().toISOString()) : null,
        history: mergedHistory,
        updatedAt: new Date().toISOString(),
      });

      duplicates.forEach((dup) => {
        batch.delete(doc(db, "users", currentUser.uid, "debtHolders", dup.id));
      });
    });

    if (hasMerges) await batch.commit();
  };

  // Lightweight page transition using shared motionConfig
  const pageVariants = {
    initial: PV.initial,
    animate: PV.animate,
    exit: PV.exit,
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white flex justify-center font-sans selection:bg-neon-green/30">
      <Sidebar
        isPremium={userProfile.isPremium}
        onOpenPremium={() => setIsPremiumModalOpen(true)}
      />
      <main className="w-full md:pl-64 min-h-screen transition-all duration-300">
        <MobileHeader
          user={userProfile}
          notifications={notifications}
          unreadCount={unreadCount}
          readIds={readIds}
          markAsRead={markAsRead}
          markAllRead={markAllRead}
          clearAll={clearAll}
        />
        <div className="w-full max-w-7xl mx-auto relative min-h-screen overflow-x-hidden border-x border-white/5 md:border-none pt-20 md:pt-20 bg-[#050505]">
          <AnimatePresence mode="wait" onExitComplete={() => window.scrollTo(0, 0)}>
            <motion.div
              key={location.pathname}
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="w-full min-h-screen bg-[#050505] will-change-[transform,opacity]"
            >
              <Suspense fallback={<ViewLoading />}>
                <Routes location={location}>
                  <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  <Route path="/dashboard" element={
                    <Dashboard
                      transactions={transactions}
                      onAddTransaction={handleAddTransaction}
                      onDeleteTransaction={handleDeleteTransaction}
                      onEditTransaction={handleEditTransaction}
                      currency={currency}
                      user={userProfile}
                      cards={cards}
                      isCardsLoaded={isCardsLoaded}
                      onUpdateProfile={handleUpdateProfile}
                      onOpenPremium={() => setIsPremiumModalOpen(true)}
                    />
                  } />
                  <Route path="/analytics" element={<Analytics transactions={transactions} currency={currency} />} />
                  {FEATURES.CARDS && (
                    <Route path="/cards" element={
                      <Cards
                        currency={currency}
                        cards={cards}
                        transactions={transactions}
                        onAddCard={handleAddCard}
                        onUpdateCard={handleUpdateCard}
                        onDeleteCard={handleDeleteCard}
                      />
                    } />
                  )}
                  <Route path="/debt-holders" element={
                    <DebtHolders
                      currency={currency}
                      debtHolders={debtHolders}
                      onAddDebtHolder={handleAddDebtHolder}
                      onUpdateDebtHolder={handleUpdateDebtHolder}
                      onDeleteDebtHolder={handleDeleteDebtHolder}
                      onDeleteHistoryEntry={handleDeleteDebtHistoryEntry}
                      onToggleHistoryEntrySettled={handleToggleDebtHistoryEntrySettled}
                      onMergeDuplicates={handleMergeDuplicateDebtHolders}
                      error={debtHoldersError}
                    />
                  } />
                  <Route path="/profile" element={
                    <Profile
                      currency={currency}
                      setCurrency={handleSetCurrency}
                      theme={theme}
                      setTheme={handleSetTheme}
                      user={userProfile}
                      setUser={handleUpdateProfile}
                      onClearAllData={handleClearAllData}
                    />
                  } />
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
              </Suspense>
            </motion.div>
          </AnimatePresence>
          <BottomNav />
        </div>
      </main>

      <OnboardingModal
        isOpen={isOnboardingOpen}
        onClose={handleCloseOnboarding}
      />

      {FEATURES.PREMIUM_GATES && (
        <PremiumModal
          isOpen={isPremiumModalOpen}
          onClose={() => setIsPremiumModalOpen(false)}
          onUpgrade={() => { handleUpdateProfile({ isPremium: true }); setIsPremiumModalOpen(false); }}
        />
      )}
    </div>
  );
}

function App() {
  const [authView, setAuthView] = useState('login');
  const [showSplash, setShowSplash] = useState(
    !sessionStorage.getItem('splashShown')
  );

  const handleSplashComplete = () => {
    sessionStorage.setItem('splashShown', '1');
    setShowSplash(false);
  };

  return (
    <AuthProvider>
      <AnimatePresence>
        {showSplash && <SplashScreen onComplete={handleSplashComplete} />}
      </AnimatePresence>
      {!showSplash && <AuthWrapper authView={authView} setAuthView={setAuthView} />}
    </AuthProvider>
  );
}

function AuthWrapper({ authView, setAuthView }) {
  const { currentUser } = useAuth();
  if (currentUser) return <AuthenticatedApp />;
  return authView === 'login'
    ? <Login toggleView={setAuthView} />
    : <Signup toggleView={setAuthView} />;
}

export default App;
