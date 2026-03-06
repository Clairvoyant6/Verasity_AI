import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authenticateToken } from '@/lib/auth';

export async function GET(req: Request) {
    const auth = await authenticateToken(req);
    if (auth.error) {
        return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    try {
        const { searchParams } = new URL(req.url);
        const search = searchParams.get('search') || '';
        const verdictFilter = searchParams.get('verdict') || '';

        let history = await prisma.verificationCheck.findMany({
            where: {
                userId: auth.user!.id,
                ...(verdictFilter ? { verdict: verdictFilter } : {}),
            },
            orderBy: { createdAt: 'desc' },
            take: 50
        });

        // Client-side search filter for MVP (content field)
        if (search) {
            history = history.filter(h =>
                h.content.toLowerCase().includes(search.toLowerCase()) ||
                h.summary.toLowerCase().includes(search.toLowerCase())
            );
        }

        const parsedHistory = history.map(h => ({
            ...h,
            sources: JSON.parse(h.sourcesJson),
            toolsUsed: h.toolsUsed ? JSON.parse(h.toolsUsed) : [],
        }));

        parsedHistory.forEach(h => {
            delete (h as any).sourcesJson;
        });

        return NextResponse.json(parsedHistory);
    } catch (error) {
        console.error("Fetch history error:", error);
        return NextResponse.json({ error: "Failed to fetch history" }, { status: 500 });
    }
}

export async function DELETE(req: Request) {
    const auth = await authenticateToken(req);
    if (auth.error) {
        return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    try {
        const { checkId, deleteAll } = await req.json();

        if (deleteAll) {
            await prisma.verificationCheck.deleteMany({
                where: { userId: auth.user!.id }
            });
            return NextResponse.json({ message: 'All history cleared' });
        }

        if (!checkId) {
            return NextResponse.json({ error: 'checkId or deleteAll is required' }, { status: 400 });
        }

        const check = await prisma.verificationCheck.findFirst({
            where: { id: checkId, userId: auth.user!.id }
        });

        if (!check) {
            return NextResponse.json({ error: 'Check not found' }, { status: 404 });
        }

        await prisma.verificationCheck.delete({
            where: { id: checkId }
        });

        return NextResponse.json({ message: 'Check deleted' });
    } catch (error) {
        console.error("Delete history error:", error);
        return NextResponse.json({ error: "Failed to delete history" }, { status: 500 });
    }
}
