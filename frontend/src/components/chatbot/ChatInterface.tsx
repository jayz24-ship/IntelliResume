import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User } from 'lucide-react';
import { motion } from 'framer-motion';

export const ChatInterface = () => {
    const [messages, setMessages] = useState<{ role: 'user' | 'bot', content: string }[]>([
        { role: 'bot', content: 'Hello! I am your AI Career Assistant. How can I help optimize your resume or find you the right job?' }
    ]);
    const [input, setInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const bottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isTyping]);

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim()) return;

        const userMsg = input.trim();
        setInput('');
        setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
        setIsTyping(true);

        // Mock API Call to backend /api/v1/rag/chat
        setTimeout(() => {
            setIsTyping(false);
            setMessages(prev => [...prev, { role: 'bot', content: "Based on my analysis of your resume and current job market trends, adding Docker and Kubernetes to your skillset would increase your matching probability for backend roles by 40%." }]);
        }, 1500);
    };

    return (
        <div className="flex flex-col h-[500px] w-full max-w-md mx-auto bg-card border border-border shadow-md rounded-2xl overflow-hidden">
            <div className="p-4 bg-secondary/30 border-b border-border flex items-center gap-3">
                <Bot className="w-6 h-6 text-primary" />
                <div>
                    <h3 className="font-medium text-sm">AI Career Assistant</h3>
                    <p className="text-xs text-muted-foreground">Powered by RAG & GPT-4o</p>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((msg, idx) => (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
                    >
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>
                            {msg.role === 'user' ? <User size={16} /> : <Bot size={16} />}
                        </div>
                        <div className={`p-3 rounded-2xl text-sm max-w-[75%] ${msg.role === 'user' ? 'bg-primary text-primary-foreground rounded-tr-sm' : 'bg-muted rounded-tl-sm'}`}>
                            {msg.content}
                        </div>
                    </motion.div>
                ))}
                {isTyping && (
                    <div className="flex gap-3">
                        <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center shrink-0">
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

            <form onSubmit={handleSend} className="p-3 border-t border-border flex gap-2">
                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask about your ATS score..."
                    className="flex-1 bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground border border-border rounded-full focus:border-primary transition-colors"
                />
                <button
                    type="submit"
                    disabled={!input.trim()}
                    className="w-10 h-10 flex items-center justify-center bg-primary text-primary-foreground rounded-full disabled:opacity-50 transition-transform active:scale-95"
                >
                    <Send size={16} />
                </button>
            </form>
        </div>
    );
};
