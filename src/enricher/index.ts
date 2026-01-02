import { Config } from '../config/schema.js';
import { ScrapedData, EnrichedData } from '../types/company.js';
import { NewsSource } from './sources/news.js';
import { GitHubSource } from './sources/github.js';
import { TechStackSource } from './sources/tech-stack.js';
import { SocialMediaSource } from './sources/social-media.js';

export class Enricher {
    private config: Config['enrichment'];
    private newsSource: NewsSource;
    private githubSource: GitHubSource;
    private techStackSource: TechStackSource;
    private socialMediaSource: SocialMediaSource;

    constructor(config: Config['enrichment']) {
        this.config = config;
        this.newsSource = new NewsSource(config.news.enabled);
        this.githubSource = new GitHubSource(config.github.enabled);
        this.techStackSource = new TechStackSource(config.techStack.enabled);
        this.socialMediaSource = new SocialMediaSource(config.socialMedia || {
            enabled: false,
            instagram: { enabled: false },
            tiktok: { enabled: false },
            linkedin: { enabled: false },
            twitter: { enabled: false }
        });
    }

    async enrich(scrapedData: ScrapedData, rawHtml: string = ''): Promise<EnrichedData> {
        const companyName = scrapedData.homepage.title.split(/[-|]/)[0].trim() || scrapedData.domain;

        const [news, github, techStack, socialData] = await Promise.all([
            this.newsSource.search(companyName),
            this.githubSource.analyze(companyName, scrapedData.url),
            this.techStackSource.detect(rawHtml),
            this.socialMediaSource.enrich(companyName, scrapedData.domain)
        ]);

        return {
            news,
            funding: [], // Placeholder for Crunchbase/PitchBook
            github,
            techStack,
            socialProfiles: socialData.socialProfiles,
            socialMedia: socialData.socialMedia
        };
    }
}
