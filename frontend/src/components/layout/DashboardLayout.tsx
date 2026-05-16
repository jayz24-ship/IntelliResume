import React from 'react';
import { Outlet, Navigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { LayoutDashboard, FileText, BarChart2, Briefcase, Zap, LogOut, MessageSquare } from 'lucide-react';
import { Button } from '../ui/Button';

export const DashboardLayout = () => {
    const { user, logout } = useAuth();
    if (!user) return <Navigate to="/login" replace />;

    const navigation = [
        { name: 'Dashboard', icon: LayoutDashboard, href: `/${user.role}` },
        { name: 'Resumes', icon: FileText, href: `/${user.role}/resumes` },
        { name: 'Analytics', icon: BarChart2, href: `/${user.role}/analytics` },
        { name: 'Jobs', icon: Briefcase, href: `/${user.role}/jobs` },
        { name: 'AI Assistant', icon: MessageSquare, href: `/${user.role}/chat` },
        { name: 'Skill Matrix', icon: Zap, href: `/${user.role}/skills` },
    ];

    return (
        <div className="flex h-screen w-full bg-background overflow-hidden">
            {/* Sidebar */}
            <div className="w-64 border-r border-border bg-card flex flex-col">
                <div className="h-16 flex items-center px-6 border-b border-border">
                    <div className="font-bold text-xl bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary">
                        IntelliResume
                    </div>
                </div>
                <nav className="flex-1 overflow-y-auto py-6 px-4 space-y-1">
                    {navigation.map((item) => (
                        <Link
                            key={item.name}
                            to={item.href}
                            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                        >
                            <item.icon className="w-5 h-5" />
                            {item.name}
                        </Link>
                    ))}
                </nav>
                <div className="p-4 border-t border-border">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center font-bold text-primary">
                            {user.name.charAt(0)}
                        </div>
                        <div>
                            <p className="text-sm font-medium leading-none">{user.name}</p>
                            <p className="text-xs text-muted-foreground mt-1 capitalize">{user.role}</p>
                        </div>
                    </div>
                    <Button variant="outline" className="w-full justify-start text-destructive" onClick={logout}>
                        <LogOut className="w-4 h-4 mr-2" />
                        Logout
                    </Button>
                </div>
            </div>

            {/* Main Content */}
            <main className="flex-1 flex flex-col h-screen overflow-hidden">
                <header className="h-16 border-b border-border bg-card/50 backdrop-blur flex items-center justify-between px-8">
                    <h1 className="text-lg font-semibold tracking-tight">Overview</h1>
                    <div className="flex items-center gap-4">
                        {/* Header extensions here (Dark mode toggles, notifications etc) */}
                    </div>
                </header>
                <div className="flex-1 overflow-y-auto p-8">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};
