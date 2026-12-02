import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
    ArrowUpRight,
    Bot,
    Building2,
    CheckCircle2,
    ChevronRight,
    ExternalLink,
    FileText,
    FileUp,
    MapPin,
    MessageSquare,
    RotateCcw,
    Send,
    Sparkles,
    X,
} from 'lucide-react';
import api from '../../services/api';
import { Button } from '../../components/ui/Button';
import { MatchRing } from '../../components/ui/MatchRing';
import { EASE_OUT, springSoft } from '../../lib/motion';

interface MatchedJobItem {
    id: string;
    external_id: string;
    source: string;
    company_name: string;
    title: string;
    location: string;
    city?: string | null;
    country: string;
    is_india_job: boolean;
    remote_type: string;
    department?: string | null;
    salary_range?: string | null;
    apply_url: string;
    description_clean: string;
    match_score: number;
    vector_score: number;
    matched_skills: string[];
    missing_skills: string[];
    fit_summary?: string | null;
}

interface MatchedJobsResponse {
    has_resume: boolean;
    resume_id?: number | null;
    resume_filename?: string | null;
    resume_skills: string[];
    matches: MatchedJobItem[];
}

interface ChatMessage {
    role: 'user' | 'bot';
    content: string;
}

const STARTER_CHIPS = [
    '✨ Why am I a good fit?',
    '⚠️ Which skills am I missing?',
    '📝 Tailor resume summary',
    '🎯 Simulate interview',
];

const INDIA_CITIES = ['All Cities', 'Bengaluru', 'Pune', 'Hyderabad', 'Mumbai', 'Delhi NCR', 'Chennai'];

const SOURCE_LABELS: Record<string, string> = {
    greenhouse: 'Greenhouse',
    lever: 'Lever',
    ashby: 'Ashby',
    smartrecruiters: 'SmartRecruiters',
    workable: 'Workable',
    remotive: 'Remotive',
    remoteok: 'RemoteOK',
    jobicy: 'Jobicy',
    arbeitnow: 'Arbeitnow',
    adzuna_in: 'Adzuna India',
    jobspy_in: 'JobSpy India',
    recruiter: 'Recruiter',
};

const formatRegionBadge = (job: MatchedJobItem): string => {
    if (job.is_india_job && job.country === 'India') {
        return `🇮🇳 ${job.city ? `${job.city}, India` : job.location}`;
    }
    if (job.remote_type === 'remote' || job.country === 'Global / Remote') {
        return `🌐 ${job.city && job.city !== 'Remote' ? `${job.city} (Remote)` : 'Global Remote'}`;
    }
    return `📍 ${job.city ? `${job.city}, ${job.country}` : job.location}`;
};

function renderInlineBold(text: string): React.ReactNode[] {
    const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
            return (
                <strong key={idx} className="font-semibold text-on-surface">
                    {part.slice(2, -2)}
                </strong>
            );
        }
        if (part.startsWith('`') && part.endsWith('`')) {
            return (
                <code key={idx} className="rounded bg-surface-container-high px-1 py-0.5 font-mono text-[11px] text-brand">
                    {part.slice(1, -1)}
                </code>
            );
        }
        return <span key={idx}>{part}</span>;
    });
}

function FormattedMarkdown({ content }: { content: string }) {
    const lines = content.split('\n');
    return (
        <div className="space-y-1.5 font-sans text-body-md leading-relaxed">
            {lines.map((line, idx) => {
                const trimmed = line.trim();
                if (!trimmed) return <div key={idx} className="h-1" />;
                if (trimmed.startsWith('### ') || trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
                    const heading = trimmed.replace(/^#+\s*/, '');
                    return (
                        <p key={idx} className="pt-1 font-display text-title-sm font-semibold text-on-surface">
                            {renderInlineBold(heading)}
                        </p>
                    );
                }
                if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.startsWith('• ')) {
                    const bulletText = trimmed.slice(2);
                    return (
                        <div key={idx} className="flex items-start gap-2 pl-1">
                            <span className="mt-1 text-xs text-brand">•</span>
                            <span>{renderInlineBold(bulletText)}</span>
                        </div>
                    );
                }
                return <p key={idx}>{renderInlineBold(line)}</p>;
            })}
        </div>
    );
}

export const MatchedJobsPage = () => {
    const [loading, setLoading] = useState(true);
    const [hasResume, setHasResume] = useState(true);
    const [resumeFilename, setResumeFilename] = useState<string | null>(null);
    const [matches, setMatches] = useState<MatchedJobItem[]>([]);
    const [selectedJob, setSelectedJob] = useState<MatchedJobItem | null>(null);
    const [applyModalJob, setApplyModalJob] = useState<MatchedJobItem | null>(null);
    const [mobileTab, setMobileTab] = useState<'matches' | 'copilot'>('matches');

    const [regionFilter, setRegionFilter] = useState<'all' | 'india' | 'remote'>('all');
    const [selectedCity, setSelectedCity] = useState('All Cities');

    const [messages, setMessages] = useState<ChatMessage[]>([
        {
            role: 'bot',
            content:
                'Hello! I am your **Career Copilot**. Select any matched job on the left or pick a prompt below to analyze your fit, missing skills, or resume tailoring.',
        },
    ]);
    const [input, setInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const chatBottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let cancelled = false;
        const loadMatches = async () => {
            try {
                const { data } = await api.get<MatchedJobsResponse>('/jobs/matched', {
                    params: {
                        limit: 25,
                        india_only: regionFilter === 'india' || undefined,
                        remote_only: regionFilter === 'remote' || undefined,
                        city: selectedCity !== 'All Cities' ? selectedCity : undefined,
                    },
                });
                if (cancelled) return;
                setHasResume(data.has_resume);
                setResumeFilename(data.resume_filename ?? null);
                setMatches(data.matches ?? []);
                if (data.matches && data.matches.length > 0) {
                    setSelectedJob(data.matches[0]);
                } else {
                    setSelectedJob(null);
                }
            } catch {
                if (!cancelled) {
                    setMatches([]);
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };
        loadMatches();
        return () => {
            cancelled = true;
        };
    }, [regionFilter, selectedCity]);

    useEffect(() => {
        chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isTyping]);

    const sendChatMessage = async (text: string, jobOverride?: MatchedJobItem | null) => {
        const trimmed = text.trim();
        if (!trimmed || isTyping) return;

        const targetJob = jobOverride !== undefined ? jobOverride : selectedJob;
        const historyPayload = messages.slice(-6).map((m) => ({
            role: m.role === 'bot' ? 'assistant' : 'user',
            content: m.content,
        }));

        setInput('');
        setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
        setIsTyping(true);

        try {
            const { data } = await api.post<{ response: string }>('/chat/career-assistant', {
                message: trimmed,
                history: historyPayload,
                selected_job_id: targetJob?.id ?? null,
            });
            setMessages((prev) => [...prev, { role: 'bot', content: data.response }]);
        } catch (err: unknown) {
            const detail =
                typeof err === 'object' &&
                err !== null &&
                'response' in err &&
                typeof (err as { response?: { data?: { detail?: string } } }).response?.data?.detail === 'string'
                    ? (err as { response: { data: { detail: string } } }).response.data.detail
                    : 'Unable to reach the Career Copilot backend right now.';
            setMessages((prev) => [...prev, { role: 'bot', content: detail }]);
        } finally {
            setIsTyping(false);
        }
    };

    const handleAskAiAboutFit = async (job: MatchedJobItem) => {
        setSelectedJob(job);
        setMobileTab('copilot');
        const loc = job.city ? `${job.city}, ${job.country}` : job.location;
        await sendChatMessage(
            `How well does my resume fit ${job.title} at ${job.company_name} (${loc}), and what should I tailor?`,
            job
        );
    };

    const handleResetChat = () => {
        setMessages([
            {
                role: 'bot',
                content:
                    'Chat reset. Ask me about any matched job on the left, skill gaps, or how to tailor your resume.',
            },
        ]);
    };

    const scoreToneClass = (score: number) => {
        if (score >= 90) return 'text-brand';
        if (score >= 75) return 'text-secondary';
        if (score >= 50) return 'text-tertiary';
        return 'text-outline';
    };

    return (
        <div className="flex h-full min-h-0 flex-col gap-space-sm">
            {/* Mobile pane switcher */}
            <div className="flex items-center gap-2 rounded-full bg-surface-container-low p-1 lg:hidden">
                {[
                    { key: 'matches' as const, label: `Matched Jobs (${matches.length})`, icon: Sparkles },
                    { key: 'copilot' as const, label: 'Career Copilot', icon: Bot },
                ].map((tab) => {
                    const active = mobileTab === tab.key;
                    return (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() => setMobileTab(tab.key)}
                            className={`relative flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 font-display text-label-md font-semibold transition-colors ${
                                active ? 'text-on-brand-container' : 'text-on-surface-variant'
                            }`}
                        >
                            {active && (
                                <motion.span
                                    layoutId="mobile-pane-pill"
                                    className="absolute inset-0 rounded-full bg-brand-strong shadow-glow-soft"
                                    transition={springSoft}
                                />
                            )}
                            <tab.icon className="relative z-10 h-3.5 w-3.5" strokeWidth={2.2} />
                            <span className="relative z-10">{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* Meta context bar */}
            <div className="hidden w-full flex-col justify-between gap-space-sm lg:flex lg:flex-row lg:items-center">
                <div className="flex flex-wrap items-center gap-space-sm">
                    <span className="inline-flex items-center gap-2 rounded-full bg-surface-container-low px-space-sm py-1 shadow-[0_0_12px_rgba(119,77,255,0.15)]">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-brand shadow-[0_0_8px_#cbbeff]" />
                        <span className="font-display text-label-sm uppercase tracking-widest text-brand">
                            Qdrant Vector Embeddings // Cosine Ranked
                        </span>
                    </span>
                    <span className="hidden font-display text-label-sm uppercase tracking-wider text-on-surface-variant sm:inline">
                        • 1536-dim semantic space
                    </span>
                </div>

                <div className="flex items-center gap-space-sm self-start lg:self-auto">
                    <div className="flex items-center gap-2 rounded-full bg-surface-container-low px-space-sm py-1 shadow-inset">
                        <FileText className="h-[18px] w-[18px] text-brand" strokeWidth={2} />
                        <span className="max-w-[180px] truncate font-display text-label-md text-on-surface sm:max-w-none">
                            {resumeFilename ?? 'No active resume'}
                        </span>
                        <Link
                            to="/profile"
                            className="ml-1 font-display text-label-sm text-brand underline decoration-brand/40 underline-offset-2 transition-colors hover:text-brand-fixed"
                        >
                            Change CV
                        </Link>
                    </div>
                </div>
            </div>

            {/* Split workspace */}
            <div className="grid min-h-0 flex-1 grid-cols-1 items-start gap-space-lg lg:grid-cols-12">
                {/* ── LEFT: matched feed (7/12) ─────────────────────────── */}
                <div
                    className={`flex min-h-0 flex-col gap-space-md lg:col-span-7 ${
                        mobileTab === 'copilot' ? 'hidden lg:flex' : 'flex'
                    }`}
                >
                    <div className="flex shrink-0 flex-col gap-space-sm rounded-2xl bg-surface-container-lowest p-space-md shadow-card">
                        <div className="flex flex-col justify-between gap-space-xs sm:flex-row sm:items-center">
                            <div className="flex items-center gap-space-sm">
                                <h1 className="font-display text-headline-md tracking-tight text-on-surface">
                                    Matched <span className="text-brand">Jobs</span>
                                </h1>
                                <span className="rounded-full bg-brand-strong/20 px-space-sm py-0.5 font-display text-label-md text-brand shadow-glow-soft">
                                    {matches.length} ranked roles
                                </span>
                            </div>

                            <div className="flex items-center gap-1 self-start rounded-full bg-surface-container-low p-1 sm:self-auto">
                                {[
                                    {
                                        key: 'all' as const,
                                        label: 'All Locations',
                                        onClick: () => {
                                            setLoading(true);
                                            setRegionFilter('all');
                                            setSelectedCity('All Cities');
                                        },
                                    },
                                    {
                                        key: 'india' as const,
                                        label: '🇮🇳 India Jobs',
                                        onClick: () => {
                                            setLoading(true);
                                            setRegionFilter('india');
                                        },
                                    },
                                    {
                                        key: 'remote' as const,
                                        label: '🌐 Remote',
                                        onClick: () => {
                                            setLoading(true);
                                            setRegionFilter('remote');
                                            setSelectedCity('All Cities');
                                        },
                                    },
                                ].map((tab) => {
                                    const active = regionFilter === tab.key;
                                    return (
                                        <button
                                            key={tab.key}
                                            type="button"
                                            onClick={tab.onClick}
                                            aria-pressed={active}
                                            className={`rounded-full px-space-sm py-1 font-display text-label-md transition-all ${
                                                active
                                                    ? 'bg-brand-strong text-on-brand-container shadow-glow-soft'
                                                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                                            }`}
                                        >
                                            {tab.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="flex flex-col justify-between gap-space-xs pt-1 sm:flex-row sm:items-center">
                            <p className="font-sans text-body-md text-on-surface-variant">
                                Ranked via Qdrant vector similarity &amp; skill overlap
                                {resumeFilename && (
                                    <>
                                        {' for '}
                                        <span className="font-medium text-on-surface">{resumeFilename}</span>
                                    </>
                                )}
                            </p>
                            <div className="flex shrink-0 items-center gap-2 self-start sm:self-auto">
                                <span className="font-display text-label-sm uppercase tracking-wider text-outline">
                                    City:
                                </span>
                                <div className="relative inline-flex items-center">
                                    <select
                                        value={selectedCity}
                                        onChange={(e) => {
                                            setLoading(true);
                                            setSelectedCity(e.target.value);
                                            if (e.target.value !== 'All Cities' && regionFilter === 'remote') {
                                                setRegionFilter('india');
                                            }
                                        }}
                                        aria-label="Filter matched jobs by city"
                                        className="cursor-pointer appearance-none rounded-full bg-surface-container-high py-1 pl-space-sm pr-6 font-display text-label-md text-on-surface focus:outline-none focus:ring-1 focus:ring-brand"
                                    >
                                        {INDIA_CITIES.map((city) => (
                                            <option key={city} value={city}>
                                                {city}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronRight
                                        className="pointer-events-none absolute right-1.5 h-4 w-4 rotate-90 text-on-surface-variant"
                                        strokeWidth={2}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="no-scrollbar min-h-0 flex-1 space-y-space-md overflow-y-auto pr-1">
                        {loading ? (
                            <div className="space-y-space-md">
                                {[0, 1, 2].map((n) => (
                                    <div key={n} className="skeleton h-64 rounded-2xl" />
                                ))}
                            </div>
                        ) : !hasResume ? (
                            <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-outline-variant/40 bg-surface-container-lowest p-8 text-center">
                                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-brand-strong/20 text-brand shadow-glow">
                                    <FileUp className="h-6 w-6" strokeWidth={2} />
                                </div>
                                <h2 className="font-display text-headline-sm tracking-tight text-on-surface">
                                    No Resume Uploaded Yet
                                </h2>
                                <p className="mb-6 mt-1.5 max-w-md font-sans text-body-md text-on-surface-variant">
                                    Upload your PDF or DOCX resume on your Profile page to compute Qdrant semantic
                                    matches, skill gaps, and tailored Career Copilot coaching.
                                </p>
                                <Link to="/profile">
                                    <Button>Go to Profile &amp; Upload Resume</Button>
                                </Link>
                            </div>
                        ) : matches.length === 0 ? (
                            <div className="space-y-3 rounded-2xl bg-surface-container-low p-8 text-center">
                                <p className="font-sans text-body-md text-on-surface-variant">
                                    No active jobs match this filter. Try switching to All Locations or syncing jobs on
                                    All Jobs.
                                </p>
                                <Link to="/jobs">
                                    <Button variant="outline">Browse All Jobs</Button>
                                </Link>
                            </div>
                        ) : (
                            <AnimatePresence initial={false}>
                                {matches.map((job) => {
                                    const isSelected = selectedJob?.id === job.id;
                                    const sourceLabel = SOURCE_LABELS[job.source] || job.source;
                                    return (
                                        <motion.article
                                            key={job.id}
                                            layout
                                            initial={{ opacity: 0, y: 14 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, scale: 0.98 }}
                                            transition={{ duration: 0.4, ease: EASE_OUT }}
                                            whileHover={{ y: isSelected ? 0 : -2 }}
                                            onClick={() => setSelectedJob(job)}
                                            className={`group relative flex cursor-pointer flex-col gap-space-md overflow-hidden rounded-2xl p-space-md transition-colors duration-300 lg:p-space-lg ${
                                                isSelected
                                                    ? 'bg-surface-container shadow-selected'
                                                    : 'bg-surface-container-low shadow-card hover:bg-surface-container'
                                            }`}
                                        >
                                            {isSelected && (
                                                <motion.div
                                                    layoutId="selected-rail"
                                                    className="absolute bottom-0 left-0 top-0 w-1.5 bg-gradient-to-b from-brand via-brand-strong to-secondary"
                                                />
                                            )}

                                            <div className="flex flex-col justify-between gap-space-sm pl-2 sm:flex-row sm:items-start">
                                                <div className="flex min-w-0 flex-col gap-1">
                                                    <div className="mb-1 flex flex-wrap items-center gap-space-xs">
                                                        {isSelected && (
                                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-strong/25 px-space-sm py-0.5 font-display text-label-sm text-brand-fixed shadow-glow-soft">
                                                                <Sparkles className="h-[14px] w-[14px]" strokeWidth={2.2} />
                                                                Active Context for Copilot
                                                            </span>
                                                        )}
                                                        <span className="rounded px-space-xs py-0.5 font-display text-label-sm uppercase text-outline-variant">
                                                            {sourceLabel}
                                                        </span>
                                                        {job.department && (
                                                            <span className="rounded-full bg-surface-container px-space-sm py-0.5 font-display text-label-sm text-on-surface-variant">
                                                                {job.department}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <h2 className="font-display text-headline-sm font-semibold tracking-tight text-on-surface transition-colors group-hover:text-brand">
                                                        {job.title}
                                                    </h2>
                                                    <div className="flex flex-wrap items-center gap-2 font-sans text-body-md text-on-surface-variant">
                                                        <span className="flex items-center gap-1 font-semibold text-on-surface">
                                                            <Building2 className="h-3.5 w-3.5" strokeWidth={2.2} />
                                                            {job.company_name}
                                                        </span>
                                                        <span>•</span>
                                                        <span>{job.location}</span>
                                                        <span>•</span>
                                                        <span className="capitalize text-brand-fixed">
                                                            {job.remote_type !== 'unspecified'
                                                                ? job.remote_type
                                                                : 'On-site'}
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="flex shrink-0 items-center gap-2 self-start">
                                                    <MatchRing score={job.match_score} size={44} />
                                                    <div className="flex flex-col text-right">
                                                        <span
                                                            className={`font-display text-title-sm font-bold ${scoreToneClass(
                                                                job.match_score
                                                            )}`}
                                                        >
                                                            {Math.round(job.match_score)}% Match
                                                        </span>
                                                        <span className="font-mono text-label-sm text-on-surface-variant">
                                                            CoSSim: {job.vector_score.toFixed(4)}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Metadata badges */}
                                            <div className="flex flex-wrap items-center gap-space-xs pl-2">
                                                <span className="rounded-full bg-surface-container-high px-space-sm py-1 font-display text-label-md text-on-surface">
                                                    {formatRegionBadge(job)}
                                                </span>
                                                {job.salary_range && (
                                                    <span className="rounded-full bg-surface-container-high px-space-sm py-1 font-display text-label-md font-semibold text-on-surface">
                                                        {job.salary_range}
                                                    </span>
                                                )}
                                                <span className="rounded-full bg-surface-container-high px-space-sm py-1 font-display text-label-md text-on-surface-variant">
                                                    {job.matched_skills.length} matched / {job.missing_skills.length}{' '}
                                                    gaps
                                                </span>
                                            </div>

                                            {/* AI fit summary */}
                                            {job.fit_summary && (
                                                <div className="ml-2 flex items-start gap-space-sm rounded-2xl bg-surface-container-lowest/80 p-space-md shadow-inset">
                                                    <Bot
                                                        className="mt-0.5 h-5 w-5 shrink-0 text-brand"
                                                        strokeWidth={2}
                                                    />
                                                    <p className="font-sans text-body-md leading-relaxed text-on-surface">
                                                        <span className="font-bold text-brand-fixed">
                                                            AI Alignment Insight:
                                                        </span>{' '}
                                                        {job.fit_summary}
                                                    </p>
                                                </div>
                                            )}

                                            {/* Skills */}
                                            {(job.matched_skills.length > 0 || job.missing_skills.length > 0) && (
                                                <div className="flex flex-col gap-space-xs pl-2">
                                                    {job.matched_skills.length > 0 && (
                                                        <>
                                                            <div className="flex items-center justify-between">
                                                                <span className="font-display text-label-sm uppercase tracking-wider text-outline">
                                                                    Matched Competencies ({job.matched_skills.length})
                                                                </span>
                                                                <span className="font-display text-label-sm text-brand">
                                                                    High Confidence
                                                                </span>
                                                            </div>
                                                            <div className="flex flex-wrap gap-1.5">
                                                                {job.matched_skills.slice(0, 8).map((skill) => (
                                                                    <span
                                                                        key={`m-${skill}`}
                                                                        className="rounded-full bg-brand-strong/20 px-2.5 py-1 font-display text-label-md text-brand-fixed"
                                                                    >
                                                                        ✓ {skill}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        </>
                                                    )}
                                                    {job.missing_skills.length > 0 && (
                                                        <>
                                                            <div className="mt-2 flex items-center justify-between">
                                                                <span className="font-display text-label-sm uppercase tracking-wider text-outline">
                                                                    Identified Skill Gaps ({job.missing_skills.length})
                                                                </span>
                                                                <span className="font-display text-label-sm text-secondary">
                                                                    Copilot strategy ready
                                                                </span>
                                                            </div>
                                                            <div className="flex flex-wrap gap-1.5">
                                                                {job.missing_skills.slice(0, 6).map((skill) => (
                                                                    <span
                                                                        key={`g-${skill}`}
                                                                        className="rounded-full bg-surface-container-high px-2.5 py-1 font-display text-label-md text-on-surface-variant"
                                                                    >
                                                                        + {skill}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        </>
                                                    )}
                                                </div>
                                            )}

                                            {/* Actions */}
                                            <div className="flex items-center justify-between gap-space-sm pl-2 pt-space-xs">
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleAskAiAboutFit(job);
                                                    }}
                                                    className="inline-flex items-center gap-2 rounded-full bg-brand-strong px-space-md py-2 font-display text-title-sm text-on-brand-container shadow-glow transition-all hover:brightness-110 active:scale-95"
                                                >
                                                    <MessageSquare className="h-[18px] w-[18px]" strokeWidth={2.1} />
                                                    Ask AI About Fit
                                                </button>

                                                <div className="flex items-center gap-2">
                                                    {job.apply_url ? (
                                                        <a
                                                            href={job.apply_url}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            onClick={(e) => e.stopPropagation()}
                                                            className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-highest px-space-md py-2 font-display text-title-sm text-on-surface transition-colors hover:bg-surface-bright"
                                                        >
                                                            Apply
                                                            <ExternalLink className="h-4 w-4" strokeWidth={2.2} />
                                                        </a>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setApplyModalJob(job);
                                                            }}
                                                            className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-highest px-space-md py-2 font-display text-title-sm text-on-surface transition-colors hover:bg-surface-bright"
                                                        >
                                                            Apply
                                                            <ExternalLink className="h-4 w-4" strokeWidth={2.2} />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </motion.article>
                                    );
                                })}
                            </AnimatePresence>
                        )}
                    </div>
                </div>

                {/* ── RIGHT: copilot panel (5/12) ───────────────────────── */}
                <aside
                    className={`min-h-0 lg:col-span-5 lg:sticky lg:top-20 lg:h-full ${
                        mobileTab === 'matches' ? 'hidden lg:flex' : 'flex h-[78vh] lg:h-full'
                    }`}
                >
                    <div className="relative flex min-h-0 w-full flex-col gap-space-md overflow-hidden rounded-3xl bg-surface-container-lowest p-space-md shadow-panel lg:p-space-lg">
                        <div className="pointer-events-none absolute -right-24 -top-24 h-60 w-60 rounded-full bg-brand-strong/20 blur-3xl" />

                        {/* Header */}
                        <div className="relative flex flex-col gap-space-xs pb-space-sm">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-space-sm">
                                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-strong shadow-glow">
                                        <Sparkles className="h-[22px] w-[22px] text-on-brand-container" strokeWidth={2.1} />
                                    </div>
                                    <div className="flex flex-col">
                                        <span className="font-display text-headline-sm font-bold text-on-surface">
                                            AI Career Copilot
                                        </span>
                                        <span className="flex items-center gap-1 font-display text-label-sm uppercase tracking-widest text-brand">
                                            <span className="h-1.5 w-1.5 animate-ping rounded-full bg-brand" />
                                            Gemini • Reasoning Active
                                        </span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleResetChat}
                                    title="Reset conversation"
                                    className="flex items-center gap-1 rounded-full px-space-sm py-1 font-display text-label-md text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
                                >
                                    <RotateCcw className="h-[18px] w-[18px]" strokeWidth={2} />
                                    <span className="hidden sm:inline">Clear</span>
                                </button>
                            </div>

                            {/* Active target context */}
                            <div className="mt-2 flex items-center justify-between gap-2 rounded-2xl bg-surface-container-low px-space-md py-2 shadow-inset">
                                <div className="flex min-w-0 items-center gap-2">
                                    <MapPin className="h-[18px] w-[18px] shrink-0 text-brand" strokeWidth={2.2} />
                                    <div className="flex min-w-0 flex-col">
                                        <span className="font-display text-label-sm uppercase tracking-wider text-outline">
                                            Active Target Context
                                        </span>
                                        <span className="truncate font-display text-title-sm text-on-surface">
                                            {selectedJob
                                                ? `${selectedJob.company_name} • ${selectedJob.title}`
                                                : 'Select a matched role to focus the copilot'}
                                        </span>
                                    </div>
                                </div>
                                {selectedJob && (
                                    <span className="shrink-0 rounded-full bg-brand-strong/30 px-2 py-0.5 font-display text-label-sm text-brand-fixed">
                                        {Math.round(selectedJob.match_score)}% Match
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Thread */}
                        <div className="no-scrollbar relative flex min-h-0 flex-1 flex-col gap-space-md overflow-y-auto pr-1">
                            <AnimatePresence initial={false}>
                                {messages.map((msg, idx) => (
                                    <motion.div
                                        key={idx}
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ duration: 0.32, ease: EASE_OUT }}
                                        className={`flex flex-col gap-1 ${
                                            msg.role === 'user' ? 'items-end' : 'items-start'
                                        }`}
                                    >
                                        {msg.role === 'user' ? (
                                            <div className="max-w-[90%] rounded-2xl rounded-tr-sm bg-brand-strong/20 px-space-md py-space-sm font-sans text-body-md leading-relaxed text-on-surface shadow-card">
                                                <p className="whitespace-pre-wrap">{msg.content}</p>
                                            </div>
                                        ) : (
                                            <div className="flex w-full items-start gap-space-sm">
                                                <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-strong shadow-glow-soft">
                                                    <Bot
                                                        className="h-[18px] w-[18px] text-on-brand-container"
                                                        strokeWidth={2.1}
                                                    />
                                                </div>
                                                <div className="flex-1 rounded-2xl rounded-tl-sm bg-surface-container p-space-md text-on-surface-variant shadow-card">
                                                    <FormattedMarkdown content={msg.content} />
                                                </div>
                                            </div>
                                        )}
                                    </motion.div>
                                ))}
                            </AnimatePresence>

                            {isTyping && (
                                <motion.div
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="flex items-start gap-space-sm"
                                >
                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-strong/80">
                                        <Bot className="h-[18px] w-[18px] text-on-brand-container" strokeWidth={2.1} />
                                    </div>
                                    <div className="flex items-center gap-1 rounded-2xl rounded-tl-sm bg-surface-container px-space-md py-3.5">
                                        {[0, 1, 2].map((dot) => (
                                            <motion.span
                                                key={dot}
                                                animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
                                                transition={{
                                                    duration: 0.9,
                                                    repeat: Infinity,
                                                    delay: dot * 0.15,
                                                    ease: 'easeInOut',
                                                }}
                                                className="h-2 w-2 rounded-full bg-brand"
                                            />
                                        ))}
                                    </div>
                                </motion.div>
                            )}
                            <div ref={chatBottomRef} />
                        </div>

                        {/* Starter chips */}
                        <div className="relative flex flex-col gap-space-xs pt-1">
                            <span className="font-display text-label-sm uppercase tracking-wider text-outline">
                                Suggested Copilot Actions
                            </span>
                            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
                                {STARTER_CHIPS.map((chip) => (
                                    <button
                                        key={chip}
                                        type="button"
                                        disabled={isTyping}
                                        onClick={() => sendChatMessage(chip)}
                                        className="shrink-0 rounded-full bg-surface-container-high px-space-sm py-1.5 font-display text-label-md text-on-surface transition-all hover:bg-surface-bright disabled:opacity-50"
                                    >
                                        {chip}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Composer */}
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                sendChatMessage(input);
                            }}
                            className="relative flex items-center gap-2 rounded-2xl bg-surface-container-low p-2 shadow-inset transition-all focus-within:ring-2 focus-within:ring-brand/50"
                        >
                            <input
                                type="text"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder="Ask about fit, gaps, or resume tailoring..."
                                aria-label="Message the career copilot"
                                className="w-full bg-transparent px-1 font-sans text-body-md text-on-surface placeholder:text-outline focus:outline-none"
                            />
                            <div className="flex shrink-0 items-center gap-2">
                                <span className="hidden rounded bg-surface-container px-2 py-1 font-display text-label-sm text-outline sm:inline-block">
                                    ⌘ Enter
                                </span>
                                <button
                                    type="submit"
                                    disabled={!input.trim() || isTyping}
                                    aria-label="Send message"
                                    className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-strong text-on-brand-container shadow-glow transition-all hover:brightness-110 active:scale-95 disabled:opacity-50"
                                >
                                    <Send className="h-[18px] w-[18px]" strokeWidth={2.1} />
                                </button>
                            </div>
                        </form>
                    </div>
                </aside>
            </div>

            {/* Apply fallback modal */}
            <AnimatePresence>
                {applyModalJob && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
                    >
                        <motion.div
                            initial={{ opacity: 0, y: 16, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 16, scale: 0.98 }}
                            transition={{ duration: 0.3, ease: EASE_OUT }}
                            className="w-full max-w-md space-y-4 rounded-lg border border-white/5 bg-surface-container-low p-6 shadow-panel-lg"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2 text-success">
                                    <CheckCircle2 className="h-5 w-5" strokeWidth={2.2} />
                                    <h3 className="font-display text-title-md text-on-surface">Application Details</h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setApplyModalJob(null)}
                                    aria-label="Close"
                                    className="text-on-surface-variant transition-colors hover:text-on-surface"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                            <p className="font-sans text-body-md text-on-surface-variant">
                                Direct application link is not attached for{' '}
                                <span className="font-semibold text-on-surface">{applyModalJob.title}</span> at{' '}
                                <span className="font-semibold text-on-surface">{applyModalJob.company_name}</span>. Your
                                active profile resume is ready for submission.
                            </p>
                            <div className="flex justify-between gap-2">
                                <a
                                    href={applyModalJob.apply_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 font-display text-label-md text-brand hover:text-brand-fixed"
                                >
                                    Try source link
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                </a>
                                <Button type="button" onClick={() => setApplyModalJob(null)}>
                                    Done
                                </Button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};
