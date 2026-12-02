import { useState } from 'react';
import { motion } from 'framer-motion';
import { Briefcase, Search, ShieldAlert, Star, Users } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { EASE_OUT } from '../../lib/motion';

const CANDIDATES = [
    { id: 1, name: 'Alice Johnson', role: 'Frontend Engineer', match: 94, risk: 'Low', status: 'In Review' },
    { id: 2, name: 'Michael Chang', role: 'Backend Developer', match: 88, risk: 'Low', status: 'Screening' },
    { id: 3, name: 'Sarah Williams', role: 'Data Scientist', match: 65, risk: 'High', status: 'Rejected' },
];

const KPI = [
    { label: 'Total Sourced', value: '1,248', icon: Users, tone: 'text-brand' },
    { label: 'Active Jobs', value: '12', icon: Briefcase, tone: 'text-secondary' },
    { label: 'High Match (90%+)', value: '84', icon: Star, tone: 'text-success' },
];

export const CandidateExplorer = () => {
    const [searchQuery, setSearchQuery] = useState('');

    const filteredCandidates = CANDIDATES.filter(
        (c) =>
            c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            c.role.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="flex flex-col gap-space-xl"
        >
            <div className="flex flex-col justify-between gap-space-lg md:flex-row md:items-end">
                <div className="flex flex-col gap-space-xs">
                    <div className="inline-flex w-fit items-center gap-space-xs rounded-full bg-surface-container-low px-space-sm py-1 shadow-inset">
                        <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-75" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
                        </span>
                        <span className="font-display text-label-sm font-bold uppercase tracking-widest text-brand">
                            Talent Radar // Recruiter Pipeline
                        </span>
                    </div>
                    <h1 className="font-display text-headline-xl-mobile tracking-tight text-on-surface md:text-headline-lg">
                        Candidate Explorer
                    </h1>
                    <p className="flex items-center font-sans text-body-md text-on-surface-variant">
                        <ShieldAlert className="mr-1.5 h-3.5 w-3.5 text-warning" strokeWidth={2.2} />
                        Gemini AI insights &amp; risk matrix active
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Button variant="outline">Advanced Filters</Button>
                    <Button>Automate Pipeline</Button>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-space-md md:grid-cols-3">
                {KPI.map((kpi) => (
                    <div
                        key={kpi.label}
                        className="flex items-center justify-between rounded-lg bg-surface-container-low p-space-md shadow-card transition-colors hover:bg-surface-container md:p-space-lg"
                    >
                        <div>
                            <p className="font-display text-label-md uppercase tracking-wider text-on-surface-variant">
                                {kpi.label}
                            </p>
                            <h3 className={`mt-1 font-display text-headline-md tracking-tight ${kpi.tone}`}>
                                {kpi.value}
                            </h3>
                        </div>
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container-high">
                            <kpi.icon className={`h-6 w-6 ${kpi.tone}`} strokeWidth={1.9} />
                        </div>
                    </div>
                ))}
            </div>

            <div className="overflow-hidden rounded-lg bg-surface-container-low shadow-card">
                <div className="flex items-center gap-4 border-b border-white/5 p-space-md">
                    <div className="relative w-full max-w-sm">
                        <Search
                            className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
                            strokeWidth={2.1}
                        />
                        <Input
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Semantic search candidates..."
                            className="pl-10"
                        />
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-surface-container-lowest">
                            <tr className="font-display text-label-sm uppercase tracking-wider text-on-surface-variant">
                                <th className="px-6 py-3 font-semibold">Candidate</th>
                                <th className="px-6 py-3 font-semibold">Applied Role</th>
                                <th className="px-6 py-3 font-semibold">AI Match</th>
                                <th className="px-6 py-3 font-semibold">Risk Assessment</th>
                                <th className="px-6 py-3 text-right font-semibold">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {filteredCandidates.map((c) => (
                                <tr key={c.id} className="transition-colors hover:bg-surface-container">
                                    <td className="px-6 py-4 font-display text-title-sm text-on-surface">{c.name}</td>
                                    <td className="px-6 py-4 font-sans text-body-md text-on-surface-variant">{c.role}</td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-surface-container-high">
                                                <motion.div
                                                    initial={{ width: 0 }}
                                                    animate={{ width: `${c.match}%` }}
                                                    transition={{ duration: 0.8, ease: EASE_OUT }}
                                                    className="h-full rounded-full bg-brand-strong shadow-glow-soft"
                                                />
                                            </div>
                                            <span className="font-mono text-label-md text-on-surface">{c.match}%</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span
                                            className={`inline-flex rounded-full px-2.5 py-1 font-display text-label-sm font-bold ${
                                                c.risk === 'Low'
                                                    ? 'bg-success/10 text-success'
                                                    : 'bg-error-container/40 text-error'
                                            }`}
                                        >
                                            {c.risk} Risk
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <Button variant="ghost" size="sm">
                                            Review
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </motion.div>
    );
};
