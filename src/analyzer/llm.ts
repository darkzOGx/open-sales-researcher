import axios from 'axios';
import { z, ZodSchema } from 'zod';

export interface LLMProvider {
    complete(prompt: string): Promise<string>;
    completeJson<T>(prompt: string, schema: ZodSchema<T>): Promise<T>;
}

export class OpenAIProvider implements LLMProvider {
    private apiKey: string;
    private model: string;
    private baseUrl: string;

    constructor(apiKey?: string, model: string = 'gpt-4o-mini', baseUrl: string = 'https://api.openai.com/v1') {
        this.apiKey = apiKey || process.env.OPENAI_API_KEY || '';
        this.model = model;
        this.baseUrl = baseUrl;

        if (!this.apiKey) {
            console.warn('OPENAI_API_KEY is missing. LLM features will not work.');
        }
    }

    async complete(prompt: string): Promise<string> {
        if (!this.apiKey) return '';

        try {
            const response = await axios.post(
                `${this.baseUrl}/chat/completions`,
                {
                    model: this.model,
                    messages: [{ role: 'user', content: prompt }],
                    temperature: 0.3,
                },
                {
                    headers: {
                        'Authorization': `Bearer ${this.apiKey}`,
                        'Content-Type': 'application/json',
                    },
                }
            );

            return response.data.choices[0].message.content || '';
        } catch (error) {
            console.error('LLM completion error:', error);
            return '';
        }
    }

    async completeJson<T>(prompt: string, schema: ZodSchema<T>): Promise<T> {
        const jsonPrompt = `${prompt}\n\nIMPORTANT: Return ONLY valid JSON adhering to this schema. No markdown formatting.`;

        // For models that support response_format: { type: "json_object" }, we should use it.
        // Simplifying here to just raw prompting + validation.

        const content = await this.complete(jsonPrompt);

        try {
            // Clean up potential markdown code blocks
            const cleanJson = content.replace(/```json\n?|\n?```/g, '').trim();
            const parsed = JSON.parse(cleanJson);
            return schema.parse(parsed);
        } catch (error) {
            if (error instanceof z.ZodError) {
                console.error('Zod Validation Error:', error.errors);
            }
            console.error('Failed to parse or validate JSON from LLM:', content);
            throw new Error('LLM JSON parsing failed');
        }
    }
}
