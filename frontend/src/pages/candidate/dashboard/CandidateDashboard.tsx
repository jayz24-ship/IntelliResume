import React from 'react';
import { motion } from 'framer-motion';
import { ResumeUpload } from '../../../components/upload/ResumeUpload';
import { ATSScoreGauge } from '../../../components/charts/ATSScoreGauge';
import { ResumeStrengthRadar } from '../../../components/charts/ResumeStrengthRadar';
import { ChatInterface } from '../../../components/chatbot/ChatInterface';
import { Briefcase, ArrowRight, TrendingUp } from 'lucide-react';
import { Button } from '../../../components/ui/Button';

export const CandidateDashboard = () => {
    return (
        <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="space-y-8"
        >
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
                {/* Upload Container */}
                <div className="lg:col-span-2">
                    <ResumeUpload />
                </div>

                {/* Rapid Score Widgets */}
                <div className="flex flex-col gap-4">
                    <ATSScoreGauge score={82} />

                    <div className="bg-gradient-to-br from-primary to-secondary p-5 rounded-xl shadow-md text-primary-foreground flex flex-col justify-between items-start h-full">
                        <div>
                            <h3 className="font-semibold text-lg flex items-center gap-2">
                                <TrendingUp size={18} /> Top 15% Match
                            </h3>
                            <p className="text-primary-foreground/80 text-sm mt-1">Your resume ranks highly among 540 recent applicants.</p>
                        </div>
                        <Button variant="secondary" size="sm" className="mt-4 font-semibold w-full">View Leaderboards</Button>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div>
                    <h2 className="text-xl font-bold mb-4">Resume Skill Composition</h2>
                    <ResumeStrengthRadar />

                    <div className="mt-8">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold">AI Recommended Jobs</h2>
                            <Button variant="ghost" size="sm" className="text-primary flex items-center">
                                See all <ArrowRight size={14} className="ml-1" />
                            </Button>
                        </div>
                        <div className="space-y-3">
                            {[
                                { title: "Senior Machine Learning Engineer", company: "Google", score: 94 },
                                { title: "Backend Developer (Python)", company: "Stripe", score: 88 },
                                { title: "Data Scientist", company: "Netflix", score: 85 }
                            ].map((job, idx) => (
                                <div key={idx} className="flex items-center justify-between p-4 bg-card rounded-xl border border-border shadow-sm hover:border-primary/50 transition-colors cursor-pointer">
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center text-primary">
                                            <Briefcase size={18} />
                                        </div>
                                        <div>
                                            <h4 className="font-semibold text-sm">{job.title}</h4>
                                            <p className="text-xs text-muted-foreground">{job.company}</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className="font-bold text-green-500">{job.score}% Match</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <div>
                    <h2 className="text-xl font-bold mb-4">AI Career Assistant</h2>
                    <ChatInterface />
                </div>
            </div>
        </motion.div>
    );
};
