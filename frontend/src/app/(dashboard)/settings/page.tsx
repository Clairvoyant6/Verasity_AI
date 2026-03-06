'use client';

import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { StatsBar, StatItem } from '@/components/StatsBar';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import {
    Settings as SettingsIcon, KeyRound, ShieldCheck, AlertTriangle,
    Copy, Check, Trash2, Clock, BarChart3, Zap, Globe, Info
} from 'lucide-react';
import { AuthPlaceholder } from '@/components/AuthPlaceholder';
import { formatDistanceToNow } from 'date-fns';
import { Switch } from '@/components/ui/switch';

type TokenItem = {
    id: string;
    name: string;
    token: string;
    isRevoked: boolean;
    createdAt: string;
    lastUsed: string | null;
};

export default function SettingsPage() {
    const [token, setToken] = useState<string | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [rssEnabled, setRssEnabled] = useState(false);
    const [webEnabled, setWebEnabled] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);

    // RSS Feeds State
    const [rssUrls, setRssUrls] = useState<{ url: string, isDefault?: boolean }[]>([
        { url: 'http://feeds.bbci.co.uk/news/world/rss.xml', isDefault: true },
        { url: 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml', isDefault: true },
        { url: 'http://rss.cnn.com/rss/edition_world.rss', isDefault: true }
    ]);
    const [newRssUrl, setNewRssUrl] = useState('');

    const queryClient = useQueryClient();

    useEffect(() => {
        setToken(localStorage.getItem('verasity_api_token'));
        const savedRss = localStorage.getItem('verasity_rss_enabled');
        const savedWeb = localStorage.getItem('verasity_web_enabled');
        if (savedRss) setRssEnabled(savedRss === 'true');
        if (savedWeb) setWebEnabled(savedWeb === 'true');

        const savedRssUrls = localStorage.getItem('verasity_rss_urls');
        if (savedRssUrls) {
            try {
                const parsed = JSON.parse(savedRssUrls);
                // merge with defaults to ensure we always have defaults
                const defaultUrls = [
                    'http://feeds.bbci.co.uk/news/world/rss.xml',
                    'https://rss.nytimes.com/services/xml/rss/nyt/World.xml',
                    'http://rss.cnn.com/rss/edition_world.rss'
                ];
                const customUrls = parsed.filter((u: string) => !defaultUrls.includes(u)).map((u: string) => ({ url: u, isDefault: false }));
                setRssUrls([...defaultUrls.map(u => ({ url: u, isDefault: true })), ...customUrls]);
            } catch (e) { }
        }
    }, []);

    const toggleChannel = (channel: string, current: boolean) => {
        const newVal = !current;
        if (channel === 'rss') {
            setRssEnabled(newVal);
            localStorage.setItem('verasity_rss_enabled', String(newVal));
            toast.success(`RSS Feeds ${newVal ? 'enabled' : 'disabled'}`);
        } else if (channel === 'web') {
            setWebEnabled(newVal);
            localStorage.setItem('verasity_web_enabled', String(newVal));
            toast.success(`Web Search ${newVal ? 'enabled' : 'disabled'}`);
        }
    };

    const addRssUrl = () => {
        if (!newRssUrl.trim() || !newRssUrl.startsWith('http')) {
            toast.error("Please enter a valid HTTP/HTTPS RSS URL");
            return;
        }
        if (rssUrls.some(r => r.url === newRssUrl)) {
            toast.error("RSS Feed already added");
            return;
        }
        const updated = [...rssUrls, { url: newRssUrl, isDefault: false }];
        setRssUrls(updated);
        localStorage.setItem('verasity_rss_urls', JSON.stringify(updated.map(u => u.url)));
        setNewRssUrl('');
        toast.success("RSS Feed added");
    };

    const removeRssUrl = (urlToRemove: string) => {
        const updated = rssUrls.filter(r => r.url !== urlToRemove);
        setRssUrls(updated);
        localStorage.setItem('verasity_rss_urls', JSON.stringify(updated.map(u => u.url)));
        toast.success("RSS Feed removed");
    };

    const handleManualIngest = async () => {
        if (!token) return;
        setIsRefreshing(true);
        const toastId = toast.loading("Ingesting new claims... this might take 10-20 seconds.");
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
                    rssUrls: rssUrls.map(r => r.url)
                })
            });
            const data = await res.json();
            toast.dismiss(toastId);
            if (data.success) {
                toast.success(data.message);
                queryClient.invalidateQueries({ queryKey: ['rumours'] });
            } else {
                toast.error(data.error || "Failed to ingest claims");
            }
        } catch (e) {
            toast.dismiss(toastId);
            toast.error("An error occurred during ingestion");
        } finally {
            setIsRefreshing(false);
        }
    };

    const { data: tokens, isLoading } = useQuery<TokenItem[]>({
        queryKey: ['tokens'],
        queryFn: async () => {
            const res = await fetch('/api/auth/token', {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) throw new Error('Failed to fetch tokens');
            return res.json();
        },
        enabled: !!token,
    });

    const revokeMutation = useMutation({
        mutationFn: async (tokenId: string) => {
            const res = await fetch('/api/auth/token', {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ tokenId }),
            });
            if (!res.ok) throw new Error('Failed to revoke');
            return res.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['tokens'] });
            toast.success('Token revoked');
        },
        onError: () => toast.error('Failed to revoke token'),
    });

    const handleCopy = (tokenStr: string, id: string) => {
        navigator.clipboard.writeText(tokenStr);
        setCopiedId(id);
        toast.success('Token copied to clipboard');
        setTimeout(() => setCopiedId(null), 2000);
    };

    const activeTokens = tokens?.filter(t => !t.isRevoked) || [];
    const revokedTokens = tokens?.filter(t => t.isRevoked) || [];

    if (!token) {
        return <AuthPlaceholder />;
    }

    return (
        <div className="flex flex-col h-full space-y-6 max-w-4xl mx-auto pb-20">
            {/* Page Header */}
            <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-white/[0.06] flex items-center justify-center shadow-[0_0_16px_oklch(0.75_0.17_75_/_0.12)]">
                    <SettingsIcon className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
                    <p className="text-xs text-muted-foreground">
                        Manage API tokens, view usage, and configure sources
                    </p>
                </div>
            </div>

            {/* Stats Overview */}
            <StatsBar>
                <StatItem label="Active Tokens" value={activeTokens.length} icon={KeyRound} color="text-emerald-400" delay={0} />
                <StatItem label="Revoked" value={revokedTokens.length} icon={AlertTriangle} color="text-red-400" delay={0.05} />
                <StatItem label="Total" value={tokens?.length || 0} icon={BarChart3} color="text-amber-400" delay={0.1} />
            </StatsBar>

            {/* API Tokens Section */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-amber-400" />
                        API Tokens
                    </h2>
                </div>

                {isLoading ? (
                    <div className="space-y-2">
                        {[1, 2].map(i => (
                            <div key={i} className="h-20 glass rounded-xl shimmer" />
                        ))}
                    </div>
                ) : tokens?.length === 0 ? (
                    <Card className="glass border-white/[0.06]">
                        <CardContent className="p-6 text-center text-muted-foreground">
                            <p className="text-sm font-medium mb-1">No tokens found</p>
                            <p className="text-xs">Generate a token from the sidebar to get started.</p>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-2">
                        {tokens?.map((t, index) => (
                            <motion.div
                                key={t.id}
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.3, delay: index * 0.05 }}
                            >
                                <Card className={`glass border-white/[0.06] ${t.isRevoked ? 'opacity-50' : 'hover-glow'}`}>
                                    <CardContent className="p-4">
                                        <div className="flex items-center gap-4">
                                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${t.isRevoked ? 'bg-red-500/10' : 'bg-emerald-500/10'}`}>
                                                {t.isRevoked
                                                    ? <AlertTriangle className="w-4 h-4 text-red-400" />
                                                    : <ShieldCheck className="w-4 h-4 text-emerald-400" />
                                                }
                                            </div>
                                            <div className="flex-1 min-w-0 space-y-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm font-medium">{t.name}</span>
                                                    {t.isRevoked && (
                                                        <Badge variant="outline" className="text-[9px] border-red-500/20 text-red-400 px-1.5 py-0">Revoked</Badge>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-3 text-[10px] text-muted-foreground/50 font-mono">
                                                    <span>{'••••' + t.token.slice(-8)}</span>
                                                    <span className="flex items-center gap-1">
                                                        <Clock className="w-2.5 h-2.5" />
                                                        Created {formatDistanceToNow(new Date(t.createdAt), { addSuffix: true })}
                                                    </span>
                                                    {t.lastUsed && (
                                                        <span className="flex items-center gap-1">
                                                            <Zap className="w-2.5 h-2.5" />
                                                            Last used {formatDistanceToNow(new Date(t.lastUsed), { addSuffix: true })}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            {!t.isRevoked && (
                                                <div className="flex gap-1.5">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="w-8 h-8 text-muted-foreground/40 hover:text-cyan-400 hover:bg-cyan-500/10"
                                                        onClick={() => handleCopy(t.token, t.id)}
                                                    >
                                                        {copiedId === t.id
                                                            ? <Check className="w-3.5 h-3.5 text-emerald-400" />
                                                            : <Copy className="w-3.5 h-3.5" />
                                                        }
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="w-8 h-8 text-muted-foreground/40 hover:text-red-400 hover:bg-red-500/10"
                                                        onClick={() => revokeMutation.mutate(t.id)}
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </Button>
                                                </div>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>
                            </motion.div>
                        ))}
                    </div>
                )}
            </div>

            <Separator className="bg-white/[0.06]" />

            {/* Data Channels */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold flex items-center gap-2">
                        <Globe className="w-4 h-4 text-cyan-400" />
                        Data Channels
                    </h2>
                    <Button
                        onClick={handleManualIngest}
                        disabled={isRefreshing}
                        variant="outline"
                        size="sm"
                        className="text-[10px] h-7 bg-cyan-500/10 text-cyan-400 border-cyan-500/20 hover:bg-cyan-500/20 shadow-[0_0_10px_oklch(0.65_0.19_230_/_0.2)]"
                    >
                        {isRefreshing ? "Fetching..." : "Fetch Current Data"}
                    </Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <motion.div
                        className="glass rounded-xl px-4 py-3 border border-white/[0.04] flex items-center gap-3 justify-between"
                    >
                        <div className="flex items-center gap-3">
                            <div className={`w-2 h-2 rounded-full ${webEnabled ? 'bg-emerald-400 shadow-[0_0_6px_oklch(0.72_0.19_160_/_0.5)]' : 'bg-muted-foreground/30'}`} />
                            <div className="flex-1 min-w-0">
                                <span className="text-xs font-medium">Web Search (Google Search, DuckDuckGo)</span>
                                <span className="text-[10px] text-muted-foreground/40 block">Primary evidence collection</span>
                            </div>
                        </div>
                        <Switch checked={webEnabled} onCheckedChange={() => toggleChannel('web', webEnabled)} />
                    </motion.div>

                    <div className="glass rounded-xl px-4 py-3 border border-white/[0.04] flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className={`w-2 h-2 rounded-full ${rssEnabled ? 'bg-emerald-400 shadow-[0_0_6px_oklch(0.72_0.19_160_/_0.5)]' : 'bg-muted-foreground/30'}`} />
                                <div className="flex-1 min-w-0">
                                    <span className="text-xs font-medium">News APIs & RSS Feeds</span>
                                    <span className="text-[10px] text-muted-foreground/40 block">Customizable news sources</span>
                                </div>
                            </div>
                            <Switch checked={rssEnabled} onCheckedChange={() => toggleChannel('rss', rssEnabled)} />
                        </div>

                        {rssEnabled && (
                            <div className="pt-2 border-t border-white/[0.06] flex flex-col gap-2">
                                <div className="flex items-center gap-2">
                                    <input
                                        type="url"
                                        value={newRssUrl}
                                        onChange={e => setNewRssUrl(e.target.value)}
                                        placeholder="https://example.com/rss.xml"
                                        className="h-7 flex-1 rounded-md bg-white/[0.02] border border-white/[0.08] text-xs px-2 focus:outline-none focus:border-cyan-500/50"
                                    />
                                    <Button onClick={addRssUrl} variant="secondary" size="sm" className="h-7 text-[10px] px-2.5">Add</Button>
                                </div>
                                <div className="flex flex-col gap-1 max-h-32 overflow-y-auto pr-1">
                                    {rssUrls.map(feed => (
                                        <div key={feed.url} className="flex items-center justify-between bg-white/[0.01] hover:bg-white/[0.03] px-2 py-1.5 rounded border border-white/[0.03] group">
                                            <span className="text-[10px] font-mono text-muted-foreground truncate mr-2" title={feed.url}>{feed.url.replace(/^https?:\/\//, '')}</span>
                                            {!feed.isDefault && (
                                                <button onClick={() => removeRssUrl(feed.url)} className="text-muted-foreground/40 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity p-0.5">
                                                    <Trash2 className="w-3 h-3" />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <Separator className="bg-white/[0.06]" />

            {/* Privacy Notice */}
            <Card className="glass border-white/[0.06]">
                <CardContent className="p-4 flex items-start gap-3">
                    <Info className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
                    <div className="space-y-1">
                        <p className="text-xs font-medium">Privacy & Data Notice</p>
                        <p className="text-[11px] text-muted-foreground/50 leading-relaxed">
                            Verasity stores only minimal metadata (claim text, verdict, and source links) needed for your verification history.
                            No personal browsing data is tracked. You can delete your scan history at any time from the History page.
                            API tokens are securely hashed. Extension data is sent only when you explicitly click &quot;Check&quot;.
                        </p>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
