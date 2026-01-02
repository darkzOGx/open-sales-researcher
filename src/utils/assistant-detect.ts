/**
 * Comprehensive AI Coding Assistant Detection
 *
 * Detects which AI coding assistant is running the tool based on
 * environment variables, process characteristics, and common patterns.
 *
 * Supported assistants (Top 20 as of 2025):
 * 1. Claude Code (Anthropic)
 * 2. GitHub Copilot / Copilot CLI
 * 3. Cursor
 * 4. Windsurf (Codeium)
 * 5. Codeium
 * 6. Amazon Q Developer
 * 7. Tabnine
 * 8. Cline
 * 9. Roo Code
 * 10. Aider
 * 11. Continue.dev
 * 12. Sourcegraph Cody
 * 13. JetBrains AI Assistant
 * 14. Zed AI
 * 15. Replit Ghostwriter/Agent
 * 16. OpenAI Codex CLI
 * 17. Augment Code
 * 18. Supermaven
 * 19. Pieces
 * 20. Qodo (formerly Codium AI)
 */

import * as fs from 'fs';
import * as path from 'path';

export interface AssistantInfo {
    name: string;
    id: string;
    vendor: string;
    type: 'cli' | 'ide-extension' | 'ide-native' | 'web-ide';
    supportsAnalysis: boolean;
    detectionMethod: string;
}

interface DetectionRule {
    name: string;
    id: string;
    vendor: string;
    type: 'cli' | 'ide-extension' | 'ide-native' | 'web-ide';
    detect: () => boolean;
    detectionMethod: string;
}

const detectionRules: DetectionRule[] = [
    // Priority 1: Explicit session/flag environment variables (most specific)

    // 1. Claude Code (Anthropic) - CLI tool (explicit detection only)
    {
        name: 'Claude Code',
        id: 'claude-code',
        vendor: 'Anthropic',
        type: 'cli',
        detect: () => {
            // Check explicit env var (feature requested in GitHub issue #531)
            if (process.env.CLAUDE_CODE === '1' || process.env.CLAUDE_CODE === 'true') return true;
            if (process.env.CLAUDECODE === '1' || process.env.CLAUDECODE === 'true') return true;
            // Check for Claude Code specific env vars
            if (process.env.CLAUDE_ENV_FILE) return true;
            if (process.env.CLAUDE_CODE_MAX_OUTPUT_TOKENS) return true;
            return false;
        },
        detectionMethod: 'CLAUDE_CODE or CLAUDECODE env var'
    },

    // 2. GitHub Copilot CLI
    {
        name: 'GitHub Copilot CLI',
        id: 'github-copilot-cli',
        vendor: 'GitHub/Microsoft',
        type: 'cli',
        detect: () => {
            if (process.env.COPILOT_MODEL) return true;
            if (process.env.GH_COPILOT_TOKEN) return true;
            // Check for Copilot CLI config directory
            const copilotDir = path.join(process.env.HOME || process.env.USERPROFILE || '', '.copilot');
            if (fs.existsSync(copilotDir) && !process.stdin.isTTY) return true;
            return false;
        },
        detectionMethod: 'COPILOT_MODEL or GH_COPILOT_TOKEN env vars'
    },

    // 3. GitHub Copilot (IDE Extension)
    {
        name: 'GitHub Copilot',
        id: 'github-copilot',
        vendor: 'GitHub/Microsoft',
        type: 'ide-extension',
        detect: () => {
            if (process.env.GITHUB_COPILOT === '1' || process.env.GITHUB_COPILOT === 'true') return true;
            if (process.env.GH_COPILOT === '1' || process.env.GH_COPILOT === 'true') return true;
            return false;
        },
        detectionMethod: 'GITHUB_COPILOT or GH_COPILOT env vars'
    },

    // 4. Cursor
    {
        name: 'Cursor',
        id: 'cursor',
        vendor: 'Cursor Inc',
        type: 'ide-native',
        detect: () => {
            if (process.env.CURSOR_SESSION) return true;
            if (process.env.CURSOR_TRACE_ID) return true;
            if (process.env.CURSOR_EDITOR) return true;
            // Check for Cursor-specific terminal env
            if (process.env.TERM_PROGRAM === 'cursor') return true;
            return false;
        },
        detectionMethod: 'CURSOR_SESSION, CURSOR_TRACE_ID, or TERM_PROGRAM=cursor'
    },

    // 5. Windsurf (Codeium's AI IDE)
    {
        name: 'Windsurf',
        id: 'windsurf',
        vendor: 'Codeium',
        type: 'ide-native',
        detect: () => {
            if (process.env.WINDSURF_SESSION) return true;
            if (process.env.WINDSURF_EDITOR) return true;
            if (process.env.TERM_PROGRAM === 'windsurf') return true;
            return false;
        },
        detectionMethod: 'WINDSURF_SESSION or TERM_PROGRAM=windsurf'
    },

    // 6. Codeium (Extension)
    {
        name: 'Codeium',
        id: 'codeium',
        vendor: 'Codeium',
        type: 'ide-extension',
        detect: () => {
            if (process.env.CODEIUM_API_KEY) return true;
            if (process.env.CODEIUM_SESSION) return true;
            return false;
        },
        detectionMethod: 'CODEIUM_API_KEY or CODEIUM_SESSION env vars'
    },

    // 7. Amazon Q Developer CLI
    {
        name: 'Amazon Q Developer',
        id: 'amazon-q',
        vendor: 'Amazon Web Services',
        type: 'cli',
        detect: () => {
            if (process.env.Q_LOG_LEVEL) return true;
            if (process.env.AMAZON_Q_SESSION) return true;
            if (process.env.AWS_Q_DEVELOPER) return true;
            // Check for Q CLI config
            const qDir = path.join(process.env.HOME || process.env.USERPROFILE || '', '.aws', 'amazonq');
            if (fs.existsSync(qDir) && !process.stdin.isTTY) return true;
            return false;
        },
        detectionMethod: 'Q_LOG_LEVEL or Amazon Q config directory'
    },

    // 8. Tabnine
    {
        name: 'Tabnine',
        id: 'tabnine',
        vendor: 'Tabnine',
        type: 'ide-extension',
        detect: () => {
            if (process.env.TABNINE_SESSION) return true;
            if (process.env.TABNINE_API_KEY) return true;
            return false;
        },
        detectionMethod: 'TABNINE_SESSION or TABNINE_API_KEY env vars'
    },

    // 9. Cline (VS Code Extension)
    {
        name: 'Cline',
        id: 'cline',
        vendor: 'Cline',
        type: 'ide-extension',
        detect: () => {
            if (process.env.CLINE_SESSION) return true;
            if (process.env.CLINE_TASK_ID) return true;
            // Cline uses Claude, may have this set
            if (process.env.CLAUDE_DEV === '1') return true;
            return false;
        },
        detectionMethod: 'CLINE_SESSION or CLINE_TASK_ID env vars'
    },

    // 10. Roo Code (VS Code Extension)
    {
        name: 'Roo Code',
        id: 'roo-code',
        vendor: 'Roo Veterinary Inc',
        type: 'ide-extension',
        detect: () => {
            if (process.env.ROO_CODE_SESSION) return true;
            if (process.env.ROO_CLINE_SESSION) return true;
            if (process.env.ROO_CODE === '1') return true;
            return false;
        },
        detectionMethod: 'ROO_CODE_SESSION or ROO_CODE env vars'
    },

    // 11. Aider
    {
        name: 'Aider',
        id: 'aider',
        vendor: 'Aider',
        type: 'cli',
        detect: () => {
            if (process.env.AIDER_SESSION) return true;
            if (process.env.AIDER === '1' || process.env.AIDER === 'true') return true;
            // Aider sets specific model env vars
            if (process.env.AIDER_MODEL) return true;
            return false;
        },
        detectionMethod: 'AIDER_SESSION or AIDER env vars'
    },

    // 12. Continue.dev
    {
        name: 'Continue',
        id: 'continue',
        vendor: 'Continue Dev',
        type: 'ide-extension',
        detect: () => {
            if (process.env.CONTINUE_SESSION) return true;
            if (process.env.CONTINUE_DEV === '1') return true;
            return false;
        },
        detectionMethod: 'CONTINUE_SESSION or CONTINUE_DEV env vars'
    },

    // 13. Sourcegraph Cody
    {
        name: 'Sourcegraph Cody',
        id: 'sourcegraph-cody',
        vendor: 'Sourcegraph',
        type: 'ide-extension',
        detect: () => {
            if (process.env.CODY_SESSION) return true;
            if (process.env.SOURCEGRAPH_TOKEN) return true;
            if (process.env.SRC_ACCESS_TOKEN) return true;
            return false;
        },
        detectionMethod: 'CODY_SESSION or SOURCEGRAPH_TOKEN env vars'
    },

    // 14. JetBrains AI Assistant
    {
        name: 'JetBrains AI Assistant',
        id: 'jetbrains-ai',
        vendor: 'JetBrains',
        type: 'ide-extension',
        detect: () => {
            if (process.env.JETBRAINS_AI === '1') return true;
            if (process.env.IDEA_INITIAL_DIRECTORY && process.env.JETBRAINS_AI_SESSION) return true;
            // Check for JetBrains IDE with AI
            if (process.env.TERMINAL_EMULATOR?.includes('JetBrains') && !process.stdin.isTTY) return true;
            return false;
        },
        detectionMethod: 'JETBRAINS_AI or JetBrains terminal emulator'
    },

    // 15. Zed AI
    {
        name: 'Zed AI',
        id: 'zed-ai',
        vendor: 'Zed Industries',
        type: 'ide-native',
        detect: () => {
            if (process.env.ZED_TERM) return true;
            if (process.env.TERM_PROGRAM === 'zed') return true;
            if (process.env.ZED_AI_SESSION) return true;
            return false;
        },
        detectionMethod: 'ZED_TERM or TERM_PROGRAM=zed'
    },

    // 16. Replit Ghostwriter/Agent
    {
        name: 'Replit Agent',
        id: 'replit-agent',
        vendor: 'Replit',
        type: 'web-ide',
        detect: () => {
            if (process.env.REPL_ID) return true;
            if (process.env.REPLIT_ENVIRONMENT) return true;
            if (process.env.REPL_SLUG) return true;
            return false;
        },
        detectionMethod: 'REPL_ID or REPLIT_ENVIRONMENT env vars'
    },

    // 17. OpenAI Codex CLI
    {
        name: 'OpenAI Codex CLI',
        id: 'openai-codex',
        vendor: 'OpenAI',
        type: 'cli',
        detect: () => {
            if (process.env.CODEX_SESSION) return true;
            if (process.env.CODEX_API_KEY) return true;
            // Check for Codex CLI config
            const codexDir = path.join(process.env.HOME || process.env.USERPROFILE || '', '.codex');
            if (fs.existsSync(codexDir) && !process.stdin.isTTY) {
                // Additional check - if OPENAI_API_KEY is set and we're in non-TTY mode
                if (process.env.OPENAI_API_KEY) return true;
            }
            return false;
        },
        detectionMethod: 'CODEX_SESSION or .codex config directory'
    },

    // 18. Augment Code
    {
        name: 'Augment Code',
        id: 'augment-code',
        vendor: 'Augment',
        type: 'ide-extension',
        detect: () => {
            if (process.env.AUGMENT_SESSION) return true;
            if (process.env.AUGMENT_CODE === '1') return true;
            return false;
        },
        detectionMethod: 'AUGMENT_SESSION or AUGMENT_CODE env vars'
    },

    // 19. Supermaven
    {
        name: 'Supermaven',
        id: 'supermaven',
        vendor: 'Supermaven (acquired by Cursor)',
        type: 'ide-extension',
        detect: () => {
            if (process.env.SUPERMAVEN_SESSION) return true;
            if (process.env.SUPERMAVEN_API_KEY) return true;
            return false;
        },
        detectionMethod: 'SUPERMAVEN_SESSION or SUPERMAVEN_API_KEY env vars'
    },

    // 20. Pieces
    {
        name: 'Pieces',
        id: 'pieces',
        vendor: 'Pieces for Developers',
        type: 'ide-extension',
        detect: () => {
            if (process.env.PIECES_SESSION) return true;
            if (process.env.PIECES_OS_API) return true;
            return false;
        },
        detectionMethod: 'PIECES_SESSION or PIECES_OS_API env vars'
    },

    // 21. Qodo (formerly Codium AI)
    {
        name: 'Qodo',
        id: 'qodo',
        vendor: 'Qodo (formerly CodiumAI)',
        type: 'ide-extension',
        detect: () => {
            if (process.env.QODO_SESSION) return true;
            if (process.env.CODIUM_AI === '1') return true;
            if (process.env.QODO_API_KEY) return true;
            return false;
        },
        detectionMethod: 'QODO_SESSION or CODIUM_AI env vars'
    },

    // 22. VS Code with AI Extension (generic)
    {
        name: 'VS Code AI',
        id: 'vscode-ai',
        vendor: 'Microsoft',
        type: 'ide-extension',
        detect: () => {
            // VS Code sets TERM_PROGRAM and VSCODE_* vars
            if (process.env.TERM_PROGRAM === 'vscode' && !process.stdin.isTTY) {
                // Check if running in integrated terminal with AI context
                if (process.env.VSCODE_GIT_ASKPASS_NODE) return true;
            }
            return false;
        },
        detectionMethod: 'VS Code terminal with non-TTY stdin'
    },
];

/**
 * Detects which AI coding assistant is running the tool.
 * Returns the assistant info or null if not detected.
 */
export function detectAssistant(): AssistantInfo | null {
    // Check explicit generic override first
    if (process.env.AI_CODING_ASSISTANT) {
        return {
            name: process.env.AI_CODING_ASSISTANT,
            id: process.env.AI_CODING_ASSISTANT.toLowerCase().replace(/\s+/g, '-'),
            vendor: 'Custom',
            type: 'cli',
            supportsAnalysis: true,
            detectionMethod: 'AI_CODING_ASSISTANT environment variable'
        };
    }

    // Run through all detection rules
    for (const rule of detectionRules) {
        try {
            if (rule.detect()) {
                return {
                    name: rule.name,
                    id: rule.id,
                    vendor: rule.vendor,
                    type: rule.type,
                    supportsAnalysis: true,
                    detectionMethod: rule.detectionMethod
                };
            }
        } catch (e) {
            // Ignore detection errors, continue to next rule
        }
    }

    // Fallback: Check if running in non-interactive mode (likely from an assistant)
    if (!process.stdin.isTTY && !process.env.CI && !process.env.GITHUB_ACTIONS) {
        return {
            name: 'Unknown AI Assistant',
            id: 'unknown-assistant',
            vendor: 'Unknown',
            type: 'cli',
            supportsAnalysis: true,
            detectionMethod: 'Non-TTY stdin without CI environment'
        };
    }

    return null;
}

/**
 * Get a list of all supported assistants and their detection methods.
 */
export function getSupportedAssistants(): { name: string; id: string; vendor: string; detectionMethod: string }[] {
    return detectionRules.map(rule => ({
        name: rule.name,
        id: rule.id,
        vendor: rule.vendor,
        detectionMethod: rule.detectionMethod
    }));
}

/**
 * Output format for assistant handoff.
 * This structure tells the assistant what to do with the data.
 */
export interface AssistantHandoff {
    action: 'ANALYZE_AND_RERUN';
    assistant: AssistantInfo;
    researchData: {
        scraped: any;
        enriched: any;
    };
    outputPath: string;
    analysisPath: string;
    rerunCommand: string;
    analysisSchema: object;
    instructions: string[];
}

export function createHandoff(
    assistant: AssistantInfo,
    researchData: { scraped: any; enriched: any },
    outputPath: string,
    url: string
): AssistantHandoff {
    const analysisPath = outputPath.replace('research-data.json', 'analysis.json');

    return {
        action: 'ANALYZE_AND_RERUN',
        assistant,
        researchData,
        outputPath,
        analysisPath,
        rerunCommand: `npx tsx src/index.ts "${url}" --analysis "${analysisPath}"`,
        analysisSchema: {
            companyProfile: {
                summary: "string - Comprehensive company summary based on scraped data and news",
                industry: "string - Industry classification (e.g., 'FinTech', 'SaaS', 'E-commerce')",
                stage: "startup | growth | enterprise",
                businessModel: "string - How they make money",
                targetCustomer: "string - Who they sell to",
                uniqueValue: "string - What makes them unique"
            },
            competitors: {
                direct: "[{ name: string, url?: string, positioning?: string, category?: string }]",
                indirect: "[{ name: string, url?: string, positioning?: string, category?: string }]"
            },
            painPoints: {
                inferred: "[string] - Likely challenges based on industry/stage/size",
                evidenceBased: "[string] - Challenges with specific evidence from news/data",
                confidence: "high | medium | low"
            },
            techStack: {
                frontend: "[string] - Frontend technologies",
                backend: "[string] - Backend technologies (inferred from GitHub if available)",
                infrastructure: "[string] - Infrastructure/cloud technologies",
                analytics: "[string] - Analytics/monitoring tools"
            },
            buyingSignals: {
                signals: "[{ signal: string, impact: 'positive' | 'negative', weight: 'high' | 'medium' | 'low' }]",
                score: "number 0-100 - Overall buying readiness score",
                timing: "now | soon | later | unknown",
                recommendation: "string - Brief recommendation for outreach timing"
            },
            outreachAngles: {
                personalized: "[{ hook: string, painPoint: string, connection: string, proofPoint: string, cta: string }]",
                generic: "[{ hook: string, painPoint: string, connection: string, proofPoint: string, cta: string }]"
            }
        },
        instructions: [
            `1. Parse the research data from the handoff`,
            `2. Analyze the company based on scraped homepage, news articles, GitHub data, and tech stack`,
            `3. Generate a comprehensive sales intelligence analysis following the schema above`,
            `4. Save the analysis JSON to: ${analysisPath}`,
            `5. Re-run the tool to generate the final dossier with your analysis`
        ]
    };
}
