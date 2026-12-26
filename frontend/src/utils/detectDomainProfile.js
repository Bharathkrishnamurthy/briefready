const PROFILE_SIGNALS = [
  {
    id: 'mobile',
    label: 'Mobile App',
    patterns: [
      /\bios\b/i,
      /\bandroid\b/i,
      /\bplay\s+store\b/i,
      /\bapp\s+store\b/i,
      /\bmobile\s+app\b/i,
      /\bpush\s+notification[s]?\b/i,
    ],
  },
  {
    id: 'ecommerce',
    label: 'E-Commerce Store',
    patterns: [
      /\bshopify\b/i,
      /\bskus?\b/i,
      /\bcart\b/i,
      /\bcheckout\b/i,
      /\bupi\b/i,
      /\bcod\b/i,
      /\bshiprocket\b/i,
      /\bgst\b/i,
      /\bshipping\b/i,
      /\breturn\s+policy\b/i,
    ],
  },
  {
    id: 'saas',
    label: 'SaaS MVP',
    patterns: [
      /\bsaas\b/i,
      /\bmvp\b/i,
      /\brbac\b/i,
      /\bmulti[- ]?tenant\b/i,
      /\bsubscription[s]?\b/i,
      /\bstripe\b/i,
      /\boauth\b/i,
      /\bworkspace[s]?\b/i,
    ],
  },
];

/**
 * Lightweight deterministic keyword classifier that suggests a domain profile
 * without ever silently overwriting the user's explicit selection.
 */
export function detectDomainProfile(text) {
  if (!text || text.trim().length < 12) return null;

  let best = null;
  for (const profile of PROFILE_SIGNALS) {
    const matched = profile.patterns.filter((re) => re.test(text)).length;
    if (matched === 0) continue;
    if (!best || matched > best.score) {
      best = { id: profile.id, label: profile.label, score: matched };
    }
  }
  return best;
}
