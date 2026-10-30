import sanitizeHtml from 'sanitize-html';

export interface SanitizeOptions {
  allowedTags?: string[];
  maxCharacters?: number;
}

/**
 * Enterprise standard allowed tags for job circular descriptions,
 * responsibilities, qualifications, and administrative terms.
 */
export const ALLOWED_RICH_TEXT_TAGS = [
  // Headings
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  // Block containers & Breaks
  'p',
  'div',
  'blockquote',
  'pre',
  'code',
  'hr',
  'br',
  // Lists
  'ul',
  'ol',
  'li',
  // Inline Typography
  'b',
  'i',
  'strong',
  'em',
  'strike',
  's',
  'del',
  'u',
  'mark',
  'small',
  'sub',
  'sup',
  'span',
  // Hyperlinks
  'a',
  // Tabular Data (Government pay grades, quota distributions, vacancy breakdown)
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
];

/**
 * Enterprise Sanitizer for Rich Text / HTML Formatted Content.
 * Protects against Stored XSS, reverse tabnabbing, and data-URI execution.
 */
export const sanitizeRichText = (
  rawInput: string | null | undefined,
  maxCharacters = 50000
): string => {
  if (rawInput === null || rawInput === undefined) {
    return '';
  }

  // 1. Strip invisible control characters (preserve tabs, newlines, carriage returns)
  let cleanInput = rawInput.replace(/[\u0000-\u0008\u000B-\u000C\u000E-\u001F\u007F-\u009F]/g, '');

  // 2. Bound total length to prevent ReDoS / payload exhaustion
  if (cleanInput.length > maxCharacters) {
    cleanInput = cleanInput.slice(0, maxCharacters);
  }

  // 3. Apply sanitize-html with strict allowlist
  const sanitized = sanitizeHtml(cleanInput, {
    allowedTags: ALLOWED_RICH_TEXT_TAGS,
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
      table: ['border', 'cellpadding', 'cellspacing', 'class'],
      th: ['colspan', 'rowspan', 'align', 'valign', 'class'],
      td: ['colspan', 'rowspan', 'align', 'valign', 'class'],
      span: ['class'],
      p: ['class'],
      div: ['class'],
      code: ['class'],
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard', // Completely drop scripts, styles, iframes and their content
    transformTags: {
      a: (_tagName, attribs) => {
        // Enforce safe hyperlink attributes (anti-tabnabbing & anti-phishing)
        return {
          tagName: 'a',
          attribs: {
            ...attribs,
            target: '_blank',
            rel: 'noopener noreferrer nofollow',
          },
        };
      },
    },
  });

  return sanitized.trim();
};

/**
 * Strips all HTML tags to produce pure plain-text.
 * Ideal for search indexing, summaries, and push notification snippets.
 */
export const stripHtml = (htmlContent: string | null | undefined): string => {
  if (!htmlContent) return '';
  return sanitizeHtml(htmlContent, {
    allowedTags: [],
    allowedAttributes: {},
  })
    .replace(/\s+/g, ' ')
    .trim();
};
