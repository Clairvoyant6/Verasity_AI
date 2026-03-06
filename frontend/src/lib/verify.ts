import { generateObject } from 'ai';
import { z } from 'zod';
import { geminiModel, google, type VerificationResult } from './gemini';
import { performWebSearch } from './tools';

export async function verifyClaim(content: string, sourceUrl?: string, image?: { base64: string, mimeType: string } | string): Promise<VerificationResult> {

    // We are switching to Gemini 2.5 Flash
    const groundedModel = google('models/gemini-2.5-flash');

    // 1. Generate optimal search queries
    let queries: string[] = [];
    try {
        const queryGenResult = await generateObject({
            model: geminiModel,
            schema: z.object({
                queries: z.array(z.string()).min(1).max(2).describe("1 or 2 highly specific web search queries to verify this claim")
            }),
            prompt: `You are an expert fact-checker. Analyze the following claim:\n"${content}"\n${sourceUrl ? `Source URL context: ${sourceUrl}` : ''}\nGenerate 1 or 2 specific search queries to find evidence validating or refuting this claim. Keep them concise.`
        });
        queries = queryGenResult.object.queries;
    } catch (e) {
        queries = [content.length > 80 ? content.substring(0, 80) : content];
    }

    // 2. Gather Evidence Concurrently
    let searchResults: { title: string, url: string, description: string }[] = [];
    const uniqueUrls = new Set<string>();

    const searchPromises = queries.map(async (q, index) => {
        // Stagger the requests slightly to be safe with rate limits
        if (index > 0) await new Promise(r => setTimeout(r, index * 300));
        return performWebSearch(q);
    });

    const resultsArray = await Promise.all(searchPromises);

    for (const results of resultsArray) {
        for (const r of results) {
            if (!uniqueUrls.has(r.url)) {
                uniqueUrls.add(r.url);
                searchResults.push(r);
            }
        }
    }

    searchResults = searchResults.slice(0, 6); // Top 6 results to feed to LLM
    const evidenceContext = searchResults.map(r => `Source: ${r.title}\nURL: ${r.url}\nSnippet: ${r.description}`).join('\n\n');

    const messages: any[] = [
        {
            role: 'user',
            content: [
                {
                    type: 'text',
                    text: `
      You are Verasity, an elite, highly rigorous automated fact-checking AI and truth-seeking engine.
      Your objective is to meticulously analyze the following claim by exclusively using your built-in Google Search Grounding to find live, up-to-date evidence.
      
      CLAIM TO VERIFY:
      "${content}"
      ${sourceUrl ? `\nSOURCE URL CONTEXT:\n${sourceUrl}` : ''}

      RETRIEVED DDG EVIDENCE (Cross-reference with your Google Search Grounding capabilities):
      ${evidenceContext || "No DDG evidence found."}

      INSTRUCTIONS:
      1. Critically evaluate the reliability and relevance of the evidence you find via Search and the provided DDG evidence.
      2. Analyze the evidence step-by-step in your 'reasoning' block first. Consider the credibility of the sources and the consensus.
      3. If the evidence supports the core of the claim, output TRUE.
      4. If the evidence debunks or contradicts the core of the claim, output FALSE.
      5. Avoid outputting INCONCLUSIVE unless the evidence is completely nonexistent, fundamentally contradictory, or the claim is purely subjective. Make a definitive judgement if reasonable evidence points a specific way!
      6. Calculate a precise confidence score (0.0 to 1.0) reflecting the quality, volume, and consensus of the evidence. If evidence is missing, ensure confidence is appropriately low.
      7. Provide a razor-sharp, engaging, and clear 1-2 sentence summary explaining exactly *why* this verdict was reached. Maintain an authoritative but accessible tone.
    `
                }
            ]
        }
    ];

    if (image) {
        let imageUrl: URL | string;
        if (typeof image === 'string') {
            imageUrl = image.startsWith('http') ? new URL(image) : new URL(`https://www.reddit.com${image}`);
        } else {
            imageUrl = new URL(`data:${image.mimeType};base64,${image.base64}`);
        }

        messages[0].content.push({
            type: 'image',
            image: imageUrl
        });
    }

    const result = await generateObject({
        model: groundedModel,
        schema: z.object({
            reasoning: z.string().describe("Step-by-step analytical reasoning outlining your thought process based on the evidence."),
            verdict: z.enum(["TRUE", "FALSE", "INCONCLUSIVE"]),
            confidence: z.number().min(0).max(1).describe("Confidence score between 0.0 and 1.0"),
            summary: z.string().describe("A concise, 1-2 sentence human-readable explanation of the verdict based on the evidence."),
            // Since we can't easily extract exact URLs from search grounding in the raw AI SDK (yet), 
            // we'll ask the model to provide the names of the sources it used, and construct a simplified list.
            sourcesUsed: z.array(z.object({
                title: z.string().describe("Name of the publication or website"),
                url: z.string().describe("URL of the source, if available, otherwise a generated search link for the publisher.")
            })).describe("List of publications or sources used to verify this claim.")
        }),
        messages: messages as any,
    });

    return {
        verdict: result.object.verdict,
        confidence: result.object.confidence,
        reasoning: result.object.reasoning,
        summary: result.object.summary,
        sources: result.object.sourcesUsed
    };
}
