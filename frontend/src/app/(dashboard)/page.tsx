'use client';

import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfidenceRing, VerdictBadge } from '@/components/Verdict';
import { StatsBar, StatItem } from '@/components/StatsBar';
import { motion } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import { AuthPlaceholder } from '@/components/AuthPlaceholder';
import { GlowingContainer } from '@/components/ui/glowing-container';
import {
    ExternalLink, ShieldAlert, TrendingUp, Clock,
    Filter, ShieldCheck, AlertTriangle, BarChart3, RefreshCw
} from 'lucide-react';
import { useEffect, useState, useMemo } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

type Rumour = {
    id: string;
    headline: string;
    summary: string;
    verdict: 'TRUE' | 'FALSE' | 'INCONCLUSIVE';
    confidence: number;
    createdAt: string;
    sources: { title: string; url: string; snippet?: string }[];
};

export default function RumoursFeed() {
    const [token, setToken] = useState<string | null>(null);
    const [verdictFilter, setVerdictFilter] = useState<string>('all');
    const [sortBy, setSortBy] = useState<string>('recent');

    useEffect(() => {
        setToken(localStorage.getItem('verasity_api_token'));
    }, []);

    const { data: rumours, isLoading, error, refetch } = useQuery<Rumour[]>({
        queryKey: ['rumours'],
        queryFn: async () => {
            const res = await fetch('/api/rumours', {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) throw new Error('Failed to fetch rumours');
            return res.json();
        },
        enabled: !!token,
        refetchInterval: 30000,
    });

    const [isRefreshing, setIsRefreshing] = useState(false);

    const handleRefresh = async () => {
        if (!token) return;
        setIsRefreshing(true);
        const toastId = toast.loading("Fetching fresh claims...");

        // Grab settings from localStorage
        const rssEnabled = localStorage.getItem('verasity_rss_enabled') === 'true';
        const webEnabled = localStorage.getItem('verasity_web_enabled') !== 'false'; // default true
        let customRssUrls: string[] = [];
        try {
            const storedRss = localStorage.getItem('verasity_rss_urls');
            if (storedRss) {
                customRssUrls = JSON.parse(storedRss);
            }
        } catch (e) { }

        try {
            const res = await fetch('/api/cron/ingest', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    channels: [
                        ...(rssEnabled ? ['rss'] : []),
                        ...(webEnabled ? ['web'] : [])
                    ],
                    rssUrls: customRssUrls
                })
            });
            const data = await res.json();
            toast.dismiss(toastId);
            if (data.success) {
                toast.success(data.message);
                refetch();
            } else {
                toast.error(data.error || "Failed to ingest claims");
            }
        } catch (e) {
            toast.dismiss(toastId);
            toast.error("An error occurred during refresh");
        } finally {
            setIsRefreshing(false);
        }
    };

    const filteredRumours = useMemo(() => {
        let filtered = rumours || [];
        if (verdictFilter !== 'all') {
            filtered = filtered.filter(r => r.verdict === verdictFilter);
        }
        if (sortBy === 'confidence') {
            filtered = [...filtered].sort((a, b) => b.confidence - a.confidence);
        }
        return filtered;
    }, [rumours, verdictFilter, sortBy]);

    const stats = useMemo(() => {
        if (!rumours) return { total: 0, trueCount: 0, falseCount: 0, inconclusiveCount: 0 };
        return {
            total: rumours.length,
            trueCount: rumours.filter(r => r.verdict === 'TRUE').length,
            falseCount: rumours.filter(r => r.verdict === 'FALSE').length,
            inconclusiveCount: rumours.filter(r => r.verdict === 'INCONCLUSIVE').length,
        };
    }, [rumours]);

    if (!token) {
        return <AuthPlaceholder />;
    }

    return (
        <div className="flex flex-col h-full space-y-6 max-w-5xl mx-auto">
            {/* Page Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 border border-white/[0.06] flex items-center justify-center shadow-[0_0_16px_oklch(0.65_0.19_230_/_0.12)]">
                        <TrendingUp className="w-5 h-5 text-cyan-400" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Trending Claims</h1>
                        <p className="text-xs text-muted-foreground">
                            Real-time claims from the web, verified by Verasity AI
                        </p>
                    </div>
                </div>
                <Button
                    onClick={handleRefresh}
                    disabled={isRefreshing}
                    variant="outline"
                    size="sm"
                    className="h-9 bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.08] hidden sm:flex items-center gap-2"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                    <span className="text-xs font-medium">{isRefreshing ? 'Fetching...' : 'Refresh Feed'}</span>
                </Button>
            </div>

            {/* Stats Row */}
            {!isLoading && rumours && rumours.length > 0 && (
                <StatsBar>
                    <StatItem label="Total" value={stats.total} icon={BarChart3} color="text-cyan-400" delay={0} />
                    <StatItem label="True" value={stats.trueCount} icon={ShieldCheck} color="text-emerald-400" delay={0.05} />
                    <StatItem label="False" value={stats.falseCount} icon={ShieldAlert} color="text-red-400" delay={0.1} />
                    <StatItem label="Inconclusive" value={stats.inconclusiveCount} icon={AlertTriangle} color="text-amber-400" delay={0.15} />
                </StatsBar>
            )}

            {/* Filters */}
            <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Filter className="w-3.5 h-3.5" />
                    <span className="font-medium">Filters</span>
                </div>
                <Select value={verdictFilter} onValueChange={setVerdictFilter}>
                    <SelectTrigger className="w-[140px] h-8 text-xs glass border-white/[0.08] bg-transparent">
                        <SelectValue placeholder="Verdict" />
                    </SelectTrigger>
                    <SelectContent className="glass-heavy border-white/[0.08]">
                        <SelectItem value="all">All Verdicts</SelectItem>
                        <SelectItem value="TRUE">True</SelectItem>
                        <SelectItem value="FALSE">False</SelectItem>
                        <SelectItem value="INCONCLUSIVE">Inconclusive</SelectItem>
                    </SelectContent>
                </Select>
                <Select value={sortBy} onValueChange={setSortBy}>
                    <SelectTrigger className="w-[140px] h-8 text-xs glass border-white/[0.08] bg-transparent">
                        <SelectValue placeholder="Sort by" />
                    </SelectTrigger>
                    <SelectContent className="glass-heavy border-white/[0.08]">
                        <SelectItem value="recent">Most Recent</SelectItem>
                        <SelectItem value="confidence">Confidence</SelectItem>
                    </SelectContent>
                </Select>
            </div>

            {isLoading ? (
                <div className="flex flex-col items-center justify-center py-24 gap-4">
                    <div className="relative">
                        <div className="w-12 h-12 rounded-full border-2 border-cyan-500/20 border-t-cyan-500 animate-spin" />
                    </div>
                    <p className="text-sm text-muted-foreground">Loading claims from the network...</p>
                </div>
            ) : error ? (
                <div className="p-5 rounded-xl glass border border-red-500/20 text-red-400 text-sm">
                    Unable to load rumours. Please verify your API token and try again.
                </div>
            ) : filteredRumours.length === 0 ? (
                <div className="p-6 rounded-xl glass border border-white/[0.06] text-center text-muted-foreground">
                    <p className="font-medium mb-1">No claims match your filters</p>
                    <p className="text-xs">Try adjusting your filters or trigger ingestion from the API.</p>
                </div>
            ) : (
                <div className="space-y-3 pb-20">
                    {filteredRumours.map((rumour, index) => {
                        const borderColor =
                            rumour.verdict === 'TRUE'
                                ? 'border-l-emerald-500/50'
                                : rumour.verdict === 'FALSE'
                                    ? 'border-l-red-500/50'
                                    : 'border-l-amber-500/50';

                        return (
                            <motion.div
                                key={rumour.id}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.4, delay: index * 0.05, ease: [0.25, 0.46, 0.45, 0.94] }}
                            >
                                <GlowingContainer>
                                    <Card
                                        className={`glass border-l-[3px] ${borderColor} hover:bg-white/2 transition-all duration-300 group rounded-[inherit]`}
                                    >
                                        <CardHeader className="pb-3">
                                            <div className="flex items-start gap-4">
                                                <div className="flex-1 space-y-2">
                                                    <CardTitle className="text-[15px] leading-snug group-hover:text-white transition-colors">
                                                        {rumour.headline}
                                                    </CardTitle>
                                                    <div className="flex items-center gap-3">
                                                        <VerdictBadge verdict={rumour.verdict} confidence={rumour.confidence} />
                                                        <span className="text-[10px] text-muted-foreground/60 flex items-center gap-1 font-mono">
                                                            <Clock className="w-3 h-3" />
                                                            {formatDistanceToNow(new Date(rumour.createdAt), { addSuffix: true })}
                                                        </span>
                                                    </div>
                                                </div>
                                                <ConfidenceRing confidence={rumour.confidence} verdict={rumour.verdict} />
                                            </div>
                                        </CardHeader>
                                        <CardContent className="pb-3">
                                            <p className="text-sm text-muted-foreground leading-relaxed">{rumour.summary}</p>
                                        </CardContent>
                                        <CardFooter className="pt-0 flex flex-col items-start gap-2">
                                            <span className="text-[9px] font-semibold text-muted-foreground/50 uppercase tracking-[0.2em]">
                                                Sources ({rumour.sources.length})
                                            </span>
                                            <div className="flex flex-wrap gap-1.5">
                                                {rumour.sources.slice(0, 3).map((source, i) => {
                                                    let hostname = 'link';
                                                    try {
                                                        hostname = new URL(source.url).hostname.replace('www.', '');
                                                    } catch { }
                                                    return (
                                                        <a
                                                            key={i}
                                                            href={source.url}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="flex items-center gap-1.5 text-[10px] bg-white/[0.03] hover:bg-white/[0.06] border border-white/5 hover:border-white/10 rounded-lg px-2.5 py-1.5 transition-all text-cyan-400/80 hover:text-cyan-300 max-w-[200px] group/link"
                                                        >
                                                            <ExternalLink className="w-3 h-3 flex-shrink-0 opacity-40 group-hover/link:opacity-100 transition-opacity" />
                                                            <span className="truncate">{source.title || hostname}</span>
                                                        </a>
                                                    );
                                                })}
                                            </div>
                                        </CardFooter>
                                    </Card>
                                </GlowingContainer>
                            </motion.div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
