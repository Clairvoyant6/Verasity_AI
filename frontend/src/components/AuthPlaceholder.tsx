'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { ShieldCheck, KeyRound, Sparkles, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';

export function AuthPlaceholder({ onTokenSet }: { onTokenSet?: (token: string) => void }) {
    const [step, setStep] = useState<'intro' | 'form'>('intro');

    const generateTokenMutation = useMutation({
        mutationFn: async ({ name, email }: { name: string; email: string }) => {
            const res = await fetch('/api/auth/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email }),
            });
            if (!res.ok) throw new Error('Failed to generate token');
            return res.json();
        },
        onSuccess: (data) => {
            localStorage.setItem('verasity_api_token', data.token);
            toast.success('API Token generated! Reloading...');
            onTokenSet?.(data.token);
            setTimeout(() => window.location.reload(), 800);
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Failed to generate token');
        },
    });

    const handleGenerate = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        const name = formData.get('name') as string;
        const email = formData.get('email') as string;
        if (!name || !email) {
            toast.error('Name and email are required');
            return;
        }
        generateTokenMutation.mutate({ name, email });
    };

    return (
        <div className="flex flex-col items-center justify-center h-[75vh] text-center">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
                className="w-full max-w-md"
            >
                {/* Glowing icon */}
                <div className="relative mx-auto mb-6 w-20 h-20">
                    <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-blue-500/20 blur-xl animate-pulse" />
                    <div className="relative w-20 h-20 rounded-2xl glass border border-white/[0.08] flex items-center justify-center">
                        <ShieldCheck className="w-9 h-9 text-cyan-400" />
                    </div>
                </div>

                <h2 className="text-2xl font-bold tracking-tight mb-2">Connect to Verasity</h2>
                <p className="text-sm text-muted-foreground mb-8 max-w-sm mx-auto">
                    Generate an API token to unlock AI-powered fact verification, claim tracking, and real-time analysis.
                </p>

                {step === 'intro' ? (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="space-y-4"
                    >
                        {/* Feature chips */}
                        <div className="flex flex-wrap justify-center gap-2 mb-6">
                            {['Real-time verification', 'Web source analysis', 'Scan history', 'Chrome extension'].map((feature, i) => (
                                <motion.span
                                    key={feature}
                                    initial={{ opacity: 0, scale: 0.9 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ delay: 0.1 + i * 0.08 }}
                                    className="text-[10px] px-3 py-1.5 rounded-full glass border border-white/[0.06] text-muted-foreground/70"
                                >
                                    <Sparkles className="w-2.5 h-2.5 inline mr-1 text-cyan-400" />
                                    {feature}
                                </motion.span>
                            ))}
                        </div>

                        <Button
                            onClick={() => setStep('form')}
                            className="btn-gradient border-0 text-white px-8 h-11 font-medium gap-2 cursor-pointer"
                        >
                            <KeyRound className="w-4 h-4" />
                            Generate API Token
                            <ArrowRight className="w-4 h-4" />
                        </Button>

                        <p className="text-[10px] text-muted-foreground/40 mt-3">
                            Free for hackathon demo · No credit card required
                        </p>
                    </motion.div>
                ) : (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                    >
                        <div className="glass rounded-2xl border border-white/[0.06] p-6 text-left">
                            <div className="flex items-center gap-2 mb-4">
                                <KeyRound className="w-4 h-4 text-cyan-400" />
                                <span className="text-sm font-semibold">Create your token</span>
                            </div>

                            <form onSubmit={handleGenerate} className="space-y-4">
                                <div className="space-y-1.5">
                                    <Label htmlFor="ph-name" className="text-xs text-muted-foreground">Token Name</Label>
                                    <Input
                                        id="ph-name"
                                        name="name"
                                        placeholder="e.g. Dashboard, Extension"
                                        required
                                        value="Admin"
                                        className="bg-white/[0.03] border-white/[0.06] text-sm h-10 focus-visible:ring-1 focus-visible:ring-cyan-500/30"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="ph-email" className="text-xs text-muted-foreground">Email</Label>
                                    <Input
                                        id="ph-email"
                                        name="email"
                                        type="email"
                                        placeholder="you@example.com"
                                        required
                                        value="admin@verasity.ai"
                                        className="bg-white/[0.03] border-white/[0.06] text-sm h-10 focus-visible:ring-1 focus-visible:ring-cyan-500/30"
                                    />
                                </div>

                                <div className="flex gap-2 pt-1">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        className="text-xs text-muted-foreground"
                                        onClick={() => setStep('intro')}
                                    >
                                        Back
                                    </Button>
                                    <Button
                                        type="submit"
                                        disabled={generateTokenMutation.isPending}
                                        className="flex-1 btn-gradient border-0 text-white font-medium gap-2 cursor-pointer"
                                    >
                                        {generateTokenMutation.isPending ? (
                                            <>
                                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                                Generating...
                                            </>
                                        ) : (
                                            <>
                                                <KeyRound className="w-4 h-4" />
                                                Generate Token
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </motion.div>
                )}
            </motion.div>
        </div>
    );
}
