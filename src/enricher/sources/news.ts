import { NewsArticle } from '../../types/company.js';
import axios from 'axios';

export class NewsSource {
    private apiKey?: string;
    private enabled: boolean;

    constructor(enabled: boolean = true) {
        this.enabled = enabled;
        this.apiKey = process.env.TAVILY_API_KEY;
    }

    async search(companyName: string): Promise<NewsArticle[]> {
        if (!this.enabled || !this.apiKey) {
            console.warn('News enrichment disabled or TAVILY_API_KEY missing.');
            return [];
        }

        try {
            const response = await axios.post('https://api.tavily.com/search', {
                api_key: this.apiKey,
                query: `${companyName} company news`,
                search_depth: "basic",
                topic: "news",
                max_results: 5
            });

            return response.data.results.map((result: any) => ({
                title: result.title,
                url: result.url,
                source: new URL(result.url).hostname,
                date: result.published_date || new Date().toISOString(),
                snippet: result.content
            }));

        } catch (error) {
            console.error('Error fetching news:', error);
            return [];
        }
    }
}
