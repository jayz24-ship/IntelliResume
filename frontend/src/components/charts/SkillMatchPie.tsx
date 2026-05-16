import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';

const data = [
    { name: 'Matched Skills', value: 15 },
    { name: 'Missing Skills', value: 8 },
    { name: 'Related Skills', value: 5 },
];

const COLORS = ['#10b981', '#ef4444', '#f59e0b'];

export const SkillMatchPie = () => {
    return (
        <div className="flex flex-col items-center justify-center p-4 bg-card rounded-xl border border-border shadow-sm h-full">
            <h3 className="font-semibold text-foreground mb-2">Skill Composition</h3>
            <div className="w-full h-48">
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <Pie
                            data={data}
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={70}
                            paddingAngle={2}
                            dataKey="value"
                        >
                            {data.map((_, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                        </Pie>
                        <Tooltip
                            contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                        />
                    </PieChart>
                </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-4 mt-2 text-xs">
                {data.map((entry, index) => (
                    <div key={entry.name} className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[index] }} />
                        <span className="text-muted-foreground">{entry.name}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};
