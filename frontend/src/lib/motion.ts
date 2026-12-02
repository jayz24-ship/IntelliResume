import type { Transition, Variants } from 'framer-motion';

/**
 * Motion language extracted from the Stitch "Interactive Scroll & Motion" screen.
 * The signature reveal curve is cubic-bezier(0.16, 1, 0.3, 1).
 */
export const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const EASE_STD: [number, number, number, number] = [0.4, 0, 0.2, 1];

export const springSoft: Transition = { type: 'spring', stiffness: 260, damping: 26 };
export const springPill: Transition = { type: 'spring', stiffness: 380, damping: 32 };

/** Hero staggered entrance: badge -> headline -> subtext -> CTAs -> trust strip. */
export const heroContainer: Variants = {
    hidden: { opacity: 0 },
    show: {
        opacity: 1,
        transition: { staggerChildren: 0.09, delayChildren: 0.05 },
    },
};

export const heroItem: Variants = {
    hidden: { opacity: 0, y: 22, scale: 0.985 },
    show: {
        opacity: 1,
        y: 0,
        scale: 1,
        transition: { duration: 0.6, ease: EASE_OUT },
    },
};

/** Bento / feature grid: 0.08s stagger, `once` viewport. */
export const bentoContainer: Variants = {
    hidden: {},
    show: { transition: { staggerChildren: 0.08 } },
};

export const bentoItem: Variants = {
    hidden: { opacity: 0, y: 26 },
    show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_OUT } },
};

/** List rows (job cards, chat bubbles). */
export const listContainer: Variants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

export const listItem: Variants = {
    hidden: { opacity: 0, y: 12 },
    show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE_OUT } },
};

/** Auth card mount. */
export const cardMount: Variants = {
    hidden: { opacity: 0, y: 16 },
    show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE_OUT } },
};

/** Error alert shake. */
export const errorShake = {
    initial: { opacity: 0, y: -6 },
    animate: { opacity: 1, y: 0, x: [0, -8, 8, -6, 6, 0] },
    exit: { opacity: 0, y: -6 },
} as const;

/** Accordion expansion. */
export const accordion = {
    collapsed: { height: 0, opacity: 0, transition: { duration: 0.3, ease: EASE_STD } },
    expanded: { height: 'auto', opacity: 1, transition: { duration: 0.35, ease: EASE_OUT } },
} as const;

/** Shared viewport config for `whileInView` reveals. */
export const revealViewport = { once: true, amount: 0.2 } as const;
