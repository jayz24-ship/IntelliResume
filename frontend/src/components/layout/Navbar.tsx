import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Briefcase, LogOut, Menu, Sparkles, User as UserIcon, Users, X } from 'lucide-react';
import { useAuth } from '../../context/auth-context';
import { EASE_OUT } from '../../lib/motion';

interface NavItem {
    name: string;
    href: string;
    icon: typeof Briefcase;
}

/**
 * Shared product chrome — reproduces the Stitch header:
 * fixed 64px bar, `bg-surface/85` + backdrop blur, capsule nav with a
 * sliding violet active pill, telemetry beacon, identity chip, icon actions.
 */
export const Navbar = () => {
    const { user, logout } = useAuth();
    const location = useLocation();
    const [mobileOpen, setMobileOpen] = useState(false);

    if (!user) return null;

    const navigation: NavItem[] =
        user.role === 'recruiter'
            ? [
                  { name: 'Candidate Explorer', href: '/recruiter', icon: Users },
                  { name: 'All Jobs', href: '/jobs', icon: Briefcase },
                  { name: 'Profile', href: '/profile', icon: UserIcon },
              ]
            : [
                  { name: 'All Jobs', href: '/jobs', icon: Briefcase },
                  { name: 'Matched Jobs', href: '/matched-jobs', icon: Sparkles },
                  { name: 'Profile', href: '/profile', icon: UserIcon },
              ];

    const isActive = (href: string) => location.pathname === href;
    const initials = user.name?.trim()?.charAt(0)?.toUpperCase() || 'U';

    return (
        <header className="fixed top-0 z-50 w-full bg-surface/85 shadow-header backdrop-blur-xl">
            <div className="flex h-16 w-full items-center justify-between px-gutter-mobile md:px-gutter">
                {/* Identity + primary navigation */}
                <div className="flex items-center gap-space-lg">
                    <Link to={user.role === 'recruiter' ? '/recruiter' : '/jobs'} className="group flex items-center gap-space-sm">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-strong shadow-glow transition-transform duration-300 group-hover:scale-105">
                            <Sparkles className="h-[18px] w-[18px] text-on-brand-container" strokeWidth={2.2} />
                        </div>
                        <span className="font-display text-headline-sm leading-none tracking-tight text-on-surface">
                            Intelli<span className="text-brand">Resume</span>
                        </span>
                    </Link>

                    <div className="hidden h-5 w-px bg-outline-variant/30 md:block" />

                    <nav className="hidden items-center gap-space-xs rounded-full bg-surface-container-lowest/80 p-1 md:flex">
                        {navigation.map((item) => {
                            const active = isActive(item.href);
                            return (
                                <Link
                                    key={item.name}
                                    to={item.href}
                                    aria-current={active ? 'page' : undefined}
                                    className={`relative flex items-center gap-space-xs rounded-full px-space-md py-1.5 font-display text-title-sm transition-colors duration-200 ${
                                        active
                                            ? 'text-on-brand-container'
                                            : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                                    }`}
                                >
                                    {active && (
                                        <motion.span
                                            layoutId="nav-active-pill"
                                            className="absolute inset-0 rounded-full bg-brand-strong shadow-glow-soft"
                                            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                                        />
                                    )}
                                    <item.icon className="relative z-10 h-[15px] w-[15px]" strokeWidth={2.1} />
                                    <span className="relative z-10">{item.name}</span>
                                </Link>
                            );
                        })}
                    </nav>
                </div>

                {/* Telemetry, identity, actions */}
                <div className="flex items-center gap-space-md">
                    <div className="hidden items-center gap-2 rounded-full bg-surface-container-low px-space-md py-1 lg:flex">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-brand shadow-[0_0_8px_#cbbeff]" />
                        <span className="font-display text-label-sm uppercase tracking-wider text-on-surface-variant">
                            Qdrant Live • 12ms
                        </span>
                    </div>

                    <Link
                        to="/profile"
                        className="flex items-center gap-space-xs rounded-full bg-surface-container-low py-1 pl-space-sm pr-1.5 transition-colors hover:bg-surface-container-high"
                    >
                        <span className="hidden font-display text-label-md text-on-surface sm:inline-block">
                            {user.name?.trim() || 'Account'}
                        </span>
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand font-display text-label-md font-bold text-on-brand">
                            {initials}
                        </span>
                    </Link>

                    <div className="flex items-center gap-1">
                        <button
                            type="button"
                            onClick={logout}
                            aria-label="Sign out"
                            title="Sign out"
                            className="flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-error"
                        >
                            <LogOut className="h-[18px] w-[18px]" strokeWidth={2} />
                        </button>
                        <button
                            type="button"
                            onClick={() => setMobileOpen((prev) => !prev)}
                            aria-label="Toggle navigation menu"
                            aria-expanded={mobileOpen}
                            className="flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface md:hidden"
                        >
                            {mobileOpen ? <X className="h-[19px] w-[19px]" /> : <Menu className="h-[19px] w-[19px]" />}
                        </button>
                    </div>
                </div>
            </div>

            <AnimatePresence initial={false}>
                {mobileOpen && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: EASE_OUT }}
                        className="overflow-hidden border-t border-white/5 bg-surface-container-lowest md:hidden"
                    >
                        <div className="space-y-1 px-gutter-mobile py-space-md">
                            {navigation.map((item) => {
                                const active = isActive(item.href);
                                return (
                                    <Link
                                        key={item.name}
                                        to={item.href}
                                        onClick={() => setMobileOpen(false)}
                                        className={`flex items-center gap-space-sm rounded-2xl px-space-md py-2.5 font-display text-title-sm transition-colors ${
                                            active
                                                ? 'bg-brand-strong text-on-brand-container shadow-glow-soft'
                                                : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                                        }`}
                                    >
                                        <item.icon className="h-4 w-4" strokeWidth={2.1} />
                                        {item.name}
                                    </Link>
                                );
                            })}
                            <button
                                type="button"
                                onClick={logout}
                                className="mt-2 flex w-full items-center gap-space-sm rounded-2xl px-space-md py-2.5 font-display text-title-sm text-error transition-colors hover:bg-error-container/30"
                            >
                                <LogOut className="h-4 w-4" strokeWidth={2.1} />
                                Sign out
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </header>
    );
};
