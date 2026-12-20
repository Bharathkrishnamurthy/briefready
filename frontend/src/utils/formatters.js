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

function briefFieldStatusTag(field) {
  if (field.is_confirmed) return 'Confirmed';
  const val = (field.value || '').trim().toLowerCase();
  if (!val || val === 'to be confirmed') return 'To be confirmed';
  return 'Edited by you';
}

function formatChecklistLabelWithStatus(item, style = 'bracket') {
  const label = (item.label || '').trim();
  const hasTbcAlready = /\(to be confirmed\)\s*$/i.test(label);
  if (item.status === 'confirmed') {
    const clean = label.replace(/\s*\(to be confirmed\)\s*$/i, '').trim();
    if (style === 'md') return `${clean} (**Confirmed**)`;
    if (style === 'paren') return `${clean} (Confirmed)`;
    return `${clean} [Confirmed]`;
  }
  if (hasTbcAlready) return label;
  if (style === 'md') return `${label} (_To be confirmed_)`;
  if (style === 'paren') return `${label} (To be confirmed)`;
  return `${label} [To be confirmed]`;
}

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
    const statusTag = briefFieldStatusTag(field);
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
    lines.push(`- [${box}] ${formatChecklistLabelWithStatus(item, 'bracket')}`);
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

export function formatBriefPlainText({ projectTitle, originalText, briefFields, checklist, questions, stats }) {
  const lines = [];
  lines.push(`DRAFT PROJECT BRIEF: ${projectTitle || 'Untitled Project'}`);
  lines.push('='.repeat(52));
  if (stats) {
    lines.push(
      `Verified with BriefReady: ${stats.confirmed_count} Confirmed | ${stats.unclear_count} Unclear | ${stats.missing_count} Missing | ${stats.quotes_verified}/${stats.quotes_checked} quotes verified`,
    );
  }
  lines.push('');
  lines.push('BRIEF DETAILS');
  lines.push('-'.repeat(24));
  for (const field of briefFields) {
    const tag = briefFieldStatusTag(field);
    lines.push(`${field.label} [${tag}]: ${field.value || 'To be confirmed'}`);
    if (field.source_quote) {
      lines.push(`  Source quote: "${field.source_quote}"`);
    }
  }
  lines.push('');
  lines.push('DELIVERABLES CHECKLIST');
  lines.push('-'.repeat(24));
  for (const item of checklist) {
    const box = item.done ? '[x]' : '[ ]';
    lines.push(`${box} ${formatChecklistLabelWithStatus(item, 'paren')}`);
  }
  const includedQuestions = questions.filter((q) => q.included);
  if (includedQuestions.length > 0) {
    lines.push('');
    lines.push('OPEN QUESTIONS FOR CLIENT');
    lines.push('-'.repeat(24));
    includedQuestions.forEach((q, idx) => {
      lines.push(`${idx + 1}. [${q.risk.toUpperCase()}] ${q.question}`);
    });
  }
  lines.push('');
  lines.push('ORIGINAL CLIENT REQUEST (VERBATIM)');
  lines.push('-'.repeat(24));
  lines.push(originalText || '');
  return lines.join('\n');
}

export function formatChecklistText(projectTitle, checklist) {
  const lines = [`Deliverables Checklist — ${projectTitle || 'Untitled Project'}`, ''];
  checklist.forEach((item) => {
    const mark = item.done ? '[x]' : '[ ]';
    lines.push(`${mark} ${formatChecklistLabelWithStatus(item, 'paren')}`);
  });
  return lines.join('\n');
}

export function formatChecklistMarkdown(projectTitle, checklist) {
  const lines = [`## Deliverables Checklist — ${projectTitle || 'Untitled Project'}`, ''];
  checklist.forEach((item) => {
    const mark = item.done ? 'x' : ' ';
    lines.push(`- [${mark}] ${formatChecklistLabelWithStatus(item, 'md')}`);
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
