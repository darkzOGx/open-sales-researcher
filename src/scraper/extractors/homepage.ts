import { Page } from 'puppeteer';
import { ScrapedData } from '../../types/company.js';
import { cleanText } from '../utils/cleaners.js';

export async function extractHomepage(page: Page, url: string): Promise<ScrapedData['homepage']> {
    const title = await page.title();

    const description = await page.$eval('meta[name="description"]',
        (element) => element.getAttribute('content') || ''
    ).catch(() => '');

    const heroText = await page.$eval('h1',
        (el) => el.textContent || ''
    ).catch(async () => {
        // Fallback to first significant text
        return await page.$eval('body', el => el.innerText.substring(0, 100));
    });

    const valuePropositions = await page.$$eval('h2, h3, li', (elements) => {
        return elements
            .map(el => el.textContent || '')
            .map(text => text.trim())
            .filter(text => text.length > 20 && text.length < 100)
            .slice(0, 5);
    });

    return {
        title: cleanText(title),
        description: cleanText(description),
        heroText: cleanText(heroText),
        valuePropositions: valuePropositions.map(cleanText),
    };
}
