export const PROMPTS = {
    COMPANY_PROFILE: `
You are a B2B sales research analyst. Analyze the following scraped website data and provide a structured company profile.

<scraped_data>
{{scrapedData}}
</scraped_data>

<enrichment_data>
{{enrichmentData}}
</enrichment_data>

Respond with a JSON object containing:
{
  "summary": "2-3 sentence company overview",
  "industry": "Primary industry vertical",
  "stage": "startup | growth | enterprise",
  "businessModel": "How they make money",
  "targetCustomer": "Who they sell to",
  "uniqueValue": "Their key differentiator"
}
`,

    PAIN_POINTS: `
You are a sales strategist specializing in identifying business pain points.

Based on this company data:
<company_data>
{{companyData}}
</company_data>

And their recent news/activity:
<news>
{{news}}
</news>

And their job postings:
<careers>
{{careers}}
</careers>

Infer their likely business challenges. Look for signals like:
- Rapid hiring in specific areas (scaling pains)
- Leadership changes (strategic shifts)
- Product announcements (competitive pressure)
- Funding rounds (growth pressure)
- Negative reviews (operational issues)

Respond with JSON:
{
  "painPoints": [
    {
      "pain": "Description of the pain point",
      "evidence": "What signal suggests this",
      "confidence": "high | medium | low",
      "relevance": "Why this matters for outreach"
    }
  ],
  "evidenceBased": ["List of raw evidence strings"],
  "inferred": ["List of inferred pains"],
  "confidence": "high | medium | low"
}
`,

    COMPETITORS: `
Identify competitors for this company based on their positioning:

<company_profile>
{{profile}}
</company_profile>

<value_propositions>
{{valueProps}}
</value_propositions>

Return JSON with direct competitors (same solution) and indirect competitors (alternative solutions).
`,

    BUYING_SIGNALS: `
Evaluate buying signals for this prospect:

<company_data>
{{allData}}
</company_data>

Score their likelihood to buy (0-100) based on:
- Recent funding (budget availability)
- Hiring velocity (growth mode)
- Tech stack maturity (readiness)
- Pain point severity (urgency)
- Decision maker accessibility
`,

    OUTREACH_ANGLES: `
Generate personalized outreach angles for this prospect:

<full_dossier>
{{dossier}}
</full_dossier>

Create 3-5 unique angles that connect their pain points to our solution.
`
};
