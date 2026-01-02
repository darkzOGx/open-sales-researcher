import puppeteer, { Browser, Page } from 'puppeteer';

export class BrowserManager {
    private browser: Browser | null = null;

    async init(): Promise<Browser> {
        if (this.browser) return this.browser;

        this.browser = await puppeteer.launch({
            headless: "new", // "new" is deprecated, usually just true or "shell"
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
            ],
        });
        return this.browser;
    }

    async getPage(): Promise<Page> {
        if (!this.browser) await this.init();
        const page = await this.browser!.newPage();

        // Set realistic viewport and user agent
        await page.setViewport({ width: 1920, height: 1080 });
        await page.setUserAgent(
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        );

        // Block unnecessary resources for speed
        await page.setRequestInterception(true);
        page.on('request', (req) => {
            const blocked = ['image', 'stylesheet', 'font', 'media'];
            if (blocked.includes(req.resourceType())) {
                req.abort();
            } else {
                req.continue();
            }
        });

        return page;
    }

    async close(): Promise<void> {
        if (this.browser) {
            await this.browser.close();
            this.browser = null;
        }
    }
}
