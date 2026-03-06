import { createGoogleGenerativeAI } from '@ai-sdk/google';

// Create a configured instance of Gemini model
export const google = createGoogleGenerativeAI({
    apiKey: process.env.GEMINI_API_KEY || '', // Need to add to .env
});

export const geminiModel = google('models/gemini-2.5-flash');

export type VerificationResult = {
    verdict: "TRUE" | "FALSE" | "INCONCLUSIVE";
    confidence: number;
    reasoning: string;
    summary: string;
    sources: { title: string; url: string; snippet?: string }[];
};
