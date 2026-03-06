import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyClaim } from '@/lib/verify';
import { performWebSearch } from '@/lib/tools';

export const maxDuration = 60;

// Helper to extract basic info from RSS XML string
function parseSimpleRSS(xml: string, limit = 2) {
    const items: { title: string, link: string, description: string }[] = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    const titleRegex = /<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>|<title>([\s\S]*?)<\/title>/;
    const linkRegex = /<link>([\s\S]*?)<\/link>/;
    const descRegex = /<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>|<description>([\s\S]*?)<\/description>/;

    let match;
    let count = 0;
    while ((match = itemRegex.exec(xml)) !== null && count < limit) {
        const itemXml = match[1];
        const titleMatch = titleRegex.exec(itemXml);
        const linkMatch = linkRegex.exec(itemXml);
        const descMatch = descRegex.exec(itemXml);

        const title = titleMatch ? (titleMatch[1] || titleMatch[2]) : 'No Title';
        const link = linkMatch ? linkMatch[1] : '';
        const description = descMatch ? (descMatch[1] || descMatch[2]) : '';

        if (title && link) {
            items.push({ title, link, description });
            count++;
        }
    }
    return items;
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { channels, rssUrls } = body;
        const useWeb = channels?.includes('web') ?? true;
        const useRSS = channels?.includes('rss') ?? false;

        const defaultRss = [
            'http://feeds.bbci.co.uk/news/world/rss.xml',
            'https://rss.nytimes.com/services/xml/rss/nyt/World.xml',
            'http://rss.cnn.com/rss/edition_world.rss'
        ];

        const feedsToFetch = (rssUrls && Array.isArray(rssUrls) && rssUrls.length > 0) ? rssUrls : defaultRss;

        let itemsToVerify: { title: string, description: string, url: string }[] = [];

        if (useWeb) {
            const trendingSearches = await performWebSearch("latest viral claims fact check today");
            itemsToVerify.push(...trendingSearches.slice(0, 2).map(s => ({
                title: s.title,
                description: s.description || '',
                url: s.url
            })));
        }

        if (useRSS) {
            // Fetch news from configured RSS feeds (limit up to 3 feeds)
            for (const feedUrl of feedsToFetch.slice(0, 3)) {
                try {
                    const rssRes = await fetch(feedUrl);
                    const xmlText = await rssRes.text();
                    // Just take 1 item per feed to stay within rate limits for MVP
                    const parsedItems = parseSimpleRSS(xmlText, 1);
                    itemsToVerify.push(...parsedItems.map(p => ({
                        title: p.title,
                        description: p.description,
                        url: p.link
                    })));
                } catch (e) {
                    console.error("RSS fetch error for url: " + feedUrl, e);
                }
            }
        }

        let ingestedCount = 0;

        // Process sequentially
        for (const item of itemsToVerify) {
            const existing = await prisma.verificationCheck.findFirst({
                where: { sourceUrl: item.url }
            });

            if (!existing) {
                const result = await verifyClaim(item.title + " " + item.description, item.url);

                await prisma.rumour.create({
                    data: {
                        id: crypto.randomUUID(), // SQLite might need explicit UUID generation or default uuid()
                        headline: item.title,
                        summary: result.summary,
                        verdict: result.verdict,
                        confidence: result.confidence,
                        sourcesJson: JSON.stringify(result.sources)
                    }
                });

                ingestedCount++;
            }
        }

        return NextResponse.json({
            success: true,
            ingested: ingestedCount,
            message: `Ingested ${ingestedCount} new rumours`
        });

    } catch (error: any) {
        console.error("Cron ingest error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

