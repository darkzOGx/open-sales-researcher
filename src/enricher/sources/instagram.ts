import axios from 'axios';

export interface InstagramProfile {
    username: string;
    fullName: string;
    biography: string;
    followerCount: number;
    followingCount: number;
    postsCount: number;
    isVerified: boolean;
    isBusinessAccount: boolean;
    profilePicUrl?: string;
    externalUrl?: string;
    recentPosts: InstagramPost[];
}

export interface InstagramPost {
    id: string;
    caption?: string;
    likesCount: number;
    commentsCount: number;
    timestamp: string;
    type: 'image' | 'video' | 'carousel';
    url: string;
}

export class InstagramSource {
    private apiKey?: string;
    private enabled: boolean;
    private baseUrl = 'https://instagram-scraper-stable-api.p.rapidapi.com';

    constructor(enabled: boolean = true) {
        this.enabled = enabled;
        this.apiKey = process.env.RAPIDAPI_KEY;
    }

    async getProfile(username: string): Promise<InstagramProfile | null> {
        if (!this.enabled || !this.apiKey) {
            if (this.enabled) console.warn('Instagram enrichment disabled or RAPIDAPI_KEY missing.');
            return null;
        }

        try {
            const response = await axios.get(`${this.baseUrl}/v1/info`, {
                params: { username_or_id_or_url: username },
                headers: {
                    'x-rapidapi-key': this.apiKey,
                    'x-rapidapi-host': 'instagram-scraper-stable-api.p.rapidapi.com'
                },
                timeout: 15000
            });

            const data = response.data?.data;
            if (!data) return null;

            // Get recent posts
            const posts = await this.getRecentPosts(username);

            return {
                username: data.username || username,
                fullName: data.full_name || '',
                biography: data.biography || '',
                followerCount: data.follower_count || 0,
                followingCount: data.following_count || 0,
                postsCount: data.media_count || 0,
                isVerified: data.is_verified || false,
                isBusinessAccount: data.is_business_account || false,
                profilePicUrl: data.profile_pic_url_hd || data.profile_pic_url,
                externalUrl: data.external_url,
                recentPosts: posts
            };
        } catch (error: any) {
            if (error.response?.status === 404) {
                console.log(`Instagram profile not found: ${username}`);
            } else {
                console.error('Error fetching Instagram profile:', error.message);
            }
            return null;
        }
    }

    async getRecentPosts(username: string, limit: number = 5): Promise<InstagramPost[]> {
        if (!this.apiKey) return [];

        try {
            const response = await axios.get(`${this.baseUrl}/v1/posts`, {
                params: {
                    username_or_id_or_url: username,
                    count: limit
                },
                headers: {
                    'x-rapidapi-key': this.apiKey,
                    'x-rapidapi-host': 'instagram-scraper-stable-api.p.rapidapi.com'
                },
                timeout: 15000
            });

            const items = response.data?.data?.items || [];
            return items.slice(0, limit).map((post: any) => ({
                id: post.id || post.pk,
                caption: post.caption?.text || '',
                likesCount: post.like_count || 0,
                commentsCount: post.comment_count || 0,
                timestamp: post.taken_at ? new Date(post.taken_at * 1000).toISOString() : new Date().toISOString(),
                type: post.media_type === 2 ? 'video' : post.media_type === 8 ? 'carousel' : 'image',
                url: `https://instagram.com/p/${post.code}/`
            }));
        } catch (error) {
            return [];
        }
    }

    async searchByCompanyName(companyName: string): Promise<string | null> {
        if (!this.enabled || !this.apiKey) return null;

        try {
            const response = await axios.get(`${this.baseUrl}/v1/search_users`, {
                params: { search_query: companyName },
                headers: {
                    'x-rapidapi-key': this.apiKey,
                    'x-rapidapi-host': 'instagram-scraper-stable-api.p.rapidapi.com'
                },
                timeout: 15000
            });

            const users = response.data?.data?.items || [];
            // Return the first business account or verified account
            const businessAccount = users.find((u: any) => u.is_business || u.is_verified);
            return businessAccount?.username || users[0]?.username || null;
        } catch (error) {
            return null;
        }
    }
}
