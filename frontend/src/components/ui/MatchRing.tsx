import { motion } from 'framer-motion';
import { cn } from '../../utils/cn';
import { EASE_OUT } from '../../lib/motion';

interface MatchRingProps {
    /** 0 – 100 match score. */
    score: number;
    /** Rendered diameter in pixels. */
    size?: number;
    className?: string;
    strokeWidth?: number;
}

const toneFor = (score: number) => {
    if (score >= 90) return '#cbbeff';
    if (score >= 75) return '#cfbdff';
    if (score >= 50) return '#ccbeff';
    return '#938ea2';
};

/**
 * Circular cosine-similarity gauge used by the Matched Jobs feed.
 * Radii mirror the Stitch markup: r = 15.9155 (circumference ≈ 100).
 */
export const MatchRing = ({ score, size = 48, className, strokeWidth = 3.5 }: MatchRingProps) => {
    const clamped = Math.max(0, Math.min(100, Math.round(score)));
    const tone = toneFor(clamped);

    return (
        <div className={cn('relative shrink-0', className)} style={{ width: size, height: size }}>
            <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                <circle
                    cx="18"
                    cy="18"
                    r="15.9155"
                    fill="none"
                    strokeWidth={strokeWidth}
                    className="stroke-surface-container-highest"
                />
                <motion.circle
                    cx="18"
                    cy="18"
                    r="15.9155"
                    fill="none"
                    stroke={tone}
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    strokeDasharray="100 100"
                    initial={{ strokeDashoffset: 100 }}
                    animate={{ strokeDashoffset: 100 - clamped }}
                    transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.12 }}
                    style={{ filter: `drop-shadow(0 0 6px ${tone}90)` }}
                />
            </svg>
            <span
                className="absolute inset-0 flex items-center justify-center font-display font-bold text-on-surface"
                style={{ fontSize: Math.max(10, Math.round(size * 0.27)) }}
            >
                {clamped}%
            </span>
            <span className="sr-only">{clamped}% match</span>
        </div>
    );
};
