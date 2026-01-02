import axios from 'axios';

export interface TikTokProfile {
    username: string;
    nickname: string;
    bio: string;
    followerCount: number;
    followingCount: number;
    likesCount: number;
    videoCount: number;
    isVerified: boolean;
    profilePicUrl?: string;
    recentVideos: TikTokVideo[];
}

export interface TikTokVideo {
    id: string;
    title: string;
    description: string;
    playCount: number;
    likesCount: number;
    commentsCount: number;
    sharesCount: number;
    duration: number;
    timestamp: string;
    url: string;
}

export class TikTokSource {
    private apiKey?: string;
    private enabled: boolean;
    private baseUrl = 'https://tiktok-scraper7.p.rapidapi.com';

    constructor(enabled: boolean = true) {
        this.enabled = enabled;
        this.apiKey = process.env.RAPIDAPI_KEY;
    }

    async getProfile(username: string): Promise<TikTokProfile | null> {
        if (!this.enabled || !this.apiKey) {
            if (this.enabled) console.warn('TikTok enrichment disabled or RAPIDAPI_KEY missing.');
            return null;
        }

        // Remove @ if present
        const cleanUsername = username.replace(/^@/, '');

        try {
            const response = await axios.get(`${this.baseUrl}/user/info`, {
                params: { unique_id: cleanUsername },
                headers: {
                    'x-rapidapi-key': this.apiKey,
                    'x-rapidapi-host': 'tiktok-scraper7.p.rapidapi.com'
                },
                timeout: 15000
            });

            const data = response.data?.data?.user;
            const stats = response.data?.data?.stats;
            if (!data) return null;

            // Get recent videos
            const videos = await this.getRecentVideos(cleanUsername);

            return {
                username: data.uniqueId || cleanUsername,
                nickname: data.nickname || '',
                bio: data.signature || '',
                followerCount: stats?.followerCount || 0,
                followingCount: stats?.followingCount || 0,
                likesCount: stats?.heartCount || stats?.heart || 0,
                videoCount: stats?.videoCount || 0,
                isVerified: data.verified || false,
                profilePicUrl: data.avatarLarger || data.avatarMedium,
                recentVideos: videos
            };
        } catch (error: any) {
            if (error.response?.status === 404) {
                console.log(`TikTok profile not found: ${cleanUsername}`);
            } else {
                console.error('Error fetching TikTok profile:', error.message);
            }
            return null;
        }
    }

    async getRecentVideos(username: string, limit: number = 5): Promise<TikTokVideo[]> {
        if (!this.apiKey) return [];

        const cleanUsername = username.replace(/^@/, '');

        try {
            const response = await axios.get(`${this.baseUrl}/user/posts`, {
                params: {
                    unique_id: cleanUsername,
                    count: limit
                },
                headers: {
                    'x-rapidapi-key': this.apiKey,
                    'x-rapidapi-host': 'tiktok-scraper7.p.rapidapi.com'
                },
                timeout: 15000
            });

            const videos = response.data?.data?.videos || [];
            return videos.slice(0, limit).map((video: any) => ({
                id: video.id || video.video_id,
                title: video.title || '',
                description: video.desc || video.description || '',
                playCount: video.play_count || video.playCount || 0,
                likesCount: video.digg_count || video.diggCount || 0,
                commentsCount: video.comment_count || video.commentCount || 0,
                sharesCount: video.share_count || video.shareCount || 0,
                duration: video.duration || 0,
                timestamp: video.create_time ? new Date(video.create_time * 1000).toISOString() : new Date().toISOString(),
                url: `https://tiktok.com/@${cleanUsername}/video/${video.id || video.video_id}`
            }));
        } catch (error) {
            return [];
        }
    }

    async searchByCompanyName(companyName: string): Promise<string | null> {
        if (!this.enabled || !this.apiKey) return null;

        try {
            const response = await axios.get(`${this.baseUrl}/user/search`, {
                params: { keywords: companyName },
                headers: {
                    'x-rapidapi-key': this.apiKey,
                    'x-rapidapi-host': 'tiktok-scraper7.p.rapidapi.com'
                },
                timeout: 15000
            });

            const users = response.data?.data?.user_list || [];
            // Return the first verified account or first result
            const verifiedAccount = users.find((u: any) => u.verified);
            return verifiedAccount?.unique_id || users[0]?.unique_id || null;
        } catch (error) {
            return null;
        }
    }
}
