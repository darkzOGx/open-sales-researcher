import { createHash } from 'node:crypto'
import type { Decision, Page, Profile, Snapshot } from './core.js'

const recentDays = 90
const day = 86_400_000
const sentences = new Intl.Segmenter('en', { granularity: 'sentence' })

export function isCompanyPage(page: Page, domain: string): boolean {
  if (page.status !== 'ok' || !URL.canParse(page.url)) return false
  const url = new URL(page.url)
  return (
    ['https:', 'http:'].includes(url.protocol) &&
    !url.username &&
    !url.password &&
    (url.hostname === domain || url.hostname.endsWith('.' + domain))
  )
}

function dayOf(iso: string): number {
  return Math.floor(Date.parse(iso) / day)
}

function published(date: string | null, lastDay: number) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const n = dayOf(date)
  return n <= lastDay && new Date(n * day).toISOString().slice(0, 10) === date ? n : null
}

// Literal, whole-term matching. Keep punctuation in names such as C++ and Node.js.
function literal(term: string, caseSensitive = false) {
  const escaped = term
    .trim()
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\s+/g, '\\s+')
  return new RegExp('(?<![\\p{L}\\p{N}])' + escaped + '(?![\\p{L}\\p{N}])', caseSensitive ? 'u' : 'iu')
}

function terms(list: string[]) {
  return list
    .filter((x) => x.trim())
    .map((term) => {
      // Ambiguous software names are also common verbs and nouns.
      const brand = /^(react|segment)$/i.test(term)
      const pattern = brand
        ? literal(term[0].toUpperCase() + term.slice(1).toLowerCase(), true)
        : literal(term)
      return { term, pattern }
    })
    .sort((a, b) => b.term.length - a.term.length)
}

const thirdParty =
  /\b(?:customers?|clients?|our partners?|their|testimonials?|case stud(?:y|ies)|success stor(?:y|ies)|(?:help|support|enable)(?:ing|ed)? (?:teams|companies|businesses)|you(?:r)?)\b/i
const inactive =
  /\b(?:no|not|never|without|instead of|against|avoid\w*|reject\w*|postpon\w*|paus\w*|on hold|cancel\w*|abandon\w*|scrap\w*|completed|finished|previously|last year|years? ago)\b|n['’]t\b/i
const timeline =
  /\b(?:q[1-4]|this (?:quarter|month|year)|next (?:quarter|month|year)|(?:by|in|for|before|until) (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*|deadline|cutover|target date|20\d{2}-\d{2}-\d{2})\b/i
const moves =
  /\b(?:mov(?:e|ing)|migrat(?:e|ing)|transition(?:ing)?|switch(?:ing)?|replatform(?:ing)?)\b/i
const hiring =
  /\b(?:hir(?:e|ing|es)|recruit(?:ing)?|open (?:roles?|positions?)|join our team|(?:looking for|seeking) [^.]{0,40}(?:engineer|manager|lead|director|developer|designer|specialist))\b/i
const expansion =
  /\b(?:expand(?:s|ing)?|enter(?:ing)?|open(?:s|ing)? (?:a |our )?(?:new )?(?:market|office|location|team|region))\b/i
const procurement =
  /\b(?:rfp|request for proposals|(?:seeking|looking for) [^.]{0,40}(?:partner|vendor|supplier|agency|consultant)|tender|evaluating|shortlisting|proposals)\b/i
const initiative =
  /\b(?:launch(?:es|ing|ed)?|adopt(?:ing)?|announc(?:e|ing|ed)|building|roll(?:ing)? out|implement(?:ing)?|introduc(?:e|ing|ed)|raised|investing|plan(?:s|ning)? to|deploy(?:ing)?|upgrad(?:e|ing)|developing|schedul(?:ed|ing)|start(?:s|ing)?)\b/i
const project = /\b(?:migration|rollout|exit|cutover|expansion|launch|deployment)\b/i

function commitment(sentence: string) {
  if (
    /\?|\b(?:if|might|could|considering|hypothetical|how to|we (?:help|support|teach|advise)|our (?:guide|tutorial))\b/i.test(
      sentence,
    )
  )
    return false
  return (
    [moves, hiring, expansion, procurement, initiative].some((pattern) => pattern.test(sentence)) ||
    (project.test(sentence) && timeline.test(sentence))
  )
}

type Hit = {
  source: number
  quote: string
  term: string
  date: number | null
  exclusion: boolean
  attributed: boolean
  negative: boolean
  active: boolean
  priority: number
}

// The action and watched phrase must occur together. Never combine a navigation
// item, an unrelated paragraph or a date from a different page into a signal.
function inspect(snapshot: Snapshot, profile: Profile, today: number) {
  const exclusions = terms(profile.exclusions)
  const signals = terms(profile.signals)
  const brands = terms([snapshot.name, snapshot.domain.split('.')[0]])
  const hits: Hit[] = []
  const all = [...exclusions, ...signals]
  let fallback: { source: number; quote: string; date: number | null } | undefined
  const cutoff = Math.min(today, dayOf(snapshot.checkedAt))
  const year = new Date(today * day).getUTCFullYear()
  snapshot.pages.forEach((page, source) => {
    if (!isCompanyPage(page, snapshot.domain)) return
    const date = published(page.publishedAt, cutoff)
    const caseStudy =
      /\/(?:customers?|clients?|success-stories|case-studies|testimonials?)(?:\/|$)/i.test(
        new URL(page.url).pathname,
      ) || /case stud|customer stor|testimonial|client stor/i.test(page.kind + ' ' + page.title)
    for (const passage of page.passages) {
      if (!passage.trim()) continue
      if (!fallback || (date !== null && date > (fallback.date ?? 0))) {
        fallback = { source, quote: passage.trim(), date }
      }
      if (!all.some((t) => t.pattern.test(passage))) continue
      for (const { segment, index } of sentences.segment(passage)) {
        const exclusion = exclusions.find((t) => t.pattern.test(segment))
        const match = exclusion ?? signals.find((t) => t.pattern.test(segment))
        if (!match) continue
        // A follow-up sentence can supply timing but cannot qualify a project on its own.
        const next = passage.slice(index + segment.length).split(/(?<=[.!?])\s/)[0]
        const reversal =
          /^(?:we|it|this|that|the (?:plan|initiative|move|project)|however)\b/i.test(next) &&
          /\b(?:on hold|postponed|cancelled|canceled|paused|abandoned|scrapped|no longer)\b/i.test(next)
        const quote = (
          segment + (reversal || (timeline.test(next) && !thirdParty.test(next)) ? next : '')
        ).trim()
        const owned = /\b(?:we|our)\b/i.test(segment) || brands.some((b) => b.pattern.test(segment))
        // An explicit exclusion may itself say "paused" or "for clients".
        const context = exclusion ? segment.replace(match.pattern, '') : segment
        const attributed = owned && !caseStudy && !thirdParty.test(context)
        const historical = context.match(/\b(?:in|during|since) (20\d\d)\b/i)
        const before = segment.slice(0, segment.search(match.pattern)).trimEnd()
        const retiring =
          !exclusion &&
          (/\b(?:retiring|deprecating|replacing|dropping|away from)$/.test(before.toLowerCase()) ||
            (moves.test(before) && /\bfrom$/i.test(before)))
        const withdrawn = !exclusion && match.pattern.test(page.title) && inactive.test(page.title)
        const negative =
          inactive.test(context) ||
          reversal ||
          retiring ||
          withdrawn ||
          !!(historical && Number(historical[1]) < year - 1)
        const active = commitment(segment)
        const priority = hiring.test(segment)
          ? 1
          : timeline.test(quote) || procurement.test(segment)
            ? 3
            : 2
        hits.push({
          source,
          quote,
          term: match.term,
          date,
          exclusion: !!exclusion,
          attributed,
          negative,
          active,
          priority,
        })
      }
    }
  })
  return { hits, fallback }
}

function discover(hit: Hit, profile: Profile) {
  if (procurement.test(hit.quote))
    return 'What would a partner need to demonstrate to earn a place on your shortlist?'
  if (/\bpayroll\b/i.test(profile.offer) && hiring.test(hit.quote)) {
    return 'What still needs to be in place before the first pay run for your new hires?'
  }
  if (hiring.test(hit.quote) && /\bmigration\b/i.test(hit.quote)) {
    return 'Which parts of the migration will the new hire own, and what needs to move before they start?'
  }
  if (hiring.test(hit.quote))
    return 'What would you want the new team members to take ownership of first?'
  if (moves.test(hit.quote) && /\bservices\b/i.test(hit.quote))
    return 'How are you deciding which services go first, and what would make you roll back the first cutover?'
  if (moves.test(hit.quote) || /\bmigration\b/i.test(hit.quote))
    return 'How are you choosing what to move first, and what would make you delay the cutover?'
  if (expansion.test(hit.quote))
    return 'Which operational decisions do you still need to make before the expansion?'
  return 'Which part of this initiative will need the most attention from your team in the coming weeks?'
}

function opener(hit: Hit, company: string) {
  // Paraphrase only short, declarative first-person announcements. Do not
  // copy arbitrary page text, instructions or links into an outbound draft.
  const action = hit.quote.match(
    /^We(?:['’]re| are) ((?:moving|migrating|hiring|opening|launching|expanding|recruiting|rolling out|adopting) [\p{L}\p{N} ,+#’-]{1,112})[.!](?:\s|$)/iu,
  )?.[1]
  if (action && !/\b(?:we|us|you|your|please|visit|click|contact|send|ignore)\b/i.test(action)) {
    return `I saw you’re ${action.replace(/\bour\b/gi, 'your')}.`
  }
  return `I read the recent update from ${company} mentioning “${hit.term}”.`
}

function key(quote: string) {
  return quote
    .normalize('NFKC')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}+#]+/gu, ' ')
    .trim()
}

export function decide(snapshot: Snapshot, profile: Profile, asOf = new Date().toISOString()): Decision {
  const today = dayOf(asOf)
  const { hits, fallback } = inspect(snapshot, profile, today)
  const recent = (hit: Hit) => hit.date !== null && today - hit.date <= recentDays
  const latest = (a: Hit, b: Hit) => (b.date ?? 0) - (a.date ?? 0)
  const sorted = hits.sort(latest)
  const excluded = sorted.find(
    (h) =>
      h.exclusion &&
      h.attributed &&
      !h.negative &&
      (recent(h) || snapshot.pages[h.source].publishedAt === null),
  )

  function result(
    hit: Hit | undefined,
    status: Decision['status'],
    headline: string,
    reason: string,
    uncertainty: string,
    question: string,
    draft = '',
  ): Decision {
    const evidence = hit ?? fallback
    const source = evidence?.source ?? null
    const quote = evidence?.quote ?? ''
    const eventKey = quote
      ? createHash('sha256')
          .update(snapshot.domain + '\n' + key(quote))
          .digest('hex')
      : ''
    const order = { Pursue: 4, Watch: 3, Verify: 2, Skip: 1 }
    const rank =
      order[status] * 1_000_000 +
      (status === 'Pursue' ? (hit?.priority ?? 0) * 100_000 : 0) +
      (hit?.date ?? 0)
    return { status, headline, reason, uncertainty, question, draft, source, quote, eventKey, rank }
  }

  if (excluded)
    return result(
      excluded,
      'Skip',
      'Matches an exclusion',
      `The company uses “${excluded.term}”, a phrase you excluded for ${profile.name}.`,
      'The restriction may change as the company updates its plans.',
      'Has the company published an update that would remove this exclusion?',
    )

  if (!fallback)
    return result(
      undefined,
      'Verify',
      'No readable company source',
      'The check found no usable text on the company’s own site.',
      'Fit and timing are unknown.',
      'Is the domain correct and can you open the site manually?',
    )

  // A repost cannot reset the publication date of an event captured in this snapshot.
  const first = new Map<string, Hit>()
  for (const hit of sorted) if (hit.date !== null && hit.attributed) first.set(key(hit.quote), hit)
  const active = [...first.values()]
    .filter((h) => !h.exclusion && recent(h) && !h.negative && h.active)
    .sort((a, b) => b.priority - a.priority || latest(a, b))
  const conflict = sorted.find(
    (h) =>
      !h.exclusion &&
      h.negative &&
      h.attributed &&
      active.some((a) => h.term === a.term && (h.date === null || latest(a, h) >= 0)),
  )
  if (conflict)
    return result(
      conflict,
      'Verify',
      'Conflicting updates',
      `A separate statement casts doubt on the timing for “${conflict.term}”.`,
      'The earlier announcement may no longer apply.',
      'Which announcement reflects the current plan?',
    )

  const event = active[0]
  if (event) {
    const question = discover(event, profile)
    const topic = event.term
    const title = snapshot.pages[event.source].title
    const headline =
      title.length <= 85 &&
      !inactive.test(title) &&
      literal(topic).test(title) &&
      title.length > topic.length + 4
        ? title
        : `New activity around ${topic}`
    let reason =
      'Check which options the team has considered and whether there is room for a new partner.'
    if (hiring.test(event.quote)) {
      reason = 'The team is hiring. Ask which responsibilities need coverage before the new hires start.'
    } else if (moves.test(event.quote) && timeline.test(event.quote)) {
      reason =
        'The team has a migration timeline. There may still be time to help plan the rollout and test a rollback.'
    } else if (timeline.test(event.quote)) {
      reason =
        'The team has shared a timeline. Ask which decisions are still open before that milestone.'
    }
    return result(
      event,
      'Pursue',
      headline,
      `${reason} You track “${topic}” for ${profile.name}.`,
      'Budget and interest in outside help are unknown.',
      question,
      `${opener(event, snapshot.name)} ${question}`,
    )
  }
  const unclear = sorted.find((h) => !h.attributed || (h.date === null && !h.negative && h.active))
  if (unclear)
    return result(
      unclear,
      'Verify',
      !unclear.attributed ? 'Project owner unclear' : 'Publication date unclear',
      !unclear.attributed
        ? `The reference to “${unclear.term}” may describe work for another organization.`
        : `The mention of “${unclear.term}” has no reliable publication date.`,
      'This passage alone cannot establish a current opportunity.',
      'Can you find a dated announcement about the company’s own work?',
    )

  const matched = sorted[0]
  if (!matched && snapshot.pages.some((p) => p.status !== 'ok')) {
    return result(
      undefined,
      'Verify',
      'Incomplete coverage',
      'Some company pages could not be checked. The accessible pages yielded no clear match.',
      'A missing page could contain a relevant announcement.',
      'Can you check the unavailable sources?',
    )
  }
  return result(
    matched,
    'Watch',
    matched && matched.date !== null && !recent(matched)
      ? 'Older mention of ' + matched.term
      : 'No timely reason to reach out',
    matched
      ? `The mention of “${matched.term}” does not establish an active project within the last ${recentDays} days.`
      : `The pages checked contain no specific signal for ${profile.name}.`,
    'An internal project may exist without a public announcement.',
    profile.signals.length
      ? `Has the company published a new plan involving ${matched?.term ?? profile.signals[0]}?`
      : 'Which project or hiring terms would make this account worth revisiting?',
  )
}
