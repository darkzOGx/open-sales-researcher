import type { Page, Profile, Snapshot } from './core.js'

export const demoDate = '2026-12-14T14:00:00.000Z'
export const previousDate = '2026-12-07T14:00:00.000Z'
export const defaults: Profile[] = [
  {
    id: 'cloud',
    name: 'Cloud migration',
    offer:
      'Help platform teams move production workloads to Kubernetes with migration planning and cutover support.',
    buyer: 'Head of Platform',
    signals: ['Kubernetes', 'cloud migration', 'platform engineer', 'data center exit'],
    exclusions: ['paused new vendor evaluations', 'migration consulting for clients'],
  },
  {
    id: 'payroll',
    name: 'Global payroll',
    offer: 'Help people teams run payroll when they hire in new countries.',
    buyer: 'Head of People',
    signals: ['international payroll', 'first employees', 'payroll manager', 'global payroll'],
    exclusions: ['paused new vendor evaluations', 'signed a payroll contract'],
  },
]

type Example = [string, string, string, string, string | null, string, string?, string?]
// Handwritten fixtures. No network requests or redirects to real businesses.
const examples: Example[] = [
  [
    'northstar',
    'Northstar Labs',
    'Developer infrastructure for distributed engineering teams.',
    'Engineering blog',
    '2026-12-12',
    'We’re moving 40 production services from ECS to Kubernetes in Q1. Our first cutover is scheduled for February.',
    'Our platform team runs 40 services on Amazon ECS.',
    '40 services moving to Kubernetes',
  ],
  [
    'layers',
    'Layers',
    'Collaboration software for digital product teams.',
    'Careers',
    '2026-12-11',
    'We’re hiring a senior platform engineer to lead our cloud migration and build our first Kubernetes clusters.',
    'Our distributed engineering team builds software for product designers.',
    'Hiring a platform engineer for the migration',
  ],
  [
    'meridian',
    'Meridian',
    'Payments and reporting for online retailers.',
    'Company news',
    '2026-12-09',
    'We have announced a data center exit for March and will migrate our payment systems to a managed cloud environment.',
    'Our operations team manages two regional data centers.',
    'Data center exit scheduled for March',
  ],
  [
    'orbit',
    'Orbit Logistics',
    'Freight visibility and dispatch software.',
    'Engineering blog',
    '2026-12-02',
    'We are migrating our dispatch platform to Kubernetes and will launch the first region in January.',
    undefined,
    'Moving dispatch to Kubernetes',
  ],
  [
    'fieldwork',
    'Fieldwork',
    'Field service scheduling for commercial operators.',
    'Company news',
    '2026-12-10',
    'We’re hiring our first employees in Spain and Portugal in February. Both teams will work remotely.',
    'Our people team is based in Toronto.',
    'First employees in Spain and Portugal',
  ],
  [
    'loomline',
    'Loomline',
    'Operations software for apparel brands.',
    'Careers',
    '2026-11-27',
    'We are hiring a global payroll manager to launch international payroll in six markets.',
    undefined,
    'Hiring for international payroll',
  ],
  [
    'cove',
    'Cove Health',
    'Appointment scheduling and clinic management software.',
    'Newsroom',
    '2026-11-24',
    'We opened a new office in Chicago to support our regional care network.',
  ],
  [
    'prism',
    'Prism Analytics',
    'Streaming data analytics for manufacturers.',
    'Product updates',
    '2026-05-06',
    'We launched a new Kubernetes cluster for our real-time analytics service in May.',
  ],
  [
    'pine',
    'Pine & Co.',
    'Digital operations and implementation services.',
    'Careers',
    null,
    'We’re hiring a platform engineer to manage cloud migration projects.',
  ],
  [
    'forma',
    'Forma',
    'Product design tools for manufacturers.',
    'Company news',
    null,
    'We are launching a Kubernetes initiative for our internal teams.',
  ],
  [
    'relay',
    'Relay Systems',
    'Industrial scheduling and machine monitoring.',
    'Vendor policy',
    '2026-11-26',
    'We have paused new vendor evaluations until April 2027 across all departments.',
  ],
  [
    'summit',
    'Summit Works',
    'A consultancy offering migration consulting for clients.',
    'Company news',
    '2026-11-12',
    'We provide migration consulting for clients across Europe. We signed a payroll contract through 2028.',
  ],
]

const make = ([id, name, description, kind, date, passage, before, headline]: Example) => {
  const domain = id + '.example'
  const home: Page = {
    url: 'https://' + domain + '/',
    title: name,
    kind: 'Homepage',
    status: 'ok',
    publishedAt: null,
    passages: [description],
  }
  const page: Page = {
    url: home.url + kind.toLowerCase().replaceAll(' ', '-') + '/update',
    title: headline || kind,
    kind,
    status: 'ok',
    publishedAt: date,
    passages: [passage],
  }
  const oldPage: Page = before
    ? {
        ...page,
        title: 'Team update',
        url: home.url + 'news/team',
        publishedAt: '2026-11-18',
        passages: [before],
      }
    : page
  const checks: Snapshot[] = [
    { domain, name, checkedAt: demoDate, pages: [home, page] },
    { domain, name, checkedAt: previousDate, pages: [home, oldPage] },
  ]
  return { domain, checks }
}
export const examplesByDomain = new Map(examples.map(make).map(({ domain, checks }) => [domain, checks]))
