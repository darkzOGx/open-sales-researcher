import * as readline from 'readline';

export interface PromptOptions {
    message: string;
    defaultValue?: string;
    validate?: (input: string) => boolean | string;
}

/**
 * Prompts the user for input with optional validation
 */
export function prompt(options: PromptOptions): Promise<string> {
    return new Promise((resolve, reject) => {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });

        const defaultHint = options.defaultValue ? ` (${options.defaultValue})` : '';
        const promptText = `${options.message}${defaultHint}: `;

        const askQuestion = () => {
            rl.question(promptText, (answer) => {
                const value = answer.trim() || options.defaultValue || '';

                if (options.validate) {
                    const result = options.validate(value);
                    if (result === true) {
                        rl.close();
                        resolve(value);
                    } else {
                        const errorMsg = typeof result === 'string' ? result : 'Invalid input';
                        console.log(`  Error: ${errorMsg}`);
                        askQuestion();
                    }
                } else {
                    rl.close();
                    resolve(value);
                }
            });
        };

        rl.on('close', () => {
            // Handle Ctrl+C - readline interface was closed unexpectedly
        });

        askQuestion();
    });
}

/**
 * Prompts for confirmation (yes/no)
 */
export function confirm(message: string, defaultValue: boolean = true): Promise<boolean> {
    return new Promise((resolve) => {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });

        const hint = defaultValue ? '[Y/n]' : '[y/N]';
        rl.question(`${message} ${hint}: `, (answer) => {
            rl.close();
            const normalized = answer.trim().toLowerCase();
            if (normalized === '') {
                resolve(defaultValue);
            } else {
                resolve(normalized === 'y' || normalized === 'yes');
            }
        });
    });
}

/**
 * Prompts user to select from a list of options
 */
export function select(message: string, options: string[]): Promise<number> {
    return new Promise((resolve) => {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });

        console.log(`\n${message}\n`);
        options.forEach((opt, i) => {
            console.log(`  ${i + 1}. ${opt}`);
        });
        console.log('');

        const askQuestion = () => {
            rl.question(`Enter choice (1-${options.length}): `, (answer) => {
                const choice = parseInt(answer.trim(), 10);
                if (choice >= 1 && choice <= options.length) {
                    rl.close();
                    resolve(choice - 1);
                } else {
                    console.log(`  Please enter a number between 1 and ${options.length}`);
                    askQuestion();
                }
            });
        };

        askQuestion();
    });
}

/**
 * Validates a URL
 */
export function isValidUrl(input: string): boolean | string {
    if (!input) {
        return 'URL is required';
    }

    try {
        const url = new URL(input.startsWith('http') ? input : `https://${input}`);
        if (!url.hostname.includes('.')) {
            return 'Please enter a valid domain (e.g., stripe.com)';
        }
        return true;
    } catch {
        return 'Please enter a valid URL (e.g., https://stripe.com)';
    }
}

/**
 * Normalizes a URL (adds https:// if missing)
 */
export function normalizeUrl(input: string): string {
    if (!input.startsWith('http://') && !input.startsWith('https://')) {
        return `https://${input}`;
    }
    return input;
}

/**
 * Displays a banner/header
 */
export function showBanner(): void {
    console.log('');
    console.log('='.repeat(60));
    console.log('  OPEN SALES RESEARCHER');
    console.log('  Autonomous Sales Intelligence Tool');
    console.log('='.repeat(60));
    console.log('');
}

/**
 * Prompts for multiple URLs (one per line, empty line to finish)
 */
export async function promptMultipleUrls(): Promise<string[]> {
    return new Promise((resolve) => {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });

        const urls: string[] = [];
        console.log('\nEnter company URLs (one per line, empty line when done):\n');

        const askForUrl = (index: number) => {
            rl.question(`  URL ${index + 1}: `, (answer) => {
                const trimmed = answer.trim();

                if (trimmed === '') {
                    // Empty line - done collecting URLs
                    rl.close();
                    if (urls.length === 0) {
                        console.log('  No URLs entered. Please enter at least one URL.');
                        askForUrl(0);
                    } else {
                        resolve(urls);
                    }
                } else {
                    // Validate the URL
                    const validation = isValidUrl(trimmed);
                    if (validation === true) {
                        urls.push(normalizeUrl(trimmed));
                        askForUrl(urls.length);
                    } else {
                        console.log(`  Error: ${validation}`);
                        askForUrl(index);
                    }
                }
            });
        };

        askForUrl(0);
    });
}

/**
 * Prompts for a file path containing URLs
 */
export async function promptFilePath(): Promise<string> {
    return prompt({
        message: 'Enter path to file containing URLs (one per line)',
        validate: (input) => {
            if (!input) return 'File path is required';
            return true;
        }
    });
}

/**
 * Research mode options
 */
export type ResearchMode = 'single' | 'batch';

/**
 * Displays a spinner/loading indicator
 */
export class Spinner {
    private frames = ['|', '/', '-', '\\'];
    private currentFrame = 0;
    private interval: NodeJS.Timeout | null = null;
    private message: string;

    constructor(message: string) {
        this.message = message;
    }

    start(): void {
        process.stdout.write(`${this.message} ${this.frames[0]}`);
        this.interval = setInterval(() => {
            this.currentFrame = (this.currentFrame + 1) % this.frames.length;
            process.stdout.write(`\r${this.message} ${this.frames[this.currentFrame]}`);
        }, 100);
    }

    stop(finalMessage?: string): void {
        if (this.interval) {
            clearInterval(this.interval);
            this.interval = null;
        }
        if (finalMessage) {
            process.stdout.write(`\r${finalMessage}\n`);
        } else {
            process.stdout.write('\r' + ' '.repeat(this.message.length + 2) + '\r');
        }
    }
}
