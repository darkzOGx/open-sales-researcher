import { z } from 'zod';

export const ConfigSchema = z.object({
    // Target company
    targetUrl: z.string().url(),

    // LLM settings
    llm: z.object({
        provider: z.enum(['openai', 'anthropic', 'ollama', 'assistant']),
        model: z.string().default('gpt-4o-mini'),
        baseUrl: z.string().optional(),
        apiKey: z.string().optional(),
        temperature: z.number().min(0).max(2).default(0.3),
    }),

    // Scraping settings
    scraper: z.object({
        timeout: z.number().default(30000),
        maxPages: z.number().default(10),
        respectRobotsTxt: z.boolean().default(true),
        userAgent: z.string().optional(),
    }),

    // Enrichment sources
    enrichment: z.object({
        news: z.object({
            enabled: z.boolean().default(true),
            provider: z.enum(['tavily', 'serper', 'google']),
            maxResults: z.number().default(10),
            recencyDays: z.number().default(90),
        }),
        github: z.object({
            enabled: z.boolean().default(true),
        }),
        techStack: z.object({
            enabled: z.boolean().default(true),
        }),
        socialMedia: z.object({
            enabled: z.boolean().default(true),
            instagram: z.object({
                enabled: z.boolean().default(true),
                username: z.string().optional(),
            }).default({}),
            tiktok: z.object({
                enabled: z.boolean().default(true),
                username: z.string().optional(),
            }).default({}),
            linkedin: z.object({
                enabled: z.boolean().default(true),
                companyUsername: z.string().optional(),
            }).default({}),
            twitter: z.object({
                enabled: z.boolean().default(true),
                username: z.string().optional(),
            }).default({}),
        }).default({}),
    }),

    // Output settings
    output: z.object({
        formats: z.array(z.enum(['markdown', 'json', 'pdf', 'crm'])),
        directory: z.string().default('./output'),
        includeRawData: z.boolean().default(false),
    }),

    // Research focus areas
    focus: z.object({
        competitors: z.boolean().default(true),
        painPoints: z.boolean().default(true),
        techStack: z.boolean().default(true),
        buyingSignals: z.boolean().default(true),
        outreachAngles: z.boolean().default(true),
    }),
});

export type Config = z.infer<typeof ConfigSchema>;
