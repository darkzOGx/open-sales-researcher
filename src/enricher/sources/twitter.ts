import axios from 'axios';

export interface TwitterProfile {
    id: string;
    username: string;
    name: string;
    bio: string;
    followerCount: number;
    followingCount: number;
    tweetCount: number;
    isVerified: boolean;
    isBlueVerified: boolean;
    location?: string;
    website?: string;
    createdAt: string;
    profileImageUrl?: string;
    bannerUrl?: string;
    recentTweets: Tweet[];
}

export interface Tweet {
    id: string;
    text: string;
    likesCount: number;
    retweetCount: number;
    replyCount: number;
    quoteCount: number;
    viewCount: number;
    timestamp: string;
    url: string;
    isRetweet: boolean;
    isReply: boolean;
}

export class TwitterSource {
    private apiKey?: string;
    private enabled: boolean;
    private baseUrl = 'https://twitter241.p.rapidapi.com';

    constructor(enabled: boolean = true) {
        this.enabled = enabled;
        this.apiKey = process.env.RAPIDAPI_KEY;
    }

    async getProfile(username: string): Promise<TwitterProfile | null> {
        if (!this.enabled || !this.apiKey) {
            if (this.enabled) console.warn('Twitter enrichment disabled or RAPIDAPI_KEY missing.');
            return null;
        }

        // Remove @ if present
        const cleanUsername = username.replace(/^@/, '');

        try {
            const response = await axios.get(`${this.baseUrl}/user`, {
                params: { username: cleanUsername },
                headers: {
                    'x-rapidapi-key': this.apiKey,
                    'x-rapidapi-host': 'twitter241.p.rapidapi.com'
                },
                timeout: 15000
            });

            const data = response.data?.result?.data?.user?.result;
            const legacy = data?.legacy;
            if (!legacy) return null;

            // Get recent tweets
            const tweets = await this.getRecentTweets(cleanUsername);

            return {
                id: data.rest_id || data.id,
                username: legacy.screen_name || cleanUsername,
                name: legacy.name || '',
                bio: legacy.description || '',
                followerCount: legacy.followers_count || 0,
                followingCount: legacy.friends_count || 0,
                tweetCount: legacy.statuses_count || 0,
                isVerified: legacy.verified || false,
                isBlueVerified: data.is_blue_verified || false,
                location: legacy.location,
                website: legacy.entities?.url?.urls?.[0]?.expanded_url || legacy.url,
                createdAt: legacy.created_at || '',
                profileImageUrl: legacy.profile_image_url_https?.replace('_normal', '_400x400'),
                bannerUrl: legacy.profile_banner_url,
                recentTweets: tweets
            };
        } catch (error: any) {
            if (error.response?.status === 404) {
                console.log(`Twitter profile not found: ${cleanUsername}`);
            } else {
                console.error('Error fetching Twitter profile:', error.message);
            }
            return null;
        }
    }

    async getRecentTweets(username: string, limit: number = 5): Promise<Tweet[]> {
        if (!this.apiKey) return [];

        const cleanUsername = username.replace(/^@/, '');

        try {
            const response = await axios.get(`${this.baseUrl}/user-tweets`, {
                params: {
                    username: cleanUsername,
                    count: limit
                },
                headers: {
                    'x-rapidapi-key': this.apiKey,
                    'x-rapidapi-host': 'twitter241.p.rapidapi.com'
                },
                timeout: 15000
            });

            const entries = response.data?.result?.timeline?.instructions?.[0]?.entries || [];
            const tweets: Tweet[] = [];

            for (const entry of entries) {
                if (tweets.length >= limit) break;

                const tweetResult = entry?.content?.itemContent?.tweet_results?.result;
                const legacy = tweetResult?.legacy;

                if (!legacy) continue;

                tweets.push({
                    id: legacy.id_str || tweetResult.rest_id,
                    text: legacy.full_text || legacy.text || '',
                    likesCount: legacy.favorite_count || 0,
                    retweetCount: legacy.retweet_count || 0,
                    replyCount: legacy.reply_count || 0,
                    quoteCount: legacy.quote_count || 0,
                    viewCount: tweetResult.views?.count ? parseInt(tweetResult.views.count) : 0,
                    timestamp: legacy.created_at || new Date().toISOString(),
                    url: `https://twitter.com/${cleanUsername}/status/${legacy.id_str || tweetResult.rest_id}`,
                    isRetweet: !!legacy.retweeted_status_result,
                    isReply: !!legacy.in_reply_to_status_id_str
                });
            }

            return tweets;
        } catch (error) {
            return [];
        }
    }

    async searchByCompanyName(companyName: string): Promise<string | null> {
        if (!this.enabled || !this.apiKey) return null;

        try {
            const response = await axios.get(`${this.baseUrl}/search`, {
                params: {
                    query: companyName,
                    type: 'People'
                },
                headers: {
                    'x-rapidapi-key': this.apiKey,
                    'x-rapidapi-host': 'twitter241.p.rapidapi.com'
                },
                timeout: 15000
            });

            const users = response.data?.result?.timeline?.instructions?.[0]?.entries || [];
            for (const entry of users) {
                const user = entry?.content?.itemContent?.user_results?.result?.legacy;
                if (user?.verified || user?.screen_name) {
                    return user.screen_name;
                }
            }
            return null;
        } catch (error) {
            return null;
        }
    }
}
