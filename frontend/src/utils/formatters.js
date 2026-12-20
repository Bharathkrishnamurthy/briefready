export const CATEGORY_LABELS = {
  deliverables: 'Deliverables',
  features: 'Features',
  constraints: 'Constraints',
  dates: 'Dates & Timeline',
  responsibilities: 'Responsibilities',
  budget: 'Budget',
  acceptance: 'Acceptance',
  other: 'General',
};

export function formatBriefMarkdown({ projectTitle, originalText, briefFields, checklist, questions, stats }) {
  const lines = [];
  lines.push(`# Draft Project Brief: ${projectTitle || 'Untitled Project'}`);
  lines.push('');
  if (stats) {
    lines.push(
      `> Verified with BriefReady — **${stats.confirmed_count}** Confirmed · **${stats.unclear_count}** Unclear · **${stats.missing_count}** Missing · **${stats.quotes_verified}/${stats.quotes_checked}** quotes verified verbatim`,
    );
    lines.push('');
  }
  lines.push('## Brief Details');
  lines.push('');
  for (const field of briefFields) {
    const statusTag = field.is_confirmed ? 'Confirmed' : 'To be confirmed';
    lines.push(`### ${field.label} (${statusTag})`);
    lines.push(field.value || 'To be confirmed');
    if (field.source_quote) {
      lines.push(`> Source quote: "${field.source_quote}"`);
    }
    lines.push('');
  }

  lines.push('## Deliverables Checklist');
  lines.push('');
  for (const item of checklist) {
    const box = item.done ? 'x' : ' ';
    const tag = item.status === 'confirmed' ? '[Confirmed]' : '[To be confirmed]';
    lines.push(`- [${box}] ${item.label} ${tag}`);
  }
  lines.push('');

  const includedQuestions = questions.filter((q) => q.included);
  if (includedQuestions.length > 0) {
    lines.push('## Open Questions for Client');
    lines.push('');
    includedQuestions.forEach((q, idx) => {
      lines.push(`${idx + 1}. **[${q.risk.toUpperCase()}]** ${q.question}`);
    });
    lines.push('');
  }

  lines.push('## Original Client Request (Verbatim)');
  lines.push('');
  lines.push('```text');
  lines.push(originalText || '');
  lines.push('```');
  return lines.join('\n');
}

export function formatChecklistText(projectTitle, checklist) {
  const lines = [`Deliverables Checklist — ${projectTitle || 'Untitled Project'}`, ''];
  checklist.forEach((item) => {
    const mark = item.done ? '[x]' : '[ ]';
    const tag = item.status === 'confirmed' ? 'Confirmed' : 'To be confirmed';
    lines.push(`${mark} ${item.label} (${tag})`);
  });
  return lines.join('\n');
}

export function formatChecklistMarkdown(projectTitle, checklist) {
  const lines = [`## Deliverables Checklist — ${projectTitle || 'Untitled Project'}`, ''];
  checklist.forEach((item) => {
    const mark = item.done ? 'x' : ' ';
    const tag = item.status === 'confirmed' ? '**Confirmed**' : '_To be confirmed_';
    lines.push(`- [${mark}] ${item.label} (${tag})`);
  });
  return lines.join('\n');
}

export function formatClientEmail({ subject, projectTitle, questions }) {
  const included = questions.filter((q) => q.included);
  const lines = [];
  if (subject) {
    lines.push(`Subject: ${subject}`);
    lines.push('');
  }
  lines.push('Hi there,');
  lines.push('');
  lines.push(
    `Thanks for sharing your request for ${projectTitle || 'the project'}. Before we lock in the timeline, estimate, and scope, could you help clarify a few quick details?`,
  );
  lines.push('');
  if (included.length === 0) {
    lines.push('(No questions selected yet — toggle questions on to include them here.)');
  } else {
    included.forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q.question}`);
    });
  }
  lines.push('');
  lines.push(
    'Once these are confirmed, I will send back the finalized brief, deliverables checklist, and next steps.',
  );
  lines.push('');
  lines.push('Best regards,');
  return lines.join('\n');
}

export function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
