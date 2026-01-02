import { GitHubProfile } from '../../types/company.js';
import axios from 'axios';

export class GitHubSource {
    private token?: string;
    private enabled: boolean;

    constructor(enabled: boolean = true) {
        this.enabled = enabled;
        this.token = process.env.GITHUB_TOKEN;
    }

    async analyze(companyName: string, homepageUrl: string): Promise<GitHubProfile | undefined> {
        if (!this.enabled) return undefined;

        // 1. Try to find GitHub organization from homepage links (if we had them here, but we pass companyName usually)
        // For now, simple search or heuristics. 
        // Heuristic: Try to guess org name from company name or use the domain name part

        // Simplification for prototype: Assume company name is org name or search for it
        const orgName = companyName.toLowerCase().replace(/\s+/g, '');

        try {
            const headers = this.token ? { Authorization: `token ${this.token}` } : {};
            const response = await axios.get(`https://api.github.com/users/${orgName}`, { headers });

            const data = response.data;
            if (data.type !== 'Organization') return undefined; // Only care about orgs for now

            // Get Repos
            const reposResponse = await axios.get(data.repos_url, { headers });
            const repos = reposResponse.data;

            const languages = new Set<string>();
            repos.forEach((repo: any) => {
                if (repo.language) languages.add(repo.language);
            });

            return {
                orgName: data.login,
                repoCount: data.public_repos,
                topLanguages: Array.from(languages).slice(0, 5),
                lastUpdate: data.updated_at
            };

        } catch (error) {
            // 404 means not found, which is fine
            return undefined;
        }
    }
}
