import { BrowserManager } from './browser.js';
import { extractHomepage } from './extractors/homepage.js';
import { ScrapedData } from '../types/company.js';
import { Config } from '../config/schema.js';

export class Scraper {
    private browserManager: BrowserManager;
    private config: Config['scraper'];

    constructor(config: Config['scraper']) {
        this.browserManager = new BrowserManager();
        this.config = config;
    }

    async scrape(url: string): Promise<{ data: ScrapedData, rawHtml: string }> {
        const page = await this.browserManager.getPage();
        let rawHtml = '';

        try {
            await page.goto(url, { waitUntil: 'networkidle2', timeout: this.config.timeout });
            rawHtml = await page.content();

            const homepageData = await extractHomepage(page, url);

            // Placeholder for other pages
            // In a full implementation, we would navigate to About, Pricing, etc.

            const domain = new URL(url).hostname;

            return {
                data: {
                    url,
                    domain,
                    scrapedAt: new Date(),
                    homepage: homepageData,
                    about: {
                        companyDescription: '',
                        mission: '',
                        founded: '',
                        headquarters: '',
                        employeeCount: ''
                    },
                    pricing: { hasPricing: false, tiers: [], model: 'unknown' },
                    team: { leadership: [], teamSize: '' },
                    careers: { openRoles: [], hiringVelocity: 'unknown', techRoles: [] },
                    blog: { recentPosts: [], topics: [] }
                },
                rawHtml
            };
        } finally {
            await this.browserManager.close();
        }
    }
}
