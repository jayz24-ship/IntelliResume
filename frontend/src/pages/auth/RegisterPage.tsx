import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    Eye,
    EyeOff,
    Layers,
    Lock,
    Mail,
    ShieldCheck,
    Sparkles,
    User as UserIcon,
    Users,
    Zap,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth, type User } from '../../context/auth-context';
import { EASE_OUT, cardMount, springPill } from '../../lib/motion';

type Role = 'candidate' | 'recruiter';

const ROLE_COPY: Record<
    Role,
    {
        icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
        title: string;
        badge: string;
        description: string;
        perks: [string, string];
        emailLabel: string;
        helper: string;
    }
> = {
    candidate: {
        icon: UserIcon,
        title: 'Candidate Engine Active',
        badge: 'Self-Sovereign',
        description:
            'Resume synthesis models, targeted dynamic cover letter pipelines, and automatic qualification resonance tests.',
        perks: ['Instant ATS Sync', 'AES-256 Vault'],
        emailLabel: 'Personal / Primary Email',
        helper: 'Encrypted • No Spam',
    },
    recruiter: {
        icon: Users,
        title: 'Recruiter Pipeline Suite',
        badge: 'Talent Radar',
        description:
            'Autonomous candidate vector search, automated fit matrices, and instant direct pipeline calibration.',
        perks: ['Semantic Search', 'Team Seat Sync'],
        emailLabel: 'Official Work Email',
        helper: 'Verified domain',
    },
};

const BAR_METRICS = [
    { height: '35%', tone: 'muted' },
    { height: '52%', tone: 'muted' },
    { height: '40%', tone: 'muted' },
    { height: '78%', tone: 'brand-strong' },
    { height: '94%', tone: 'brand' },
    { height: '68%', tone: 'muted' },
    { height: '55%', tone: 'muted' },
    { height: '82%', tone: 'muted' },
    { height: '45%', tone: 'muted' },
    { height: '62%', tone: 'secondary' },
] as const;

const strengthLabel = (score: number) => {
    if (score <= 1) return 'Weak';
    if (score <= 2) return 'Moderate';
    return 'Strong & Encrypted';
};

export const RegisterPage = () => {
    const navigate = useNavigate();
    const { login } = useAuth();
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [role, setRole] = useState<Role>('candidate');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const copy = ROLE_COPY[role];

    const passwordScore = (() => {
        let score = 0;
        if (password.length >= 6) score += 1;
        if (password.length >= 10) score += 1;
        if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score += 1;
        if (/[^A-Za-z0-9]/.test(password)) score += 1;
        return score;
    })();

    const barTone = (index: number) => {
        if (index >= passwordScore) return 'bg-surface-container-highest';
        if (passwordScore <= 1) return 'bg-error';
        if (passwordScore <= 2) return 'bg-warning';
        return 'bg-brand-strong';
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);

        try {
            await api.post<User>('/auth/signup', { name, email, password, role });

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
                    : 'Registration failed. Please check your details and try again.';
            setError(detail);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="relative flex min-h-screen flex-col justify-between bg-surface text-on-surface selection:bg-brand-strong selection:text-on-brand-container">
            <div className="pointer-events-none fixed inset-0 overflow-hidden">
                <div className="absolute -top-[20%] left-1/2 h-[520px] w-[720px] -translate-x-1/2 rounded-full bg-brand-strong/15 blur-[140px]" />
                <div className="absolute -bottom-[20%] left-1/2 h-[400px] w-[600px] -translate-x-1/2 rounded-full bg-secondary-container/10 blur-[160px]" />
            </div>

            <header className="z-20 flex w-full items-center justify-between px-gutter-mobile py-space-lg md:px-margin">
                <Link to="/" className="group inline-flex items-center gap-space-sm transition-transform duration-200 hover:-translate-x-0.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-strong shadow-[0_0_16px_rgba(119,77,255,0.4)]">
                        <Sparkles className="h-[18px] w-[18px] text-on-brand-container" strokeWidth={2.2} />
                    </div>
                    <span className="font-display text-title-md font-bold tracking-tight text-on-surface transition-colors group-hover:text-brand">
                        IntelliResume
                    </span>
                </Link>
                <Link
                    to="/login"
                    className="inline-flex items-center gap-space-xs rounded-full bg-surface-container/60 px-space-md py-space-xs font-display text-label-md text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
                >
                    <ArrowLeft className="h-4 w-4" strokeWidth={2.1} />
                    <span>Back to Sign In</span>
                </Link>
            </header>

            <main className="relative z-10 flex w-full flex-1 flex-col items-center justify-center px-gutter-mobile py-space-lg md:px-margin">
                <div className="mx-auto flex w-full max-w-7xl flex-col py-space-sm sm:py-space-md lg:py-space-lg">
                    <div className="grid grid-cols-1 items-stretch gap-space-lg lg:grid-cols-12">
                        {/* ── Left: telemetry (5/12) ─────────────────────── */}
                        <motion.section
                            initial={{ opacity: 0, y: 16 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.55, ease: EASE_OUT }}
                            className="relative flex flex-col justify-between overflow-hidden rounded-xl bg-surface-container-low p-space-lg shadow-2xl lg:col-span-5 lg:p-space-xl"
                        >
                            <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-brand-strong/20 blur-[100px]" />
                            <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-secondary-container/15 blur-[110px]" />

                            <div className="relative z-10 flex flex-col gap-space-lg">
                                <div className="inline-flex items-center gap-space-xs self-start rounded-full bg-surface-container px-space-md py-1 font-display text-label-sm text-brand">
                                    <Sparkles className="h-[15px] w-[15px]" strokeWidth={2.2} />
                                    <span>Zero-Knowledge Career Copilot</span>
                                </div>

                                <div className="flex flex-col gap-space-xs">
                                    <span className="font-display text-label-sm uppercase tracking-widest text-outline">
                                        Global Telemetry Metric
                                    </span>
                                    <div className="flex items-baseline gap-space-sm">
                                        <span className="font-display text-headline-xl tracking-tighter text-on-surface">
                                            94.8%
                                        </span>
                                        <span className="font-display text-label-md font-bold text-brand">
                                            Semantic ATS Score
                                        </span>
                                    </div>
                                    <p className="font-sans text-body-md leading-relaxed text-on-surface-variant">
                                        Neural embeddings calibrate your credentials directly against high-velocity
                                        tier-1 talent algorithms in real time.
                                    </p>
                                </div>

                                {/* Role-aware context preview */}
                                <div className="flex flex-col gap-space-sm rounded-lg bg-surface-container p-space-md shadow-card">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-space-xs">
                                            <copy.icon className="h-5 w-5 text-brand" strokeWidth={2} />
                                            <span className="font-display text-title-sm text-on-surface">
                                                {copy.title}
                                            </span>
                                        </div>
                                        <span className="rounded-full bg-brand-strong/30 px-space-xs py-0.5 font-display text-label-sm text-brand">
                                            {copy.badge}
                                        </span>
                                    </div>
                                    <AnimatePresence mode="wait" initial={false}>
                                        <motion.div
                                            key={role}
                                            initial={{ opacity: 0, y: 6 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -6 }}
                                            transition={{ duration: 0.25, ease: EASE_OUT }}
                                            className="font-sans text-body-sm text-on-surface-variant"
                                        >
                                            {copy.description}
                                        </motion.div>
                                    </AnimatePresence>
                                    <div className="mt-space-xs grid grid-cols-2 gap-space-xs pt-space-xs">
                                        {copy.perks.map((perk) => (
                                            <div
                                                key={perk}
                                                className="flex items-center gap-space-xs truncate rounded-md bg-surface-container-high/60 p-space-xs px-space-sm"
                                            >
                                                <CheckCircle2 className="h-4 w-4 shrink-0 text-brand" strokeWidth={2.2} />
                                                <span className="truncate font-display text-label-sm text-on-surface">
                                                    {perk}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Bar sparkline */}
                                <div className="flex flex-col gap-space-xs rounded-lg bg-surface-container/60 p-space-md">
                                    <div className="flex items-center justify-between font-display text-label-sm text-on-surface-variant">
                                        <span>Neural Graph Resonance</span>
                                        <span className="font-mono font-bold text-brand">1,024 Dim Vectors</span>
                                    </div>
                                    <div className="flex h-12 w-full items-end gap-1.5 pt-2">
                                        {BAR_METRICS.map((bar, index) => (
                                            <div
                                                key={index}
                                                style={{ height: bar.height }}
                                                className={`flex-1 rounded-t-sm transition-all duration-500 hover:bg-brand ${
                                                    bar.tone === 'brand'
                                                        ? 'bg-brand shadow-[0_0_12px_rgba(203,190,255,0.4)]'
                                                        : bar.tone === 'brand-strong'
                                                          ? 'bg-brand-strong'
                                                          : bar.tone === 'secondary'
                                                            ? 'bg-secondary-container'
                                                            : 'bg-surface-container-highest'
                                                }`}
                                            />
                                        ))}
                                    </div>
                                </div>

                                <div className="flex items-center gap-space-md pt-space-xs">
                                    <div className="flex -space-x-2 overflow-hidden">
                                        {['AR', 'EL', 'TK'].map((initials, index) => (
                                            <div
                                                key={initials}
                                                className={`flex h-8 w-8 items-center justify-center rounded-full font-display text-label-sm font-bold shadow-card ${
                                                    index === 0
                                                        ? 'bg-surface-container-highest text-brand'
                                                        : index === 1
                                                          ? 'bg-brand-strong text-on-brand-container'
                                                          : 'bg-secondary-container text-on-secondary-container'
                                                }`}
                                            >
                                                {initials}
                                            </div>
                                        ))}
                                    </div>
                                    <div className="flex flex-col">
                                        <span className="font-display text-label-md font-bold text-on-surface">
                                            14,280+ Verified Engineers
                                        </span>
                                        <span className="font-sans text-body-sm text-outline">
                                            Joined across DeepTech, FinTech &amp; AI startups
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="relative z-10 flex items-center gap-space-xs pt-space-lg font-display text-label-sm text-on-surface-variant">
                                <ShieldCheck className="h-4 w-4 text-brand" strokeWidth={2.2} />
                                <span>Encrypted on sovereign infrastructure. Never sold to aggregators.</span>
                            </div>
                        </motion.section>

                        {/* ── Right: registration card (7/12) ────────────── */}
                        <motion.section
                            variants={cardMount}
                            initial="hidden"
                            animate="show"
                            className="relative flex flex-col rounded-xl bg-surface-container-low p-space-lg shadow-2xl sm:p-space-xl lg:col-span-7"
                        >
                            <div className="mb-space-lg flex flex-col gap-space-xs">
                                <div className="flex items-center gap-space-xs">
                                    <Zap className="h-5 w-5 text-brand" strokeWidth={2.2} />
                                    <span className="font-display text-label-sm font-bold uppercase tracking-widest text-brand">
                                        Get Instant Access
                                    </span>
                                </div>
                                <h1 className="font-display text-headline-lg font-bold tracking-tight text-on-surface">
                                    Create your account
                                </h1>
                                <p className="font-sans text-body-md text-on-surface-variant">
                                    Choose your role to get started with the neural copilot.
                                </p>
                            </div>

                            <AnimatePresence initial={false}>
                                {error && (
                                    <motion.div
                                        key="register-error"
                                        initial={{ opacity: 0, y: -6 }}
                                        animate={{ opacity: 1, y: 0, x: [0, -8, 8, -6, 6, 0] }}
                                        exit={{ opacity: 0, y: -6 }}
                                        transition={{ duration: 0.45, ease: EASE_OUT }}
                                        role="alert"
                                        className="mb-space-md flex items-start justify-between gap-space-sm rounded-lg bg-error-container p-space-md text-on-error-container shadow-card"
                                    >
                                        <div className="flex items-start gap-space-sm">
                                            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-error" strokeWidth={2.2} />
                                            <div className="flex flex-col">
                                                <span className="font-display text-title-sm font-bold text-on-error-container">
                                                    Registration Conflict Detected
                                                </span>
                                                <span className="font-sans text-body-sm text-on-error-container/90">
                                                    {error}
                                                </span>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setError('')}
                                            aria-label="Dismiss error"
                                            className="rounded-full p-1 text-on-error-container/80 transition-colors hover:bg-black/10 hover:text-on-error-container"
                                        >
                                            <span className="text-lg leading-none">×</span>
                                        </button>
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Role selector with sliding pill */}
                            <div className="mb-space-lg flex flex-col gap-space-xs">
                                <span className="font-display text-label-md font-bold text-on-surface-variant">
                                    I am registering as:
                                </span>
                                <div className="grid grid-cols-1 gap-space-xs rounded-full bg-surface-container-lowest p-1 sm:grid-cols-2">
                                    {(['candidate', 'recruiter'] as const).map((option) => {
                                        const active = role === option;
                                        const OptionIcon = option === 'candidate' ? UserIcon : Layers;
                                        return (
                                            <button
                                                key={option}
                                                type="button"
                                                onClick={() => setRole(option)}
                                                aria-pressed={active}
                                                className={`relative flex items-center justify-center gap-space-xs rounded-full px-space-md py-space-sm font-display text-label-md font-bold transition-colors duration-300 ${
                                                    active
                                                        ? 'text-on-brand-container'
                                                        : 'text-on-surface-variant hover:text-on-surface'
                                                }`}
                                            >
                                                {active && (
                                                    <motion.span
                                                        layoutId="role-pill"
                                                        className="absolute inset-0 rounded-full bg-brand-strong shadow-glow"
                                                        transition={springPill}
                                                    />
                                                )}
                                                <OptionIcon className="relative z-10 h-[18px] w-[18px]" strokeWidth={2.1} />
                                                <span className="relative z-10 capitalize">{option}</span>
                                                <span className="relative z-10 hidden text-[10px] opacity-80 md:inline">
                                                    • {option === 'candidate' ? 'Job Seeker' : 'Talent Scout'}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <form onSubmit={handleSubmit} className="flex flex-col gap-space-md">
                                {/* Name */}
                                <div className="flex flex-col gap-space-xs">
                                    <label
                                        htmlFor="full-name"
                                        className="flex items-center justify-between font-display text-label-md text-on-surface"
                                    >
                                        <span>Full Name</span>
                                        <span className="font-sans text-body-sm text-outline-variant">Required</span>
                                    </label>
                                    <div className="relative flex items-center rounded-lg bg-surface-container transition-all duration-200 focus-within:ring-2 focus-within:ring-brand-strong/60">
                                        <UserIcon
                                            className="pointer-events-none absolute left-space-md h-5 w-5 text-outline"
                                            strokeWidth={2}
                                        />
                                        <input
                                            id="full-name"
                                            name="name"
                                            type="text"
                                            required
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                            placeholder="Alex Rivera"
                                            autoComplete="name"
                                            className="w-full bg-transparent py-space-md pl-12 pr-space-md font-sans text-body-md text-on-surface placeholder:text-outline/60 focus:outline-none"
                                        />
                                    </div>
                                </div>

                                {/* Email */}
                                <div className="flex flex-col gap-space-xs">
                                    <label
                                        htmlFor="email"
                                        className="flex items-center justify-between font-display text-label-md text-on-surface"
                                    >
                                        <span>{copy.emailLabel}</span>
                                        <span className="font-sans text-body-sm text-outline-variant">
                                            {copy.helper}
                                        </span>
                                    </label>
                                    <div className="relative flex items-center rounded-lg bg-surface-container transition-all duration-200 focus-within:ring-2 focus-within:ring-brand-strong/60">
                                        <Mail
                                            className="pointer-events-none absolute left-space-md h-5 w-5 text-outline"
                                            strokeWidth={2}
                                        />
                                        <input
                                            id="email"
                                            name="email"
                                            type="email"
                                            required
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="alex.rivera@example.com"
                                            autoComplete="email"
                                            className="w-full bg-transparent py-space-md pl-12 pr-space-md font-sans text-body-md text-on-surface placeholder:text-outline/60 focus:outline-none"
                                        />
                                    </div>
                                </div>

                                {/* Password */}
                                <div className="flex flex-col gap-space-xs">
                                    <label
                                        htmlFor="password"
                                        className="flex items-center justify-between font-display text-label-md text-on-surface"
                                    >
                                        <span>Password</span>
                                        <span
                                            className={`font-display text-label-sm ${
                                                password.length === 0
                                                    ? 'text-outline'
                                                    : passwordScore <= 1
                                                      ? 'font-bold text-error'
                                                      : passwordScore <= 2
                                                        ? 'font-bold text-warning'
                                                        : 'font-bold text-brand'
                                            }`}
                                        >
                                            {password.length === 0 ? 'At least 6 chars' : strengthLabel(passwordScore)}
                                        </span>
                                    </label>
                                    <div className="relative flex items-center rounded-lg bg-surface-container transition-all duration-200 focus-within:ring-2 focus-within:ring-brand-strong/60">
                                        <Lock
                                            className="pointer-events-none absolute left-space-md h-5 w-5 text-outline"
                                            strokeWidth={2}
                                        />
                                        <input
                                            id="password"
                                            name="password"
                                            type={showPassword ? 'text' : 'password'}
                                            required
                                            minLength={6}
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="Minimum 6 characters"
                                            autoComplete="new-password"
                                            className="w-full bg-transparent py-space-md pl-12 pr-12 font-sans text-body-md text-on-surface placeholder:text-outline/60 focus:outline-none"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword((prev) => !prev)}
                                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                                            className="absolute right-space-md p-1 text-outline transition-colors hover:text-on-surface"
                                        >
                                            {showPassword ? (
                                                <EyeOff className="h-5 w-5" strokeWidth={2} />
                                            ) : (
                                                <Eye className="h-5 w-5" strokeWidth={2} />
                                            )}
                                        </button>
                                    </div>
                                    <div className="flex w-full items-center gap-1.5 pt-1">
                                        {[0, 1, 2, 3].map((index) => (
                                            <div
                                                key={index}
                                                className={`h-1 flex-1 rounded-full transition-colors duration-300 ${barTone(index)}`}
                                            />
                                        ))}
                                    </div>
                                </div>

                                {/* Terms */}
                                <div className="flex items-start gap-space-sm pt-space-xs">
                                    <label className="relative mt-0.5 flex cursor-pointer select-none items-center">
                                        <input type="checkbox" required className="peer sr-only" />
                                        <span className="flex h-5 w-5 items-center justify-center rounded bg-surface-container shadow-inset transition-all duration-200 peer-checked:bg-brand-strong" />
                                    </label>
                                    <span className="font-sans text-body-sm text-on-surface-variant">
                                        I agree to the{' '}
                                        <span className="cursor-default font-bold text-on-surface transition-colors hover:text-brand">
                                            Terms of Service
                                        </span>{' '}
                                        and{' '}
                                        <span className="cursor-default font-bold text-on-surface transition-colors hover:text-brand">
                                            Privacy Policy
                                        </span>
                                        , including confidential vector indexation.
                                    </span>
                                </div>

                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="mt-space-sm flex w-full items-center justify-center gap-space-xs rounded-full bg-brand-strong px-space-xl py-space-md font-display text-title-sm font-bold text-on-brand-container shadow-glow transition-all duration-200 hover:-translate-y-0.5 hover:shadow-glow-lg disabled:cursor-not-allowed disabled:opacity-70"
                                >
                                    {submitting ? (
                                        <>
                                            <span className="h-5 w-5 animate-spin rounded-full border-2 border-on-brand-container border-t-transparent" />
                                            <span>Initializing secure vault...</span>
                                        </>
                                    ) : (
                                        <>
                                            <span>Create Account</span>
                                            <ArrowRight className="h-[18px] w-[18px]" strokeWidth={2.3} />
                                        </>
                                    )}
                                </button>

                                <div className="my-space-xs flex items-center gap-space-md">
                                    <div className="h-px flex-1 bg-surface-container-highest" />
                                    <span className="font-display text-label-sm uppercase tracking-wider text-outline">
                                        Fast Enterprise Auth
                                    </span>
                                    <div className="h-px flex-1 bg-surface-container-highest" />
                                </div>

                                <div className="grid grid-cols-2 gap-space-sm">
                                    {[
                                        { label: 'Google', monogram: 'G' },
                                        { label: 'GitHub', monogram: 'GH' },
                                    ].map((sso) => (
                                        <button
                                            key={sso.label}
                                            type="button"
                                            disabled
                                            title="Single sign-on is not configured for this deployment"
                                            className="flex cursor-not-allowed items-center justify-center gap-space-xs rounded-full bg-surface-container px-space-md py-space-sm font-display text-label-md text-on-surface opacity-55 transition-colors duration-200 hover:bg-surface-container-high"
                                        >
                                            <span className="flex h-4 w-4 items-center justify-center rounded-[4px] bg-surface-container-highest text-[9px] font-bold text-on-surface-variant">
                                                {sso.monogram}
                                            </span>
                                            <span>{sso.label}</span>
                                        </button>
                                    ))}
                                </div>
                            </form>

                            <div className="mt-space-lg flex items-center justify-center gap-space-xs font-sans text-body-sm text-on-surface-variant">
                                <span>Already have an account?</span>
                                <Link
                                    to="/login"
                                    className="font-display text-title-sm font-bold text-brand transition-colors hover:text-on-surface"
                                >
                                    Sign In →
                                </Link>
                            </div>
                        </motion.section>
                    </div>

                    {/* Compliance strip */}
                    <div className="mt-space-lg flex w-full flex-wrap items-center justify-between gap-space-md pt-space-lg font-display text-label-sm text-outline">
                        <div className="flex flex-wrap items-center gap-space-lg">
                            {[
                                { icon: CheckCircle2, label: 'SOC-2 Type II Certified' },
                                { icon: ShieldCheck, label: '256-Bit AES Vector Isolation' },
                                { icon: Lock, label: 'GDPR & CCPA Sovereign Vaults' },
                            ].map((item) => (
                                <div key={item.label} className="flex items-center gap-1.5">
                                    <item.icon className="h-[15px] w-[15px] text-brand" strokeWidth={2.2} />
                                    <span>{item.label}</span>
                                </div>
                            ))}
                        </div>
                        <div className="flex items-center gap-space-xs text-on-surface-variant">
                            <span className="inline-block h-1.5 w-1.5 rounded-full bg-success" />
                            <span className="font-mono">Nodes Healthy (us-east, eu-central)</span>
                        </div>
                    </div>
                </div>
            </main>

            <footer className="z-20 flex w-full flex-col items-center justify-between gap-space-md px-gutter-mobile py-space-lg font-sans text-body-sm text-on-surface-variant/80 sm:flex-row md:px-margin">
                <div className="flex items-center gap-space-sm">
                    <ShieldCheck className="h-4 w-4 text-brand" strokeWidth={2.2} />
                    <span>SOC2 Type II Certified • AES-256 Confidential Vault</span>
                </div>
                <div className="flex items-center gap-space-lg font-display text-label-md">
                    <span className="cursor-default transition-colors hover:text-on-surface">Privacy Policy</span>
                    <span className="cursor-default transition-colors hover:text-on-surface">Terms of Service</span>
                    <span className="text-outline-variant">© 2025 IntelliResume Inc.</span>
                </div>
            </footer>
        </div>
    );
};
