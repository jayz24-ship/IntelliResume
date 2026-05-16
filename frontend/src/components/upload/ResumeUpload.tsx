import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { UploadCloud, CheckCircle, AlertCircle, FileText } from 'lucide-react';
import { Button } from '../ui/Button';

export const ResumeUpload = () => {
    const [dragActive, setDragActive] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'parsing' | 'success' | 'error'>('idle');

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

    const handleFileSelected = (file: File) => {
        if (!file.name.match(/\.(pdf|doc|docx)$/i)) {
            setUploadStatus('error');
            return;
        }
        setFile(file);
        processUpload(file);
    };

    const processUpload = async (file: File) => {
        setUploadStatus('uploading');
        // Simulated upload and parse polling
        setTimeout(() => setUploadStatus('parsing'), 1500);
        setTimeout(() => setUploadStatus('success'), 4000);
    };

    return (
        <div className="w-full max-w-2xl mx-auto rounded-xl bg-card shadow-sm border border-border p-6">
            <div className="text-center mb-6">
                <h2 className="text-xl font-semibold mb-2">Upload Resume</h2>
                <p className="text-muted-foreground text-sm">Upload your newest resume to unlock AI insights. Supports PDF and DOCX.</p>
            </div>

            <form onDragEnter={handleDrag} onSubmit={(e) => e.preventDefault()}>
                <motion.div
                    className={`relative flex flex-col items-center justify-center p-12 border-2 border-dashed rounded-lg transition-colors ${dragActive ? "border-primary bg-primary/5" : "border-border bg-muted/30"
                        }`}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                >
                    <input type="file" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" onChange={handleChange} accept=".pdf,.doc,.docx" />

                    {uploadStatus === 'idle' && (
                        <>
                            <UploadCloud className="w-12 h-12 text-muted-foreground mb-4" />
                            <p className="text-sm font-medium mb-1">Drag and drop your file here</p>
                            <p className="text-xs text-muted-foreground mb-4">or click to browse</p>
                            <Button type="button" variant="outline">Browse Files</Button>
                        </>
                    )}

                    {uploadStatus === 'uploading' && (
                        <div className="flex flex-col items-center animate-pulse">
                            <UploadCloud className="w-12 h-12 text-primary mb-4 animate-bounce" />
                            <p className="font-medium">Uploading securely...</p>
                        </div>
                    )}

                    {uploadStatus === 'parsing' && (
                        <div className="flex flex-col items-center">
                            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4" />
                            <p className="font-medium">AI Parsing Document...</p>
                            <p className="text-xs text-muted-foreground mt-1">Extracting skills and history</p>
                        </div>
                    )}

                    {uploadStatus === 'success' && (
                        <motion.div
                            initial={{ scale: 0.8, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="flex flex-col items-center text-green-500"
                        >
                            <CheckCircle className="w-12 h-12 mb-4" />
                            <p className="font-medium text-foreground">Upload Complete!</p>
                            <p className="text-xs text-muted-foreground mt-1">{file?.name}</p>
                            <Button className="mt-4" onClick={() => setUploadStatus('idle')}>Upload Another</Button>
                        </motion.div>
                    )}

                    {uploadStatus === 'error' && (
                        <div className="flex flex-col items-center text-destructive">
                            <AlertCircle className="w-12 h-12 mb-4" />
                            <p className="font-medium">Upload Failed</p>
                            <p className="text-xs mt-1">Please ensure it is a PDF or DOCX format under 5MB.</p>
                            <Button variant="outline" className="mt-4" onClick={() => setUploadStatus('idle')}>Try Again</Button>
                        </div>
                    )}
                </motion.div>
            </form>
        </div>
    );
};
