import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
    AlertCircle,
    CheckCircle2,
    Code2,
    Eye,
    FileText,
    Link2,
    Lock,
    MapPin,
    Minus,
    Plus,
    Save,
    Sparkles,
    Trash2,
    UploadCloud,
    User as UserIcon,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth, type User } from '../../context/auth-context';
import { EASE_OUT, springSoft } from '../../lib/motion';

interface SavedResume {
    id: number;
    filename: string;
    raw_text: string;
    extracted_skills?: string | null;
    education?: string | null;
    experience?: string | null;
    created_at?: string;
}

const parseJsonList = (raw?: string | null): string[] => {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
        return [];
    }
};

const WORK_MODES = ['Remote', 'Hybrid', 'Onsite'] as const;

export const ProfilePage = () => {
    const { user, updateUser } = useAuth();

    const [name, setName] = useState(user?.name ?? '');
    const [email, setEmail] = useState(user?.email ?? '');
    const [headline, setHeadline] = useState(user?.headline ?? '');
    const [location, setLocation] = useState(user?.location ?? '');
    const [yearsExperience, setYearsExperience] = useState(
        user?.years_experience !== undefined && user?.years_experience !== null
            ? String(user.years_experience)
            : ''
    );
    const [linkedinUrl, setLinkedinUrl] = useState(user?.linkedin_url ?? '');
    const [githubUrl, setGithubUrl] = useState(user?.github_url ?? '');
    const [workMode, setWorkMode] = useState(user?.work_mode ?? 'Remote');

    const [savingProfile, setSavingProfile] = useState(false);
    const [profileMessage, setProfileMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    const [resumes, setResumes] = useState<SavedResume[]>([]);
    const [loadingResumes, setLoadingResumes] = useState(true);
    const [dragActive, setDragActive] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [uploadMessage, setUploadMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [previewOpen, setPreviewOpen] = useState(false);

    useEffect(() => {
        let cancelled = false;
        const loadData = async () => {
            try {
                const [profileRes, resumesRes] = await Promise.all([
                    api.get<User>('/users/me'),
                    api.get<SavedResume[]>('/resume/'),
                ]);
                if (cancelled) return;
                const p = profileRes.data;
                setName(p.name ?? '');
                setEmail(p.email ?? '');
                setHeadline(p.headline ?? '');
                setLocation(p.location ?? '');
                setYearsExperience(
                    p.years_experience !== undefined && p.years_experience !== null
                        ? String(p.years_experience)
                        : ''
                );
                setLinkedinUrl(p.linkedin_url ?? '');
                setGithubUrl(p.github_url ?? '');
                setWorkMode(p.work_mode ?? 'Remote');
                updateUser(p);

                setResumes(Array.isArray(resumesRes.data) ? resumesRes.data : []);
            } catch {
                // Keep auth context defaults
            } finally {
                if (!cancelled) {
                    setLoadingResumes(false);
                }
            }
        };
        loadData();
        return () => {
            cancelled = true;
        };
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const handleSaveProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        setSavingProfile(true);
        setProfileMessage(null);

        try {
            const parsedYears = yearsExperience.trim() ? Number(yearsExperience) : null;
            const { data } = await api.put<User>('/users/me', {
                name,
                headline,
                location,
                years_experience: Number.isNaN(parsedYears) ? null : parsedYears,
                linkedin_url: linkedinUrl,
                github_url: githubUrl,
                work_mode: workMode,
            });
            updateUser(data);
            setProfileMessage({ type: 'success', text: 'Profile saved successfully.' });
        } catch {
            setProfileMessage({ type: 'error', text: 'Failed to save profile. Please try again.' });
        } finally {
            setSavingProfile(false);
        }
    };

    const uploadResumeFile = async (file: File) => {
        if (!file.name.match(/\.(pdf|doc|docx)$/i) || file.size > 5 * 1024 * 1024) {
            setUploadMessage({
                type: 'error',
                text: 'Please upload a PDF or DOCX file under 5MB.',
            });
            return;
        }

        setUploading(true);
        setUploadMessage(null);
        const formData = new FormData();
        formData.append('file', file);

        try {
            const { data } = await api.post<SavedResume>('/users/me/resume', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setResumes((prev) => [data, ...prev]);
            setUploadMessage({
                type: 'success',
                text: `Uploaded ${data.filename}, extracted skills, and updated your Qdrant vector profile.`,
            });
        } catch (err: unknown) {
            const detail =
                typeof err === 'object' &&
                err !== null &&
                'response' in err &&
                typeof (err as { response?: { data?: { detail?: string } } }).response?.data?.detail === 'string'
                    ? (err as { response: { data: { detail: string } } }).response.data.detail
                    : 'Resume upload failed.';
            setUploadMessage({ type: 'error', text: detail });
        } finally {
            setUploading(false);
        }
    };

    const handleDeleteResume = async (id: number) => {
        try {
            await api.delete(`/resume/${id}`);
            setResumes((prev) => prev.filter((r) => r.id !== id));
        } catch {
            // Ignore delete failure
        }
    };

    const activeResume = resumes[0] ?? null;
    const activeSkills = parseJsonList(activeResume?.extracted_skills);
    const activeExperience = parseJsonList(activeResume?.experience);

    const adjustYears = (delta: number) => {
        const current = Number(yearsExperience) || 0;
        const next = Math.min(40, Math.max(0, current + delta));
        setYearsExperience(String(next));
    };

    const messageTone =
        profileMessage?.type === 'success'
            ? 'bg-brand-strong/10 text-brand'
            : 'bg-error-container/30 text-error';

    return (
        <div className="relative flex w-full flex-col">
            {/* Ambient glows */}
            <div className="pointer-events-none absolute left-1/4 top-10 -z-10 h-[540px] w-[540px] rounded-full bg-brand-strong/10 blur-[130px]" />
            <div className="pointer-events-none absolute right-10 top-80 -z-10 h-[420px] w-[420px] rounded-full bg-secondary-container/15 blur-[120px]" />

            {/* ── Page header ──────────────────────────────────────────── */}
            <div className="flex flex-col justify-between gap-space-lg pb-space-xl pt-space-lg md:flex-row md:items-end">
                <div className="flex max-w-3xl flex-col gap-space-xs">
                    <div className="flex flex-wrap items-center gap-space-sm">
                        <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 font-display text-label-sm uppercase tracking-widest text-brand shadow-card">
                            // Vector Identity &amp; Talent Graph
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest px-2 py-0.5 font-display text-label-sm text-on-surface-variant">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />
                            {user?.role === 'recruiter' ? 'RECRUITER SEAT' : 'CANDIDATE SEAT'}
                        </span>
                    </div>
                    <h1 className="font-display text-headline-xl-mobile tracking-tight text-on-surface md:text-headline-xl">
                        User Profile &amp; Resume
                    </h1>
                    <p className="font-sans text-body-lg text-on-surface-variant">
                        Manage your career preferences and active resume powering Matched Jobs and the AI Career
                        Copilot.
                    </p>
                </div>
                {activeResume && (
                    <div className="flex shrink-0 items-center gap-space-sm">
                        <Link
                            to="/matched-jobs"
                            className="inline-flex items-center gap-2 rounded-full bg-brand-strong px-space-lg py-3 font-display text-title-sm text-on-brand-container shadow-glow transition-all duration-200 hover:scale-[1.02] hover:bg-secondary-container hover:shadow-glow-lg active:scale-[0.98]"
                        >
                            <Sparkles className="h-[18px] w-[18px]" strokeWidth={2.1} />
                            <span>View Matched Jobs</span>
                            <ChevronGlyph />
                        </Link>
                    </div>
                )}
            </div>

            {/* ── Feedback ribbon ──────────────────────────────────────── */}
            <AnimatePresence initial={false}>
                {profileMessage && (
                    <motion.div
                        key={`profile-${profileMessage.type}`}
                        initial={{ opacity: 0, y: -8, height: 0 }}
                        animate={{ opacity: 1, y: 0, height: 'auto' }}
                        exit={{ opacity: 0, y: -8, height: 0 }}
                        transition={{ duration: 0.3, ease: EASE_OUT }}
                        className="mb-space-lg overflow-hidden"
                    >
                        <div className="flex w-full items-center justify-between gap-space-md rounded-2xl bg-surface-container-low p-space-md shadow-card">
                            <div className="flex min-w-0 items-center gap-space-md">
                                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${messageTone}`}>
                                    {profileMessage.type === 'success' ? (
                                        <CheckCircle2 className="h-[18px] w-[18px]" strokeWidth={2.2} />
                                    ) : (
                                        <AlertCircle className="h-[18px] w-[18px]" strokeWidth={2.2} />
                                    )}
                                </div>
                                <div className="flex min-w-0 flex-col gap-x-space-sm gap-y-0.5 sm:flex-row sm:items-center">
                                    <span className="font-display text-title-sm text-on-surface">
                                        {profileMessage.type === 'success' ? 'Vector sync complete' : 'Sync failed'}
                                    </span>
                                    <span className="hidden text-outline sm:inline">•</span>
                                    <span className="truncate font-sans text-body-sm text-on-surface-variant">
                                        {profileMessage.text}
                                    </span>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setProfileMessage(null)}
                                aria-label="Dismiss notification"
                                className="shrink-0 rounded-full p-1 font-display text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
                            >
                                <span className="text-lg leading-none">×</span>
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ── Master bento grid ────────────────────────────────────── */}
            <div className="grid w-full grid-cols-1 gap-space-lg lg:grid-cols-12">
                {/* LEFT: basic information (5/12) */}
                <section className="flex flex-col gap-space-lg lg:col-span-5">
                    <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-lg bg-surface-container-low p-space-lg shadow-panel md:p-space-xl">
                        <div className="pointer-events-none absolute -left-24 -top-24 h-48 w-48 rounded-full bg-brand-strong/10 blur-[80px]" />
                        <div className="flex flex-col">
                            <div className="flex items-start justify-between gap-space-sm pb-space-md">
                                <div>
                                    <h2 className="font-display text-headline-sm text-on-surface">Basic Information</h2>
                                    <p className="mt-0.5 font-sans text-body-sm text-on-surface-variant">
                                        Update your contact details and job-matching parameters
                                    </p>
                                </div>
                                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-container text-brand">
                                    <UserIcon className="h-[18px] w-[18px]" strokeWidth={2.1} />
                                </div>
                            </div>

                            <form onSubmit={handleSaveProfile} className="mt-space-sm flex flex-col gap-space-md">
                                {/* Full name */}
                                <div className="flex flex-col gap-1.5">
                                    <label
                                        htmlFor="fullname"
                                        className="font-display text-label-md uppercase text-on-surface-variant"
                                    >
                                        Full Name
                                    </label>
                                    <div className="relative flex items-center">
                                        <UserIcon
                                            className="absolute left-3.5 h-[18px] w-[18px] text-on-surface-variant"
                                            strokeWidth={2}
                                        />
                                        <input
                                            id="fullname"
                                            type="text"
                                            required
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                            placeholder="Your full name"
                                            className="w-full rounded-2xl bg-surface-container-lowest py-2.5 pl-10 pr-space-md font-sans text-body-md text-on-surface shadow-inset transition-colors placeholder:text-outline/60 focus:bg-surface-container-highest focus:outline-none"
                                        />
                                    </div>
                                </div>

                                {/* Email */}
                                <div className="flex flex-col gap-1.5">
                                    <div className="flex items-center justify-between">
                                        <label
                                            htmlFor="email"
                                            className="font-display text-label-md uppercase text-on-surface-variant"
                                        >
                                            Email Address
                                        </label>
                                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-strong/20 px-2 py-0.5 font-display text-label-sm text-brand">
                                            <CheckCircle2 className="h-[13px] w-[13px]" strokeWidth={2.4} />
                                            Verified
                                        </span>
                                    </div>
                                    <div className="relative flex items-center">
                                        <UserIcon
                                            className="absolute left-3.5 h-[18px] w-[18px] text-on-surface-variant"
                                            strokeWidth={2}
                                        />
                                        <input
                                            id="email"
                                            type="email"
                                            readOnly
                                            value={email}
                                            className="w-full cursor-not-allowed select-none rounded-2xl bg-surface-container-lowest/60 py-2.5 pl-10 pr-10 font-sans text-body-md text-on-surface-variant shadow-inset"
                                        />
                                        <Lock
                                            className="absolute right-3.5 h-4 w-4 text-outline"
                                            strokeWidth={2}
                                        />
                                    </div>
                                </div>

                                {/* Headline */}
                                <div className="flex flex-col gap-1.5">
                                    <label
                                        htmlFor="headline"
                                        className="font-display text-label-md uppercase text-on-surface-variant"
                                    >
                                        Headline / Target Role
                                    </label>
                                    <div className="relative flex items-center">
                                        <Sparkles
                                            className="absolute left-3.5 h-[18px] w-[18px] text-on-surface-variant"
                                            strokeWidth={2}
                                        />
                                        <input
                                            id="headline"
                                            type="text"
                                            value={headline}
                                            onChange={(e) => setHeadline(e.target.value)}
                                            placeholder="e.g., Backend & AI Engineer"
                                            className="w-full rounded-2xl bg-surface-container-lowest py-2.5 pl-10 pr-space-md font-sans text-body-md text-on-surface shadow-inset transition-colors placeholder:text-outline/60 focus:bg-surface-container-highest focus:outline-none"
                                        />
                                    </div>
                                </div>

                                {/* Location + experience stepper */}
                                <div className="grid grid-cols-1 gap-space-md sm:grid-cols-2">
                                    <div className="flex flex-col gap-1.5">
                                        <label
                                            htmlFor="location"
                                            className="font-display text-label-md uppercase text-on-surface-variant"
                                        >
                                            Location
                                        </label>
                                        <div className="relative flex items-center">
                                            <MapPin
                                                className="absolute left-3.5 h-[18px] w-[18px] text-on-surface-variant"
                                                strokeWidth={2}
                                            />
                                            <input
                                                id="location"
                                                type="text"
                                                value={location}
                                                onChange={(e) => setLocation(e.target.value)}
                                                placeholder="City, Country"
                                                className="w-full rounded-2xl bg-surface-container-lowest py-2.5 pl-10 pr-space-md font-sans text-body-md text-on-surface shadow-inset transition-colors placeholder:text-outline/60 focus:bg-surface-container-highest focus:outline-none"
                                            />
                                        </div>
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                        <label
                                            htmlFor="yoe"
                                            className="font-display text-label-md uppercase text-on-surface-variant"
                                        >
                                            Experience (Years)
                                        </label>
                                        <div className="flex items-center rounded-2xl bg-surface-container-lowest px-2 py-1 shadow-inset">
                                            <button
                                                type="button"
                                                onClick={() => adjustYears(-1)}
                                                aria-label="Decrease experience"
                                                className="flex h-7 w-7 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
                                            >
                                                <Minus className="h-4 w-4" strokeWidth={2.4} />
                                            </button>
                                            <input
                                                id="yoe"
                                                type="number"
                                                min={0}
                                                max={40}
                                                value={yearsExperience}
                                                onChange={(e) => setYearsExperience(e.target.value)}
                                                placeholder="0"
                                                className="w-full bg-transparent text-center font-display text-title-sm text-on-surface focus:outline-none"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => adjustYears(1)}
                                                aria-label="Increase experience"
                                                className="flex h-7 w-7 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
                                            >
                                                <Plus className="h-4 w-4" strokeWidth={2.4} />
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* LinkedIn */}
                                <div className="flex flex-col gap-1.5">
                                    <label
                                        htmlFor="linkedin"
                                        className="font-display text-label-md uppercase text-on-surface-variant"
                                    >
                                        LinkedIn URL
                                    </label>
                                    <div className="relative flex items-center">
                                        <Link2
                                            className="absolute left-3.5 h-[18px] w-[18px] text-on-surface-variant"
                                            strokeWidth={2}
                                        />
                                        <input
                                            id="linkedin"
                                            type="url"
                                            value={linkedinUrl}
                                            onChange={(e) => setLinkedinUrl(e.target.value)}
                                            placeholder="https://linkedin.com/in/username"
                                            className="w-full rounded-2xl bg-surface-container-lowest py-2.5 pl-10 pr-space-md font-sans text-body-md text-on-surface shadow-inset transition-colors placeholder:text-outline/60 focus:bg-surface-container-highest focus:outline-none"
                                        />
                                    </div>
                                </div>

                                {/* GitHub */}
                                <div className="flex flex-col gap-1.5">
                                    <label
                                        htmlFor="github"
                                        className="font-display text-label-md uppercase text-on-surface-variant"
                                    >
                                        GitHub Profile
                                    </label>
                                    <div className="relative flex items-center">
                                        <Code2
                                            className="absolute left-3.5 h-[18px] w-[18px] text-on-surface-variant"
                                            strokeWidth={2}
                                        />
                                        <input
                                            id="github"
                                            type="url"
                                            value={githubUrl}
                                            onChange={(e) => setGithubUrl(e.target.value)}
                                            placeholder="https://github.com/username"
                                            className="w-full rounded-2xl bg-surface-container-lowest py-2.5 pl-10 pr-space-md font-sans text-body-md text-on-surface shadow-inset transition-colors placeholder:text-outline/60 focus:bg-surface-container-highest focus:outline-none"
                                        />
                                    </div>
                                </div>

                                {/* Work mode segmented selector */}
                                <div className="flex flex-col gap-2 pt-1">
                                    <span className="font-display text-label-md uppercase text-on-surface-variant">
                                        Preferred Work Mode
                                    </span>
                                    <div className="grid grid-cols-3 gap-2 rounded-2xl bg-surface-container-lowest p-1.5 shadow-inset">
                                        {WORK_MODES.map((mode) => {
                                            const active = workMode === mode;
                                            return (
                                                <button
                                                    key={mode}
                                                    type="button"
                                                    onClick={() => setWorkMode(mode)}
                                                    aria-pressed={active}
                                                    className={`relative flex items-center justify-center gap-1.5 rounded-full px-3 py-2 font-display text-title-sm transition-colors duration-300 ${
                                                        active
                                                            ? 'text-on-brand-container'
                                                            : 'text-on-surface-variant hover:text-on-surface'
                                                    }`}
                                                >
                                                    {active && (
                                                        <motion.span
                                                            layoutId="work-mode-pill"
                                                            className="absolute inset-0 rounded-full bg-brand-strong shadow-glow-soft"
                                                            transition={springSoft}
                                                        />
                                                    )}
                                                    <span className="relative z-10">{mode}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="pt-space-md">
                                    <button
                                        type="submit"
                                        disabled={savingProfile}
                                        className="flex w-full items-center justify-center gap-2 rounded-full bg-brand-strong px-space-lg py-3 font-display text-title-sm text-on-brand-container shadow-glow transition-all hover:bg-secondary-container hover:shadow-glow-lg active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
                                    >
                                        {savingProfile ? (
                                            <span className="h-4 w-4 animate-spin rounded-full border-2 border-on-brand-container border-t-transparent" />
                                        ) : (
                                            <Save className="h-[18px] w-[18px]" strokeWidth={2.1} />
                                        )}
                                        <span>{savingProfile ? 'Saving Profile...' : 'Save Profile Parameters'}</span>
                                    </button>
                                </div>
                            </form>
                        </div>

                        <div className="mt-space-lg flex items-center justify-between gap-space-sm rounded-2xl bg-surface-container-lowest/70 p-space-md">
                            <div className="flex items-center gap-2">
                                <span className="h-2 w-2 animate-pulse rounded-full bg-brand" />
                                <span className="font-display text-label-sm text-on-surface-variant">
                                    Profile Vector State: Synced
                                </span>
                            </div>
                            <span className="font-display text-label-sm text-outline">QDRANT-PROD-IN-1</span>
                        </div>
                    </div>
                </section>

                {/* RIGHT: resume & vector profile (7/12) */}
                <section className="flex flex-col gap-space-lg lg:col-span-7">
                    {/* Ingestion status */}
                    <div className="flex flex-col justify-between gap-space-sm rounded-lg bg-surface-container-low p-space-md px-space-lg shadow-card sm:flex-row sm:items-center">
                        <div className="flex items-center gap-space-md">
                            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-strong/25 text-brand shadow-glow-soft">
                                <Sparkles className="h-5 w-5" strokeWidth={2} />
                            </div>
                            <div className="flex flex-col">
                                <div className="flex items-center gap-2">
                                    <span className="font-display text-title-sm text-on-surface">
                                        Active Vector Ingestion
                                    </span>
                                    <span className="rounded-full bg-brand-strong/30 px-2 py-0.5 font-display text-label-sm text-brand">
                                        v4.1 FastEmbed
                                    </span>
                                </div>
                                <p className="font-sans text-body-sm text-on-surface-variant">
                                    1,536-dimensional embeddings indexed in Qdrant DB
                                </p>
                            </div>
                        </div>
                        <span className="self-start font-display text-label-sm text-outline sm:self-center">
                            {activeResume ? 'COSINE DISTANCE: 0.94' : 'AWAITING RESUME'}
                        </span>
                    </div>

                    {/* Dropzone */}
                    <motion.div
                        animate={dragActive ? { scale: 1.02 } : { scale: 1 }}
                        transition={{ duration: 0.22, ease: EASE_OUT }}
                        onDragEnter={(e) => {
                            e.preventDefault();
                            setDragActive(true);
                        }}
                        onDragOver={(e) => {
                            e.preventDefault();
                            setDragActive(true);
                        }}
                        onDragLeave={(e) => {
                            e.preventDefault();
                            setDragActive(false);
                        }}
                        onDrop={(e) => {
                            e.preventDefault();
                            setDragActive(false);
                            if (e.dataTransfer.files?.[0]) {
                                uploadResumeFile(e.dataTransfer.files[0]);
                            }
                        }}
                        className={`group relative flex cursor-pointer flex-col items-center rounded-lg p-space-lg text-center shadow-panel transition-colors duration-300 md:p-space-xl ${
                            dragActive
                                ? 'bg-surface-container ring-2 ring-brand-strong'
                                : 'bg-surface-container-low hover:bg-surface-container'
                        }`}
                    >
                        <input
                            type="file"
                            accept=".pdf,.doc,.docx"
                            onChange={(e) => {
                                if (e.target.files?.[0]) {
                                    uploadResumeFile(e.target.files[0]);
                                }
                            }}
                            aria-label="Upload resume"
                            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                        />

                        {uploading ? (
                            <>
                                <div className="mb-space-md flex h-16 w-16 items-center justify-center rounded-full bg-brand-strong/20 shadow-glow">
                                    <span className="h-8 w-8 animate-spin rounded-full border-2 border-brand border-t-transparent" />
                                </div>
                                <h3 className="font-display text-title-md text-on-surface">
                                    Parsing &amp; indexing resume vector...
                                </h3>
                                <p className="mt-1 max-w-md font-sans text-body-sm text-on-surface-variant">
                                    Extracting skills, seniority and impact metrics, then writing embeddings to Qdrant.
                                </p>
                                <div className="mt-space-md flex items-center gap-1.5">
                                    {[0, 1, 2, 3].map((step) => (
                                        <motion.span
                                            key={step}
                                            animate={{ opacity: [0.25, 1, 0.25] }}
                                            transition={{ duration: 1.2, repeat: Infinity, delay: step * 0.18 }}
                                            className="h-1 w-10 rounded-full bg-brand"
                                        />
                                    ))}
                                </div>
                            </>
                        ) : (
                            <>
                                <div
                                    className={`mb-space-md flex h-16 w-16 items-center justify-center rounded-full text-brand shadow-glow-soft transition-all duration-300 group-hover:scale-110 ${
                                        dragActive
                                            ? 'bg-brand-strong/30'
                                            : 'bg-surface-container-high group-hover:bg-brand-strong/20'
                                    }`}
                                >
                                    <UploadCloud className="h-8 w-8" strokeWidth={1.8} />
                                </div>
                                <h3 className="font-display text-title-md text-on-surface transition-colors group-hover:text-brand">
                                    {activeResume
                                        ? 'Drop a new PDF or DOCX to replace the active resume'
                                        : 'Drag and drop your PDF or DOCX resume'}
                                </h3>
                                <p className="mt-1 max-w-md font-sans text-body-sm text-on-surface-variant">
                                    Powers Matched Jobs ranking &amp; Career Copilot context (max 5MB, ATS-optimized
                                    parse)
                                </p>
                                <div className="mt-space-md flex items-center gap-space-sm">
                                    <span className="rounded-full bg-surface-container-highest px-space-md py-2 font-display text-title-sm text-on-surface shadow-card transition-all group-hover:bg-brand-strong group-hover:text-on-brand-container">
                                        Browse Files
                                    </span>
                                    <span className="font-display text-label-sm uppercase tracking-wider text-outline">
                                        or drop anywhere in this panel
                                    </span>
                                </div>
                                <div className="mt-space-md flex items-center gap-2">
                                    {['PDF', 'DOCX', 'Max 5MB'].map((tag) => (
                                        <span
                                            key={tag}
                                            className="rounded-full bg-surface-container-lowest px-2 py-0.5 font-display text-label-sm text-on-surface-variant"
                                        >
                                            {tag}
                                        </span>
                                    ))}
                                </div>
                            </>
                        )}
                    </motion.div>

                    {/* Upload feedback */}
                    <AnimatePresence initial={false}>
                        {uploadMessage && (
                            <motion.div
                                key={`upload-${uploadMessage.type}`}
                                initial={{ opacity: 0, y: -6, height: 0 }}
                                animate={{ opacity: 1, y: 0, height: 'auto' }}
                                exit={{ opacity: 0, y: -6, height: 0 }}
                                transition={{ duration: 0.3, ease: EASE_OUT }}
                                className="overflow-hidden"
                            >
                                <div
                                    className={`flex items-start gap-2 rounded-2xl p-space-md font-sans text-body-sm ${
                                        uploadMessage.type === 'success'
                                            ? 'bg-brand-strong/10 text-brand'
                                            : 'bg-error-container text-on-error-container'
                                    }`}
                                >
                                    {uploadMessage.type === 'success' ? (
                                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.2} />
                                    ) : (
                                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.2} />
                                    )}
                                    <span>{uploadMessage.text}</span>
                                    <button
                                        type="button"
                                        onClick={() => setUploadMessage(null)}
                                        aria-label="Dismiss upload message"
                                        className="ml-auto shrink-0 opacity-70 transition-opacity hover:opacity-100"
                                    >
                                        ×
                                    </button>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Active resume card */}
                    {loadingResumes ? (
                        <div className="skeleton h-40 rounded-lg" />
                    ) : activeResume ? (
                        <div className="relative flex flex-col gap-space-lg overflow-hidden rounded-lg bg-surface-container-low p-space-lg shadow-panel md:p-space-xl">
                            <div className="pointer-events-none absolute right-0 top-0 h-64 w-64 rounded-full bg-brand-strong/10 blur-[90px]" />

                            <div className="flex flex-col justify-between gap-space-md pb-space-sm sm:flex-row sm:items-center">
                                <div className="flex min-w-0 items-center gap-space-md">
                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-surface-container-highest text-brand shadow-card">
                                        <FileText className="h-7 w-7" strokeWidth={1.8} />
                                    </div>
                                    <div className="flex min-w-0 flex-col">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="truncate font-display text-title-md text-on-surface">
                                                {activeResume.filename}
                                            </span>
                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-strong/25 px-2.5 py-0.5 font-display text-label-sm text-brand">
                                                <span className="h-1.5 w-1.5 animate-ping rounded-full bg-brand" />
                                                Active Resume
                                            </span>
                                        </div>
                                        <span className="font-sans text-body-sm text-on-surface-variant">
                                            {activeResume.created_at
                                                ? `Uploaded ${new Date(activeResume.created_at).toLocaleString()}`
                                                : 'Uploaded from your profile'}
                                            {activeSkills.length > 0 ? ` • ${activeSkills.length} skills parsed` : ''}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setPreviewOpen((prev) => !prev)}
                                        aria-expanded={previewOpen}
                                        className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-highest px-space-md py-1.5 font-display text-title-sm text-on-surface shadow-card transition-all hover:bg-surface-bright"
                                    >
                                        <Eye className="h-4 w-4" strokeWidth={2.1} />
                                        <span>{previewOpen ? 'Hide CV' : 'Preview CV'}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDeleteResume(activeResume.id)}
                                        aria-label="Delete resume"
                                        title="Delete resume"
                                        className="flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container-highest hover:text-error"
                                    >
                                        <Trash2 className="h-[18px] w-[18px]" strokeWidth={2} />
                                    </button>
                                </div>
                            </div>

                            <AnimatePresence initial={false}>
                                {previewOpen && (
                                    <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: 'auto', opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        transition={{ duration: 0.3, ease: EASE_OUT }}
                                        className="overflow-hidden"
                                    >
                                        <div className="rounded-2xl bg-surface-container-lowest p-space-md">
                                            <div className="mb-2 flex items-center justify-between">
                                                <span className="font-display text-label-sm uppercase text-brand">
                                                    Parsed Document Context
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => setPreviewOpen(false)}
                                                    aria-label="Close preview"
                                                    className="text-on-surface-variant transition-colors hover:text-on-surface"
                                                >
                                                    ×
                                                </button>
                                            </div>
                                            <div className="no-scrollbar max-h-44 overflow-y-auto rounded-2xl bg-surface-container p-space-md font-sans text-body-sm leading-relaxed text-on-surface-variant">
                                                {activeResume.raw_text || 'No parsed text stored for this resume.'}
                                            </div>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Extracted skills */}
                            <div className="flex flex-col gap-space-sm pt-space-xs">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <span className="font-display text-title-sm text-on-surface">Extracted Skills</span>
                                        <span className="rounded-full bg-brand-strong/20 px-2 py-0.5 font-display text-label-sm text-brand">
                                            {activeSkills.length} Detected
                                        </span>
                                    </div>
                                    <span className="font-display text-label-sm text-outline">LLM parse pass 2</span>
                                </div>
                                <motion.div
                                    key={activeResume.id}
                                    initial="hidden"
                                    animate="show"
                                    variants={{ hidden: {}, show: { transition: { staggerChildren: 0.035 } } }}
                                    className="flex flex-wrap gap-2 pt-1"
                                >
                                    {activeSkills.length > 0 ? (
                                        activeSkills.map((skill, index) => (
                                            <motion.span
                                                key={skill}
                                                variants={{
                                                    hidden: { opacity: 0, scale: 0.9, y: 6 },
                                                    show: {
                                                        opacity: 1,
                                                        scale: 1,
                                                        y: 0,
                                                        transition: { duration: 0.32, ease: EASE_OUT },
                                                    },
                                                }}
                                                className={
                                                    index === 0
                                                        ? 'inline-flex items-center gap-1.5 rounded-full bg-brand-strong px-3 py-1 font-display text-body-sm text-on-brand-container shadow-glow'
                                                        : 'inline-flex items-center gap-1 rounded-full bg-brand-strong/15 px-3 py-1 font-display text-body-sm text-brand shadow-card transition-colors hover:bg-brand-strong/25'
                                                }
                                            >
                                                {index === 0 && (
                                                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-on-brand-container" />
                                                )}
                                                <span>{skill}</span>
                                            </motion.span>
                                        ))
                                    ) : (
                                        <p className="font-sans text-body-sm text-on-surface-variant">
                                            No skills were extracted from this document yet. Re-upload an ATS-friendly
                                            PDF to retry parsing.
                                        </p>
                                    )}
                                </motion.div>
                            </div>

                            {/* Parsed highlights */}
                            {(activeExperience.length > 0 || activeResume.raw_text) && (
                                <div className="flex flex-col gap-space-sm rounded-2xl bg-surface-container-lowest/90 p-space-md shadow-inset">
                                    <div className="flex items-center justify-between">
                                        <span className="flex items-center gap-1.5 font-display text-label-sm uppercase text-brand">
                                            <Sparkles className="h-4 w-4" strokeWidth={2.2} />
                                            AI Semantic Highlights
                                        </span>
                                        <span className="font-display text-label-sm text-outline">Auto-generated</span>
                                    </div>
                                    {activeExperience.length > 0 ? (
                                        <ul className="mt-1 flex flex-col gap-space-sm">
                                            {activeExperience.slice(0, 3).map((line, index) => (
                                                <li key={index} className="flex items-start gap-2.5">
                                                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                                                    <p className="font-sans text-body-md leading-relaxed text-on-surface">
                                                        {line}
                                                    </p>
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p className="line-clamp-3 font-sans text-body-md leading-relaxed text-on-surface-variant">
                                            {activeResume.raw_text}
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="rounded-lg bg-surface-container-low p-8 text-center shadow-card">
                            <p className="font-sans text-body-md text-on-surface-variant">
                                No resume uploaded yet. Drop a PDF or DOCX above to unlock semantic matching.
                            </p>
                        </div>
                    )}

                    {/* Previous uploads */}
                    {resumes.length > 1 && (
                        <div className="flex flex-col gap-space-md rounded-lg bg-surface-container-low p-space-lg shadow-panel">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <h4 className="font-display text-title-md text-on-surface">Previous Uploads</h4>
                                    <span className="rounded-full bg-surface-container-highest px-2 py-0.5 font-display text-label-sm text-on-surface-variant">
                                        {resumes.length - 1} Archived
                                    </span>
                                </div>
                                <span className="font-display text-label-sm uppercase tracking-wider text-outline">
                                    Vector Version History
                                </span>
                            </div>
                            <div className="flex flex-col divide-y divide-surface-container-high/40">
                                <AnimatePresence initial={false}>
                                    {resumes.slice(1).map((resume) => (
                                        <motion.div
                                            key={resume.id}
                                            initial={{ opacity: 0, y: 6 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, x: -12 }}
                                            transition={{ duration: 0.28, ease: EASE_OUT }}
                                            className="flex items-center justify-between gap-space-sm pb-space-sm pt-space-xs"
                                        >
                                            <div className="flex min-w-0 items-center gap-space-md">
                                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-surface-container-lowest text-on-surface-variant">
                                                    <FileText className="h-5 w-5" strokeWidth={1.9} />
                                                </div>
                                                <div className="flex min-w-0 flex-col">
                                                    <span className="truncate font-display text-title-sm text-on-surface">
                                                        {resume.filename}
                                                    </span>
                                                    <span className="font-sans text-body-sm text-on-surface-variant">
                                                        {resume.created_at
                                                            ? new Date(resume.created_at).toLocaleDateString()
                                                            : 'Archived upload'}
                                                        {' • '}
                                                        {parseJsonList(resume.extracted_skills).length} skills
                                                    </span>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteResume(resume.id)}
                                                aria-label={`Delete ${resume.filename}`}
                                                title="Delete archive"
                                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-error"
                                            >
                                                <Trash2 className="h-4 w-4" strokeWidth={2} />
                                            </button>
                                        </motion.div>
                                    ))}
                                </AnimatePresence>
                            </div>
                        </div>
                    )}
                </section>
            </div>

            {/* Security telemetry bar */}
            <div className="mt-space-xl flex flex-col items-center justify-between gap-space-sm rounded-lg bg-surface-container-lowest p-space-md md:flex-row">
                <div className="flex flex-wrap items-center gap-space-md font-display text-label-sm text-on-surface-variant">
                    <span className="flex items-center gap-1 text-brand">
                        <CheckCircle2 className="h-4 w-4" strokeWidth={2.2} />
                        SOC-2 Type II Certified
                    </span>
                    <span className="text-outline">•</span>
                    <span>256-Bit AES Vector Isolation</span>
                    <span className="text-outline">•</span>
                    <span>Zero-Retention Model Training Guarantee</span>
                </div>
                <div className="flex items-center gap-2 font-display text-label-sm text-outline">
                    <span className="h-1.5 w-1.5 rounded-full bg-brand" />
                    <span>All data encrypted at rest in local cluster eu-central</span>
                </div>
            </div>
        </div>
    );
};

function ChevronGlyph() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}
