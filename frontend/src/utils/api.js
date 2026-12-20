const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/api/health`);
  if (!res.ok) {
    throw new Error(`Health check failed (${res.status})`);
  }
  return res.json();
}

export async function fetchSamples() {
  const res = await fetch(`${API_BASE}/api/samples`);
  if (!res.ok) {
    throw new Error(`Could not load samples (${res.status})`);
  }
  return res.json();
}

export async function analyzeBrief({ text, projectName, simulateHallucinationTest, extractionMode = 'auto' }) {
  const res = await fetch(`${API_BASE}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text,
      project_name: projectName || null,
      simulate_hallucination_test: Boolean(simulateHallucinationTest),
      extraction_mode: extractionMode,
    }),
  });

  if (!res.ok) {
    let detail = `Analysis request failed (${res.status}).`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) detail = typeof errBody.detail === 'string' ? errBody.detail : JSON.stringify(errBody.detail);
    } catch {
      // ignore json parse failure
    }
    throw new Error(detail);
  }
  return res.json();
}
