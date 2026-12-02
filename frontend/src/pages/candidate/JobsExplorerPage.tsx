import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
    ArrowUpRight,
    Briefcase,
    Building2,
    CheckCircle2,
    ChevronRight,
    FileUp,
    MapPin,
    RefreshCw,
    Search,
    Sparkles,
    X,
} from 'lucide-react';
import api from '../../services/api';
import { Button } from '../../components/ui/Button';
import { EASE_OUT, listContainer, listItem } from '../../lib/motion';

interface JobListingRecord {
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
    description_clean: string;
    required_skills: string[];
    salary_range?: string | null;
    apply_url: string;
    posted_at?: string | null;
}

interface ResumeSummary {
    id: number;
    filename: string;
}

interface SyncTriggerResponse {
    mode: string;
    task_id?: string | null;
    fetched: number;
    india_jobs_count: number;
    inserted: number;
    updated: number;
    expired: number;
    indexed: number;
}

const PROVIDERS = [
    { key: 'all', label: 'All Sources' },
    { key: 'greenhouse', label: 'Greenhouse' },
    { key: 'lever', label: 'Lever' },
    { key: 'ashby', label: 'Ashby' },
    { key: 'smartrecruiters', label: 'SmartRecruiters' },
    { key: 'workable', label: 'Workable' },
    { key: 'remotive', label: 'Remotive' },
    { key: 'remoteok', label: 'RemoteOK' },
    { key: 'jobicy', label: 'Jobicy' },
    { key: 'arbeitnow', label: 'Arbeitnow' },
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

const formatRegionBadge = (job: JobListingRecord): string => {
    if (job.is_india_job && job.country === 'India') {
        return `🇮🇳 ${job.city ? `${job.city}, India` : job.location}`;
    }
    if (job.remote_type === 'remote' || job.country === 'Global / Remote') {
        return `🌐 ${job.city && job.city !== 'Remote' ? `${job.city} (Remote)` : 'Global Remote'}`;
    }
    return `📍 ${job.city ? `${job.city}, ${job.country}` : job.location}`;
};

const companyGlyph = (name: string): string => {
    const cleaned = (name || '').trim();
    if (!cleaned) return '??';
    const words = cleaned.split(/\s+/).filter(Boolean);
    if (words.length === 1) return cleaned.slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
};

const relativeTime = (iso?: string | null): string | null => {
    if (!iso) return null;
    const then = new Date(iso).getTime();
    if (Number.isNaN(then)) return null;
    const diffMinutes = Math.max(0, Math.round((Date.now() - then) / 60000));
    if (diffMinutes < 60) return `Posted ${diffMinutes || 1}m ago`;
    const hours = Math.round(diffMinutes / 60);
    if (hours < 24) return `Posted ${hours}h ago`;
    const days = Math.round(hours / 24);
    if (days < 30) return `Posted ${days}d ago`;
    const months = Math.round(days / 30);
    return `Posted ${months}mo ago`;
};

export const JobsExplorerPage = () => {
    const [jobs, setJobs] = useState<JobListingRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [syncing, setSyncing] = useState(false);
    const [search, setSearch] = useState('');
    const [regionFilter, setRegionFilter] = useState<'all' | 'india' | 'remote'>('all');
    const [selectedCity, setSelectedCity] = useState('All Cities');
    const [source, setSource] = useState('all');
    const [syncMessage, setSyncMessage] = useState<string | null>(null);
    const [hasResume, setHasResume] = useState<boolean | null>(null);
    const [bannerDismissed, setBannerDismissed] = useState(false);
    const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
    const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
    const [sourceCounts, setSourceCounts] = useState<Record<string, number> | null>(null);

    const buildQueryParams = () => ({
        limit: 120,
        search: search.trim() || undefined,
        india_only: regionFilter === 'india' || undefined,
        prioritize_india: true,
        remote_type: regionFilter === 'remote' ? 'remote' : undefined,
        city: selectedCity !== 'All Cities' ? selectedCity : undefined,
        source: source !== 'all' ? source : undefined,
    });

    const reloadJobs = async () => {
        try {
            const { data } = await api.get<JobListingRecord[]>('/jobs', { params: buildQueryParams() });
            setJobs(data);
        } catch {
            setJobs([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let cancelled = false;
        const run = async () => {
            try {
                const { data } = await api.get<JobListingRecord[]>('/jobs', {
                    params: {
                        limit: 120,
                        search: search.trim() || undefined,
                        india_only: regionFilter === 'india' || undefined,
                        prioritize_india: true,
                        remote_type: regionFilter === 'remote' ? 'remote' : undefined,
                        city: selectedCity !== 'All Cities' ? selectedCity : undefined,
                        source: source !== 'all' ? source : undefined,
                    },
                });
                if (!cancelled) {
                    setJobs(data);
                }
            } catch {
                if (!cancelled) {
                    setJobs([]);
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };
        run();
        return () => {
            cancelled = true;
        };
    }, [search, regionFilter, selectedCity, source]);

    useEffect(() => {
        let cancelled = false;
        const checkResume = async () => {
            try {
                const { data } = await api.get<ResumeSummary[]>('/resume/');
                if (!cancelled) {
                    setHasResume(Array.isArray(data) && data.length > 0);
                }
            } catch {
                if (!cancelled) {
                    setHasResume(false);
                }
            }
        };
        checkResume();
        const loadSources = async () => {
            try {
                const { data } = await api.get<{ counts?: Record<string, number> }>('/jobs/sources');
                if (!cancelled && data?.counts) {
                    setSourceCounts(data.counts);
                }
            } catch {
                // Keep default providers list
            }
        };
        loadSources();
        return () => {
            cancelled = true;
        };
    }, []);

    const handleSync = async () => {
        setSyncing(true);
        setSyncMessage(null);
        try {
            const { data } = await api.post<SyncTriggerResponse>('/jobs/sync/trigger');
            if (data.mode === 'celery') {
                setSyncMessage(`Background job sync queued (task ${data.task_id}).`);
            } else {
                setSyncMessage(
                    `Synced ${data.fetched} live jobs (${data.india_jobs_count} India roles, ${data.inserted} new, ${data.updated} updated, ${data.indexed} indexed).`
                );
            }
            setLastSyncedAt(Date.now());
            setLoading(true);
            await reloadJobs();
            try {
                const { data: srcData } = await api.get<{ counts?: Record<string, number> }>('/jobs/sources');
                if (srcData?.counts) {
                    setSourceCounts(srcData.counts);
                }
            } catch {
                // Ignore source count refresh failure
            }
        } catch {
            setSyncMessage('Failed to sync external job boards. Ensure the backend is running.');
        } finally {
            setSyncing(false);
        }
    };

    const indiaCount = jobs.filter((j) => j.is_india_job).length;
    const listKey = `${search}|${regionFilter}|${selectedCity}|${source}`;
    const syncedLabel = lastSyncedAt
        ? `${Math.max(1, Math.round((Date.now() - lastSyncedAt) / 60000))}m ago`
        : null;

    return (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="relative flex flex-col">
            {/* ── Dismissible resume banner ─────────────────────────────── */}
            <AnimatePresence initial={false}>
                {hasResume === false && !bannerDismissed && (
                    <motion.section
                        key="resume-banner"
                        initial={{ opacity: 0, y: -8, height: 0 }}
                        animate={{ opacity: 1, y: 0, height: 'auto' }}
                        exit={{ opacity: 0, y: -8, height: 0 }}
                        transition={{ duration: 0.35, ease: EASE_OUT }}
                        className="mb-space-lg overflow-hidden"
                    >
                        <div className="relative overflow-hidden rounded-lg bg-surface-container-low p-space-md shadow-card md:p-space-lg">
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-brand-strong/20 via-brand/5 to-transparent" />
                            <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-brand/20 blur-3xl" />
                            <div className="relative z-10 flex flex-col justify-between gap-space-md md:flex-row md:items-center">
                                <div className="flex items-start gap-space-md">
                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-strong/30 text-brand shadow-glow">
                                        <FileUp className="h-[26px] w-[26px]" strokeWidth={2} />
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        <div className="flex items-center gap-space-xs">
                                            <span className="font-display text-label-sm font-bold uppercase tracking-wider text-brand">
                                                Vector Ingestion Ready
                                            </span>
                                            <span className="h-1 w-1 rounded-full bg-on-surface-variant" />
                                            <span className="font-display text-label-sm text-on-surface-variant">
                                                Qdrant Embeddings
                                            </span>
                                        </div>
                                        <h2 className="font-display text-title-md font-semibold tracking-tight text-on-surface">
                                            Upload your resume in Profile to unlock semantic job matching
                                        </h2>
                                        <p className="max-w-2xl font-sans text-body-md text-on-surface-variant">
                                            Vector embeddings score your experience across every live role in
                                            real-time with sub-millisecond semantic similarity.
                                        </p>
                                    </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-space-sm pl-14 md:pl-0">
                                    <Link
                                        to="/profile"
                                        className="inline-flex items-center justify-center gap-space-xs rounded-full bg-brand-strong px-space-lg py-2.5 font-display text-label-md font-bold text-on-brand-container shadow-glow transition-all hover:bg-brand-strong/90 hover:shadow-glow-lg"
                                    >
                                        <span>Upload Resume</span>
                                        <ArrowUpRight className="h-[18px] w-[18px]" strokeWidth={2.2} />
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={() => setBannerDismissed(true)}
                                        aria-label="Dismiss resume banner"
                                        className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-container-high/60 text-on-surface-variant transition-colors hover:bg-surface-container-highest hover:text-on-surface"
                                    >
                                        <X className="h-5 w-5" strokeWidth={2} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </motion.section>
                )}
            </AnimatePresence>

            {/* ── Page header ──────────────────────────────────────────── */}
            <header className="mb-space-xl flex flex-col gap-space-md">
                <div className="flex flex-col justify-between gap-space-lg lg:flex-row lg:items-end">
                    <div className="flex max-w-3xl flex-col gap-space-xs">
                        <div className="inline-flex w-fit items-center gap-space-xs rounded-full bg-surface-container-low px-space-sm py-1 shadow-inset">
                            <span className="relative flex h-2 w-2">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-75" />
                                <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
                            </span>
                            <span className="font-display text-label-sm font-bold uppercase tracking-widest text-brand">
                                Career Discovery Engine // Aggregated ATS Feeds
                            </span>
                        </div>
                        <h1 className="font-display text-headline-xl-mobile font-bold tracking-tight text-on-surface md:text-headline-xl">
                            All Jobs <span className="text-gradient-listing">Listed</span>
                        </h1>
                        <p className="font-sans text-body-lg text-on-surface-variant">
                            India-first startup &amp; engineering roles indexed straight from Greenhouse, Lever, Ashby,
                            SmartRecruiters, Workable, Remotive, RemoteOK, Jobicy &amp; Arbeitnow.
                        </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-space-sm">
                        {hasResume && (
                            <Link
                                to="/matched-jobs"
                                className="group inline-flex items-center gap-space-xs rounded-full bg-surface-container-low px-space-md py-2.5 font-display text-label-md font-semibold text-on-surface shadow-card transition-all hover:bg-surface-container-high"
                            >
                                <Sparkles
                                    className="h-5 w-5 text-brand transition-transform group-hover:rotate-12"
                                    strokeWidth={2}
                                />
                                <span>View Matched Jobs</span>
                            </Link>
                        )}
                        <button
                            type="button"
                            onClick={handleSync}
                            disabled={syncing}
                            className="inline-flex items-center gap-space-xs rounded-full bg-surface-container-high px-space-md py-2.5 font-display text-label-md font-semibold text-on-surface shadow-card transition-all hover:bg-surface-bright disabled:cursor-not-allowed disabled:opacity-70"
                        >
                            <RefreshCw
                                className={`h-[18px] w-[18px] text-brand ${syncing ? 'animate-spin' : ''}`}
                                strokeWidth={2.2}
                            />
                            <span>{syncing ? 'Syncing 6 ATS streams...' : 'Sync Live Jobs'}</span>
                            <span className="rounded-full bg-surface-container-lowest px-space-xs py-0.5 font-display text-label-sm text-on-surface-variant">
                                {syncing ? 'Working...' : syncedLabel ? `Synced ${syncedLabel}` : 'Live feed'}
                            </span>
                        </button>
                    </div>
                </div>
            </header>

            <AnimatePresence initial={false}>
                {syncMessage && (
                    <motion.div
                        key="sync-message"
                        initial={{ opacity: 0, y: -6, height: 0 }}
                        animate={{ opacity: 1, y: 0, height: 'auto' }}
                        exit={{ opacity: 0, y: -6, height: 0 }}
                        transition={{ duration: 0.3, ease: EASE_OUT }}
                        className="mb-space-md overflow-hidden"
                    >
                        <div className="flex items-center gap-space-sm rounded-2xl border border-brand-strong/25 bg-brand-strong/8 px-space-md py-3 font-sans text-body-md text-on-surface">
                            <CheckCircle2 className="h-[18px] w-[18px] shrink-0 text-brand" strokeWidth={2.2} />
                            <span>{syncMessage}</span>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ── Search & multi-tier filters ──────────────────────────── */}
            <section className="mb-space-xl flex flex-col gap-space-md">
                <div className="rounded-lg bg-surface-container-low p-space-sm shadow-card">
                    <div className="flex flex-col items-center gap-space-xs lg:flex-row">
                        <div className="relative flex w-full flex-1 items-center">
                            <Search
                                className="pointer-events-none absolute left-space-md h-[22px] w-[22px] text-outline"
                                strokeWidth={2}
                            />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search by role, company, city, or tech stack (e.g. React, Go, Bengaluru)..."
                                className="w-full rounded-full bg-transparent py-3 pl-12 pr-space-md font-sans text-body-md text-on-surface placeholder:text-outline/70 focus:outline-none"
                            />
                            {search.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setSearch('')}
                                    aria-label="Clear search"
                                    className="absolute right-4 text-outline transition-colors hover:text-on-surface"
                                >
                                    <X className="h-[18px] w-[18px]" strokeWidth={2} />
                                </button>
                            )}
                        </div>

                        <div className="hidden h-8 w-px bg-surface-container-highest lg:block" />

                        <div className="flex w-full items-center gap-space-xs px-space-xs pb-space-xs lg:w-auto lg:pb-0">
                            <div className="relative w-full lg:w-56">
                                <MapPin
                                    className="pointer-events-none absolute left-space-sm top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-outline"
                                    strokeWidth={2}
                                />
                                <select
                                    value={selectedCity}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setSelectedCity(val);
                                        if (val !== 'All Cities' && regionFilter === 'remote') {
                                            setRegionFilter('india');
                                        }
                                    }}
                                    aria-label="Filter by Indian city"
                                    className="w-full cursor-pointer appearance-none rounded-full bg-surface-container-high py-2.5 pl-9 pr-8 font-display text-label-md text-on-surface focus:outline-none focus:ring-1 focus:ring-brand"
                                >
                                    {INDIA_CITIES.map((city) => (
                                        <option key={city} value={city}>
                                            {city}
                                        </option>
                                    ))}
                                </select>
                                <ChevronRight
                                    className="pointer-events-none absolute right-space-sm top-1/2 h-[18px] w-[18px] -translate-y-1/2 rotate-90 text-outline"
                                    strokeWidth={2}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Region pills + counter */}
                <div className="flex flex-wrap items-center justify-between gap-space-md pt-space-xs">
                    <div className="flex flex-wrap items-center gap-space-xs">
                        <span className="mr-space-xs font-display text-label-sm font-bold uppercase tracking-wider text-outline">
                            Region:
                        </span>
                        {[
                            {
                                key: 'all' as const,
                                label: 'All Locations',
                                onClick: () => {
                                    setRegionFilter('all');
                                    setSelectedCity('All Cities');
                                },
                            },
                            { key: 'india' as const, label: '🇮🇳 India Jobs', onClick: () => setRegionFilter('india') },
                            {
                                key: 'remote' as const,
                                label: '🌐 Remote',
                                onClick: () => {
                                    setRegionFilter('remote');
                                    setSelectedCity('All Cities');
                                },
                            },
                        ].map((pill) => {
                            const active =
                                pill.key === 'all'
                                    ? regionFilter === 'all' && selectedCity === 'All Cities'
                                    : regionFilter === pill.key;
                            return (
                                <button
                                    key={pill.key}
                                    type="button"
                                    onClick={pill.onClick}
                                    aria-pressed={active}
                                    className={`rounded-full px-space-md py-1.5 font-display text-label-md font-semibold transition-all ${
                                        active
                                            ? 'bg-brand-strong text-on-brand-container shadow-glow'
                                            : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                                    }`}
                                >
                                    {pill.label}
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex items-center gap-space-xs rounded-full bg-surface-container-lowest px-space-md py-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-brand" />
                        <span className="font-display text-label-sm font-medium text-on-surface-variant">
                            <span className="font-bold text-on-surface">{jobs.length}</span> active roles ({indiaCount}{' '}
                            India / APAC)
                        </span>
                    </div>
                </div>

                {/* ATS source pills */}
                <div className="flex flex-wrap items-center gap-space-xs pt-1">
                    <span className="mr-space-xs font-display text-label-sm font-bold uppercase tracking-wider text-outline">
                        ATS Feeds:
                    </span>
                    {PROVIDERS.filter(
                        (item) => item.key === 'all' || !sourceCounts || (sourceCounts[item.key] ?? 0) > 0
                    ).map((item) => {
                        const active = source === item.key;
                        return (
                            <button
                                key={item.key}
                                type="button"
                                onClick={() => setSource(item.key)}
                                aria-pressed={active}
                                className={`inline-flex items-center gap-space-xs rounded-full px-space-md py-1 font-display text-label-md font-semibold transition-all ${
                                    active
                                        ? 'bg-secondary-container text-on-secondary-container shadow-glow-soft'
                                        : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                                }`}
                            >
                                <span>{item.label}</span>
                                {item.key === 'all' && (
                                    <span className="rounded-full bg-surface-container-highest px-1.5 py-0.5 text-[10px] text-on-surface">
                                        {jobs.length}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </section>

            {/* ── Job feed ─────────────────────────────────────────────── */}
            {loading ? (
                <div className="flex flex-col gap-space-md">
                    {[0, 1, 2, 3].map((n) => (
                        <div key={n} className="skeleton h-52 rounded-lg" />
                    ))}
                </div>
            ) : jobs.length === 0 ? (
                <div className="rounded-lg bg-surface-container-low p-10 text-center shadow-card">
                    <Briefcase className="mx-auto h-10 w-10 text-outline" strokeWidth={1.8} />
                    <h3 className="mt-4 font-display text-title-md text-on-surface">No matching roles found</h3>
                    <p className="mx-auto mt-1.5 max-w-md font-sans text-body-md text-on-surface-variant">
                        Try adjusting your region or city filters, or trigger a sync to ingest fresh roles from the live
                        ATS feeds.
                    </p>
                    <Button onClick={handleSync} disabled={syncing} className="mt-5">
                        <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
                        {syncing ? 'Syncing...' : 'Sync Live Jobs'}
                    </Button>
                </div>
            ) : (
                <AnimatePresence mode="sync" initial={false}>
                    <motion.div
                        key={listKey}
                        variants={listContainer}
                        initial="hidden"
                        animate="show"
                        className="flex flex-col gap-space-md"
                    >
                        {jobs.map((job) => {
                            const isExpanded = expandedJobId === job.id;
                            const sourceLabel = SOURCE_LABELS[job.source] || job.source;
                            const posted = relativeTime(job.posted_at);

                            return (
                                <motion.article
                                    key={job.id}
                                    variants={listItem}
                                    className="group relative rounded-lg bg-surface-container-low p-space-md shadow-card transition-all duration-300 hover:bg-surface-container hover:shadow-card-hover md:p-space-lg"
                                >
                                    <div className="flex flex-col gap-space-md">
                                        {/* Header */}
                                        <div className="flex flex-col items-start justify-between gap-space-md md:flex-row">
                                            <div className="flex items-start gap-space-md">
                                                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-surface-container-high font-display text-headline-sm font-bold text-brand shadow-inset">
                                                    {companyGlyph(job.company_name)}
                                                </div>
                                                <div className="flex flex-col">
                                                    <div className="flex flex-wrap items-center gap-space-xs">
                                                        <span className="font-display text-title-md font-bold text-on-surface transition-colors group-hover:text-brand">
                                                            {job.title}
                                                        </span>
                                                    </div>
                                                    <div className="mt-0.5 flex flex-wrap items-center gap-space-xs font-sans text-body-md text-on-surface-variant">
                                                        <span className="flex items-center gap-1 font-semibold text-on-surface">
                                                            <Building2 className="h-3.5 w-3.5" strokeWidth={2.2} />
                                                            {job.company_name}
                                                        </span>
                                                        <span>•</span>
                                                        <span>{job.location}</span>
                                                        {job.department && (
                                                            <>
                                                                <span>•</span>
                                                                <span className="text-outline">{job.department}</span>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex shrink-0 items-center gap-space-xs self-end md:self-start">
                                                {job.apply_url && (
                                                    <a
                                                        href={job.apply_url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-space-xs rounded-full bg-brand-strong px-space-lg py-2.5 font-display text-label-md font-bold text-on-brand-container shadow-glow transition-all hover:scale-[1.02] hover:shadow-glow-lg active:scale-[0.98]"
                                                    >
                                                        <span>Apply</span>
                                                        <ArrowUpRight className="h-4 w-4" strokeWidth={2.4} />
                                                    </a>
                                                )}
                                            </div>
                                        </div>

                                        {/* Metadata badges */}
                                        <div className="flex flex-wrap items-center gap-space-xs">
                                            <span className="inline-flex items-center gap-1 rounded-full bg-surface-container-high px-space-sm py-1 font-display text-label-sm font-semibold text-brand">
                                                <span className="h-1.5 w-1.5 rounded-full bg-brand" />
                                                {sourceLabel}
                                            </span>
                                            <span className="rounded-full bg-surface-container-high px-space-sm py-1 font-display text-label-sm text-on-surface-variant">
                                                {formatRegionBadge(job)}
                                            </span>
                                            {job.remote_type !== 'unspecified' && (
                                                <span className="rounded-full bg-surface-container-high px-space-sm py-1 font-display text-label-sm capitalize text-on-surface-variant">
                                                    {job.remote_type}
                                                </span>
                                            )}
                                            {job.salary_range && (
                                                <span className="rounded-full bg-secondary-container/40 px-space-sm py-1 font-display text-label-sm font-bold text-on-secondary-container">
                                                    {job.salary_range}
                                                </span>
                                            )}
                                            {posted && (
                                                <span className="rounded-full bg-surface-container-lowest px-space-sm py-1 font-display text-label-sm text-outline">
                                                    {posted}
                                                </span>
                                            )}
                                        </div>

                                        {/* Skills */}
                                        {job.required_skills?.length > 0 && (
                                            <div className="flex flex-wrap gap-1.5">
                                                {job.required_skills.slice(0, 10).map((skill) => (
                                                    <span
                                                        key={skill}
                                                        className="rounded-full bg-surface-container px-2.5 py-1 font-display text-label-sm text-on-surface-variant"
                                                    >
                                                        {skill}
                                                    </span>
                                                ))}
                                            </div>
                                        )}

                                        {/* Description */}
                                        <p className="font-sans text-body-md leading-relaxed text-on-surface-variant line-clamp-3">
                                            {job.description_clean}
                                        </p>

                                        {/* Accordion */}
                                        <AnimatePresence initial={false}>
                                            {isExpanded && (
                                                <motion.div
                                                    key="expanded"
                                                    initial={{ height: 0, opacity: 0 }}
                                                    animate={{ height: 'auto', opacity: 1 }}
                                                    exit={{ height: 0, opacity: 0 }}
                                                    transition={{ duration: 0.32, ease: EASE_OUT }}
                                                    className="overflow-hidden"
                                                >
                                                    <div className="flex flex-col gap-space-sm rounded-lg bg-surface-container p-space-md">
                                                        <span className="font-display text-label-sm font-bold uppercase tracking-wider text-brand">
                                                            Full Role Description
                                                        </span>
                                                        <p className="whitespace-pre-line font-sans text-body-sm leading-relaxed text-on-surface-variant">
                                                            {job.description_clean}
                                                        </p>
                                                        {job.required_skills?.length > 10 && (
                                                            <div className="flex flex-wrap gap-1.5 border-t border-white/5 pt-space-sm">
                                                                {job.required_skills.slice(10).map((skill) => (
                                                                    <span
                                                                        key={skill}
                                                                        className="rounded-full bg-surface-container-lowest px-2.5 py-1 font-display text-label-sm text-on-surface-variant"
                                                                    >
                                                                        {skill}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>

                                        <div className="flex items-center justify-between pt-1">
                                            <button
                                                type="button"
                                                onClick={() => setExpandedJobId(isExpanded ? null : job.id)}
                                                aria-expanded={isExpanded}
                                                className="inline-flex items-center gap-1 font-display text-label-md font-semibold text-brand transition-colors hover:text-brand-fixed"
                                            >
                                                <span>{isExpanded ? 'Show less' : 'Read full description'}</span>
                                                <ChevronRight
                                                    className={`h-[18px] w-[18px] transition-transform duration-300 ${
                                                        isExpanded ? '-rotate-90' : 'rotate-90'
                                                    }`}
                                                    strokeWidth={2.2}
                                                />
                                            </button>
                                            <span className="font-display text-label-sm text-outline">
                                                {job.external_id ? `Ref ${job.external_id.slice(0, 12)}` : 'Live ATS feed'}
                                            </span>
                                        </div>
                                    </div>
                                </motion.article>
                            );
                        })}
                    </motion.div>
                </AnimatePresence>
            )}

            {/* ── Engine telemetry strip ───────────────────────────────── */}
            <div className="flex flex-col items-center justify-center gap-space-md pb-space-xl pt-space-lg">
                <div className="flex flex-wrap items-center justify-center gap-x-space-md gap-y-1 font-display text-label-sm text-outline">
                    <span>SOC-2 Type II Verified</span>
                    <span>•</span>
                    <span>Qdrant Vector Cluster v2.4</span>
                    <span>•</span>
                    <span>NeonDB Synced</span>
                    <span>•</span>
                    <span className="font-medium text-brand">{jobs.length} Active Roles Ingested</span>
                </div>
            </div>
        </motion.div>
    );
};
