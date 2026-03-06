'use client';

import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { VerdictBadge, ConfidenceRing } from '@/components/Verdict';
import { formatDistanceToNow } from 'date-fns';
import { ShieldAlert, HistoryIcon, Clock } from 'lucide-react';
import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';

type HistoryItem = {
    id: string;
    content: string;
    verdict: 'TRUE' | 'FALSE' | 'INCONCLUSIVE';
    confidence: number;
    createdAt: string;
    summary: string;
};

export default function HistoryPage() {
    const [token, setToken] = useState<string | null>(null);

    useEffect(() => {
        setToken(localStorage.getItem('verasity_api_token'));
    }, []);

    const { data: history, isLoading, error } = useQuery<HistoryItem[]>({
        queryKey: ['history'],
        queryFn: async () => {
            const res = await fetch('/api/history', {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) throw new Error('Failed to fetch history');
            return res.json();
        },
        enabled: !!token,
    });

    if (!token) {
        return (
            <div className="flex flex-col items-center justify-center h-[70vh] text-center space-y-5">
                <div className="w-20 h-20 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center">
                    <ShieldAlert className="w-10 h-10 text-muted-foreground" />
                </div>
                <div>
                    <h2 className="text-2xl font-bold tracking-tight mb-2">API Token Required</h2>
                    <p className="text-muted-foreground max-w-sm">
                        Generate an API token from the sidebar to view your history.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full space-y-8 max-w-5xl mx-auto">
            {/* Page Header */}
            <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500/20 to-pink-500/20 border border-white/[0.06] flex items-center justify-center">
                    <HistoryIcon className="w-5 h-5 text-violet-400" />
                </div>
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Scan History</h1>
                    <p className="text-sm text-muted-foreground">
                        Your previously verified claims from chat, dashboard, and extension
                    </p>
                </div>
            </div>

            {isLoading ? (
                <div className="flex flex-col items-center justify-center py-24 gap-4">
                    <div className="w-12 h-12 rounded-full border-2 border-violet-500/20 border-t-violet-500 animate-spin" />
                    <p className="text-sm text-muted-foreground">Loading your scan history...</p>
                </div>
            ) : error ? (
                <div className="p-5 rounded-xl glass border border-red-500/20 text-red-400 text-sm">
                    Unable to load history. Please verify your API token and try again.
                </div>
            ) : history?.length === 0 ? (
                <div className="p-6 rounded-xl glass border border-white/[0.06] text-center text-muted-foreground">
                    <p className="font-medium mb-1">No scans yet</p>
                    <p className="text-xs">Try the AI Verifier chat or the Chrome Extension to create your first scan.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-20">
                    {history?.map((item, index) => {
                        const glowClass =
                            item.verdict === 'TRUE'
                                ? 'verdict-glow-true'
                                : item.verdict === 'FALSE'
                                    ? 'verdict-glow-false'
                                    : 'verdict-glow-inconclusive';

                        return (
                            <motion.div
                                key={item.id}
                                initial={{ opacity: 0, y: 16, scale: 0.98 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{ duration: 0.4, delay: index * 0.04, ease: [0.25, 0.46, 0.45, 0.94] }}
                            >
                                <Card className={`glass hover:bg-white/[0.02] transition-all duration-300 h-full flex flex-col ${glowClass}`}>
                                    <CardHeader className="pb-3">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="space-y-2 flex-1 min-w-0">
                                                <VerdictBadge verdict={item.verdict} confidence={item.confidence} />
                                                <CardTitle className="text-sm leading-snug line-clamp-2 text-foreground/90">
                                                    &ldquo;{item.content}&rdquo;
                                                </CardTitle>
                                            </div>
                                            <ConfidenceRing confidence={item.confidence} verdict={item.verdict} size={48} />
                                        </div>
                                    </CardHeader>
                                    <CardContent className="pt-0 flex-1 flex flex-col justify-between gap-3">
                                        <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                                            {item.summary}
                                        </p>
                                        <span className="text-[10px] text-muted-foreground/60 flex items-center gap-1 mt-auto">
                                            <Clock className="w-3 h-3" />
                                            {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                                        </span>
                                    </CardContent>
                                </Card>
                            </motion.div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
