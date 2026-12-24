export const FALLBACK_PROFILES = [
  {
    id: 'general',
    label: 'General Website',
    badge: 'General Website Check',
    description: 'Marketing sites, portfolios, landing pages, and small-business web builds.',
    sample_reply:
      "Great questions! Let's confirm 5 pages total (Home, About, Services, Blog, Contact). Target launch is 2027-02-10, with first draft review on 2027-01-25. Budget is $3,500 fixed fee. We will provide final copy, brand logo, and domain login by 2027-01-12. We need a CMS (Sanity) so our team can edit blog posts. Sign-off is Lighthouse above 90 and mobile testing on iOS/Android.",
    check_count: 3,
  },
  {
    id: 'ecommerce',
    label: 'E-Commerce Store',
    badge: 'E-Commerce Check',
    description: 'Online storefronts, catalogs, checkout flows, and physical or digital retail.',
    sample_reply:
      "Here are the missing details: we have 45 SKUs across 4 candle categories. Use Razorpay as the payment gateway (UPI + cards). Flat ₹99 shipping across India, free above ₹1,500, and 18% GST included in prices. Returns are allowed within 7 days for damaged items only. Inventory can be managed manually in the admin panel (no external ERP sync). Target launch is 2027-02-01 and fixed budget is ₹65,000. We'll send product photos by 2027-01-10.",
    check_count: 5,
  },
  {
    id: 'saas',
    label: 'SaaS MVP',
    badge: 'SaaS MVP Check',
    description: 'Multi-user web apps, dashboards, B2B tools, and subscription platforms.',
    sample_reply:
      'Answers for the SaaS MVP: we need Google OAuth + email/password login with 3 roles (Admin, Editor, Viewer). Billing uses Stripe subscriptions (Free, Pro $29/mo, Team $99/mo). Yes, multi-tenant workspaces with strict org-level data isolation are required. Core integrations are Slack webhooks and Resend for transactional emails. Users must export reports as CSV and PDF. Target beta launch is 2027-03-01 with $9,000 fixed budget.',
    check_count: 5,
  },
  {
    id: 'mobile',
    label: 'Mobile App',
    badge: 'Mobile App Check',
    description: 'iOS, Android, and cross-platform native or React Native / Flutter apps.',
    sample_reply:
      'Confirming mobile details: build for both iOS and Android using React Native. Push notifications are required for booking reminders and status updates (Firebase Cloud Messaging). Basic offline support is needed so users can view saved bookings without internet, syncing when back online. Our company already owns both the Apple Developer and Google Play Console accounts and will handle store review ownership. Target beta is 2027-02-20 with a $7,500 fixed budget.',
    check_count: 4,
  },
];
