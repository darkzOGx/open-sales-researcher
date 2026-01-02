export class TechStackSource {
    private enabled: boolean;

    constructor(enabled: boolean = true) {
        this.enabled = enabled;
    }

    async detect(html: string): Promise<string[]> {
        if (!this.enabled || !html) return [];

        const stack = new Set<string>();
        const lowerHtml = html.toLowerCase();

        // Basic heuristics
        if (lowerHtml.includes('react')) stack.add('React');
        if (lowerHtml.includes('next.js') || lowerHtml.includes('__next')) stack.add('Next.js');
        if (lowerHtml.includes('vue')) stack.add('Vue.js');
        if (lowerHtml.includes('angular')) stack.add('Angular');
        if (lowerHtml.includes('shopify')) stack.add('Shopify');
        if (lowerHtml.includes('wordpress') || lowerHtml.includes('wp-content')) stack.add('WordPress');
        if (lowerHtml.includes('tailwind')) stack.add('Tailwind CSS');
        if (lowerHtml.includes('bootstrap')) stack.add('Bootstrap');
        if (lowerHtml.includes('jquery')) stack.add('jQuery');
        if (lowerHtml.includes('google analytics') || lowerHtml.includes('gtag')) stack.add('Google Analytics');
        if (lowerHtml.includes('segment')) stack.add('Segment');
        if (lowerHtml.includes('hubspot')) stack.add('HubSpot');

        return Array.from(stack);
    }
}
