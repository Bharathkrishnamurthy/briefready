export const FALLBACK_SAMPLES = [
  {
    id: 'vague-website',
    label: 'Vague Website',
    channel: 'WhatsApp',
    summary: 'Ultra-short ambiguous request with zero scope boundaries',
    text: "Hey! We need to build a modern website quickly for our new consulting firm. Keep it clean and simple, SEO-friendly, maybe a contact form etc. We'll share the content later. Please handle everything ASAP on a reasonable budget!",
  },
  {
    id: 'ecommerce-redesign',
    label: 'E-Commerce Redesign',
    channel: 'Email',
    summary: 'Concrete features mixed with missing assets & fuzzy deadline',
    text: "Hi team, we want a redesign of our Shopify store before next week-ish.\nMust include search, filtering, shopping cart, Razorpay checkout, and order tracking.\nLook and feel should be premium and sleek—similar to Apple's store.\nOur team will provide product photos later. Looking for a fast turnaround and affordable price.",
  },
  {
    id: 'saas-mvp',
    label: 'SaaS MVP',
    channel: 'Slack',
    summary: 'Technical hints mixed with open-ended scope',
    text: "Need a SaaS MVP built with React, FastAPI, and PostgreSQL.\nUsers should have Google login, an analytics dashboard, CSV export, and notifications.\nMake sure it's scalable and robust with a basic billing integration (Stripe).\nTarget launch is Q1 2027. Logo and brand guidelines are TBD.",
  },
  {
    id: 'booking-app',
    label: 'Mobile Booking App',
    channel: 'WhatsApp',
    summary: 'Cross-platform clinic booking lead with vague extras',
    text: 'Can you build an iOS and Android app for our dental clinic?\nPatients need appointment booking, calendar sync, and WhatsApp notifications.\nAdd a few screens for doctor profiles, reviews, and things like reminders etc.\nBudget is flexible. Need a working prototype soon—whatever works for you on design.',
  },
  {
    id: 'detailed-brief',
    label: 'Detailed Brief',
    channel: 'Formal RFP',
    summary: 'Well-scoped request showing high Confirmed ratio',
    text: 'Project: 5-page marketing website redesign built in Next.js and Tailwind, deployed on Vercel.\nDeliverables: Home page, About page, Pricing page, Contact page, and Blog (CMS via Sanity).\nFeatures: contact form, newsletter signup, and GA4 tracking. WCAG 2.1 AA accessibility required.\nTimeline: Draft review by 2027-01-15, final launch by 2027-02-01.\nBudget: $4,500 fixed fee.\nResponsibilities: Client will provide final copy, logo, and domain credentials by 2027-01-05.\nDefinition of done: Lighthouse score above 90, zero critical bugs, and UAT sign-off from marketing lead.',
  },
];
