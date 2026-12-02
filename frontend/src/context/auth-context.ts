import { createContext, useContext } from 'react';

export interface User {
    id: number;
    email: string;
    name: string;
    role: 'candidate' | 'recruiter';
    headline?: string | null;
    location?: string | null;
    years_experience?: number | null;
    linkedin_url?: string | null;
    github_url?: string | null;
    work_mode?: string | null;
}

export interface AuthContextType {
    user: User | null;
    login: (token: string, user: User) => void;
    updateUser: (user: User) => void;
    logout: () => void;
    loading: boolean;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
