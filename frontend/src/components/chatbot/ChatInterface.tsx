import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, RotateCcw } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../../services/api';
import { useAuth } from '../../context/auth-context';

interface ChatMessage {
    role: 'user' | 'bot';
    content: string;
}

const QUICK_PROMPTS = [
    'What is my ATS score?',
    'Summarize my resume skills',
    'Recommend matching jobs for me',
];

export const ChatInterface = () => {
    const { user } = useAuth();
    const storageKey = `intelliresume_chat_${user?.id ?? 'guest'}`;

    const defaultGreeting = (): ChatMessage[] => [
        {
            role: 'bot',
            content: `Hello${user?.name ? ` ${user.name.trim()}` : ''}! I am your AI Career Assistant. Ask me about your uploaded resume, ATS scores, or matching jobs.`,
        },
    ];

    const [messages, setMessages] = useState<ChatMessage[]>(() => {
        try {
            const saved = sessionStorage.getItem(storageKey);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    return parsed;
                }
            }
        } catch {
            // Ignore storage errors
        }
        return defaultGreeting();
    });
    const [input, setInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const bottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        try {
            sessionStorage.setItem(storageKey, JSON.stringify(messages));
        } catch {
            // Ignore storage errors
        }
    }, [messages, storageKey]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isTyping]);

    const sendMessage = async (text: string) => {
        const userMsg = text.trim();
        if (!userMsg || isTyping) return;

        setInput('');
        setMessages((prev) => [...prev, { role: 'user', content: userMsg }]);
        setIsTyping(true);

        try {
            const { data } = await api.post<{ response: string }>('/rag/chat', { query: userMsg });
            setMessages((prev) => [...prev, { role: 'bot', content: data.response }]);
        } catch (err: unknown) {
            const detail =
                typeof err === 'object' &&
                err !== null &&
                'response' in err &&
                typeof (err as { response?: { data?: { detail?: string } } }).response?.data?.detail === 'string'
                    ? (err as { response: { data: { detail: string } } }).response.data.detail
                    : "Unable to reach the Gemini RAG backend right now. Ensure you're signed in and the FastAPI server is running.";
            setMessages((prev) => [...prev, { role: 'bot', content: detail }]);
        } finally {
            setIsTyping(false);
        }
    };

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        await sendMessage(input);
    };

    const handleClear = () => {
        const fresh = defaultGreeting();
        setMessages(fresh);
        try {
            sessionStorage.removeItem(storageKey);
        } catch {
            // Ignore storage errors
        }
    };

    return (
        <div className="flex flex-col h-[540px] w-full bg-card border border-border shadow-md rounded-2xl overflow-hidden">
            <div className="p-4 bg-secondary/15 border-b border-border flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <Bot className="w-6 h-6 text-primary" />
                    <div>
                        <h3 className="font-medium text-sm">AI Career Assistant</h3>
                        <p className="text-xs text-muted-foreground">Powered by RAG &amp; Google Gemini</p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={handleClear}
                    title="Reset conversation"
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                    <RotateCcw className="w-4 h-4" />
                </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((msg, idx) => (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        key={idx}
                        className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
                    >
                        <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                                msg.role === 'user'
                                    ? 'bg-primary text-primary-foreground'
                                    : 'bg-secondary/20 text-secondary'
                            }`}
                        >
                            {msg.role === 'user' ? <User size={16} /> : <Bot size={16} />}
                        </div>
                        <div
                            className={`p-3 rounded-2xl text-sm max-w-[82%] whitespace-pre-wrap leading-relaxed ${
                                msg.role === 'user'
                                    ? 'bg-primary text-primary-foreground rounded-tr-sm'
                                    : 'bg-muted rounded-tl-sm'
                            }`}
                        >
                            {msg.content}
                        </div>
                    </motion.div>
                ))}
                {isTyping && (
                    <div className="flex gap-3">
                        <div className="w-8 h-8 rounded-full bg-secondary/20 text-secondary flex items-center justify-center shrink-0">
                            <Bot size={16} />
                        </div>
                        <div className="p-4 rounded-2xl bg-muted rounded-tl-sm flex items-center gap-1">
                            <div className="w-2 h-2 bg-foreground/40 rounded-full animate-bounce" />
                            <div className="w-2 h-2 bg-foreground/40 rounded-full animate-bounce delay-75" />
                            <div className="w-2 h-2 bg-foreground/40 rounded-full animate-bounce delay-150" />
                        </div>
                    </div>
                )}
                <div ref={bottomRef} />
            </div>

            <div className="px-3 pt-2 flex flex-wrap gap-1.5 border-t border-border/60 bg-muted/20">
                {QUICK_PROMPTS.map((prompt) => (
                    <button
                        key={prompt}
                        type="button"
                        disabled={isTyping}
                        onClick={() => sendMessage(prompt)}
                        className="px-2.5 py-1 rounded-full text-[11px] bg-card border border-border text-muted-foreground hover:text-foreground hover:border-primary/50 transition-colors disabled:opacity-50"
                    >
                        {prompt}
                    </button>
                ))}
            </div>

            <form onSubmit={handleSend} className="p-3 flex gap-2">
                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask about your ATS score, skills, or jobs..."
                    className="flex-1 bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground border border-border rounded-full focus:border-primary transition-colors"
                />
                <button
                    type="submit"
                    disabled={!input.trim() || isTyping}
                    className="w-10 h-10 flex items-center justify-center bg-primary text-primary-foreground rounded-full disabled:opacity-50 transition-transform active:scale-95"
                >
                    <Send size={16} />
                </button>
            </form>
        </div>
    );
};
