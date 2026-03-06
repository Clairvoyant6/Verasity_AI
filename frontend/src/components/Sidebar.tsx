'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ApiTokenManager } from './ApiTokenManager';
import { Newspaper, MessageSquareText, HistoryIcon, ShieldCheck, Sparkles, Settings, FileCheck2 } from 'lucide-react';
import Image from 'next/image';

const navItems = [
    { name: 'Rumours Feed', href: '/', icon: Newspaper, description: 'Live verified claims' },
    { name: 'Quick Check', href: '/check', icon: FileCheck2, description: 'Check a specific claim' },
    { name: 'AI Verifier', href: '/chat', icon: MessageSquareText, description: 'Chat-based checking' },
    { name: 'History', href: '/history', icon: HistoryIcon, description: 'Past scans & results' },
    { name: 'Settings', href: '/settings', icon: Settings, description: 'API Keys & Preferences' },
];

export function Sidebar() {
    const pathname = usePathname();

    return (
        <aside className="flex flex-col h-full w-72 glass-heavy border-r border-white/[0.06] relative overflow-hidden">
            {/* Ambient glow at top */}
            <div className="absolute -top-20 -left-10 w-60 h-60 rounded-full bg-[oklch(0.65_0.19_255_/_0.08)] blur-[80px] pointer-events-none" />
            <div className="absolute -bottom-20 -right-10 w-40 h-40 rounded-full bg-[oklch(0.70_0.19_160_/_0.06)] blur-[60px] pointer-events-none" />

            {/* Logo */}
            <div className="flex items-center gap-3 px-6 pt-8 pb-6 relative z-10">
                <div className="relative">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-blue-400 flex items-center justify-center shadow-[0_0_20px_oklch(0.65_0.19_255_/_0.3)]">
                        <Image src={"/logo.png"} alt="Logo" width={32} height={32} className='invert' />
                    </div>
                </div>
                <div className="flex flex-col">
                    <span className="text-lg font-bold tracking-tight bg-clip-text text-foreground ">
                        Verasity
                    </span>
                    <span className="text-[10px] text-muted-foreground font-medium tracking-widest uppercase">Fact Engine</span>
                </div>
            </div>

            {/* Divider */}
            <div className="mx-5 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

            {/* Nav */}
            <nav className="flex-1 px-4 py-5 space-y-1.5 relative z-10">
                <p className="px-3 mb-3 text-[10px] font-semibold text-muted-foreground uppercase tracking-[0.15em]">Navigation</p>
                {navItems.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                        <Link key={item.href} href={item.href}>
                            <div
                                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-150 ease-out group cursor-pointer hover:translate-x-1 active:scale-[0.98] ${isActive
                                    ? 'bg-gradient-to-r from-white/[0.08] to-white/[0.03] text-white shadow-[inset_0_0.5px_0_oklch(1_0_0_/_0.1)]'
                                    : 'text-muted-foreground hover:text-foreground hover:bg-white/[0.03]'
                                    }`}
                            >
                                <div className={`w-9 h-9 rounded-lg flex items-center justify-center transition-all ${isActive
                                    ? 'bg-gradient-to-br from-blue-500/20 to-violet-500/20 shadow-[0_0_12px_oklch(0.65_0.19_255_/_0.15)]'
                                    : 'bg-white/[0.04] group-hover:bg-white/[0.06]'
                                    }`}>
                                    <item.icon className={`h-4 w-4 ${isActive ? 'text-blue-400' : ''}`} />
                                </div>
                                <div className="flex flex-col">
                                    <span className="text-sm font-medium leading-none">{item.name}</span>
                                    <span className="text-[10px] text-muted-foreground mt-0.5">{item.description}</span>
                                </div>
                                {isActive && (
                                    <div
                                        className="ml-auto w-1.5 h-1.5 rounded-full bg-blue-400 shadow-[0_0_8px_oklch(0.65_0.19_255_/_0.6)]"
                                    />
                                )}
                            </div>
                        </Link>
                    );
                })}
            </nav>

            {/* Footer */}
            <div className="relative z-10 px-4 pb-6 space-y-3">
                <div className="mx-1 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                <p className="px-3 pt-2 text-[10px] font-semibold text-muted-foreground uppercase tracking-[0.15em]">Access</p>
                <ApiTokenManager />
                <div className="flex items-center gap-2 px-3 py-2 text-[11px] text-muted-foreground">
                    <Sparkles className="w-3 h-3" />
                    <span>Powered by Gemini AI</span>
                </div>
            </div>
        </aside>
    );
}
