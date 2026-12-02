import { Fragment, useRef } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import {
    ArrowRight,
    ArrowUpRight,
    Bot,
    CheckCircle2,
    ChevronRight,
    Code2,
    Database,
    Gauge,
    Layers,
    Lock,
    Rocket,
    ShieldCheck,
    Sparkles,
    Terminal,
    UserCheck,
    Zap,
} from 'lucide-react';
import { useAuth } from '../context/auth-context';
import { EASE_OUT, heroContainer, heroItem } from '../lib/motion';

const PIPELINES = [
    { icon: Terminal, label: 'Google Gemini Pro' },
    { icon: Layers, label: 'Qdrant Vector DB' },
    { icon: Database, label: 'Neon Postgres' },
    { icon: Sparkles, label: 'Ashby ATS' },
    { icon: Terminal, label: 'Greenhouse' },
    { icon: Layers, label: 'Lever API' },
    { icon: Gauge, label: 'Adzuna India' },
    { icon: Rocket, label: 'Y Combinator' },
];

const TRUST = [
    { icon: CheckCircle2, label: 'No credit card required' },
    { icon: Zap, label: 'Semantic match in < 1.8s' },
    { icon: Lock, label: 'Zero model retraining on private CV' },
];

const STEPS = [
    {
        index: '01',
        title: 'Upload once',
        body: 'Drop a PDF or DOCX. The parser extracts skills, seniority and impact metrics, then writes a 1,536-dimension embedding to Qdrant.',
    },
    {
        index: '02',
        title: 'Vectorise & rank',
        body: 'Every live Greenhouse, Lever, Ashby, Remotive, Arbeitnow and Adzuna India posting is scored by cosine proximity against your profile.',
    },
    {
        index: '03',
        title: 'Reason with the copilot',
        body: 'Pick any ranked role and interrogate the split-screen copilot about fit, gaps, and the exact bullets to tailor next.',
    },
];

const BENTO_ATS = ['Greenhouse API', 'Lever Webhooks', 'Ashby Direct', 'Adzuna India'];

type InsightCard = {
    label: string;
    chips?: string[];
    value?: string;
    accent?: string;
    muted?: string;
};

const INSIGHT_CARDS: InsightCard[] = [
    { label: 'Target Geos', chips: ['BLR', 'HYD', 'Remote'] },
    { label: 'Parsed Experience', value: '6.5 Yrs Senior IC', accent: 'Fintech / Core Systems' },
    { label: 'Match Precision', value: '94.8% Exact', muted: 'NeonDB Vector Synced' },
];

const MANIFESTO_JSON: { key: string; value: ReactNode; gap?: boolean }[] = [
    { key: '"candidate_id"', value: '"usr_882f01"' },
    { key: '"jd_embeddings_cluster"', value: '[0.1284, -0.0491, 0.8812, ...]' },
    { key: '"top_competency_resonance"', value: '{' },
    { key: '"distributed_caching"', value: '0.962' },
    { key: '"checkout_latency_reduction"', value: '0.941' },
    { key: '"graphql_federation"', value: '0.412 // Gap Flagged', gap: true },
    { key: '"copilot_remedy"', value: '"Foreground GraphQL Gateway routing experience..."' },
];

export const LandingPage = () => {
    const { user } = useAuth();
    const homeTarget = user ? (user.role === 'recruiter' ? '/recruiter' : '/jobs') : '/register';
    const exploreTarget = user ? '/jobs' : '/login';

    const showcaseRef = useRef<HTMLDivElement>(null);
    const { scrollYProgress: pageProgress } = useScroll();
    const progressX = useSpring(pageProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });

    const { scrollYProgress: showcaseProgress } = useScroll({
        target: showcaseRef,
        offset: ['start end', 'end start'],
    });
    const showcaseScale = useTransform(showcaseProgress, [0, 0.45, 1], [0.955, 1, 1.012]);
    const showcaseY = useTransform(showcaseProgress, [0, 1], [32, -32]);
    const glowOpacity = useTransform(showcaseProgress, [0, 0.5, 1], [0.15, 0.55, 0.2]);

    return (
        <div className="relative min-h-screen overflow-x-hidden bg-ink text-on-surface">
            {/* ── Scroll progress indicator ─────────────────────────────── */}
            <motion.div
                style={{ scaleX: progressX }}
                className="fixed inset-x-0 top-0 z-[60] h-[2.5px] origin-left bg-gradient-to-r from-brand-strong via-brand to-secondary shadow-[0_0_10px_rgba(119,77,255,0.8),0_0_20px_rgba(203,190,255,0.4)]"
                aria-hidden="true"
            />

            {/* ── Floating glass capsule header ─────────────────────────── */}
            <header className="fixed inset-x-0 top-0 z-50 flex items-center justify-center px-4 pt-4 md:px-8">
                <div className="glass-capsule flex h-14 w-full max-w-6xl items-center justify-between rounded-full px-5">
                    <Link to="/" className="group flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-tr from-brand-strong to-secondary shadow-[0_0_16px_rgba(119,77,255,0.6)] transition-transform duration-300 group-hover:scale-110">
                            <Sparkles className="h-4 w-4 text-white" strokeWidth={2.2} />
                        </div>
                        <span className="font-display text-[17px] font-bold tracking-tight">
                            <span className="text-white">Intelli</span>
                            <span className="text-brand">Resume</span>
                        </span>
                    </Link>

                    <nav className="hidden items-center gap-1 rounded-full border border-white/5 bg-[#15161c]/80 p-1 md:flex">
                        {[
                            { label: 'How It Works', href: '#how-it-works' },
                            { label: 'Live Jobs', href: '#live-jobs' },
                            { label: 'AI Copilot', href: '#workspace' },
                            { label: 'Architecture', href: '#features' },
                        ].map((item) => (
                            <a
                                key={item.label}
                                href={item.href}
                                className="rounded-full px-4 py-1.5 font-display text-xs font-semibold text-text-subtle transition-all duration-200 hover:bg-white/10 hover:text-white"
                            >
                                {item.label}
                            </a>
                        ))}
                    </nav>

                    <div className="flex items-center gap-2.5">
                        {user ? (
                            <Link
                                to={homeTarget}
                                className="oc-btn-glow flex items-center gap-1.5 rounded-full px-5 py-2 font-display text-xs font-semibold tracking-wide text-white"
                            >
                                <span>Open Workspace</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                        ) : (
                            <>
                                <Link
                                    to="/login"
                                    className="px-4 py-1.5 font-display text-xs font-semibold text-text-subtle transition-colors duration-200 hover:text-white"
                                >
                                    Sign In
                                </Link>
                                <Link
                                    to="/register"
                                    className="oc-btn-glow flex items-center gap-1.5 rounded-full px-5 py-2 font-display text-xs font-semibold tracking-wide text-white"
                                >
                                    <span>Get Started</span>
                                    <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            </header>

            <main className="relative w-full overflow-hidden pb-20 pt-24">
                {/* Ambient electric aura */}
                <div className="pointer-events-none absolute -top-32 left-1/2 -z-10 h-[550px] w-[900px] -translate-x-1/2 animate-ambient-pulse rounded-full bg-brand-strong/20 blur-[160px]" />
                <div className="pointer-events-none absolute -left-64 top-[850px] -z-10 h-[600px] w-[600px] rounded-full bg-brand-bright/10 blur-[180px]" />
                <div className="pointer-events-none absolute -right-48 top-[1650px] -z-10 h-[700px] w-[700px] rounded-full bg-[#6025fa]/12 blur-[200px]" />

                {/* ── HERO ───────────────────────────────────────────────── */}
                <section className="relative mx-auto flex max-w-6xl flex-col items-center px-4 pb-16 pt-16 text-center md:px-8 md:pt-24">
                    <motion.div variants={heroContainer} initial="hidden" animate="show" className="flex flex-col items-center">
                        <motion.div
                            variants={heroItem}
                            className="mb-8 inline-flex cursor-default items-center gap-2.5 rounded-full border border-white/10 bg-[#111217] px-4 py-1.5 shadow-[0_0_24px_rgba(119,77,255,0.2)] transition-transform duration-300 hover:scale-[1.02]"
                        >
                            <span className="relative flex h-2 w-2">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-75" />
                                <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-bright" />
                            </span>
                            <span className="font-display text-[11px] font-bold uppercase tracking-widest text-brand">
                                Next-Gen Career Copilot // Powered by Gemini &amp; Qdrant
                            </span>
                        </motion.div>

                        <motion.h1
                            variants={heroItem}
                            className="mb-6 max-w-4xl font-display text-4xl font-extrabold leading-[1.12] tracking-tight text-white sm:text-5xl md:text-6xl lg:text-7xl"
                        >
                            Discover Roles &amp;{' '}
                            <br className="hidden sm:inline" />
                            <span className="bg-gradient-to-r from-white via-brand to-secondary bg-clip-text text-transparent drop-shadow-[0_0_40px_rgba(119,77,255,0.45)]">
                                Match Your Resume
                            </span>
                        </motion.h1>

                        <motion.p
                            variants={heroItem}
                            className="mb-10 max-w-2xl font-sans text-base leading-relaxed text-text-subtle md:text-lg"
                        >
                            Real-time startup engineering postings matched semantically against your profile resume. Work
                            side-by-side with an autonomous AI Copilot for decisive hiring advantage.
                        </motion.p>

                        <motion.div variants={heroItem} className="mb-8 flex flex-wrap items-center justify-center gap-4">
                            <Link
                                to={homeTarget}
                                className="oc-btn-glow flex items-center gap-2 rounded-full px-8 py-3.5 font-display text-sm font-bold tracking-wide text-white"
                            >
                                <span>{user ? 'Go to Matched Jobs' : 'Start Free Analysis'}</span>
                                <Zap className="h-[18px] w-[18px]" />
                            </Link>
                            <Link
                                to={exploreTarget}
                                className="group flex items-center gap-2 rounded-full border border-white/10 bg-[#121318] px-7 py-3.5 font-display text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:border-violet-500/40 hover:bg-[#1a1c24] hover:shadow-[0_0_25px_rgba(119,77,255,0.18)]"
                            >
                                <ArrowUpRight className="h-[18px] w-[18px] text-brand transition-transform group-hover:rotate-45" />
                                <span>Explore Live Jobs</span>
                            </Link>
                        </motion.div>

                        <motion.div
                            variants={heroItem}
                            className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-display text-xs text-text-muted"
                        >
                            {TRUST.map((item, index) => (
                                <Fragment key={item.label}>
                                    <span className="flex items-center gap-1.5">
                                        <item.icon
                                            className="h-[15px] w-[15px] animate-pulse text-brand"
                                            strokeWidth={2.1}
                                        />
                                        {item.label}
                                    </span>
                                    {index < TRUST.length - 1 && (
                                        <span className="hidden text-white/15 sm:inline">•</span>
                                    )}
                                </Fragment>
                            ))}
                        </motion.div>
                    </motion.div>
                </section>

                {/* ── LIVE PIPELINE MARQUEE ──────────────────────────────── */}
                <section id="live-jobs" className="mb-20 w-full scroll-mt-24 border-y border-white/[0.06] bg-[#050507] py-8">
                    <div className="mx-auto mb-3 flex max-w-6xl items-center justify-center px-4">
                        <span className="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-text-muted">
                            Real-time pipelines connected to top engineering ecosystems
                        </span>
                    </div>
                    <div className="marquee-mask relative w-full overflow-hidden py-2">
                        <div className="flex w-[200%] animate-marquee">
                            {[0, 1].map((setIndex) => (
                                <div
                                    key={setIndex}
                                    className="flex w-1/2 shrink-0 items-center justify-around font-display text-sm font-bold uppercase tracking-wider text-text-muted"
                                >
                                    {PIPELINES.map((pipeline) => (
                                        <span
                                            key={`${setIndex}-${pipeline.label}`}
                                            className="flex items-center gap-2 text-white/80 transition-colors hover:text-white"
                                        >
                                            <pipeline.icon className="h-5 w-5 text-brand" strokeWidth={2} />
                                            {pipeline.label}
                                        </span>
                                    ))}
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* ── HOW IT WORKS ───────────────────────────────────────── */}
                <section id="how-it-works" className="mx-auto mb-28 max-w-6xl scroll-mt-24 px-4 md:px-8">
                    <motion.div
                        initial={{ opacity: 0, y: 26 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.2 }}
                        transition={{ duration: 0.55, ease: EASE_OUT }}
                        className="mb-12 flex flex-col items-start justify-between gap-6 md:flex-row md:items-end"
                    >
                        <div>
                            <div className="mb-2 font-display text-xs font-bold uppercase tracking-widest text-brand">
                                Three moves to first interview
                            </div>
                            <h2 className="font-display text-3xl font-extrabold tracking-tight text-white md:text-5xl">
                                How the engine works
                            </h2>
                        </div>
                        <p className="max-w-md font-sans text-sm text-text-subtle">
                            No keyword stuffing, no spray-and-pray. A deterministic pipeline that turns your resume into a
                            queryable vector and reasons over every live role.
                        </p>
                    </motion.div>

                    <motion.div
                        initial="hidden"
                        whileInView="show"
                        viewport={{ once: true, amount: 0.2 }}
                        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08 } } }}
                        className="grid grid-cols-1 gap-5 md:grid-cols-3"
                    >
                        {STEPS.map((step) => (
                            <motion.div
                                key={step.index}
                                variants={{
                                    hidden: { opacity: 0, y: 26 },
                                    show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_OUT } },
                                }}
                                className="oc-card group rounded-3xl p-8"
                            >
                                <div className="mb-6 font-mono text-3xl font-bold text-brand/40 transition-colors group-hover:text-brand">
                                    {step.index}
                                </div>
                                <h3 className="mb-2.5 font-display text-2xl font-bold text-white transition-colors group-hover:text-brand">
                                    {step.title}
                                </h3>
                                <p className="font-sans text-sm leading-relaxed text-text-subtle">{step.body}</p>
                            </motion.div>
                        ))}
                    </motion.div>
                </section>

                {/* ── LIVE COPILOT WORKSPACE SHOWCASE ────────────────────── */}
                <section id="workspace" ref={showcaseRef} className="mx-auto mb-28 max-w-6xl scroll-mt-24 px-4 md:px-8">
                    <motion.div
                        style={{ scale: showcaseScale, y: showcaseY }}
                        className="will-change-transform"
                    >
                        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#090a0d] shadow-[0_24px_80px_-15px_rgba(0,0,0,0.95)] transition-colors duration-500 hover:border-violet-500/40">
                            <motion.div
                                style={{ opacity: glowOpacity }}
                                className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-brand-strong/40 blur-[160px]"
                            />
                            {/* Chrome bar */}
                            <div className="relative flex h-[52px] items-center justify-between border-b border-white/[0.08] bg-[#0f1016] px-6">
                                <div className="flex items-center gap-2">
                                    <div className="h-3 w-3 rounded-full bg-[#ff5f56] transition-transform hover:scale-125" />
                                    <div className="h-3 w-3 rounded-full bg-[#ffbd2e] transition-transform hover:scale-125" />
                                    <div className="h-3 w-3 rounded-full bg-[#27c93f] transition-transform hover:scale-125" />
                                    <span className="ml-4 font-display text-xs font-semibold uppercase tracking-wider text-text-muted">
                                        Runtime // Copilot_v4_session
                                    </span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="flex items-center gap-1.5 rounded-full border border-brand/20 bg-[#171822] px-3 py-1 font-display text-xs font-semibold text-brand">
                                        <span className="h-2 w-2 animate-ping rounded-full bg-brand" />
                                        768-dim Qdrant Vector Active
                                    </span>
                                    <span className="hidden rounded border border-white/5 bg-black/60 px-2 py-0.5 font-mono text-[11px] text-text-muted md:inline-flex">
                                        latency: 38ms
                                    </span>
                                </div>
                            </div>

                            {/* Split workspace */}
                            <div className="grid min-h-[560px] grid-cols-1 lg:grid-cols-12">
                                {/* Left — role intelligence */}
                                <div className="flex flex-col justify-between border-b border-white/[0.08] bg-[#090a0d] p-6 md:p-8 lg:col-span-7 lg:border-b-0 lg:border-r">
                                    <div>
                                        <div className="mb-6 flex items-start justify-between gap-4">
                                            <div className="flex items-center gap-4">
                                                <div className="flex h-[52px] w-[52px] items-center justify-center rounded-2xl border border-white/10 bg-[#14151e] shadow-[0_0_20px_rgba(119,77,255,0.2)] transition-transform hover:scale-105">
                                                    <Gauge className="h-7 w-7 text-brand" strokeWidth={1.8} />
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2.5">
                                                        <h2 className="font-display text-xl font-bold text-white">
                                                            Senior Frontend Engineer
                                                        </h2>
                                                        <span className="rounded-full border border-brand/25 bg-brand/15 px-2 py-0.5 font-display text-[10px] font-bold uppercase text-brand">
                                                            Ashby API
                                                        </span>
                                                    </div>
                                                    <p className="mt-0.5 font-sans text-xs text-text-subtle">
                                                        Razorpay Technologies • Bengaluru (Hybrid) • ₹28L – ₹38L
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <span className="inline-flex animate-glow-pulse items-center gap-1 rounded-full border border-brand-strong/40 bg-brand-strong/20 px-3 py-1 font-display text-sm font-bold text-white shadow-[0_0_15px_rgba(119,77,255,0.3)]">
                                                    <CheckCircle2 className="h-4 w-4 text-brand" strokeWidth={2.2} />
                                                    94% Match
                                                </span>
                                                <div className="mt-1 font-mono text-[11px] text-text-muted">
                                                    CosSim: 0.9421
                                                </div>
                                            </div>
                                        </div>

                                        {/* Similarity gauge */}
                                        <div className="mb-6 rounded-2xl border border-white/[0.06] bg-[#101117] p-5 transition-colors hover:border-white/15">
                                            <div className="mb-2.5 flex items-center justify-between font-display text-xs font-bold">
                                                <span className="tracking-wide text-white">
                                                    Multi-Vector Similarity Proximity
                                                </span>
                                                <span className="font-mono text-brand">94.2 / 100</span>
                                            </div>
                                            <div className="h-2.5 w-full overflow-hidden rounded-full border border-white/5 bg-black/60">
                                                <motion.div
                                                    initial={{ width: 0 }}
                                                    whileInView={{ width: '94%' }}
                                                    viewport={{ once: true, amount: 0.4 }}
                                                    transition={{ duration: 1, ease: EASE_OUT }}
                                                    className="h-full rounded-full bg-gradient-to-r from-brand-strong via-brand to-white shadow-[0_0_12px_rgba(119,77,255,0.8)]"
                                                />
                                            </div>
                                            <div className="mt-4 grid grid-cols-3 gap-3 border-t border-white/[0.06] pt-3">
                                                {[
                                                    { label: 'UI Architecture', value: '98% Fit' },
                                                    { label: 'TypeScript / Core', value: '96% Fit' },
                                                    { label: 'Design Systems', value: '91% Fit' },
                                                ].map((metric) => (
                                                    <div key={metric.label}>
                                                        <div className="font-display text-[11px] text-text-muted">
                                                            {metric.label}
                                                        </div>
                                                        <div className="mt-0.5 font-display text-sm font-bold text-white">
                                                            {metric.value}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap gap-2">
                                            {['React 19', 'TypeScript', 'Design Systems', 'WebGL', 'Core Web Vitals', 'Qdrant'].map(
                                                (skill, index) => (
                                                    <span
                                                        key={skill}
                                                        className={
                                                            index < 4
                                                                ? 'rounded-full border border-brand/25 bg-brand-strong/20 px-3 py-1 font-display text-xs font-semibold text-brand-fixed'
                                                                : 'rounded-full border border-white/10 bg-[#12141c] px-3 py-1 font-display text-xs text-text-subtle'
                                                        }
                                                    >
                                                        {index < 4 ? `✓ ${skill}` : `+ ${skill}`}
                                                    </span>
                                                )
                                            )}
                                        </div>
                                    </div>

                                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
                                        <div className="flex items-center gap-2 font-display text-[11px] text-text-muted">
                                            <span className="h-1.5 w-1.5 animate-ping rounded-full bg-brand" />
                                            NeonDB Vector Staged
                                        </div>
                                        <span className="font-mono text-[11px] text-text-muted">
                                            Deterministic Output // 38ms
                                        </span>
                                    </div>
                                </div>

                                {/* Right — copilot thread */}
                                <div className="flex flex-col gap-4 bg-[#0a0b0f] p-6 md:p-8 lg:col-span-5">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2.5">
                                            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-strong shadow-[0_0_16px_rgba(119,77,255,0.6)]">
                                                <Bot className="h-5 w-5 text-white" strokeWidth={2} />
                                            </div>
                                            <div>
                                                <div className="font-display text-sm font-bold text-white">
                                                    AI Career Copilot
                                                </div>
                                                <div className="flex items-center gap-1 font-display text-[10px] uppercase tracking-widest text-brand">
                                                    <span className="h-1.5 w-1.5 animate-ping rounded-full bg-brand" />
                                                    Gemini • Reasoning
                                                </div>
                                            </div>
                                        </div>
                                        <ChevronRight className="h-4 w-4 text-text-muted" />
                                    </div>

                                    <div className="flex flex-col items-end gap-1">
                                        <div className="max-w-[90%] rounded-2xl rounded-tr-sm bg-brand-strong/20 px-4 py-2.5 font-sans text-xs leading-relaxed text-on-surface">
                                            Which skills do I need to prove for this role?
                                        </div>
                                    </div>

                                    <div className="flex items-start gap-2.5">
                                        <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-strong/80">
                                            <Sparkles className="h-3.5 w-3.5 text-white" />
                                        </div>
                                        <div className="flex-1 rounded-2xl rounded-tl-sm border border-white/[0.06] bg-[#14151c] p-4">
                                            <p className="font-sans text-xs leading-relaxed text-on-surface">
                                                Your cosine similarity is{' '}
                                                <span className="font-mono font-semibold text-brand">0.9421</span>. Lead with
                                                design-system leverage and Core Web Vitals wins — the JD weights rendering
                                                performance twice as heavily as framework breadth.
                                            </p>
                                            <div className="mt-3 space-y-1.5">
                                                {[
                                                    'Quantify the LCP improvement you shipped',
                                                    'Name the component API you owned end-to-end',
                                                ].map((line) => (
                                                    <div
                                                        key={line}
                                                        className="flex items-start gap-2 rounded-xl bg-white/[0.04] px-2.5 py-2 font-sans text-[11px] leading-snug text-on-surface-variant"
                                                    >
                                                        <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-brand" />
                                                        {line}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mt-auto space-y-2">
                                        {[
                                            'How should I reframe my summary?',
                                            'Simulate the system design round',
                                        ].map((preset) => (
                                            <div
                                                key={preset}
                                                className="flex cursor-pointer items-center justify-between rounded-xl border border-white/5 bg-[#12141c] p-2.5 font-sans text-xs text-text-subtle transition-all hover:translate-x-1 hover:border-violet-500/30 hover:bg-[#1a1c26] hover:text-white"
                                            >
                                                <span>“{preset}”</span>
                                                <ChevronRight className="h-4 w-4 text-brand" />
                                            </div>
                                        ))}
                                    </div>

                                    <div className="flex items-center gap-2 rounded-2xl border border-white/[0.06] bg-[#101117] p-2">
                                        <input
                                            readOnly
                                            aria-label="Copilot prompt preview"
                                            placeholder="Ask about fit, gaps, or resume tailoring..."
                                            className="w-full bg-transparent px-2 font-sans text-xs text-on-surface placeholder:text-outline/60 focus:outline-none"
                                        />
                                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-strong shadow-[0_0_12px_rgba(119,77,255,0.6)]">
                                            <ArrowUpRight className="h-4 w-4 text-white" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </section>

                {/* ── FEATURE BENTO ─────────────────────────────────────── */}
                <section id="features" className="mx-auto mb-28 max-w-6xl scroll-mt-24 px-4 md:px-8">
                    <motion.div
                        initial={{ opacity: 0, y: 26 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.2 }}
                        transition={{ duration: 0.55, ease: EASE_OUT }}
                        className="mb-12 flex flex-col items-start justify-between gap-6 md:flex-row md:items-end"
                    >
                        <div>
                            <div className="mb-2 font-display text-xs font-bold uppercase tracking-widest text-brand">
                                Autonomous Architecture
                            </div>
                            <h2 className="font-display text-3xl font-extrabold tracking-tight text-white md:text-5xl">
                                Designed for Engineers &amp; Leaders
                            </h2>
                        </div>
                        <p className="max-w-md font-sans text-sm text-text-subtle">
                            Skip primitive ATS keyword filters. Leverage semantic intelligence that understands architecture,
                            systems scale, and business impact.
                        </p>
                    </motion.div>

                    <motion.div
                        initial="hidden"
                        whileInView="show"
                        viewport={{ once: true, amount: 0.15 }}
                        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08 } } }}
                        className="grid grid-cols-1 gap-5 md:grid-cols-12"
                    >
                        {/* Card 1 — Live jobs */}
                        <motion.div
                            variants={{
                                hidden: { opacity: 0, y: 26 },
                                show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_OUT } },
                            }}
                            whileHover={{ y: -4 }}
                            className="oc-card group flex flex-col justify-between rounded-3xl p-8 md:col-span-7"
                        >
                            <div>
                                <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-[#151620] text-brand shadow-[0_0_20px_rgba(119,77,255,0.25)] transition-transform duration-300 group-hover:scale-110">
                                    <Layers className="h-[26px] w-[26px]" strokeWidth={1.9} />
                                </div>
                                <h3 className="mb-2.5 font-display text-2xl font-bold text-white transition-colors duration-300 group-hover:text-brand">
                                    Live Startup &amp; Tech Jobs
                                </h3>
                                <p className="mb-6 max-w-xl font-sans text-sm leading-relaxed text-text-subtle">
                                    Direct pipelines indexing engineering and leadership roles across Bengaluru, NCR, Pune,
                                    Singapore, and remote teams before they hit mainstream boards.
                                </p>
                            </div>
                            <div className="space-y-3.5 rounded-2xl border border-white/[0.08] bg-[#06070a] p-5 transition-colors group-hover:border-violet-500/30">
                                <div className="flex items-center justify-between font-display text-xs font-semibold text-text-muted">
                                    <span>Aggregated ATS Webhooks</span>
                                    <span className="flex items-center gap-1.5 font-bold text-brand">
                                        <span className="h-1.5 w-1.5 animate-ping rounded-full bg-brand" />
                                        Live Syncing
                                    </span>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {BENTO_ATS.map((ats) => (
                                        <span
                                            key={ats}
                                            className="flex items-center gap-1.5 rounded-full border border-white/10 bg-[#12141c] px-3.5 py-1.5 font-display text-xs text-white transition-all hover:-translate-y-0.5 hover:border-violet-500/40"
                                        >
                                            <Terminal className="h-[15px] w-[15px] text-brand" strokeWidth={2} />
                                            {ats}
                                        </span>
                                    ))}
                                </div>
                                <div className="flex items-center justify-between border-t border-white/5 pt-1 text-[11px] text-text-muted">
                                    <span>
                                        Ingested hourly: <strong className="font-bold text-white">148 roles</strong>
                                    </span>
                                    <span className="font-mono text-brand">Spam &amp; Agency Filter: Active</span>
                                </div>
                            </div>
                        </motion.div>

                        {/* Card 2 — Semantic matching */}
                        <motion.div
                            variants={{
                                hidden: { opacity: 0, y: 26 },
                                show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_OUT } },
                            }}
                            whileHover={{ y: -4 }}
                            className="oc-card group flex flex-col justify-between rounded-3xl p-8 md:col-span-5"
                        >
                            <div>
                                <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-brand/20 bg-brand/10 text-brand shadow-[0_0_20px_rgba(119,77,255,0.25)] transition-transform duration-300 group-hover:scale-110">
                                    <Layers className="h-[26px] w-[26px]" strokeWidth={1.9} />
                                </div>
                                <h3 className="mb-2.5 font-display text-2xl font-bold text-white transition-colors duration-300 group-hover:text-brand">
                                    Semantic Resume Matching
                                </h3>
                                <p className="mb-6 font-sans text-sm leading-relaxed text-text-subtle">
                                    Jobs are scored by cosine proximity across multidimensional vector space rather than
                                    shallow keyword parsing.
                                </p>
                            </div>
                            <div className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#06070a] p-5 transition-colors group-hover:border-violet-500/30">
                                <div className="flex items-center gap-4">
                                    <div className="relative h-16 w-16 shrink-0 transition-transform duration-500 group-hover:scale-105">
                                        <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
                                            <circle
                                                cx="18"
                                                cy="18"
                                                r="15.5"
                                                fill="none"
                                                strokeWidth="3"
                                                className="stroke-white/10"
                                            />
                                            <motion.circle
                                                cx="18"
                                                cy="18"
                                                r="15.5"
                                                fill="none"
                                                stroke="#774dff"
                                                strokeWidth="3"
                                                strokeLinecap="round"
                                                strokeDasharray="97.4 97.4"
                                                initial={{ strokeDashoffset: 97.4 }}
                                                whileInView={{ strokeDashoffset: 7.8 }}
                                                viewport={{ once: true, amount: 0.5 }}
                                                transition={{ duration: 1, ease: EASE_OUT }}
                                                style={{ filter: 'drop-shadow(0 0 8px #774dff)' }}
                                            />
                                        </svg>
                                        <div className="absolute inset-0 flex items-center justify-center font-display text-base font-bold text-white">
                                            92%
                                        </div>
                                    </div>
                                    <div>
                                        <div className="font-display text-sm font-bold text-white">Embed Fit Index</div>
                                        <div className="mt-0.5 font-mono text-xs text-text-muted">text-embedding-004</div>
                                    </div>
                                </div>
                                <span className="rounded-full border border-brand/25 bg-brand/15 px-2.5 py-1 font-mono text-xs text-brand">
                                    Qdrant v1.11
                                </span>
                            </div>
                        </motion.div>

                        {/* Card 3 — Split-screen copilot */}
                        <motion.div
                            variants={{
                                hidden: { opacity: 0, y: 26 },
                                show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_OUT } },
                            }}
                            whileHover={{ y: -4 }}
                            className="oc-card group flex flex-col justify-between rounded-3xl p-8 md:col-span-5"
                        >
                            <div>
                                <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-[#151620] text-brand shadow-[0_0_20px_rgba(119,77,255,0.25)] transition-transform duration-300 group-hover:scale-110">
                                    <Bot className="h-[26px] w-[26px]" strokeWidth={1.9} />
                                </div>
                                <h3 className="mb-2.5 font-display text-2xl font-bold text-white transition-colors duration-300 group-hover:text-brand">
                                    Split-Screen Copilot
                                </h3>
                                <p className="mb-6 font-sans text-sm leading-relaxed text-text-subtle">
                                    Real-time reasoning drawer calibrated on senior engineering management standards to
                                    uncover hidden narrative leverage.
                                </p>
                            </div>
                            <div className="space-y-2 rounded-2xl border border-white/[0.08] bg-[#06070a] p-4 transition-colors group-hover:border-violet-500/30">
                                <div className="mb-1 font-display text-[10px] font-bold uppercase tracking-wider text-text-muted">
                                    Instant Presets
                                </div>
                                {['How should I reframe my summary for this job?', 'Simulate the system design interview questions'].map(
                                    (preset) => (
                                        <div
                                            key={preset}
                                            className="flex cursor-pointer items-center justify-between rounded-xl border border-white/5 bg-[#12141c] p-2.5 font-sans text-xs text-text-subtle transition-all hover:translate-x-1 hover:border-violet-500/30 hover:bg-[#1a1c26] hover:text-white"
                                        >
                                            <span>“{preset}”</span>
                                            <ChevronRight className="h-4 w-4 text-brand" />
                                        </div>
                                    )
                                )}
                            </div>
                        </motion.div>

                        {/* Card 4 — Profile & insights */}
                        <motion.div
                            variants={{
                                hidden: { opacity: 0, y: 26 },
                                show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_OUT } },
                            }}
                            whileHover={{ y: -4 }}
                            className="oc-card group flex flex-col justify-between rounded-3xl p-8 md:col-span-7"
                        >
                            <div>
                                <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-[#151620] text-secondary shadow-[0_0_20px_rgba(207,189,255,0.2)] transition-transform duration-300 group-hover:scale-110">
                                    <UserCheck className="h-[26px] w-[26px]" strokeWidth={1.9} />
                                </div>
                                <h3 className="mb-2.5 font-display text-2xl font-bold text-white transition-colors duration-300 group-hover:text-brand">
                                    Tailored Profile &amp; Insights
                                </h3>
                                <p className="mb-6 max-w-xl font-sans text-sm leading-relaxed text-text-subtle">
                                    Consolidated intelligence dashboard for your parsed skill trees, target comp modeling,
                                    geographic tiering, and resume variants.
                                </p>
                            </div>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                {INSIGHT_CARDS.map((card) => (
                                    <div
                                        key={card.label}
                                        className="rounded-2xl border border-white/[0.08] bg-[#06070a] p-4 transition-all hover:-translate-y-0.5 hover:border-violet-500/40"
                                    >
                                        <span className="mb-1.5 block font-display text-[10px] font-bold uppercase tracking-wider text-text-muted">
                                            {card.label}
                                        </span>
                                        {card.chips ? (
                                            <div className="flex flex-wrap gap-1 font-sans text-xs text-white">
                                                {card.chips.map((chip) => (
                                                    <span key={chip} className="rounded bg-white/10 px-2 py-0.5">
                                                        {chip}
                                                    </span>
                                                ))}
                                            </div>
                                        ) : (
                                            <>
                                                <div className="font-display text-sm font-bold text-white">
                                                    {card.value}
                                                </div>
                                                <div
                                                    className={`mt-0.5 text-[11px] ${
                                                        card.accent ? 'text-brand' : 'text-text-muted'
                                                    }`}
                                                >
                                                    {card.accent ?? card.muted}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </motion.div>
                    </motion.div>
                </section>

                {/* ── EDITORIAL MANIFESTO ───────────────────────────────── */}
                <section className="mx-auto mb-28 max-w-6xl px-4 md:px-8">
                    <motion.div
                        initial={{ opacity: 0, y: 26 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.2 }}
                        transition={{ duration: 0.55, ease: EASE_OUT }}
                        className="oc-card group relative overflow-hidden rounded-3xl p-8 md:p-14"
                    >
                        <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-brand-strong/20 blur-[120px] transition-transform duration-700 group-hover:scale-125" />
                        <div className="relative z-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
                            <div className="space-y-5 lg:col-span-6">
                                <div className="font-display text-xs font-bold uppercase tracking-widest text-brand">
                                    High-Leverage Career Engine
                                </div>
                                <h2 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-white md:text-5xl">
                                    Stop applying blind. Start interviewing with precision leverage.
                                </h2>
                                <p className="font-sans text-sm leading-relaxed text-text-subtle md:text-base">
                                    Generic boilerplate resumes get rejected in milliseconds. IntelliResume reverse-engineers
                                    the job description's underlying technical thesis, aligning your authentic architectural
                                    achievements to what decision makers urgently need.
                                </p>
                                <div className="flex flex-wrap gap-5 pt-2 font-display text-xs font-bold text-white">
                                    <div className="flex items-center gap-2">
                                        <Zap className="h-5 w-5 animate-pulse text-brand" strokeWidth={2.1} />
                                        <span>Continuous Job Watcher</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <ShieldCheck className="h-5 w-5 animate-pulse text-brand" strokeWidth={2.1} />
                                        <span>Client-Side Anonymization</span>
                                    </div>
                                </div>
                            </div>

                            <div className="lg:col-span-6">
                                <div className="space-y-3 rounded-2xl border border-white/10 bg-[#050608] p-5 shadow-2xl transition-all duration-300 hover:border-violet-500/40 hover:shadow-[0_0_30px_rgba(119,77,255,0.2)]">
                                    <div className="flex items-center justify-between font-mono text-xs text-text-muted">
                                        <span>SEMANTIC_SIMILARITY_MATRIX.JSON</span>
                                        <span className="font-bold text-brand">Cosine Dist: Optimal</span>
                                    </div>
                                    <div className="overflow-x-auto rounded-xl border border-white/5 bg-black/60 p-4 font-mono text-[11px] leading-relaxed text-text-subtle">
                                        {MANIFESTO_JSON.map((line) => (
                                            <div key={line.key} className={line.gap ? 'pl-4' : ''}>
                                                <span className="text-brand">{line.key}</span>
                                                {': '}
                                                <span className={line.gap ? 'text-[#ff5f56]' : 'text-white'}>
                                                    {line.value}
                                                </span>
                                            </div>
                                        ))}
                                        <div className="pl-4">{'}'}</div>
                                    </div>
                                    <div className="flex items-center justify-between pt-1 text-xs text-text-muted">
                                        <span className="flex items-center gap-1.5">
                                            <span className="h-2 w-2 animate-ping rounded-full bg-brand" />
                                            NeonDB Vector Staged
                                        </span>
                                        <span className="font-mono text-[11px]">100% Deterministic Output</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </section>

                {/* ── FINAL CTA ─────────────────────────────────────────── */}
                <section className="mx-auto mb-16 max-w-6xl px-4 md:px-8">
                    <motion.div
                        initial={{ opacity: 0, y: 26 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.2 }}
                        transition={{ duration: 0.55, ease: EASE_OUT }}
                        className="oc-card relative overflow-hidden rounded-3xl p-10 text-center shadow-[0_24px_80px_rgba(0,0,0,0.95)] md:p-20"
                    >
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                            <div className="h-[350px] w-[500px] animate-glow-pulse rounded-full bg-brand-strong/25 blur-[140px]" />
                        </div>
                        <div className="relative z-10 mx-auto flex max-w-3xl flex-col items-center">
                            <div className="mb-6 inline-flex cursor-default items-center gap-2 rounded-full border border-white/10 bg-[#151722] px-3.5 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-brand transition-transform hover:scale-105">
                                <Rocket className="h-[15px] w-[15px]" strokeWidth={2.1} />
                                Autonomous Career Acceleration
                            </div>
                            <h2 className="mb-6 font-display text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl md:text-6xl">
                                Ready to find roles tailored to your exact skills?
                            </h2>
                            <p className="mb-10 max-w-xl font-sans text-base leading-relaxed text-text-subtle md:text-lg">
                                Upload your resume in one click. Receive instant vector matching across 15,000+ active roles
                                with your autonomous copilot.
                            </p>
                            <div className="flex w-full flex-wrap items-center justify-center gap-4">
                                <Link
                                    to={homeTarget}
                                    className="oc-btn-glow flex w-full items-center justify-center gap-2 rounded-full px-9 py-4 font-display text-sm font-bold tracking-wide text-white sm:w-auto"
                                >
                                    <span>Start Free Analysis</span>
                                    <Zap className="h-[18px] w-[18px]" />
                                </Link>
                                <Link
                                    to={exploreTarget}
                                    className="flex w-full items-center justify-center gap-2 rounded-full border border-white/10 bg-[#121318] px-8 py-4 font-display text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:border-violet-500/40 hover:bg-[#1a1c24] hover:shadow-[0_0_25px_rgba(119,77,255,0.18)] sm:w-auto"
                                >
                                    <ArrowUpRight className="h-[18px] w-[18px] text-brand" />
                                    <span>Explore Live Jobs</span>
                                </Link>
                            </div>
                            <div className="mt-10 flex flex-wrap items-center justify-center gap-6 font-display text-xs font-semibold text-text-muted">
                                <span>Free Tier Available</span>
                                <span>•</span>
                                <span>Instant Resume Vectorizing</span>
                                <span>•</span>
                                <span>Export to Markdown / PDF</span>
                            </div>
                        </div>
                    </motion.div>
                </section>
            </main>

            {/* ── FOOTER ────────────────────────────────────────────────── */}
            <footer className="w-full border-t border-white/[0.08] bg-[#050508] py-14">
                <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-8 px-4 md:flex-row md:px-8">
                    <div className="flex flex-col items-center gap-2 md:items-start">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-tr from-brand-strong to-brand">
                                <Sparkles className="h-[13px] w-[13px] text-white" strokeWidth={2.2} />
                            </div>
                            <span className="font-display text-base font-bold text-white">IntelliResume Inc.</span>
                        </div>
                        <p className="font-sans text-xs text-text-muted">
                            © 2025 IntelliResume Inc. All rights reserved.
                        </p>
                        <p className="font-display text-[11px] text-text-muted">
                            Engineered on Google Gemini Pro, Qdrant &amp; Neon Postgres
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                        {[
                            { icon: ShieldCheck, label: 'SOC-2 Type II' },
                            { icon: Lock, label: 'GDPR Compliant' },
                            { icon: Code2, label: 'End-to-End Encrypted' },
                        ].map((badge) => (
                            <div
                                key={badge.label}
                                className="flex items-center gap-1.5 rounded-full border border-white/10 bg-[#0e0f14] px-3.5 py-1.5 font-display text-xs font-bold text-text-subtle transition-colors hover:border-violet-500/30"
                            >
                                <badge.icon className="h-[15px] w-[15px] text-brand" strokeWidth={2.1} />
                                <span>{badge.label}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </footer>
        </div>
    );
};
