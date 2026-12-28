import { TEXT_LIMITS } from './limits';

export interface ParsedCommit {
  hash: string;
  type: string;
  scope: string | null;
  breaking: boolean;
  subject: string;
  raw: string;
}

export interface NotesGenerationOptions {
  allowedTypes: string[];
  maxLength?: number;
  hasPreviousTag: boolean;
  fallbackText?: string;
}

export interface NotesGenerationResult {
  text: string;
  length: number;
  maxLength: number;
  overflow: boolean;
  includedCommits: ParsedCommit[];
  skippedCommits: ParsedCommit[];
  usedFallback: boolean;
  error?: string;
}

const CONVENTIONAL_RE = /^([a-zA-Z]+)(?:\(([^)]+)\))?(!)?:\s*(.+)$/;

export function parseCommits(rawLog: string): ParsedCommit[] {
  const lines = rawLog
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.map((line, index) => {
    const hashMatch = line.match(/^([0-9a-f]{7,40})\s+(.+)$/i);
    const hash = hashMatch ? hashMatch[1].slice(0, 7) : `c${String(index + 1).padStart(6, '0')}`;
    const message = hashMatch ? hashMatch[2].trim() : line;

    const conv = message.match(CONVENTIONAL_RE);
    if (conv) {
      return {
        hash,
        type: conv[1].toLowerCase(),
        scope: conv[2] ?? null,
        breaking: Boolean(conv[3]),
        subject: conv[4].trim(),
        raw: line,
      };
    }

    return {
      hash,
      type: 'other',
      scope: null,
      breaking: false,
      subject: message,
      raw: line,
    };
  });
}

export function generateReleaseNotes(
  rawLog: string,
  options: NotesGenerationOptions
): NotesGenerationResult {
  const maxLength = options.maxLength ?? TEXT_LIMITS.releaseNotes;
  const allowed = new Set(options.allowedTypes.map((t) => t.toLowerCase()));
  const fallback =
    options.fallbackText?.trim() ||
    'Initial release with core features, performance improvements, and stability fixes.';

  if (!options.hasPreviousTag) {
    const overflow = fallback.length > maxLength;
    return {
      text: fallback,
      length: fallback.length,
      maxLength,
      overflow,
      includedCommits: [],
      skippedCommits: parseCommits(rawLog),
      usedFallback: true,
      error: overflow
        ? `Fallback release notes exceed the ${maxLength}-character limit (${fallback.length}/${maxLength}).`
        : undefined,
    };
  }

  const parsed = parseCommits(rawLog);
  const includedCommits: ParsedCommit[] = [];
  const skippedCommits: ParsedCommit[] = [];

  for (const commit of parsed) {
    if (allowed.has(commit.type)) {
      includedCommits.push(commit);
    } else {
      skippedCommits.push(commit);
    }
  }

  const text =
    includedCommits.length > 0
      ? includedCommits
          .map((c) => {
            const prefix = c.scope ? `${c.scope}: ` : '';
            const subject = c.subject.charAt(0).toUpperCase() + c.subject.slice(1);
            return `• ${prefix}${subject}`;
          })
          .join('\n')
      : fallback;

  const usedFallback = includedCommits.length === 0;
  const overflow = text.length > maxLength;

  return {
    text,
    length: text.length,
    maxLength,
    overflow,
    includedCommits,
    skippedCommits,
    usedFallback,
    error: overflow
      ? `Release notes are ${text.length} chars, exceeding the ${maxLength}-char Play limit by ${text.length - maxLength}. Trim commits instead of silently truncating.`
      : undefined,
  };
}
