export function cleanText(text: string | undefined | null): string {
    if (!text) return '';
    return text
        .replace(/\s+/g, ' ')
        .trim();
}

export function extractLinks(html: string): string[] {
    // Basic link extraction regex or DOM parsing logic could go here
    // For puppeteer we usually do this in browser context, but helper might be useful
    return [];
}
