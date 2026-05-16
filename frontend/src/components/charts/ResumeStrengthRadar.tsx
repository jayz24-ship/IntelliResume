import React from 'react';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from 'recharts';

const data = [
    { subject: 'Keywords', A: 85, fullMark: 100 },
    { subject: 'Format', A: 90, fullMark: 100 },
    { subject: 'Skills', A: 70, fullMark: 100 },
    { subject: 'Structure', A: 80, fullMark: 100 },
    { subject: 'Grammar', A: 95, fullMark: 100 },
];

export const ResumeStrengthRadar = () => {
    return (
        <div className="w-full h-[300px] bg-card rounded-xl border border-border p-4 shadow-sm">
            <h3 className="text-sm font-semibold mb-4">Resume Strength Analysis</h3>
            <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={data}>
                    <PolarGrid stroke="#e5e7eb" />
                    <PolarAngleAxis dataKey="subject" tick={{ fill: '#6b7280', fontSize: 12 }} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} />
                    <Radar name="Candidate" dataKey="A" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.4} />
                </RadarChart>
            </ResponsiveContainer>
        </div>
    );
};
