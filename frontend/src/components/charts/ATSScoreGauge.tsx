import React from 'react';
import { RadialBarChart, RadialBar, PolarAngleAxis, ResponsiveContainer } from 'recharts';

interface ATSGaugeProps {
    score: number;
}

export const ATSScoreGauge: React.FC<ATSGaugeProps> = ({ score }) => {
    const data = [{ name: 'Score', value: score, fill: score > 80 ? '#10b981' : score > 60 ? '#f59e0b' : '#ef4444' }];

    return (
        <div className="flex flex-col items-center justify-center p-4 bg-card rounded-xl border border-border shadow-sm">
            <h3 className="font-medium text-foreground mb-4">Overall ATS Score</h3>
            <div className="relative w-48 h-48">
                <ResponsiveContainer width="100%" height="100%">
                    <RadialBarChart
                        cx="50%" cy="50%"
                        innerRadius="70%" outerRadius="100%"
                        barSize={15} data={data}
                        startAngle={180} endAngle={0}
                    >
                        <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
                        <RadialBar background dataKey="value" cornerRadius={10} />
                    </RadialBarChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-4">
                    <span className="text-4xl font-bold text-foreground">{score}</span>
                    <span className="text-xs text-muted-foreground uppercase tracking-wider">/ 100</span>
                </div>
            </div>
            <p className="text-sm text-muted-foreground mt-2 text-center">
                {score > 80 ? "Excellent Match!" : score > 60 ? "Good Candidate." : "Needs Restructuring"}
            </p>
        </div>
    );
};
