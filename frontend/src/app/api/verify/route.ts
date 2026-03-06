import { NextResponse } from 'next/server';
import { authenticateToken } from '@/lib/auth';
import { verifyClaim } from '@/lib/verify';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
    // 1. Authenticate Request
    const auth = await authenticateToken(req);
    if (auth.error) {
        return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    try {
        // 2. Parse Request
        const body = await req.json();
        const { content, source_url, image } = body;

        if (!content && !image) {
            return NextResponse.json({ error: "content or image field is required" }, { status: 400 });
        }

        // 3. AI Orchestration
        const result = await verifyClaim(content || "Analyze the provided image", source_url, image);

        // 4. Save to Database Check History
        await prisma.verificationCheck.create({
            data: {
                content: content,
                sourceUrl: source_url,
                verdict: result.verdict,
                confidence: result.confidence,
                summary: result.summary,
                sourcesJson: JSON.stringify(result.sources),
                userId: auth.user!.id
            }
        });

        // 5. Return structured format
        return NextResponse.json(result);

    } catch (error: any) {
        console.error("Verification error:", error);
        return NextResponse.json({ error: error.message || "Failed to verify claim" }, { status: 500 });
    }
}
