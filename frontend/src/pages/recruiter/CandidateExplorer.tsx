import React from 'react';
import { motion } from 'framer-motion';
import { Search, Filter, ShieldAlert, Star, Users, Briefcase } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';

export const CandidateExplorer = () => {
    const candidates = [
        { id: 1, name: "Alice Johnson", role: "Frontend Engineer", match: 94, risk: "Low", status: "In Review" },
        { id: 2, name: "Michael Chang", role: "Backend Developer", match: 88, risk: "Low", status: "Screening" },
        { id: 3, name: "Sarah Williams", role: "Data Scientist", match: 65, risk: "High", status: "Rejected" },
    ];

    return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Candidate Explorer</h1>
                    <p className="text-muted-foreground text-sm flex items-center mt-1">
                        <ShieldAlert size={14} className="mr-1text-amber-500" /> AI Insights & Risk Matrix Active
                    </p>
                </div>
                <div className="flex gap-3">
                    <Button variant="outline"><Filter size={16} className="mr-2" /> Advanced Filters</Button>
                    <Button>Automate Pipeline</Button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="p-5 rounded-xl border border-border bg-card shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-sm font-medium text-muted-foreground">Total Sourced</p>
                        <h3 className="text-3xl font-bold mt-1">1,248</h3>
                    </div>
                    <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary"><Users size={24} /></div>
                </div>
                <div className="p-5 rounded-xl border border-border bg-card shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-sm font-medium text-muted-foreground">Active Jobs</p>
                        <h3 className="text-3xl font-bold mt-1">12</h3>
                    </div>
                    <div className="h-12 w-12 rounded-full bg-secondary/10 flex items-center justify-center text-secondary"><Briefcase size={24} /></div>
                </div>
                <div className="p-5 rounded-xl border border-border bg-card shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-sm font-medium text-muted-foreground">High Match (90%+)</p>
                        <h3 className="text-3xl font-bold mt-1 text-green-500">84</h3>
                    </div>
                    <div className="h-12 w-12 rounded-full bg-green-500/10 flex items-center justify-center text-green-500"><Star size={24} /></div>
                </div>
            </div>

            <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
                <div className="p-4 border-b border-border flex items-center gap-4">
                    <div className="relative flex-1 max-w-sm">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input placeholder="Semantic Search Candidates..." className="pl-9" />
                    </div>
                </div>
                <table className="w-full text-sm text-left">
                    <thead className="bg-muted/50 text-muted-foreground">
                        <tr>
                            <th className="px-6 py-3 font-medium">Candidate</th>
                            <th className="px-6 py-3 font-medium">Applied Role</th>
                            <th className="px-6 py-3 font-medium">AI Match</th>
                            <th className="px-6 py-3 font-medium">Risk Assessment</th>
                            <th className="px-6 py-3 font-medium text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                        {candidates.map((c) => (
                            <tr key={c.id} className="hover:bg-muted/30 transition-colors">
                                <td className="px-6 py-4 font-medium">{c.name}</td>
                                <td className="px-6 py-4">{c.role}</td>
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-2">
                                        <div className="w-16 h-2 bg-muted rounded-full overflow-hidden">
                                            <div className="h-full bg-green-500" style={{ width: `${c.match}%` }} />
                                        </div>
                                        <span className="font-semibold">{c.match}%</span>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <span className={`inline-flex px-2 py-1 rounded-full text-xs font-semibold ${c.risk === 'Low' ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                                        {c.risk} Risk
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <Button variant="ghost" size="sm">Review</Button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </motion.div>
    );
};
