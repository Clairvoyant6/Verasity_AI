'use client';

import { useState, useRef, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Send, Bot, User, ExternalLink, Sparkles, Globe, BookOpen, Paperclip, X, Mic, MicOff } from 'lucide-react';
import { AuthPlaceholder } from '@/components/AuthPlaceholder';
import { VerdictBadge, ConfidenceRing } from '@/components/Verdict';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { GlowingContainer } from '@/components/ui/glowing-container';

type ChatMessage = {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    image?: string | null;
    result?: {
        verdict: string;
        confidence: number;
        summary: string;
        sources: { title: string; url: string; snippet?: string }[];
    };
};

const quickSuggestions = [
    "Is it true that NASA discovered a new planet this week?",
    "Check: 'AI will replace 80% of jobs by 2026'",
    "Verify this claim about climate change statistics",
];

export default function ChatCheckPage() {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [isListening, setIsListening] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<BlobPart[]>([]);

    const scrollRef = useRef<HTMLDivElement>(null);
    const [token, setToken] = useState<string | null>(null);

    useEffect(() => {
        setToken(localStorage.getItem('verasity_api_token'));
    }, []);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const toggleListening = async () => {
        if (isListening) {
            mediaRecorderRef.current?.stop();
            setIsListening(false);
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            let mimeType = 'audio/webm';
            if (!MediaRecorder.isTypeSupported(mimeType)) {
                // fallback for safari or other browsers
                mimeType = 'audio/mp4';
                if (!MediaRecorder.isTypeSupported(mimeType)) {
                    mimeType = ''; // Let browser decide
                }
            }

            const mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
            mediaRecorderRef.current = mediaRecorder;
            audioChunksRef.current = [];

            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunksRef.current.push(event.data);
                }
            };

            mediaRecorder.onstop = async () => {
                const audioBlob = new Blob(audioChunksRef.current, { type: mediaRecorder.mimeType || 'audio/webm' });
                const reader = new FileReader();
                reader.readAsDataURL(audioBlob);
                reader.onloadend = async () => {
                    const base64Data = (reader.result as string).split(',')[1];
                    try {
                        const toastId = toast.loading("Transcribing audio...");
                        const res = await fetch('/api/transcribe', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'Authorization': `Bearer ${token}`
                            },
                            body: JSON.stringify({ audio: base64Data, mimeType: mediaRecorder.mimeType || 'audio/webm' })
                        });

                        toast.dismiss(toastId);

                        if (!res.ok) {
                            const err = await res.json();
                            throw new Error(err.error || "Transcription failed");
                        }

                        const data = await res.json();
                        setInput(prev => prev + (prev ? " " : "") + data.text);
                    } catch (err: any) {
                        toast.error(err.message || "Could not transcribe audio.");
                    }
                };

                // Stop tracks to release mic
                stream.getTracks().forEach(track => track.stop());
            };

            mediaRecorder.start();
            setIsListening(true);
        } catch (err) {
            console.error("Mic access denied / Error", err);
            toast.error("Microphone access is required for voice chat.");
        }
    };

    const verifyMutation = useMutation({
        mutationFn: async (payload: { content: string, image?: { base64: string, mimeType: string } }) => {
            const res = await fetch('/api/verify', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(payload),
            });
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || 'Verification failed');
            }
            return res.json();
        },
        onSuccess: (data) => {
            setMessages((prev) => [
                ...prev,
                {
                    id: Date.now().toString(),
                    role: 'assistant',
                    content: data.summary,
                    result: data,
                },
            ]);
        },
        onError: (error: Error) => {
            toast.error(error.message);
            setMessages((prev) => [
                ...prev,
                {
                    id: Date.now().toString(),
                    role: 'assistant',
                    content: `⚠ ${error.message}`,
                },
            ]);
        },
    });

    const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                setSelectedImage(e.target?.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const removeImage = () => {
        setSelectedImage(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleSend = (content: string) => {
        if ((!content.trim() && !selectedImage) || !token || verifyMutation.isPending) return;

        let imageData;
        if (selectedImage) {
            const [header, base64] = selectedImage.split(',');
            const mimeType = header.split(':')[1].split(';')[0];
            imageData = { base64, mimeType };
        }

        setMessages((prev) => [
            ...prev,
            { id: Date.now().toString(), role: 'user', content: content || "Attached Image", image: selectedImage },
        ]);

        verifyMutation.mutate({ content, image: imageData });
        setInput('');
        removeImage();
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        handleSend(input);
    };

    if (!token) {
        return <AuthPlaceholder />;
    }

    return (
        <div className="flex flex-col h-[calc(100vh-5rem)] max-w-4xl mx-auto">
            {/* Chat Container */}
            <div className="flex-1 flex flex-col glass rounded-2xl overflow-hidden border border-white/[0.06] shadow-2xl">
                {/* Header */}
                <div className="flex items-center gap-3 px-6 py-4 border-b border-white/[0.06] bg-white/[0.01]">
                    <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-violet-500/20 to-purple-500/20 flex items-center justify-center shadow-[0_0_12px_oklch(0.55_0.22_280_/_0.12)]">
                        <Bot className="w-4.5 h-4.5 text-violet-400" />
                    </div>
                    <div className="flex-1">
                        <h2 className="font-semibold text-sm">Verasity AI Verifier</h2>
                        <p className="text-[10px] text-muted-foreground/60 flex items-center gap-1.5">
                            <span className="status-online" style={{ width: 5, height: 5 }} />
                            Web search · Evidence analysis · Verdict generation
                        </p>
                    </div>
                    <div className="flex gap-1.5">
                        <Badge variant="outline" className="text-[9px] border-white/[0.06] text-muted-foreground/50 gap-1 px-2 py-0.5">
                            <Globe className="w-3 h-3" /> Live Sources
                        </Badge>
                    </div>
                </div>

                {/* Messages Area */}
                <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-6">
                    {messages.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-center py-16">
                            <div className="w-16 h-16 rounded-2xl glass border border-white/[0.06] flex items-center justify-center mb-5">
                                <Bot className="w-8 h-8 text-muted-foreground/30" />
                            </div>
                            <p className="text-muted-foreground font-medium mb-1">Ready to verify</p>
                            <p className="text-xs text-muted-foreground/50 max-w-xs mb-8">
                                Paste a claim, rumour, or URL below. I&apos;ll search the web and analyze evidence.
                            </p>

                            {/* Quick suggestion chips */}
                            <div className="flex flex-col gap-2 w-full max-w-md">
                                <span className="text-[9px] text-muted-foreground/40 uppercase tracking-[0.2em] font-semibold">Try asking</span>
                                {quickSuggestions.map((suggestion, i) => (
                                    <motion.button
                                        key={i}
                                        initial={{ opacity: 0, y: 8 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.1 + i * 0.08 }}
                                        onClick={() => handleSend(suggestion)}
                                        className="text-left px-4 py-2.5 rounded-xl glass border border-white/[0.04] hover:border-white/[0.1] text-xs text-muted-foreground hover:text-foreground transition-all hover-glow cursor-pointer"
                                    >
                                        {suggestion}
                                    </motion.button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-5">
                            <AnimatePresence initial={false}>
                                {messages.map((msg) => (
                                    <motion.div
                                        key={msg.id}
                                        initial={{ opacity: 0, y: 12 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ duration: 0.3 }}
                                        className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                                    >
                                        {msg.role === 'assistant' && (
                                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500/20 to-purple-500/20 flex items-center justify-center flex-shrink-0 border border-white/[0.06]">
                                                <Bot className="w-4 h-4 text-violet-400" />
                                            </div>
                                        )}

                                        <div className={`flex flex-col gap-2.5 max-w-[80%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                                            {msg.image && (
                                                <img src={msg.image} alt="Uploaded" className="max-w-[200px] rounded-lg border border-white/[0.06] shadow-md object-cover" />
                                            )}
                                            <div
                                                className={`px-4 py-2.5 text-sm leading-relaxed ${msg.role === 'user'
                                                    ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white rounded-2xl rounded-br-md shadow-[0_0_16px_oklch(0.60_0.18_220_/_0.15)]'
                                                    : 'glass text-foreground rounded-2xl rounded-bl-md'
                                                    }`}
                                            >
                                                {msg.content}
                                            </div>

                                            {msg.result && (
                                                <Card className="w-full glass border-white/[0.06] overflow-hidden shadow-lg">
                                                    {/* Accent bar */}
                                                    <div
                                                        className={`h-0.5 w-full ${msg.result.verdict === 'TRUE'
                                                            ? 'bg-gradient-to-r from-emerald-500 to-emerald-400'
                                                            : msg.result.verdict === 'FALSE'
                                                                ? 'bg-gradient-to-r from-red-500 to-red-400'
                                                                : 'bg-gradient-to-r from-amber-500 to-amber-400'
                                                            }`}
                                                    />
                                                    <CardContent className="p-5 space-y-4">
                                                        <div className="flex items-start justify-between gap-4">
                                                            <div className="space-y-2 flex-1">
                                                                <VerdictBadge verdict={msg.result.verdict} confidence={msg.result.confidence} />
                                                                <p className="text-sm text-muted-foreground leading-relaxed">{msg.result.summary}</p>
                                                            </div>
                                                            <ConfidenceRing confidence={msg.result.confidence} verdict={msg.result.verdict} />
                                                        </div>

                                                        {/* Tool usage badges */}
                                                        <div className="flex gap-1.5 flex-wrap">
                                                            <Badge variant="outline" className="text-[9px] border-white/[0.06] text-muted-foreground/50 gap-1 px-2 py-0.5">
                                                                <Globe className="w-2.5 h-2.5" /> Web Search
                                                            </Badge>
                                                            <Badge variant="outline" className="text-[9px] border-white/[0.06] text-muted-foreground/50 gap-1 px-2 py-0.5">
                                                                <BookOpen className="w-2.5 h-2.5" /> Evidence Analysis
                                                            </Badge>
                                                        </div>

                                                        {msg.result.sources?.length > 0 && (
                                                            <div className="space-y-2 pt-2 border-t border-white/[0.04]">
                                                                <span className="text-[9px] font-semibold text-muted-foreground/50 uppercase tracking-[0.2em]">
                                                                    Evidence Sources
                                                                </span>
                                                                <div className="grid grid-cols-1 gap-1.5">
                                                                    {msg.result.sources.map((src, i) => {
                                                                        let hostname = 'link';
                                                                        try { hostname = new URL(src.url).hostname.replace('www.', ''); } catch { }
                                                                        return (
                                                                            <a
                                                                                key={i}
                                                                                href={src.url}
                                                                                target="_blank"
                                                                                rel="noreferrer"
                                                                                className="flex items-center gap-2 px-3 py-2 bg-white/[0.02] hover:bg-white/[0.04] border border-white/[0.04] hover:border-white/[0.08] rounded-lg transition-all group text-xs"
                                                                            >
                                                                                <ExternalLink className="w-3 h-3 text-muted-foreground/40 group-hover:text-cyan-400 flex-shrink-0 transition-colors" />
                                                                                <span className="text-cyan-400/80 group-hover:text-cyan-300 truncate flex-1 transition-colors">
                                                                                    {src.title || hostname}
                                                                                </span>
                                                                                <span className="text-muted-foreground/30 text-[10px] font-mono">{hostname}</span>
                                                                            </a>
                                                                        );
                                                                    })}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </CardContent>
                                                </Card>
                                            )}
                                        </div>

                                        {msg.role === 'user' && (
                                            <div className="w-8 h-8 rounded-lg bg-white/[0.05] flex items-center justify-center flex-shrink-0 border border-white/[0.06]">
                                                <User className="w-4 h-4 text-muted-foreground/60" />
                                            </div>
                                        )}
                                    </motion.div>
                                ))}

                                {verifyMutation.isPending && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 12 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="flex gap-3 justify-start"
                                    >
                                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500/20 to-purple-500/20 flex items-center justify-center flex-shrink-0 border border-white/[0.06]">
                                            <Bot className="w-4 h-4 text-violet-400" />
                                        </div>
                                        <div className="glass px-4 py-3 rounded-2xl rounded-bl-md flex items-center gap-3 analyzing-glow">
                                            <div className="flex gap-1.5">
                                                <span className="typing-dot" />
                                                <span className="typing-dot" />
                                                <span className="typing-dot" />
                                            </div>
                                            <span className="text-xs text-muted-foreground/60">Analyzing against live sources...</span>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    )}
                </div>

                {/* Input Area */}
                <div className="px-6 py-4 bg-white/[0.01] border-t border-white/[0.06] pb-8">
                    {selectedImage && (
                        <div className="mb-3 relative inline-block">
                            <img src={selectedImage} alt="Preview" className="h-20 rounded-md border border-white/[0.1] object-cover" />
                            <button onClick={removeImage} className="absolute -top-2 -right-2 bg-red-500 rounded-full p-1 text-white hover:bg-red-600 transition-colors shadow-lg">
                                <X className="w-3 h-3" />
                            </button>
                        </div>
                    )}
                    <GlowingContainer>
                        <form onSubmit={handleSubmit} className="relative flex items-center gap-0 w-full rounded-[inherit] bg-white/[0.02]">
                            <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                ref={fileInputRef}
                                onChange={handleImageSelect}
                            />
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="absolute left-1.5 w-9 h-9 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer z-10"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={verifyMutation.isPending}
                            >
                                <Paperclip className="w-4 h-4" />
                            </Button>
                            <Input
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder="Paste a claim, rumour, or attach an image..."
                                className="bg-transparent border-0 rounded-[inherit] h-12 text-sm focus-visible:ring-0 focus-visible:border-0 pl-11 pr-24 placeholder:text-muted-foreground/30 shadow-none hover:bg-white/[0.01] transition-colors"
                                disabled={verifyMutation.isPending}
                            />
                            <div className="absolute right-1.5 flex items-center gap-1">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className={`w-9 h-9 rounded-full transition-colors ${isListening ? 'text-red-400 bg-red-400/10 animate-pulse' : 'text-muted-foreground hover:text-foreground'}`}
                                    onClick={toggleListening}
                                    disabled={verifyMutation.isPending}
                                >
                                    {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                                </Button>
                                <Button
                                    type="submit"
                                    size="icon"
                                    className="w-9 h-9 rounded-full btn-gradient text-white border-0 cursor-pointer"
                                    disabled={(!input.trim() && !selectedImage) || verifyMutation.isPending}
                                >
                                    <Send className="w-4 h-4" />
                                </Button>
                            </div>
                        </form>
                    </GlowingContainer>
                </div>
            </div>
        </div>
    );
}
