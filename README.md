# Open-Sales-Researcher

<div align="center">

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-3178c6.svg)
![Node](https://img.shields.io/badge/Node.js-20+-339933.svg)

**Autonomous AI-powered company research for B2B sales teams**

[Quick Start](#-quick-start) • [AI Assistants](#-get-started-with-ai-assistants) • [Interactive Mode](#-interactive-mode) • [LLM Providers](#-llm-providers) • [Configuration](#%EF%B8%8F-configuration)

</div>

---

## What is Open-Sales-Researcher?

Open-Sales-Researcher is an autonomous agent that takes a company URL and produces a comprehensive research dossier in seconds. It scrapes websites, enriches data from external sources, and uses LLMs to synthesize actionable sales intelligence.

**Input:** `https://acme.com`

**Output:** A structured dossier with company profile, pain points, tech stack, competitors, buying signals, and personalized outreach angles.

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Scraper   │────▶│  Enricher   │────▶│  Analyzer   │────▶│   Output    │
│  (Puppeteer)│     │ (News, Git) │     │    (LLM)    │     │ (MD/JSON)   │
└─────────────┘     └─────────────┘     └─────────────┘     └─────────────┘
```

---

## Features

- **Deep Website Scraping** — Extracts homepage, about, pricing, team, careers, and blog
- **News Enrichment** — Pulls recent news via Tavily API with company-specific filtering
- **Tech Stack Detection** — Identifies technologies via GitHub analysis and HTML inspection
- **Social Media Enrichment** — Instagram, TikTok, LinkedIn, Twitter profiles via RapidAPI
- **LLM-Powered Analysis** — Infers pain points, competitors, and buying signals
- **Multiple Outputs** — Markdown reports, structured JSON, CRM-ready formats
- **Provider Agnostic** — Works with OpenAI, Anthropic, Google, Ollama, and more
- **Universal AI Assistant Support** — Works with any coding assistant (Claude Code, Cursor, Copilot, etc.)
- **Interactive Mode** — Guided prompts for URL input and options

---

## Installation

```bash
# Clone the repository
git clone https://github.com/darkzOGx/open-sales-researcher.git
cd open-sales-researcher

# Install dependencies
npm install

# Copy environment template and add your API keys
cp .env.example .env
```

### Prerequisites

- Node.js 20 or higher
- Chromium (installed automatically with Puppeteer)
- At least one LLM provider API key OR a coding assistant (Claude Code, Cursor, etc.)

### Environment Variables

Create a `.env` file with your API keys:

```bash
# Required for news enrichment
TAVILY_API_KEY=tvly-...

# LLM Provider (choose one, or use AI assistant mode)
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...

# Social Media Enrichment (RapidAPI)
RAPIDAPI_KEY=your-rapidapi-key

# Optional
GITHUB_TOKEN=ghp_...
```

---

## Quick Start

### Option 1: Interactive Mode (Recommended for first-time users)

```bash
npx tsx src/index.ts -i
```

This starts a guided session that prompts you for the company URL and options.

### Option 2: Direct URL

```bash
npx tsx src/index.ts https://stripe.com
```

### Option 3: With a Coding Assistant

If you're running inside Claude Code, Cursor, or another AI IDE, the tool uses your assistant for analysis — no additional API key needed.

---

## Get Started with AI Assistants

The easiest way to use Open-Sales-Researcher is through an AI coding assistant. No LLM API keys required — your assistant handles the analysis.

### Supported Assistants

- **Claude Code** (Anthropic)
- **Cursor** (Cursor Inc)
- **GitHub Copilot** (Microsoft)
- **Windsurf** (Codeium)
- **Cline, Aider, Continue** (VS Code extensions)
- **Amazon Q Developer** (AWS)
- Any other AI coding assistant that can run terminal commands

### Step-by-Step Guide

1. **Open your AI assistant** in the `open-sales-researcher` directory
2. **Tell it to run the research command** with your target company URL
3. **The assistant will automatically:**
   - Execute the scraping and enrichment phases
   - Parse the research data from the handoff
   - Generate comprehensive sales intelligence analysis
   - Save the analysis and run the final output command
   - Present you with the completed dossier

### Example Prompts

Copy and paste any of these prompts into your AI assistant:

#### Basic Research Commands

```
Run npx tsx src/index.ts https://stripe.com
```

```
Research https://hubspot.com using the sales researcher tool
```

```
Execute the company research tool on https://notion.so
```

```
npx tsx src/index.ts https://linear.app
```

#### Research with Context

```
I want to research Salesforce as a potential competitor. Run:
npx tsx src/index.ts https://salesforce.com
```

```
We're targeting fintech companies. Research this prospect:
npx tsx src/index.ts https://plaid.com
```

```
Run the sales researcher on https://figma.com and summarize the key outreach angles when done
```

#### Batch Research

```
Research these three companies one by one:
1. npx tsx src/index.ts https://slack.com
2. npx tsx src/index.ts https://discord.com
3. npx tsx src/index.ts https://teams.microsoft.com

Summarize the competitive landscape when done.
```

#### Interactive Mode

```
Start the interactive sales researcher: npx tsx src/index.ts -i
```

```
Run npx tsx src/index.ts -i and help me research multiple companies
```

### What Happens Behind the Scenes

When you run a research command through your AI assistant:

```
You: "Run npx tsx src/index.ts https://acme.com"
                    │
                    ▼
┌─────────────────────────────────────────────────────────────┐
│  Phase 1: Tool scrapes website                              │
│  Phase 2: Tool enriches with news, GitHub, social media    │
│  Phase 3: Tool outputs handoff data                         │
└─────────────────────────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────────┐
│  AI Assistant automatically:                                │
│  • Parses the research data                                 │
│  • Generates analysis (company profile, pain points, etc.)  │
│  • Saves analysis.json                                      │
│  • Runs the re-run command                                  │
└─────────────────────────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────────┐
│  Phase 4: Tool generates final dossier.md                   │
│  Output: Complete sales intelligence report                 │
└─────────────────────────────────────────────────────────────┘
```

### Tips for Best Results

- **Be specific about your goals** — Tell your assistant what you're looking for (competitor analysis, partnership opportunities, sales outreach)
- **Ask follow-up questions** — After the dossier is generated, ask your assistant to elaborate on specific sections
- **Request customization** — Ask for specific outreach email drafts, talking points, or objection handlers based on the research
- **Batch similar companies** — Research multiple companies in the same industry to identify patterns

### Example Follow-up Prompts

After the dossier is generated, try:

```
Based on this research, draft a cold email to their VP of Engineering
```

```
What are the top 3 pain points I should focus on in my sales pitch?
```

```
Compare this company's tech stack to the previous one we researched
```

```
Generate 5 personalized LinkedIn connection request messages for their leadership team
```

---

## Interactive Mode

Start an interactive session that guides you through the research process:

```bash
npx tsx src/index.ts -i
# or
npx tsx src/index.ts --interactive
```

The interactive session will:
1. Display a welcome banner
2. Prompt for the company URL (with validation)
3. Ask about verbose logging
4. Run the research automatically

```
============================================================
  OPEN SALES RESEARCHER
  Autonomous Sales Intelligence Tool
============================================================

Welcome! This tool researches companies and generates sales intelligence dossiers.

Enter the company URL to research: stripe.com
Enable verbose logging? [y/N]: n

Researching https://stripe.com...
Phase 1: Scraping...
Phase 2: Enriching...
Phase 3: Analyzing...
```

---

## AI Assistant Mode

When no LLM API key is configured, the tool enters **Assistant Mode** — designed to work seamlessly with any AI coding assistant.

### How It Works

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Run Tool      │────▶│  AI Assistant   │────▶│  Final Output   │
│  (Scrape/Enrich)│     │ (Analyze Data)  │     │  (Dossier.md)   │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

1. **Research** — Tool scrapes website and enriches with news/GitHub data
2. **Handoff** — Outputs structured data between `<<<ASSISTANT_HANDOFF_START>>>` markers
3. **Analysis** — Your AI assistant parses the data and creates analysis JSON
4. **Re-run** — Tool generates final dossier.md with the analysis

### Works With Any Assistant

No special configuration needed. The tool outputs a universal handoff format that any AI assistant can understand:

- **Claude Code** (Anthropic)
- **Cursor** (Cursor Inc)
- **GitHub Copilot** (Microsoft)
- **Windsurf** (Codeium)
- **Cline, Aider, Continue** (VS Code extensions)
- **Amazon Q Developer** (AWS)
- **Any other AI coding assistant**

### Example Output

When you run the tool without an LLM API key:

```
Researching https://stripe.com...
Phase 1: Scraping...
Phase 2: Enriching...
Phase 3: Analyzing...

<<<ASSISTANT_HANDOFF_START>>>
{
  "action": "ANALYZE_AND_RERUN",
  "researchData": { ... },
  "analysisPath": "output/stripe.com/.../analysis.json",
  "rerunCommand": "npx tsx src/index.ts https://stripe.com --analysis ..."
}
<<<ASSISTANT_HANDOFF_END>>>

======================================================================
AI ASSISTANT: Please analyze the research data above and:
======================================================================
1. Create analysis JSON following the schema
2. Save it to: output/stripe.com/.../analysis.json
3. Run: npx tsx src/index.ts "https://stripe.com" --analysis "..."
======================================================================
```

Your AI assistant will automatically:
1. Parse the research data from the handoff
2. Generate comprehensive analysis following the schema
3. Save the analysis JSON file
4. Run the re-run command to generate the final dossier

---

## CLI Reference

```bash
npx tsx src/index.ts [url] [options]

Arguments:
  url                    Target company URL (optional with -i flag)

Options:
  -i, --interactive      Start interactive session (prompts for URL)
  -v, --verbose          Enable verbose logging
  -a, --analysis <file>  Path to analysis JSON file (for AI assistant integration)
  -V, --version          Output the version number
  -h, --help             Display help for command
```

### Examples

```bash
# Interactive mode (single or batch URLs)
npx tsx src/index.ts -i

# Direct research
npx tsx src/index.ts https://stripe.com

# Research with pre-generated analysis (AI assistant workflow)
npx tsx src/index.ts https://stripe.com --analysis ./analysis.json

# Verbose output
npx tsx src/index.ts https://stripe.com -v
```

---

## LLM Providers

Open-Sales-Researcher supports all major LLM providers. Choose based on your needs:

| Provider | Best For | Cost | Setup Difficulty |
|----------|----------|------|------------------|
| **OpenAI** | Best overall quality | $$ | Easy |
| **Anthropic** | Complex reasoning | $$ | Easy |
| **Google Gemini** | Fast + cheap | $ | Easy |
| **Ollama** | Privacy / Free | Free | Medium |
| **Groq** | Speed | $ | Easy |
| **Together AI** | Open models | $ | Easy |
| **AI Assistant** | No extra API needed | Free | None |

### Using Without an LLM API Key

If no LLM API key is configured, the tool automatically uses "assistant mode" which:
1. Completes scraping and enrichment
2. Outputs structured data for your AI coding assistant to analyze
3. Waits for you to provide analysis via the `--analysis` flag

This allows you to use Claude Code, Cursor, or any AI assistant as your analysis engine.

---

## Configuration

### Environment Variables

Create a `.env` file in the project root:

```bash
# News Enrichment (Tavily)
TAVILY_API_KEY=tvly-...

# LLM Providers (set the one you're using)
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
GOOGLE_API_KEY=AI...

# Social Media Enrichment (RapidAPI) - enables Instagram, TikTok, LinkedIn, Twitter
RAPIDAPI_KEY=your-rapidapi-key

# Optional enrichment
GITHUB_TOKEN=ghp_...
```

### Social Media Enrichment

When `RAPIDAPI_KEY` is set, the tool automatically enriches company profiles with social media data:

| Platform | Data Retrieved |
|----------|---------------|
| **Instagram** | Profile info, follower count, recent posts, engagement metrics |
| **TikTok** | Profile info, video count, likes, recent videos with view counts |
| **LinkedIn** | Company profile, industry, employee count, recent posts |
| **Twitter** | Profile info, tweet count, recent tweets, engagement metrics |

The tool automatically searches for company profiles based on the domain name. You can also specify usernames directly via config.

**RapidAPI Setup:**
1. Create a free account at [RapidAPI](https://rapidapi.com)
2. Subscribe to these APIs (free tiers available):
   - [Instagram Scraper Stable API](https://rapidapi.com/thetechguy32744/api/instagram-scraper-stable-api)
   - [TikTok Scraper7](https://rapidapi.com/tikwm-tikwm-default/api/tiktok-scraper7)
   - [LinkedIn API8](https://rapidapi.com/rockapis-rockapis-default/api/linkedin-api8)
   - [Twitter241](https://rapidapi.com/davethebeast/api/twitter241)
3. Copy your RapidAPI key and add it to `.env`

### Output Structure

Research outputs are saved to:

```
output/
└── {domain}/
    └── {timestamp}/
        ├── data.json           # Full structured data
        ├── dossier.md          # Formatted report
        ├── research-data.json  # Raw scrape + enrichment (assistant mode)
        └── analysis.json       # AI-generated analysis (assistant mode)
```

---

## Sample Output

### Dossier (Markdown)

```markdown
# Company Research Dossier: Stripe

**URL:** https://stripe.com
**Generated:** 2026-01-02

---

## Executive Summary
Stripe is a global financial infrastructure company providing APIs and tools
for online payment processing...

- **Industry:** Financial Technology (FinTech)
- **Stage:** enterprise
- **Business Model:** Transaction-based fees plus subscription services

---

## Pain Points & Challenges
**Confidence:** high

- Scaling AI infrastructure for their new payment foundation model
- Regulatory compliance across 101+ countries for stablecoin accounts
- Competition from traditional payment processors entering developer space

---

## Buying Signals
**Score:** 88/100
**Timing:** now

- [positive] Launched AI foundation model for payments (high)
- [positive] Expanded stablecoin accounts to 101 countries (high)
- [positive] Active GitHub presence with 80 repositories (medium)

---

## Outreach Angles

### Congratulations on the AI payment model launch at Sessions
- **Connection:** Your expansion into AI-powered payments aligns with our expertise...
- **CTA:** Would you be open to a 15-minute call to discuss...
```

---

## Troubleshooting

### "TAVILY_API_KEY missing"

Ensure your `.env` file contains the Tavily API key and is in the project root:

```bash
TAVILY_API_KEY=tvly-dev-...
```

### "Analysis file not found"

When using `--analysis`, provide the full path to the JSON file:

```bash
npx tsx src/index.ts https://stripe.com --analysis "./output/stripe.com/2026-01-02.../analysis.json"
```

### AI assistant not completing the workflow

If your AI assistant doesn't automatically parse the handoff:
1. Copy the JSON between `<<<ASSISTANT_HANDOFF_START>>>` and `<<<ASSISTANT_HANDOFF_END>>>`
2. Ask your assistant to create an analysis following the schema
3. Save the analysis to the path shown in the output
4. Run the re-run command manually

---

## Development

```bash
# Install dependencies
npm install

# Run in development
npx tsx src/index.ts https://example.com

# Type check
npm run typecheck

# Build
npm run build
```

---

## Contributing

We welcome contributions! Please see our contributing guidelines for details.

### Areas for Contribution

- New enrichment sources (LinkedIn, Crunchbase, etc.)
- Output format templates (CRM integrations, Salesforce, HubSpot)
- LLM provider integrations
- Analysis schema improvements

---

## License

MIT License - see [LICENSE](LICENSE) for details.

---

<div align="center">

**[Back to Top](#open-sales-researcher)**

Made with TypeScript, Puppeteer, and AI

</div>
