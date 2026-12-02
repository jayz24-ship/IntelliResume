import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    Database,
    Eye,
    EyeOff,
    Gauge,
    Layers,
    Lock,
    Mail,
    ShieldCheck,
    Sparkles,
    X,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth, type User } from '../../context/auth-context';
import { EASE_OUT, cardMount } from '../../lib/motion';

const TELEMETRY: TelemetryRow[] = [
    {
        icon: Layers,
        title: 'Qdrant Vector Cluster',
        badge: 'LIVE',
        meta: '768-dim semantic similarity pipeline',
        metric: '99.98%',
        metricLabel: 'F1 Score',
        accent: 'brand',
    },
    {
        icon: Database,
        title: 'ATS Ingestion Bridges',
        meta: 'Greenhouse • Lever • Ashby',
        trailing: 'Sync',
        accent: 'secondary',
    },
    {
        icon: Lock,
        title: 'Decentralized Vault',
        meta: 'Zero-Knowledge Encrypted Keyrings',
        accent: 'neutral',
    },
];

const COMPLIANCE = ['SOC-2 Type II Certified', '256-Bit AES Vector Isolation', 'GDPR & CCPA Compliant'];

interface TelemetryRow {
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    title: string;
    badge?: string;
    meta: string;
    metric?: string;
    metricLabel?: string;
    trailing?: string;
    accent: 'brand' | 'secondary' | 'neutral';
}

export const LoginPage = () => {
    const navigate = useNavigate();
    const { login } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [rememberDevice, setRememberDevice] = useState(true);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const emailLooksValid = email.includes('@') && email.includes('.');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);

        try {
            const formBody = new URLSearchParams();
            formBody.append('username', email);
            formBody.append('password', password);

            const { data: tokenData } = await api.post<{ access_token: string; token_type: string }>(
                '/auth/login',
                formBody,
                { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
            );

            localStorage.setItem('token', tokenData.access_token);
            const { data: userData } = await api.get<User>('/users/me');
            login(tokenData.access_token, userData);
            navigate(userData.role === 'recruiter' ? '/recruiter' : '/jobs', { replace: true });
        } catch (err: unknown) {
            const detail =
                typeof err === 'object' &&
                err !== null &&
                'response' in err &&
                typeof (err as { response?: { data?: { detail?: string } } }).response?.data?.detail === 'string'
                    ? (err as { response: { data: { detail: string } } }).response.data.detail
                    : 'Login failed. Check your credentials and ensure the backend is running.';
            setError(detail);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="relative flex min-h-screen flex-col justify-between bg-surface-container-lowest text-on-surface selection:bg-brand-strong selection:text-on-brand-container">
            {/* Ambient auroras */}
            <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
                <div className="absolute -top-[20%] left-1/2 h-[500px] w-[700px] -translate-x-1/2 rounded-full bg-brand-strong/15 blur-[140px]" />
                <div className="absolute -bottom-[20%] left-1/2 h-[400px] w-[500px] -translate-x-1/2 rounded-full bg-secondary-container/10 blur-[160px]" />
            </div>

            {/* Header */}
            <header className="relative z-10 w-full px-gutter-mobile md:px-margin">
                <div className="flex h-20 w-full items-center justify-between">
                    <Link to="/" className="group flex items-center gap-space-sm">
                        <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-brand-strong/20 shadow-[0_0_20px_rgba(119,77,255,0.35)]">
                            <Sparkles className="h-5 w-5 text-brand" strokeWidth={2.2} />
                        </div>
                        <span className="font-display text-title-md font-bold tracking-tight text-on-surface">
                            Intelli<span className="text-brand">Resume</span>
                        </span>
                    </Link>
                    <Link
                        to="/"
                        className="flex items-center gap-space-xs rounded-full bg-surface-container/60 px-space-md py-space-xs font-display text-label-md text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
                    >
                        <ArrowLeft className="h-4 w-4" strokeWidth={2.1} />
                        <span>Back to Home</span>
                    </Link>
                </div>
            </header>

            <main className="relative z-10 flex w-full flex-1 flex-col justify-center px-gutter-mobile py-space-xl md:px-margin">
                <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-stretch gap-gutter lg:grid-cols-12">
                    {/* ── Left: telemetry column (5/12) ─────────────────── */}
                    <motion.div
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.55, ease: EASE_OUT }}
                        className="group relative flex flex-col justify-between overflow-hidden rounded-lg bg-surface-container-lowest/80 p-space-xl shadow-panel backdrop-blur-xl lg:col-span-5"
                    >
                        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brand-strong/20 blur-3xl" />
                        <div className="pointer-events-none absolute -left-16 bottom-10 h-48 w-48 rounded-full bg-secondary-container/15 blur-3xl" />

                        <div className="relative z-10 flex flex-col gap-space-lg">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-space-xs">
                                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-brand shadow-[0_0_10px_#cbbeff]" />
                                    <span className="font-display text-label-sm font-bold uppercase tracking-widest text-brand">
                                        Neural Auth Mesh
                                    </span>
                                </div>
                                <span className="rounded-full bg-surface-container-high px-space-sm py-0.5 font-display text-label-sm tracking-wider text-on-surface-variant">
                                    v2.4 Sovereign
                                </span>
                            </div>

                            <div className="space-y-space-xs">
                                <p className="font-display text-label-md uppercase tracking-wider text-outline">
                                    Intelligent Vector Workspace
                                </p>
                                <h2 className="font-display text-headline-md leading-snug tracking-tight text-on-surface">
                                    Autonomous Talent Ingestion Pipeline
                                </h2>
                                <p className="font-sans text-body-md text-on-surface-variant">
                                    Connect to your encrypted cluster. Continuous real-time vectorization matches
                                    sovereign engineering profiles against live multi-board ATS hooks.
                                </p>
                            </div>

                            <div className="space-y-space-sm pt-space-xs">
                                {TELEMETRY.map((item) => (
                                    <div
                                        key={item.title}
                                        className="flex items-center justify-between rounded-2xl bg-surface-container/60 p-space-md shadow-card transition-all duration-300 hover:bg-surface-container-high/70"
                                    >
                                        <div className="flex items-center gap-space-md">
                                            <div
                                                className={`flex h-10 w-10 items-center justify-center rounded-2xl ${
                                                    item.accent === 'brand'
                                                        ? 'bg-brand-strong/20 text-brand shadow-[0_0_16px_rgba(119,77,255,0.2)]'
                                                        : item.accent === 'secondary'
                                                          ? 'bg-secondary-container/20 text-secondary shadow-[0_0_16px_rgba(207,189,255,0.2)]'
                                                          : 'bg-surface-variant text-on-surface-variant'
                                                }`}
                                            >
                                                <item.icon className="h-5 w-5" strokeWidth={2} />
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-space-xs">
                                                    <span className="font-display text-title-sm font-semibold text-on-surface">
                                                        {item.title}
                                                    </span>
                                                    {item.badge && (
                                                        <span className="rounded bg-brand-strong/30 px-1.5 py-0.5 text-[10px] font-bold text-brand">
                                                            {item.badge}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="font-sans text-body-sm text-outline">{item.meta}</p>
                                            </div>
                                        </div>
                                        {item.metric ? (
                                            <div className="text-right">
                                                <span className="font-mono text-label-md text-brand">
                                                    {item.metric}
                                                </span>
                                                <p className="font-display text-label-sm text-outline">
                                                    {item.metricLabel}
                                                </p>
                                            </div>
                                        ) : item.trailing ? (
                                            <span className="flex items-center gap-1 text-[12px] font-semibold text-brand">
                                                <CheckCircle2 className="h-[15px] w-[15px]" strokeWidth={2.2} />
                                                {item.trailing}
                                            </span>
                                        ) : (
                                            <Lock className="h-[18px] w-[18px] text-outline" strokeWidth={2} />
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="relative z-10 mt-space-md pt-space-lg">
                            <div className="flex flex-col gap-space-sm rounded-2xl bg-surface-container-low p-space-md">
                                <div className="flex items-center justify-between font-display text-label-sm">
                                    <span className="flex items-center gap-1 text-on-surface-variant">
                                        <Gauge className="h-[14px] w-[14px] text-brand" strokeWidth={2.2} />
                                        Vector Match Latency
                                    </span>
                                    <span className="font-mono font-bold text-brand">14.2ms avg</span>
                                </div>
                                <svg
                                    className="h-9 w-full overflow-visible text-brand"
                                    fill="none"
                                    viewBox="0 0 280 36"
                                    aria-hidden="true"
                                >
                                    <defs>
                                        <linearGradient id="vectorGrad" x1="0" x2="0" y1="0" y2="1">
                                            <stop offset="0%" stopColor="#cbbeff" stopOpacity="0.35" />
                                            <stop offset="100%" stopColor="#cbbeff" stopOpacity="0" />
                                        </linearGradient>
                                    </defs>
                                    <path
                                        d="M0,28 L30,22 L65,26 L100,14 L135,19 L170,8 L205,17 L240,11 L280,4 L280,36 L0,36 Z"
                                        fill="url(#vectorGrad)"
                                    />
                                    <path
                                        d="M0,28 L30,22 L65,26 L100,14 L135,19 L170,8 L205,17 L240,11 L280,4"
                                        stroke="currentColor"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth="2"
                                    />
                                    <circle className="animate-ping" cx="280" cy="4" r="3.5" fill="#cbbeff" />
                                    <circle cx="280" cy="4" r="2.5" fill="#ffffff" />
                                </svg>
                            </div>
                        </div>
                    </motion.div>

                    {/* ── Right: auth card (7/12) ────────────────────────── */}
                    <motion.div
                        variants={cardMount}
                        initial="hidden"
                        animate="show"
                        className="relative flex flex-col justify-center overflow-hidden rounded-lg bg-surface-container-low/90 p-space-lg shadow-panel backdrop-blur-2xl md:p-space-xl lg:col-span-7"
                    >
                        <div className="pointer-events-none absolute -top-32 right-0 h-80 w-80 rounded-full bg-brand-strong/20 blur-[110px]" />

                        <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col gap-space-lg">
                            <div className="flex flex-col gap-space-xs">
                                <div className="inline-flex w-fit items-center gap-space-xs rounded-full bg-brand-strong/20 px-space-sm py-1 font-display text-label-sm font-semibold tracking-wider text-brand">
                                    <ShieldCheck className="h-[14px] w-[14px]" strokeWidth={2.2} />
                                    SECURE PASSKEY PORTAL
                                </div>
                                <h1 className="font-display text-headline-lg font-bold tracking-tight text-on-surface">
                                    Welcome back
                                </h1>
                                <p className="font-sans text-body-lg text-on-surface-variant">
                                    Sign in to orchestrate your sovereign career telemetry
                                </p>
                            </div>

                            {/* Error banner */}
                            <AnimatePresence initial={false}>
                                {error && (
                                    <motion.div
                                        key="login-error"
                                        initial={{ opacity: 0, y: -6 }}
                                        animate={{ opacity: 1, y: 0, x: [0, -8, 8, -6, 6, 0] }}
                                        exit={{ opacity: 0, y: -6 }}
                                        transition={{ duration: 0.45, ease: EASE_OUT }}
                                        role="alert"
                                        className="flex items-start gap-space-md rounded-2xl bg-error-container p-space-md text-on-error-container shadow-card"
                                    >
                                        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-error" strokeWidth={2.2} />
                                        <div className="min-w-0 flex-1">
                                            <h4 className="font-display text-title-sm font-semibold text-on-error-container">
                                                Authentication failure
                                            </h4>
                                            <p className="font-sans text-body-sm text-on-error-container/90">{error}</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setError('')}
                                            aria-label="Dismiss error"
                                            className="rounded-full p-1 text-on-error-container/70 transition-colors hover:bg-black/10 hover:text-on-error-container"
                                        >
                                            <X className="h-[18px] w-[18px]" />
                                        </button>
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* SSO placeholders — preserved from the Stitch screen, disabled until a provider is configured */}
                            <div className="grid grid-cols-1 gap-space-sm sm:grid-cols-2">
                                {[
                                    { label: 'Google Workspace', monogram: 'G' },
                                    { label: 'GitHub Sovereign', monogram: 'GH' },
                                ].map((sso) => (
                                    <button
                                        key={sso.label}
                                        type="button"
                                        disabled
                                        title="Single sign-on is not configured for this deployment"
                                        className="flex cursor-not-allowed items-center justify-center gap-space-sm rounded-full bg-surface-container px-space-md py-space-sm opacity-55 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:bg-surface-container-high"
                                    >
                                        <span className="flex h-4 w-4 items-center justify-center rounded-[4px] bg-surface-container-highest font-display text-[9px] font-bold text-on-surface-variant">
                                            {sso.monogram}
                                        </span>
                                        <span className="font-display text-title-sm font-semibold text-on-surface">
                                            {sso.label}
                                        </span>
                                    </button>
                                ))}
                            </div>

                            <div className="relative flex items-center justify-center">
                                <div className="h-px w-full bg-outline-variant/30" />
                                <span className="absolute bg-surface-container-low px-space-md font-display text-label-sm uppercase tracking-widest text-outline">
                                    or continue with email
                                </span>
                            </div>

                            <form onSubmit={handleSubmit} className="flex flex-col gap-space-md">
                                {/* Email */}
                                <div className="flex flex-col gap-space-xs">
                                    <label
                                        htmlFor="workEmail"
                                        className="flex items-center justify-between font-display text-title-sm font-medium text-on-surface"
                                    >
                                        <span>Work Email</span>
                                        <span className="font-display text-label-sm text-outline">
                                            Company domain preferred
                                        </span>
                                    </label>
                                    <div className="relative flex items-center rounded-full bg-surface-container-high/60 transition-all duration-200 focus-within:bg-surface-container-high focus-within:shadow-[0_0_20px_rgba(119,77,255,0.4)]">
                                        <Mail
                                            className="ml-space-md h-5 w-5 shrink-0 text-outline-variant"
                                            strokeWidth={2}
                                        />
                                        <input
                                            id="workEmail"
                                            type="email"
                                            required
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="alex.chen@sovereign-ai.tech"
                                            autoComplete="email"
                                            className="w-full bg-transparent px-space-md py-space-sm font-sans text-body-md text-on-surface placeholder:text-outline/60 focus:outline-none"
                                        />
                                        <CheckCircle2
                                            className={`mr-space-md h-[18px] w-[18px] text-brand transition-opacity duration-200 ${
                                                emailLooksValid ? 'opacity-100' : 'opacity-0'
                                            }`}
                                            strokeWidth={2.2}
                                        />
                                    </div>
                                </div>

                                {/* Password */}
                                <div className="flex flex-col gap-space-xs">
                                    <div className="flex items-center justify-between">
                                        <label
                                            htmlFor="passwordField"
                                            className="font-display text-title-sm font-medium text-on-surface"
                                        >
                                            Password
                                        </label>
                                        <span className="cursor-default font-display text-label-md text-brand underline-offset-4">
                                            Forgot password?
                                        </span>
                                    </div>
                                    <div className="relative flex items-center rounded-full bg-surface-container-high/60 transition-all duration-200 focus-within:bg-surface-container-high focus-within:shadow-[0_0_20px_rgba(119,77,255,0.4)]">
                                        <Lock
                                            className="ml-space-md h-5 w-5 shrink-0 text-outline-variant"
                                            strokeWidth={2}
                                        />
                                        <input
                                            id="passwordField"
                                            type={showPassword ? 'text' : 'password'}
                                            required
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="••••••••••••"
                                            autoComplete="current-password"
                                            className="w-full bg-transparent px-space-md py-space-sm font-sans text-body-md text-on-surface placeholder:text-outline/60 focus:outline-none"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword((prev) => !prev)}
                                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                                            className="mr-space-md flex items-center text-outline transition-colors hover:text-on-surface"
                                        >
                                            {showPassword ? (
                                                <EyeOff className="h-5 w-5" strokeWidth={2} />
                                            ) : (
                                                <Eye className="h-5 w-5" strokeWidth={2} />
                                            )}
                                        </button>
                                    </div>
                                </div>

                                {/* Remember device */}
                                <div className="flex items-center justify-between pt-space-xs">
                                    <label className="group flex cursor-pointer select-none items-center gap-space-sm">
                                        <input
                                            type="checkbox"
                                            checked={rememberDevice}
                                            onChange={(e) => setRememberDevice(e.target.checked)}
                                            className="peer sr-only"
                                        />
                                        <span className="flex h-5 w-5 items-center justify-center rounded bg-surface-container-high transition-all peer-checked:bg-brand-strong peer-checked:shadow-[0_0_12px_rgba(119,77,255,0.5)]">
                                            {rememberDevice && (
                                                <CheckCircle2 className="h-4 w-4 text-on-brand-container" />
                                            )}
                                        </span>
                                        <span className="font-sans text-body-sm text-on-surface-variant transition-colors group-hover:text-on-surface">
                                            Remember this device for 30 days
                                        </span>
                                    </label>
                                    <div className="flex items-center gap-1 font-display text-label-sm text-outline">
                                        <Sparkles className="h-[14px] w-[14px]" strokeWidth={2.2} />
                                        Fast-resume
                                    </div>
                                </div>

                                {/* Submit */}
                                <div className="pt-space-xs">
                                    <button
                                        type="submit"
                                        disabled={submitting}
                                        className="flex w-full items-center justify-center gap-space-sm rounded-full bg-gradient-to-r from-brand-strong via-brand-deep to-brand-strong bg-[length:200%_auto] px-space-xl py-space-md font-display text-headline-sm font-bold text-on-brand-container shadow-glow transition-all duration-300 hover:bg-right hover:shadow-glow-lg hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70"
                                    >
                                        <span>{submitting ? 'Signing in to cluster...' : 'Sign In →'}</span>
                                        {submitting ? (
                                            <span className="h-5 w-5 animate-spin rounded-full border-2 border-on-brand-container border-t-transparent" />
                                        ) : (
                                            <ArrowRight className="h-5 w-5" strokeWidth={2.2} />
                                        )}
                                    </button>
                                </div>
                            </form>

                            <div className="text-center font-sans text-body-md text-on-surface-variant">
                                Don&apos;t have an account?{' '}
                                <Link
                                    to="/register"
                                    className="ml-1 font-display text-title-sm font-semibold text-brand underline-offset-4 transition-colors hover:text-brand-fixed hover:underline"
                                >
                                    Create one now
                                </Link>
                            </div>

                            <div className="flex flex-wrap items-center justify-center gap-x-space-lg gap-y-space-xs pt-space-md font-display text-label-sm text-outline">
                                {COMPLIANCE.map((item) => (
                                    <div key={item} className="flex items-center gap-1">
                                        <span className="h-1.5 w-1.5 rounded-full bg-brand shadow-[0_0_6px_#cbbeff]" />
                                        <span>{item}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </motion.div>
                </div>
            </main>

            <footer className="relative z-10 w-full px-gutter-mobile py-space-lg md:px-margin">
                <div className="flex w-full flex-col items-center justify-between gap-space-md sm:flex-row">
                    <div className="flex items-center gap-space-xs font-display text-label-sm text-on-surface-variant">
                        <ShieldCheck className="h-4 w-4 text-brand" strokeWidth={2.2} />
                        <span>256-bit Encrypted Sovereign Career Data Vault</span>
                    </div>
                    <div className="flex items-center gap-space-lg font-display text-label-sm text-on-surface-variant">
                        <span className="cursor-default transition-colors hover:text-on-surface">Privacy Policy</span>
                        <span className="cursor-default transition-colors hover:text-on-surface">Terms of Service</span>
                        <span className="text-outline-variant">© 2025 IntelliResume AI</span>
                    </div>
                </div>
            </footer>
        </div>
    );
};
