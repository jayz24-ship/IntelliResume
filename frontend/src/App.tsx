import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/auth-context';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { JobsExplorerPage } from './pages/candidate/JobsExplorerPage';
import { MatchedJobsPage } from './pages/candidate/MatchedJobsPage';
import { ProfilePage } from './pages/candidate/ProfilePage';
import { CandidateExplorer } from './pages/recruiter/CandidateExplorer';
import { Button } from './components/ui/Button';

const BootSpinner = () => (
    <div className="flex h-screen w-screen items-center justify-center bg-surface">
        <div className="flex flex-col items-center gap-4">
            <div className="h-9 w-9 animate-spin rounded-full border-2 border-brand-strong border-t-transparent" />
            <p className="font-display text-label-sm uppercase tracking-[0.2em] text-outline">
                Initialising vector workspace
            </p>
        </div>
    </div>
);

const HomeRoute = () => {
    const { user, loading } = useAuth();
    if (loading) return <BootSpinner />;
    if (user) {
        return <Navigate to={user.role === 'recruiter' ? '/recruiter' : '/jobs'} replace />;
    }
    return <LandingPage />;
};

const UnauthorizedPage = () => (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-space-md text-center">
        <div className="w-full max-w-md rounded-lg border border-white/5 bg-surface-container-low p-space-xl shadow-panel">
            <span className="font-display text-label-sm uppercase tracking-[0.2em] text-brand">403 // access denied</span>
            <h1 className="mt-3 font-display text-headline-md tracking-tight text-on-surface">Unauthorized Access</h1>
            <p className="mt-2 font-sans text-body-md text-on-surface-variant">
                Your account role does not have permission to view this page.
            </p>
            <Link to="/" className="mt-6 inline-block">
                <Button>Return Home</Button>
            </Link>
        </div>
    </div>
);

function App() {
    return (
        <MotionConfig reducedMotion="user">
            <BrowserRouter>
                <AuthProvider>
                    <div className="min-h-screen bg-surface font-sans text-on-surface antialiased">
                        <Routes>
                            <Route path="/" element={<HomeRoute />} />
                            <Route path="/login" element={<LoginPage />} />
                            <Route path="/register" element={<RegisterPage />} />

                            {/* Authenticated Workspace Routes */}
                            <Route element={<ProtectedRoute allowedRoles={['candidate', 'recruiter']} />}>
                                <Route element={<DashboardLayout />}>
                                    <Route path="/jobs" element={<JobsExplorerPage />} />
                                    <Route path="/matched-jobs" element={<MatchedJobsPage />} />
                                    <Route path="/profile" element={<ProfilePage />} />
                                </Route>
                            </Route>

                            {/* Recruiter Portal */}
                            <Route element={<ProtectedRoute allowedRoles={['recruiter']} />}>
                                <Route path="/recruiter" element={<DashboardLayout />}>
                                    <Route index element={<CandidateExplorer />} />
                                </Route>
                            </Route>

                            {/* Legacy redirects */}
                            <Route path="/candidate/*" element={<Navigate to="/jobs" replace />} />
                            <Route path="/unauthorized" element={<UnauthorizedPage />} />
                            <Route path="*" element={<Navigate to="/" replace />} />
                        </Routes>
                    </div>
                </AuthProvider>
            </BrowserRouter>
        </MotionConfig>
    );
}

export default App;
