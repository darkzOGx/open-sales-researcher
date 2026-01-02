import axios from 'axios';

export interface LinkedInCompany {
    name: string;
    universalName: string;
    tagline?: string;
    description: string;
    website?: string;
    industry: string;
    companySize: string;
    headquarters?: string;
    founded?: string;
    specialties: string[];
    followerCount: number;
    employeeCount: number;
    logoUrl?: string;
    linkedinUrl: string;
    recentPosts: LinkedInPost[];
}

export interface LinkedInPost {
    id: string;
    text: string;
    likesCount: number;
    commentsCount: number;
    sharesCount: number;
    timestamp: string;
    url?: string;
}

export interface LinkedInPerson {
    name: string;
    headline: string;
    location?: string;
    profileUrl: string;
    currentCompany?: string;
    currentRole?: string;
}

export class LinkedInSource {
    private apiKey?: string;
    private enabled: boolean;
    private baseUrl = 'https://linkedin-api8.p.rapidapi.com';

    constructor(enabled: boolean = true) {
        this.enabled = enabled;
        this.apiKey = process.env.RAPIDAPI_KEY;
    }

    async getCompanyProfile(companyUsername: string): Promise<LinkedInCompany | null> {
        if (!this.enabled || !this.apiKey) {
            if (this.enabled) console.warn('LinkedIn enrichment disabled or RAPIDAPI_KEY missing.');
            return null;
        }

        try {
            const response = await axios.get(`${this.baseUrl}/get-company-details`, {
                params: { username: companyUsername },
                headers: {
                    'x-rapidapi-key': this.apiKey,
                    'x-rapidapi-host': 'linkedin-api8.p.rapidapi.com'
                },
                timeout: 15000
            });

            const data = response.data?.data;
            if (!data) return null;

            // Get recent posts
            const posts = await this.getCompanyPosts(companyUsername);

            return {
                name: data.name || companyUsername,
                universalName: data.universalName || companyUsername,
                tagline: data.tagline,
                description: data.description || '',
                website: data.companyPageUrl || data.website,
                industry: data.industries?.[0] || data.industry || '',
                companySize: data.staffCountRange?.start && data.staffCountRange?.end
                    ? `${data.staffCountRange.start}-${data.staffCountRange.end}`
                    : data.companySize || '',
                headquarters: data.headquarter?.city
                    ? `${data.headquarter.city}, ${data.headquarter.country}`
                    : data.headquarters || '',
                founded: data.foundedOn?.year?.toString() || data.founded,
                specialties: data.specialities || data.specialties || [],
                followerCount: data.followerCount || 0,
                employeeCount: data.staffCount || 0,
                logoUrl: data.logo?.image?.['com.linkedin.common.VectorImage']?.rootUrl,
                linkedinUrl: `https://linkedin.com/company/${companyUsername}`,
                recentPosts: posts
            };
        } catch (error: any) {
            if (error.response?.status === 404) {
                console.log(`LinkedIn company not found: ${companyUsername}`);
            } else {
                console.error('Error fetching LinkedIn company:', error.message);
            }
            return null;
        }
    }

    async getCompanyPosts(companyUsername: string, limit: number = 5): Promise<LinkedInPost[]> {
        if (!this.apiKey) return [];

        try {
            const response = await axios.get(`${this.baseUrl}/get-company-posts`, {
                params: {
                    username: companyUsername,
                    start: 0
                },
                headers: {
                    'x-rapidapi-key': this.apiKey,
                    'x-rapidapi-host': 'linkedin-api8.p.rapidapi.com'
                },
                timeout: 15000
            });

            const posts = response.data?.data || [];
            return posts.slice(0, limit).map((post: any) => ({
                id: post.urn || post.id,
                text: post.text || post.commentary || '',
                likesCount: post.totalReactionCount || post.numLikes || 0,
                commentsCount: post.numComments || 0,
                sharesCount: post.numShares || 0,
                timestamp: post.postedAt || post.createdAt || new Date().toISOString(),
                url: post.url || post.postUrl
            }));
        } catch (error) {
            return [];
        }
    }

    async searchCompany(companyName: string): Promise<string | null> {
        if (!this.enabled || !this.apiKey) return null;

        try {
            const response = await axios.get(`${this.baseUrl}/search-companies`, {
                params: {
                    keywords: companyName,
                    start: 0
                },
                headers: {
                    'x-rapidapi-key': this.apiKey,
                    'x-rapidapi-host': 'linkedin-api8.p.rapidapi.com'
                },
                timeout: 15000
            });

            const companies = response.data?.data?.items || [];
            // Return the first matching company
            return companies[0]?.universalName || companies[0]?.username || null;
        } catch (error) {
            return null;
        }
    }

    async getCompanyEmployees(companyUsername: string, limit: number = 10): Promise<LinkedInPerson[]> {
        if (!this.apiKey) return [];

        try {
            const response = await axios.get(`${this.baseUrl}/search-employees`, {
                params: {
                    companyId: companyUsername,
                    start: 0,
                    count: limit
                },
                headers: {
                    'x-rapidapi-key': this.apiKey,
                    'x-rapidapi-host': 'linkedin-api8.p.rapidapi.com'
                },
                timeout: 15000
            });

            const employees = response.data?.data?.items || [];
            return employees.slice(0, limit).map((emp: any) => ({
                name: emp.fullName || `${emp.firstName} ${emp.lastName}`,
                headline: emp.headline || '',
                location: emp.location,
                profileUrl: emp.profileURL || `https://linkedin.com/in/${emp.publicIdentifier}`,
                currentCompany: emp.currentCompany,
                currentRole: emp.currentRole || emp.headline
            }));
        } catch (error) {
            return [];
        }
    }
}
