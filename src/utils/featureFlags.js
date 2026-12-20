/**
 * Central feature flags for CashFlow.
 * Toggle flags here to enable/disable modules without deleting code.
 */
export const FEATURES = {
    // Card CRUD, card filters, card-based limits, and card notifications.
    // Disabled for now — will be rolled out in an upcoming version.
    CARDS: false,

    // Premium paywall cards & PRO gates (e.g., receipt scanner).
    // Disabled so all features are free and available to every user.
    PREMIUM_GATES: false,
};
