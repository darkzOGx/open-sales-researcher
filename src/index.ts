import 'dotenv/config';
import { Command } from 'commander';
import { Scraper } from './scraper/index.js';
import { Enricher } from './enricher/index.js';
import { Analyzer } from './analyzer/index.js';
import { OutputGenerator } from './output/index.js';
import { ConfigSchema } from './config/schema.js';
import { AnalyzedData, ScrapedData, EnrichedData } from './types/company.js';
import { prompt, confirm, select, showBanner, isValidUrl, normalizeUrl, promptMultipleUrls } from './utils/interactive.js';
import { z } from 'zod';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Runs the interactive session - prompts user for URL and options
 */
async function runInteractiveSession(): Promise<void> {
    showBanner();

    console.log('Welcome! This tool researches companies and generates sales intelligence dossiers.\n');

    // Ask for research mode
    const modeIndex = await select('Select research mode:', [
        'Single URL - Research one company',
        'Batch URLs - Research multiple companies'
    ]);

    const isBatchMode = modeIndex === 1;

    let urls: string[] = [];

    if (isBatchMode) {
        // Batch mode - collect multiple URLs
        urls = await promptMultipleUrls();
        console.log(`\nCollected ${urls.length} URL(s) to research.\n`);
    } else {
        // Single URL mode
        const urlInput = await prompt({
            message: 'Enter the company URL to research',
            validate: isValidUrl
        });
        urls = [normalizeUrl(urlInput)];
        console.log('');
    }

    // Ask if they want verbose output
    const verbose = await confirm('Enable verbose logging?', false);
    console.log('');

    // Run research for each URL
    for (let i = 0; i < urls.length; i++) {
        const url = urls[i];

        if (urls.length > 1) {
            console.log('='.repeat(60));
            console.log(`Processing ${i + 1} of ${urls.length}: ${url}`);
            console.log('='.repeat(60));
        }

        try {
            await runResearch(url, { verbose, analysis: undefined });
        } catch (error) {
            console.error(`Error researching ${url}:`, error);
            if (urls.length > 1) {
                const continueProcessing = await confirm('Continue with remaining URLs?', true);
                if (!continueProcessing) {
                    console.log('Batch processing cancelled.');
                    break;
                }
            }
        }

        if (i < urls.length - 1) {
            console.log('\n');
        }
    }

    if (urls.length > 1) {
        console.log('\n' + '='.repeat(60));
        console.log(`Batch complete! Processed ${urls.length} companies.`);
        console.log('='.repeat(60));
    }
}

/**
 * Core research function - extracted for reuse
 */
async function runResearch(url: string, options: { verbose?: boolean; analysis?: string }): Promise<void> {
    console.log(`Researching ${url}...`);

    // Context-aware default provider
    const hasOpenAi = !!process.env.OPENAI_API_KEY;
    const hasAnthropic = !!process.env.ANTHROPIC_API_KEY;
    const defaultProvider = hasOpenAi ? 'openai' : (hasAnthropic ? 'anthropic' : 'assistant');

    const config = ConfigSchema.parse({
        targetUrl: url,
        llm: { provider: defaultProvider },
        scraper: {},
        enrichment: {
            news: { enabled: true, provider: 'tavily' },
            github: { enabled: true },
            techStack: { enabled: true },
            socialMedia: {
                enabled: !!process.env.RAPIDAPI_KEY,
                instagram: { enabled: true },
                tiktok: { enabled: true },
                linkedin: { enabled: true },
                twitter: { enabled: true }
            }
        },
        output: { formats: ['json', 'markdown'], directory: './output', includeRawData: false },
        focus: { competitors: true, painPoints: true, techStack: true, buyingSignals: true, outreachAngles: true }
    });

    // Phase 1: Scrape
    console.log('Phase 1: Scraping...');
    const scraper = new Scraper(config.scraper);
    const { data: scrapedData, rawHtml } = await scraper.scrape(config.targetUrl);

    // Phase 2: Enrich
    console.log('Phase 2: Enriching...');
    const enricher = new Enricher(config.enrichment);
    const enrichedData = await enricher.enrich(scrapedData, rawHtml);

    // Phase 3: Analyze
    console.log('Phase 3: Analyzing...');

    let analyzedData: AnalyzedData;

    if (options.analysis) {
        // Analysis provided via file (AI assistant integration)
        console.log(`Reading analysis from: ${options.analysis}`);
        const analysisContent = fs.readFileSync(options.analysis, 'utf-8');
        analyzedData = JSON.parse(analysisContent) as AnalyzedData;
        console.log('Analysis loaded from file');
    } else if (config.llm.provider === 'assistant') {
        // Assistant Mode: Output data for AI assistant to analyze
        const researchData = { scraped: scrapedData, enriched: enrichedData };
        const domain = new URL(url).hostname;
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const outputDir = path.join('./output', domain, timestamp);

        // Create output directory and save research data
        fs.mkdirSync(outputDir, { recursive: true });
        const researchDataPath = path.join(outputDir, 'research-data.json');
        const analysisPath = path.join(outputDir, 'analysis.json');
        fs.writeFileSync(researchDataPath, JSON.stringify(researchData, null, 2));

        // Always output structured handoff - any assistant reading this can parse it
        console.log('\n<<<ASSISTANT_HANDOFF_START>>>');
        console.log(JSON.stringify({
            action: 'ANALYZE_AND_RERUN',
            researchData,
            outputPath: researchDataPath,
            analysisPath,
            rerunCommand: `npx tsx src/index.ts "${url}" --analysis "${analysisPath}"`,
            analysisSchema: {
                companyProfile: {
                    summary: "string - Comprehensive company summary",
                    industry: "string - Industry classification",
                    stage: "startup | growth | enterprise",
                    businessModel: "string - How they make money",
                    targetCustomer: "string - Who they sell to",
                    uniqueValue: "string - What makes them unique"
                },
                competitors: {
                    direct: "[{ name, url?, positioning?, category? }]",
                    indirect: "[{ name, url?, positioning?, category? }]"
                },
                painPoints: {
                    inferred: "[string]",
                    evidenceBased: "[string]",
                    confidence: "high | medium | low"
                },
                techStack: {
                    frontend: "[string]",
                    backend: "[string]",
                    infrastructure: "[string]",
                    analytics: "[string]"
                },
                buyingSignals: {
                    signals: "[{ signal, impact: positive|negative, weight: high|medium|low }]",
                    score: "number 0-100",
                    timing: "now | soon | later | unknown",
                    recommendation: "string"
                },
                outreachAngles: {
                    personalized: "[{ hook, painPoint, connection, proofPoint, cta }]",
                    generic: "[{ hook, painPoint, connection, proofPoint, cta }]"
                }
            }
        }, null, 2));
        console.log('<<<ASSISTANT_HANDOFF_END>>>');

        console.log('\n' + '='.repeat(70));
        console.log('AI ASSISTANT: Please analyze the research data above and:');
        console.log('='.repeat(70));
        console.log(`1. Create analysis JSON following the schema`);
        console.log(`2. Save it to: ${analysisPath}`);
        console.log(`3. Run: npx tsx src/index.ts "${url}" --analysis "${analysisPath}"`);
        console.log('='.repeat(70));

        // Exit - assistant will re-run with --analysis
        process.exit(0);
    } else {
        // LLM Mode: Use configured provider
        const analyzer = new Analyzer(config.llm, config.focus);
        analyzedData = await analyzer.analyze({ scraped: scrapedData, enriched: enrichedData });
    }

    // Phase 4: Output
    console.log('Phase 4: Generating Output...');
    const outputGen = new OutputGenerator(config.output);
    const files = await outputGen.generate({
        scraped: scrapedData,
        enriched: enrichedData,
        analyzed: analyzedData
    });

    console.log('\nRecap of generated files:');
    files.forEach(f => console.log(`- ${f}`));
}

const program = new Command();

program
    .name('open-sales-researcher')
    .description('Autonomous agentic tool for sales intelligence')
    .version('1.0.0');

program
    .argument('[url]', 'Target company URL')
    .option('-i, --interactive', 'Start interactive session (prompts for URL)')
    .option('-v, --verbose', 'Enable verbose logging')
    .option('-a, --analysis <file>', 'Path to analysis JSON file (for AI assistant integration)')
    .action(async (url, options) => {
        // Handle --interactive flag
        if (options.interactive) {
            try {
                await runInteractiveSession();
            } catch (error) {
                if ((error as Error).message === 'User cancelled') {
                    console.log('\nSession cancelled.');
                    process.exit(0);
                }
                throw error;
            }
            return;
        }

        // Require URL for normal operation
        if (!url) {
            console.error('Error: URL argument is required.');
            console.error('');
            console.error('Usage:');
            console.error('  npx tsx src/index.ts <url>              Research a company');
            console.error('  npx tsx src/index.ts -i                 Start interactive session');
            console.error('  npx tsx src/index.ts --list-assistants  List supported AI assistants');
            console.error('');
            process.exit(1);
        }

        try {
            await runResearch(url, options);
        } catch (error) {
            console.error('Error during research:', error);
            process.exit(1);
        }
    });

program.parse();
