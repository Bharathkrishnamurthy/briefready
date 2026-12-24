// Compact, stateless read-only brief snapshot encoder/decoder stored strictly in the URL hash.
// Format: #/share/d.<base64url(deflate-raw)> (modern browsers) OR #/share/j.<base64url(utf8-json)>

function bytesToBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64url) {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4);
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function buildClientSafeSnapshot({
  projectTitle,
  domainProfileLabel,
  analysis,
  briefFields,
  checklist,
  questions,
  replyHistory,
}) {
  const stats = analysis?.verification_stats || {};
  const reqs = (analysis?.requirements || []).filter((r) => r.id !== 'req-guardrail-test');

  return {
    v: 1,
    t: (projectTitle || analysis?.project_title || 'Project Brief').slice(0, 120),
    p: domainProfileLabel || analysis?.domain_profile_label || 'General Website',
    ca: new Date().toISOString(),
    st: {
      c: stats.confirmed_count || 0,
      u: stats.unclear_count || 0,
      m: stats.missing_count || 0,
      qv: stats.quotes_verified || 0,
      qc: stats.quotes_checked || 0,
    },
    req: reqs.map((r) => ({
      cat: r.category,
      title: r.title,
      detail: r.detail,
      status: r.status,
      quote: r.source_quote || r.user_resolution || null,
      turn: r.resolved_in_turn || null,
      user: Boolean(r.user_resolved),
      badge: r.domain_badge || null,
    })),
    bf: (briefFields || []).map((f) => ({
      label: f.label,
      value: f.value || 'To be confirmed',
      ok: Boolean(f.is_confirmed),
      quote: f.source_quote || null,
    })),
    chk: (checklist || []).map((c) => ({
      label: c.label,
      status: c.status,
      done: Boolean(c.done),
    })),
    qs: (questions || [])
      .filter((q) => q.included)
      .map((q) => ({
        question: q.question,
        risk: q.risk,
        why: q.why_it_matters || '',
      })),
    src: (analysis?.original_text || '').slice(0, 4000),
    th: (replyHistory || []).map((h) => ({
      turn: h.turnNumber,
      text: (h.replyText || '').slice(0, 1000),
      beforePct: h.beforePct,
      afterPct: h.afterPct,
      resolved: h.resolvedCount,
    })),
  };
}

export async function encodeShareSnapshot(snapshot) {
  const json = JSON.stringify(snapshot);
  const rawBytes = new TextEncoder().encode(json);

  if (typeof CompressionStream !== 'undefined') {
    try {
      const stream = new Blob([rawBytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      const buf = await new Response(stream).arrayBuffer();
      const compressed = new Uint8Array(buf);
      if (compressed.length < rawBytes.length) {
        return `d.${bytesToBase64Url(compressed)}`;
      }
    } catch {
      // fall back cleanly to raw json base64url
    }
  }
  return `j.${bytesToBase64Url(rawBytes)}`;
}

export async function decodeShareSnapshot(token) {
  if (!token || typeof token !== 'string') {
    throw new Error('Empty share snapshot token.');
  }
  const dotIdx = token.indexOf('.');
  if (dotIdx !== 1) {
    throw new Error('Invalid share snapshot format.');
  }
  const codec = token[0];
  const payload = token.slice(2);
  const bytes = base64UrlToBytes(payload);

  let jsonBytes = bytes;
  if (codec === 'd') {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('This browser cannot decompress this share link.');
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const buf = await new Response(stream).arrayBuffer();
    jsonBytes = new Uint8Array(buf);
  } else if (codec !== 'j') {
    throw new Error('Unsupported share snapshot codec.');
  }

  const parsed = JSON.parse(new TextDecoder().decode(jsonBytes));
  if (!parsed || parsed.v !== 1 || !parsed.t) {
    throw new Error('Unrecognized BriefReady share snapshot.');
  }
  return parsed;
}

export function buildShareUrlFromToken(token) {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/share/${token}`;
}

export function extractShareTokenFromHash(hash = window.location.hash) {
  const match = (hash || '').match(/^#\/share\/(.+)$/);
  return match ? match[1] : null;
}
