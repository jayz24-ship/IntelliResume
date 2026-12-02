import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { UploadCloud, CheckCircle, AlertCircle, FileText, Trash2 } from 'lucide-react';
import { Button } from '../ui/Button';
import api from '../../services/api';

interface SavedResume {
    id: number;
    filename: string;
    extracted_skills?: string | null;
    created_at?: string;
}

interface ResumeUploadProps {
    onUploadSuccess?: (resume: SavedResume) => void;
}

const parseSkills = (raw?: string | null): string[] => {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
        return [];
    }
};

export const ResumeUpload: React.FC<ResumeUploadProps> = ({ onUploadSuccess }) => {
    const [dragActive, setDragActive] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'parsing' | 'success' | 'error'>('idle');
    const [errorMsg, setErrorMsg] = useState('Please ensure it is a PDF or DOCX format under 5MB.');
    const [extractedSkills, setExtractedSkills] = useState<string[]>([]);
    const [savedResumes, setSavedResumes] = useState<SavedResume[]>([]);
    const [loadingSaved, setLoadingSaved] = useState(true);

    const loadSavedResumes = useCallback(async () => {
        try {
            const { data } = await api.get<SavedResume[]>('/resume/');
            setSavedResumes(Array.isArray(data) ? data : []);
        } catch {
            setSavedResumes([]);
        } finally {
            setLoadingSaved(false);
        }
    }, []);

    useEffect(() => {
        let cancelled = false;
        const run = async () => {
            try {
                const { data } = await api.get<SavedResume[]>('/resume/');
                if (!cancelled) {
                    setSavedResumes(Array.isArray(data) ? data : []);
                }
            } catch {
                if (!cancelled) {
                    setSavedResumes([]);
                }
            } finally {
                if (!cancelled) {
                    setLoadingSaved(false);
                }
            }
        };
        run();
        return () => {
            cancelled = true;
        };
    }, []);

    const handleDrag = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dragenter" || e.type === "dragover") {
            setDragActive(true);
        } else if (e.type === "dragleave") {
            setDragActive(false);
        }
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            handleFileSelected(e.dataTransfer.files[0]);
        }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        e.preventDefault();
        if (e.target.files && e.target.files[0]) {
            handleFileSelected(e.target.files[0]);
        }
    };

    const handleFileSelected = (selectedFile: File) => {
        if (!selectedFile.name.match(/\.(pdf|doc|docx)$/i) || selectedFile.size > 5 * 1024 * 1024) {
            setErrorMsg('Please ensure it is a PDF or DOCX format under 5MB.');
            setUploadStatus('error');
            return;
        }
        setFile(selectedFile);
        processUpload(selectedFile);
    };

    const processUpload = async (selectedFile: File) => {
        setUploadStatus('uploading');
        setExtractedSkills([]);

        const formData = new FormData();
        formData.append('file', selectedFile);

        try {
            setUploadStatus('parsing');
            const { data } = await api.post<SavedResume>('/resume/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setExtractedSkills(parseSkills(data.extracted_skills));
            setUploadStatus('success');
            await loadSavedResumes();
            onUploadSuccess?.(data);
        } catch (err: unknown) {
            const message =
                typeof err === 'object' &&
                err !== null &&
                'response' in err &&
                typeof (err as { response?: { data?: { detail?: string } } }).response?.data?.detail === 'string'
                    ? (err as { response: { data: { detail: string } } }).response.data.detail
                    : 'Upload failed. Ensure the FastAPI backend is running and you are signed in.';
            setErrorMsg(message);
            setUploadStatus('error');
        }
    };

    const handleDeleteResume = async (resumeId: number) => {
        try {
            await api.delete(`/resume/${resumeId}`);
            setSavedResumes((prev) => prev.filter((item) => item.id !== resumeId));
        } catch {
            // Ignore delete error
        }
    };

    const latestSaved = savedResumes[0];

    return (
        <div className="w-full mx-auto rounded-xl bg-card shadow-sm border border-border p-6 space-y-6">
            <div className="text-center">
                <h2 className="text-xl font-semibold mb-1.5">Upload Resume</h2>
                <p className="text-muted-foreground text-sm">
                    Upload your newest resume to unlock AI insights. Supports PDF and DOCX.
                </p>
            </div>

            <form onDragEnter={handleDrag} onSubmit={(e) => e.preventDefault()}>
                <motion.div
                    onDragOver={handleDrag}
                    onDragLeave={handleDrag}
                    onDrop={handleDrop}
                    className={`relative flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-lg transition-colors ${
                        dragActive ? "border-primary bg-primary/5" : "border-border bg-muted/30"
                    }`}
                    whileHover={{ scale: 1.005 }}
                >
                    <input
                        type="file"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        onChange={handleChange}
                        accept=".pdf,.doc,.docx"
                    />

                    {uploadStatus === 'idle' && (
                        <>
                            <UploadCloud className="w-11 h-11 text-muted-foreground mb-3" />
                            <p className="text-sm font-medium mb-1">Drag and drop your file here</p>
                            <p className="text-xs text-muted-foreground mb-4">or click to browse</p>
                            <Button type="button" variant="outline">Browse Files</Button>
                        </>
                    )}

                    {uploadStatus === 'uploading' && (
                        <div className="flex flex-col items-center animate-pulse">
                            <UploadCloud className="w-11 h-11 text-primary mb-3 animate-bounce" />
                            <p className="font-medium">Uploading securely...</p>
                        </div>
                    )}

                    {uploadStatus === 'parsing' && (
                        <div className="flex flex-col items-center">
                            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mb-3" />
                            <p className="font-medium">AI Parsing Document...</p>
                            <p className="text-xs text-muted-foreground mt-1">Extracting skills and history into NeonDB</p>
                        </div>
                    )}

                    {uploadStatus === 'success' && (
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="relative z-10 flex flex-col items-center text-green-600"
                        >
                            <CheckCircle className="w-11 h-11 mb-2" />
                            <p className="font-medium text-foreground">Upload Complete!</p>
                            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                                <FileText className="w-3.5 h-3.5" /> {file?.name ?? latestSaved?.filename}
                            </p>
                            {extractedSkills.length > 0 && (
                                <div className="flex flex-wrap justify-center gap-1.5 mt-3 max-w-md">
                                    {extractedSkills.slice(0, 8).map((skill) => (
                                        <span key={skill} className="px-2 py-0.5 text-xs rounded-full bg-primary/10 text-primary font-medium">
                                            {skill}
                                        </span>
                                    ))}
                                </div>
                            )}
                            <Button type="button" className="mt-4" onClick={() => setUploadStatus('idle')}>
                                Upload Another
                            </Button>
                        </motion.div>
                    )}

                    {uploadStatus === 'error' && (
                        <div className="relative z-10 flex flex-col items-center text-destructive text-center">
                            <AlertCircle className="w-11 h-11 mb-2" />
                            <p className="font-medium">Upload Failed</p>
                            <p className="text-xs mt-1 max-w-sm">{errorMsg}</p>
                            <Button type="button" variant="outline" className="mt-4" onClick={() => setUploadStatus('idle')}>
                                Try Again
                            </Button>
                        </div>
                    )}
                </motion.div>
            </form>

            {/* Saved Resumes persisted in NeonDB across refreshes */}
            <div className="border-t border-border pt-4 space-y-3">
                <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Saved Resumes ({savedResumes.length})</h3>
                    {latestSaved && (
                        <span className="text-xs text-muted-foreground">Active: {latestSaved.filename}</span>
                    )}
                </div>

                {loadingSaved ? (
                    <div className="h-14 rounded-lg bg-muted/40 animate-pulse" />
                ) : savedResumes.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No resumes saved yet. Upload one above to begin.</p>
                ) : (
                    <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                        {savedResumes.map((resume, index) => {
                            const skills = parseSkills(resume.extracted_skills);
                            const uploadedLabel = resume.created_at
                                ? new Date(resume.created_at).toLocaleDateString()
                                : 'Saved';
                            return (
                                <div
                                    key={resume.id}
                                    className="p-3 rounded-lg border border-border bg-muted/25 flex items-start justify-between gap-3"
                                >
                                    <div className="min-w-0 flex-1 space-y-1.5">
                                        <div className="flex items-center gap-2">
                                            <FileText className="w-4 h-4 text-primary shrink-0" />
                                            <span className="text-sm font-medium truncate">{resume.filename}</span>
                                            {index === 0 && (
                                                <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-500/10 text-emerald-600 shrink-0">
                                                    Active
                                                </span>
                                            )}
                                            <span className="text-[11px] text-muted-foreground shrink-0">
                                                • {uploadedLabel}
                                            </span>
                                        </div>
                                        {skills.length > 0 && (
                                            <div className="flex flex-wrap gap-1">
                                                {skills.slice(0, 8).map((skill) => (
                                                    <span
                                                        key={skill}
                                                        className="px-2 py-0.5 text-[11px] rounded-full bg-primary/10 text-primary font-medium"
                                                    >
                                                        {skill}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleDeleteResume(resume.id)}
                                        title="Delete resume"
                                        className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};
