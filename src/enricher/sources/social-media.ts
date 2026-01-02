import { SocialMediaData, SocialProfile } from '../../types/company.js';
import { InstagramSource, InstagramProfile } from './instagram.js';
import { TikTokSource, TikTokProfile } from './tiktok.js';
import { LinkedInSource, LinkedInCompany } from './linkedin.js';
import { TwitterSource, TwitterProfile } from './twitter.js';

export interface SocialMediaConfig {
    enabled: boolean;
    instagram: { enabled: boolean; username?: string };
    tiktok: { enabled: boolean; username?: string };
    linkedin: { enabled: boolean; companyUsername?: string };
    twitter: { enabled: boolean; username?: string };
}

export class SocialMediaSource {
    private config: SocialMediaConfig;
    private instagramSource: InstagramSource;
    private tiktokSource: TikTokSource;
    private linkedinSource: LinkedInSource;
    private twitterSource: TwitterSource;

    constructor(config: SocialMediaConfig) {
        this.config = config;
        this.instagramSource = new InstagramSource(config.enabled && config.instagram.enabled);
        this.tiktokSource = new TikTokSource(config.enabled && config.tiktok.enabled);
        this.linkedinSource = new LinkedInSource(config.enabled && config.linkedin.enabled);
        this.twitterSource = new TwitterSource(config.enabled && config.twitter.enabled);
    }

    async enrich(companyName: string, domain: string): Promise<{
        socialMedia: SocialMediaData;
        socialProfiles: SocialProfile[];
    }> {
        if (!this.config.enabled) {
            return { socialMedia: {}, socialProfiles: [] };
        }

        // Extract potential usernames from domain
        const domainName = domain.replace(/\.(com|io|co|net|org|ai)$/i, '').replace(/[^a-zA-Z0-9]/g, '');
        const companySlug = companyName.toLowerCase().replace(/[^a-zA-Z0-9]/g, '');

        // Run all enrichments in parallel
        const [instagram, tiktok, linkedin, twitter] = await Promise.all([
            this.enrichInstagram(companyName, domainName, companySlug),
            this.enrichTikTok(companyName, domainName, companySlug),
            this.enrichLinkedIn(companyName, domainName, companySlug),
            this.enrichTwitter(companyName, domainName, companySlug)
        ]);

        const socialMedia: SocialMediaData = {};
        const socialProfiles: SocialProfile[] = [];

        if (instagram) {
            socialMedia.instagram = {
                username: instagram.username,
                followerCount: instagram.followerCount,
                followingCount: instagram.followingCount,
                postsCount: instagram.postsCount,
                isVerified: instagram.isVerified,
                isBusinessAccount: instagram.isBusinessAccount,
                biography: instagram.biography,
                recentPosts: instagram.recentPosts.map(p => ({
                    caption: p.caption,
                    likesCount: p.likesCount,
                    commentsCount: p.commentsCount,
                    timestamp: p.timestamp
                }))
            };
            socialProfiles.push({
                platform: 'instagram',
                url: `https://instagram.com/${instagram.username}`,
                username: instagram.username,
                followers: instagram.followerCount,
                following: instagram.followingCount,
                posts: instagram.postsCount,
                isVerified: instagram.isVerified,
                bio: instagram.biography
            });
        }

        if (tiktok) {
            socialMedia.tiktok = {
                username: tiktok.username,
                followerCount: tiktok.followerCount,
                followingCount: tiktok.followingCount,
                likesCount: tiktok.likesCount,
                videoCount: tiktok.videoCount,
                isVerified: tiktok.isVerified,
                bio: tiktok.bio,
                recentVideos: tiktok.recentVideos.map(v => ({
                    description: v.description,
                    playCount: v.playCount,
                    likesCount: v.likesCount,
                    commentsCount: v.commentsCount,
                    timestamp: v.timestamp
                }))
            };
            socialProfiles.push({
                platform: 'tiktok',
                url: `https://tiktok.com/@${tiktok.username}`,
                username: tiktok.username,
                followers: tiktok.followerCount,
                following: tiktok.followingCount,
                posts: tiktok.videoCount,
                isVerified: tiktok.isVerified,
                bio: tiktok.bio
            });
        }

        if (linkedin) {
            socialMedia.linkedin = {
                name: linkedin.name,
                universalName: linkedin.universalName,
                description: linkedin.description,
                industry: linkedin.industry,
                companySize: linkedin.companySize,
                headquarters: linkedin.headquarters,
                founded: linkedin.founded,
                specialties: linkedin.specialties,
                followerCount: linkedin.followerCount,
                employeeCount: linkedin.employeeCount,
                recentPosts: linkedin.recentPosts.map(p => ({
                    text: p.text,
                    likesCount: p.likesCount,
                    commentsCount: p.commentsCount,
                    timestamp: p.timestamp
                }))
            };
            socialProfiles.push({
                platform: 'linkedin',
                url: linkedin.linkedinUrl,
                username: linkedin.universalName,
                followers: linkedin.followerCount,
                bio: linkedin.description
            });
        }

        if (twitter) {
            socialMedia.twitter = {
                username: twitter.username,
                name: twitter.name,
                bio: twitter.bio,
                followerCount: twitter.followerCount,
                followingCount: twitter.followingCount,
                tweetCount: twitter.tweetCount,
                isVerified: twitter.isVerified || twitter.isBlueVerified,
                location: twitter.location,
                website: twitter.website,
                recentTweets: twitter.recentTweets.map(t => ({
                    text: t.text,
                    likesCount: t.likesCount,
                    retweetCount: t.retweetCount,
                    replyCount: t.replyCount,
                    timestamp: t.timestamp
                }))
            };
            socialProfiles.push({
                platform: 'twitter',
                url: `https://twitter.com/${twitter.username}`,
                username: twitter.username,
                followers: twitter.followerCount,
                following: twitter.followingCount,
                posts: twitter.tweetCount,
                isVerified: twitter.isVerified || twitter.isBlueVerified,
                bio: twitter.bio
            });
        }

        return { socialMedia, socialProfiles };
    }

    private async enrichInstagram(companyName: string, domainName: string, companySlug: string): Promise<InstagramProfile | null> {
        if (!this.config.instagram.enabled) return null;

        // Try configured username first
        if (this.config.instagram.username) {
            const profile = await this.instagramSource.getProfile(this.config.instagram.username);
            if (profile) return profile;
        }

        // Try common username patterns
        const usernamesToTry = [domainName, companySlug, `${domainName}official`, `${companySlug}hq`];
        for (const username of usernamesToTry) {
            const profile = await this.instagramSource.getProfile(username);
            if (profile && profile.followerCount > 100) {
                return profile;
            }
        }

        // Search by company name
        const searchedUsername = await this.instagramSource.searchByCompanyName(companyName);
        if (searchedUsername) {
            return this.instagramSource.getProfile(searchedUsername);
        }

        return null;
    }

    private async enrichTikTok(companyName: string, domainName: string, companySlug: string): Promise<TikTokProfile | null> {
        if (!this.config.tiktok.enabled) return null;

        // Try configured username first
        if (this.config.tiktok.username) {
            const profile = await this.tiktokSource.getProfile(this.config.tiktok.username);
            if (profile) return profile;
        }

        // Try common username patterns
        const usernamesToTry = [domainName, companySlug, `${domainName}official`];
        for (const username of usernamesToTry) {
            const profile = await this.tiktokSource.getProfile(username);
            if (profile && profile.followerCount > 100) {
                return profile;
            }
        }

        // Search by company name
        const searchedUsername = await this.tiktokSource.searchByCompanyName(companyName);
        if (searchedUsername) {
            return this.tiktokSource.getProfile(searchedUsername);
        }

        return null;
    }

    private async enrichLinkedIn(companyName: string, domainName: string, companySlug: string): Promise<LinkedInCompany | null> {
        if (!this.config.linkedin.enabled) return null;

        // Try configured company username first
        if (this.config.linkedin.companyUsername) {
            const profile = await this.linkedinSource.getCompanyProfile(this.config.linkedin.companyUsername);
            if (profile) return profile;
        }

        // Try common username patterns
        const usernamesToTry = [domainName, companySlug, companySlug.replace(/\s+/g, '-')];
        for (const username of usernamesToTry) {
            const profile = await this.linkedinSource.getCompanyProfile(username);
            if (profile) return profile;
        }

        // Search by company name
        const searchedUsername = await this.linkedinSource.searchCompany(companyName);
        if (searchedUsername) {
            return this.linkedinSource.getCompanyProfile(searchedUsername);
        }

        return null;
    }

    private async enrichTwitter(companyName: string, domainName: string, companySlug: string): Promise<TwitterProfile | null> {
        if (!this.config.twitter.enabled) return null;

        // Try configured username first
        if (this.config.twitter.username) {
            const profile = await this.twitterSource.getProfile(this.config.twitter.username);
            if (profile) return profile;
        }

        // Try common username patterns
        const usernamesToTry = [domainName, companySlug, `${domainName}hq`, `${companySlug}app`];
        for (const username of usernamesToTry) {
            const profile = await this.twitterSource.getProfile(username);
            if (profile && profile.followerCount > 100) {
                return profile;
            }
        }

        // Search by company name
        const searchedUsername = await this.twitterSource.searchByCompanyName(companyName);
        if (searchedUsername) {
            return this.twitterSource.getProfile(searchedUsername);
        }

        return null;
    }
}
