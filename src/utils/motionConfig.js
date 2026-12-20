/**
 * motionConfig.js
 * Shared, silky GPU-composited animation presets.
 * Automatically tones down motion when "Reduce Motion" is enabled
 * or on low-core devices.
 */

const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const isLowEnd =
    prefersReducedMotion ||
    (typeof navigator !== 'undefined' && navigator.hardwareConcurrency <= 4);

const isMobileViewport =
    typeof window !== 'undefined' && window.innerWidth < 768;

// Native iOS/Android-style deceleration curve (fast start, soft landing)
export const SMOOTH_EASE = [0.22, 1, 0.36, 1];
export const SNAPPY_SPRING = { type: 'spring', stiffness: 420, damping: 34, mass: 0.7 };

// Transition presets
export const FAST = {
    duration: prefersReducedMotion ? 0.01 : isLowEnd || isMobileViewport ? 0.14 : 0.18,
    ease: SMOOTH_EASE,
};
export const NORMAL = {
    duration: prefersReducedMotion ? 0.01 : isLowEnd || isMobileViewport ? 0.18 : 0.24,
    ease: SMOOTH_EASE,
};
export const SLOW = {
    duration: prefersReducedMotion ? 0.01 : isLowEnd || isMobileViewport ? 0.24 : 0.34,
    ease: SMOOTH_EASE,
};

// Subtle Y lift distance — avoids exaggerated jump on phones
const Y = prefersReducedMotion ? 0 : isLowEnd || isMobileViewport ? 6 : 10;

/**
 * Stagger container — wraps a list of animated cards.
 */
export const containerVariants = {
    hidden: { opacity: 0 },
    show: {
        opacity: 1,
        transition: {
            staggerChildren: prefersReducedMotion ? 0 : isLowEnd || isMobileViewport ? 0.025 : 0.04,
            delayChildren: 0,
        },
    },
};

/**
 * Single item inside a stagger container (transform + opacity only).
 */
export const itemVariants = {
    hidden: { opacity: 0, y: Y },
    show: {
        opacity: 1,
        y: 0,
        transition: FAST,
    },
};

/**
 * Fade + subtle lift — used for headers/standalone cards.
 */
export const fadeUp = {
    initial: { opacity: 0, y: Y },
    animate: { opacity: 1, y: 0, transition: NORMAL },
    exit: { opacity: 0, y: -Y / 2, transition: FAST },
};

/**
 * Modal overlay backdrop.
 */
export const backdropVariants = {
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: FAST },
    exit: { opacity: 0, transition: FAST },
};

/**
 * Modal panel content.
 */
export const modalVariants = {
    initial: { opacity: 0, y: prefersReducedMotion ? 0 : 12 },
    animate: { opacity: 1, y: 0, transition: NORMAL },
    exit: { opacity: 0, y: prefersReducedMotion ? 0 : 8, transition: FAST },
};

/**
 * Page-level transition (used in App.jsx route wrapper).
 */
export const pageVariants = {
    initial: { opacity: 0, y: prefersReducedMotion ? 0 : 6 },
    animate: { opacity: 1, y: 0, transition: NORMAL },
    exit: { opacity: 0, transition: { duration: prefersReducedMotion ? 0.01 : 0.12, ease: SMOOTH_EASE } },
};

export { isLowEnd, prefersReducedMotion };
