import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './routes/ProtectedRoute';

// Placeholder Pages
const Login = () => <div className="p-8 text-2xl font-bold">Login Page</div>;
const Register = () => <div className="p-8 text-2xl font-bold">Register Page</div>;
const CandidateDashboard = () => <div className="p-8 text-2xl font-bold">Candidate Dashboard</div>;
const RecruiterDashboard = () => <div className="p-8 text-2xl font-bold">Recruiter Dashboard</div>;
const Landing = () => <div className="p-8 text-2xl font-bold">Landing Page</div>;

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="min-h-screen bg-background font-sans antialiased">
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Candidate Routes */}
            <Route element={<ProtectedRoute allowedRoles={['candidate']} />}>
              <Route path="/candidate" element={<CandidateDashboard />} />
            </Route>

            {/* Recruiter Routes */}
            <Route element={<ProtectedRoute allowedRoles={['recruiter']} />}>
              <Route path="/recruiter" element={<RecruiterDashboard />} />
            </Route>

            <Route path="/unauthorized" element={<div className="p-8">Unauthorized Access</div>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
