export const normalizeHolderName = (value = '') =>
    String(value).trim().replace(/\s+/g, ' ').toLowerCase();

export const formatAmount = (value) => {
    const num = Number(value) || 0;
    return num.toLocaleString(undefined, {
        minimumFractionDigits: num % 1 !== 0 ? 2 : 0,
        maximumFractionDigits: 2,
    });
};

export const createHistoryEntry = ({ amount, date, note = '', settled = false, settledAt = null, isAdjustment = false }) => {
    const uniqueId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    return {
        id: uniqueId,
        amount: Number(amount) || 0,
        date: date || new Date().toISOString(),
        note: (note || '').trim(),
        settled: Boolean(settled),
        settledAt: settled ? (settledAt || new Date().toISOString()) : null,
        isAdjustment: Boolean(isAdjustment),
        createdAt: new Date().toISOString(),
    };
};

export const sortHistoryNewest = (history = []) =>
    [...history].sort(
        (a, b) => new Date(b.date || b.createdAt || 0) - new Date(a.date || a.createdAt || 0)
    );

export const getHolderHistory = (holder) => {
    if (Array.isArray(holder?.history) && holder.history.length > 0) {
        return sortHistoryNewest(
            holder.history.map((entry, idx) => ({
                id: entry.id || `${holder.id || 'h'}-${idx}`,
                amount: Number(entry.amount) || 0,
                date: entry.date || entry.createdAt || holder.date || holder.createdAt,
                note: entry.note || '',
                settled: entry.settled !== undefined ? Boolean(entry.settled) : Boolean(holder.settled),
                settledAt: entry.settledAt || null,
                isAdjustment: Boolean(entry.isAdjustment),
                createdAt: entry.createdAt || entry.date || holder.createdAt || new Date().toISOString(),
            }))
        );
    }

    if (!holder) return [];

    return [
        {
            id: `legacy-${holder.id || 'entry'}`,
            amount: Number(holder.amount) || 0,
            date: holder.date || holder.createdAt || new Date().toISOString(),
            note: holder.note || '',
            settled: Boolean(holder.settled),
            settledAt: holder.settledAt || null,
            isAdjustment: false,
            createdAt: holder.createdAt || holder.date || new Date().toISOString(),
        },
    ];
};

export const computeBalanceFromHistory = (history = []) => {
    const active = history.filter((e) => !e.settled);
    if (active.length > 0) {
        return {
            settled: false,
            amount: active.reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
        };
    }
    return {
        settled: true,
        amount: history.reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    };
};
