import { Config } from '../config/schema.js';
import { ScrapedData, EnrichedData, AnalyzedData } from '../types/company.js';
import { LLMProvider, OpenAIProvider } from './llm.js';
import { PROMPTS } from './prompts/templates.js';
import { z } from 'zod';

export class Analyzer {
    private llm: LLMProvider;
    private config: Config['focus'];

    constructor(llmConfig: Config['llm'], focusConfig: Config['focus']) {
        this.config = focusConfig;

        if (llmConfig.provider === 'assistant') {
            // Mock provider that never completes
            this.llm = {
                complete: async () => '',
                completeJson: async () => { throw new Error('ASSISTANT_MODE'); }
            };
        } else {
            // Only OpenAI supported for now in this MVP
            this.llm = new OpenAIProvider(llmConfig.apiKey, llmConfig.model);
        }
    }

    async analyze(data: { scraped: ScrapedData; enriched: EnrichedData }): Promise<AnalyzedData> {
        const { scraped, enriched } = data;

        // 1. Company Profile (Always run)
        const profilePrompt = PROMPTS.COMPANY_PROFILE
            .replace('{{scrapedData}}', JSON.stringify(scraped.homepage))
            .replace('{{enrichmentData}}', JSON.stringify(enriched));

        const profileSchema = z.object({
            summary: z.string(),
            industry: z.string(),
            stage: z.enum(['startup', 'growth', 'enterprise']),
            businessModel: z.string(),
            targetCustomer: z.string().optional(),
            uniqueValue: z.string().optional()
        });

        const profile = await this.llm.completeJson(profilePrompt, profileSchema).catch((err) => {
            if (err.message === 'ASSISTANT_MODE') return {
                summary: '[AI ACTION REQUIRED: Summarize company based on Raw Data below]',
                industry: '[AI ACTION REQUIRED: Identify Industry]',
                stage: 'startup' as const,
                businessModel: '[AI ACTION REQUIRED: Determine Business Model]'
            };
            return {
                summary: 'Analysis failed',
                industry: 'Unknown',
                stage: 'startup' as const,
                businessModel: 'Unknown'
            };
        });

        // 2. Pain Points
        let painPoints: {
            inferred: string[];
            evidenceBased: string[];
            confidence: 'high' | 'medium' | 'low';
            painPoints?: { pain: string; evidence: string; confidence: 'high' | 'medium' | 'low'; relevance: string; }[];
        } = { inferred: [], evidenceBased: [], confidence: 'low' };
        if (this.config.painPoints) {
            const painPrompt = PROMPTS.PAIN_POINTS
                .replace('{{companyData}}', JSON.stringify(scraped))
                .replace('{{news}}', JSON.stringify(enriched.news))
                .replace('{{careers}}', JSON.stringify(scraped.careers));

            const painSchema = z.object({
                painPoints: z.array(z.object({
                    pain: z.string(),
                    evidence: z.string(),
                    confidence: z.enum(['high', 'medium', 'low']),
                    relevance: z.string()
                })).optional(),
                evidenceBased: z.array(z.string()).default([]),
                inferred: z.array(z.string()).default([]),
                confidence: z.enum(['high', 'medium', 'low']).default('low')
            });

            // Explicitly cast the fallback to match the expected type logic
            const result = await this.llm.completeJson(painPrompt, painSchema).catch(() => ({
                painPoints: [] as { pain: string; evidence: string; confidence: 'high' | 'medium' | 'low'; relevance: string; }[],
                evidenceBased: [] as string[],
                inferred: [] as string[],
                confidence: 'low' as const
            }));
            painPoints = {
                inferred: result.inferred ?? [],
                evidenceBased: result.evidenceBased ?? [],
                confidence: result.confidence ?? 'low',
                painPoints: result.painPoints
            };
        }

        // Return aggregated data (Mocking separate chains for brevity in this step)
        return {
            companyProfile: profile,
            competitors: { direct: [], indirect: [] },
            painPoints: {
                inferred: painPoints.inferred || [],
                evidenceBased: painPoints.evidenceBased || [],
                confidence: painPoints.confidence || 'low'
            },
            techStack: {
                frontend: [],
                backend: [],
                infrastructure: enriched.techStack || [],
                analytics: []
            },
            buyingSignals: {
                signals: [],
                score: 0,
                timing: 'unknown'
            },
            outreachAngles: {
                personalized: [],
                generic: []
            }
        };
    }
}
