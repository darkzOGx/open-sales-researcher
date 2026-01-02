export interface PricingTier {
    name: string;
    price: string;
    features: string[];
}

export interface Person {
    name: string;
    role: string;
    linkedin?: string;
    bio?: string;
}

export interface JobPosting {
    title: string;
    department: string;
    location: string;
    url: string;
}

export interface BlogPost {
    title: string;
    url: string;
    date: string;
    summary?: string;
}

export interface ScrapedData {
    url: string;
    domain: string;
    scrapedAt: Date;

    homepage: {
        title: string;
        description: string;
        heroText: string;
        valuePropositions: string[];
    };

    about: {
        companyDescription: string;
        mission: string;
        founded: string;
        headquarters: string;
        employeeCount: string;
    };

    pricing: {
        hasPricing: boolean;
        tiers: PricingTier[];
        model: 'freemium' | 'subscription' | 'usage' | 'enterprise' | 'unknown';
    };

    team: {
        leadership: Person[];
        teamSize: string;
    };

    careers: {
        openRoles: JobPosting[];
        hiringVelocity: 'aggressive' | 'moderate' | 'slow' | 'unknown';
        techRoles: string[];
    };

    blog: {
        recentPosts: BlogPost[];
        topics: string[];
    };
}

export interface NewsArticle {
    title: string;
    url: string;
    source: string;
    date: string;
    snippet: string;
}

export interface FundingRound {
    date: string;
    amount: string;
    stage: string;
    investors: string[];
}

export interface GitHubProfile {
    orgName: string;
    repoCount: number;
    topLanguages: string[];
    lastUpdate: string;
}

export interface SocialProfile {
    platform: 'instagram' | 'tiktok' | 'linkedin' | 'twitter' | 'facebook' | 'youtube' | 'other';
    url: string;
    username?: string;
    followers?: number;
    following?: number;
    posts?: number;
    engagement?: number;
    isVerified?: boolean;
    bio?: string;
}

export interface SocialMediaData {
    instagram?: {
        username: string;
        followerCount: number;
        followingCount: number;
        postsCount: number;
        isVerified: boolean;
        isBusinessAccount: boolean;
        biography: string;
        recentPosts: {
            caption?: string;
            likesCount: number;
            commentsCount: number;
            timestamp: string;
        }[];
    };
    tiktok?: {
        username: string;
        followerCount: number;
        followingCount: number;
        likesCount: number;
        videoCount: number;
        isVerified: boolean;
        bio: string;
        recentVideos: {
            description: string;
            playCount: number;
            likesCount: number;
            commentsCount: number;
            timestamp: string;
        }[];
    };
    linkedin?: {
        name: string;
        universalName: string;
        description: string;
        industry: string;
        companySize: string;
        headquarters?: string;
        founded?: string;
        specialties: string[];
        followerCount: number;
        employeeCount: number;
        recentPosts: {
            text: string;
            likesCount: number;
            commentsCount: number;
            timestamp: string;
        }[];
    };
    twitter?: {
        username: string;
        name: string;
        bio: string;
        followerCount: number;
        followingCount: number;
        tweetCount: number;
        isVerified: boolean;
        location?: string;
        website?: string;
        recentTweets: {
            text: string;
            likesCount: number;
            retweetCount: number;
            replyCount: number;
            timestamp: string;
        }[];
    };
}

export interface EnrichedData {
    news: NewsArticle[];
    funding: FundingRound[];
    github?: GitHubProfile;
    techStack: string[];
    socialProfiles: SocialProfile[];
    socialMedia?: SocialMediaData;
}

export interface Competitor {
    name: string;
    url?: string;
    positioning?: string;
    category?: string;
}

export interface BuyingSignal {
    signal: string;
    impact: 'positive' | 'negative';
    weight: 'high' | 'medium' | 'low';
}

export interface OutreachAngle {
    hook: string;
    painPoint: string;
    connection: string;
    proofPoint: string;
    cta: string;
}

export interface AnalyzedData {
    companyProfile: {
        summary: string;
        industry: string;
        stage: 'startup' | 'growth' | 'enterprise';
        businessModel: string;
        targetCustomer?: string;
        uniqueValue?: string;
    };

    competitors: {
        direct: Competitor[];
        indirect: Competitor[];
    };

    painPoints: {
        inferred: string[];
        evidenceBased: string[];
        confidence: 'high' | 'medium' | 'low';
    };

    techStack: {
        frontend: string[];
        backend: string[];
        infrastructure: string[];
        analytics: string[];
        confidence?: 'high' | 'medium' | 'low';
    };

    buyingSignals: {
        signals: BuyingSignal[];
        score: number; // 0-100
        timing: 'now' | 'soon' | 'later' | 'unknown';
        recommendation?: string;
    };

    outreachAngles: {
        personalized: OutreachAngle[];
        generic: OutreachAngle[];
    };
}
