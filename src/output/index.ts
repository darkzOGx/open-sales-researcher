import fs from 'fs/promises';
import path from 'path';
import Handlebars from 'handlebars';
import { Config } from '../config/schema.js';
import { ScrapedData, EnrichedData, AnalyzedData } from '../types/company.js';

export class OutputGenerator {
    private config: Config['output'];

    constructor(config: Config['output']) {
        this.config = config;
    }

    async generate(data: {
        scraped: ScrapedData;
        enriched: EnrichedData;
        analyzed: AnalyzedData;
    }): Promise<string[]> {
        const { scraped, enriched, analyzed } = data;
        const { domain } = scraped;

        // Create output directory for this domain
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const outputDir = path.join(this.config.directory, domain, timestamp);

        await fs.mkdir(outputDir, { recursive: true });

        const files: string[] = [];

        // JSON Output
        if (this.config.formats.includes('json')) {
            const jsonPath = path.join(outputDir, 'data.json');
            await fs.writeFile(jsonPath, JSON.stringify(data, null, 2));
            files.push(jsonPath);
        }

        // Markdown Output
        if (this.config.formats.includes('markdown')) {
            const templatePath = path.join(process.cwd(), 'src/output/templates/report.hbs');
            try {
                const templateContent = await fs.readFile(templatePath, 'utf-8');

                Handlebars.registerHelper('json', function (context) {
                    return JSON.stringify(context, null, 2);
                });

                const template = Handlebars.compile(templateContent);
                const markdown = template(data);

                const mdPath = path.join(outputDir, 'dossier.md');
                await fs.writeFile(mdPath, markdown);
                files.push(mdPath);
            } catch (error) {
                console.error('Error generating markdown:', error);
            }
        }

        return files;
    }
}
