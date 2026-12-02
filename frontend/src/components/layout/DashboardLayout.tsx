import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/auth-context';
import { Navbar } from './Navbar';

/**
 * Authenticated product shell. Split-screen routes take the full viewport
 * (fixed header 4rem) so the copilot thread can scroll independently.
 */
export const DashboardLayout = () => {
    const { user } = useAuth();
    const location = useLocation();

    if (!user) return <Navigate to="/login" replace />;

    const isSplitScreen = location.pathname === '/matched-jobs';

    return (
        <div className="relative min-h-screen bg-surface text-on-surface">
            {/* Ambient aurora backdrop */}
            <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
                <div className="absolute left-1/4 top-0 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-brand-strong/10 blur-[140px]" />
                <div className="absolute right-0 top-1/3 h-[420px] w-[420px] rounded-full bg-secondary-container/15 blur-[130px]" />
            </div>

            <Navbar />

            <main className="pt-16">
                {isSplitScreen ? (
                    <div className="h-[calc(100vh-4rem)] w-full px-space-md py-space-md lg:px-space-lg">
                        <Outlet />
                    </div>
                ) : (
                    <div className="mx-auto w-full max-w-[1280px] px-gutter-mobile pb-space-xl pt-space-md md:px-gutter">
                        <Outlet />
                    </div>
                )}
            </main>
        </div>
    );
};
