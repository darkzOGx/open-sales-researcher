import * as readline from 'readline';

/**
 * Reads multi-line JSON input from stdin until a terminator line is received.
 * The terminator is "---END---" on its own line.
 */
export async function readJsonFromStdin<T>(): Promise<T> {
    return new Promise((resolve, reject) => {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout,
            terminal: false
        });

        let buffer = '';
        let isReading = false;

        rl.on('line', (line) => {
            // Start reading when we see the start marker
            if (line.trim() === '---ANALYSIS_START---') {
                isReading = true;
                return;
            }

            // Stop reading when we see the end marker
            if (line.trim() === '---ANALYSIS_END---') {
                rl.close();
                return;
            }

            if (isReading) {
                buffer += line + '\n';
            }
        });

        rl.on('close', () => {
            try {
                const parsed = JSON.parse(buffer.trim());
                resolve(parsed);
            } catch (err) {
                reject(new Error(`Failed to parse analysis JSON: ${err}`));
            }
        });

        rl.on('error', reject);
    });
}
