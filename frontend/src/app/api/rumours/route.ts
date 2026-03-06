import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authenticateToken } from '@/lib/auth';

export async function GET(req: Request) {
    // 1. Authenticate Request
    const auth = await authenticateToken(req);
    if (auth.error) {
        return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    try {
        const { searchParams } = new URL(req.url);
        const limit = parseInt(searchParams.get('limit') || '20');

        // Fetch latest rumours
        const rumours = await prisma.rumour.findMany({
            orderBy: { createdAt: 'desc' },
            take: limit > 50 ? 50 : limit // cap at 50
        });

        // Parse sourcesJson
        const parsedRumours = rumours.map(r => ({
            ...r,
            sources: JSON.parse(r.sourcesJson)
        }));

        // Remove the raw json string from response
        parsedRumours.forEach(r => { delete (r as any).sourcesJson });

        return NextResponse.json(parsedRumours);

    } catch (error) {
        console.error("Fetch rumours error:", error);
        return NextResponse.json({ error: "Failed to fetch rumours" }, { status: 500 });
    }
}
