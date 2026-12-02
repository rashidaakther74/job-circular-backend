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

const ALLOWED_TAG_SET = new Set(ALLOWED_RICH_TEXT_TAGS.map((t) => t.toLowerCase()));

const DANGEROUS_BLOCK_REGEX =
  /<(script|style|iframe|object|embed|form|input|button|textarea|select|meta|link)\b[^>]*>[\s\S]*?<\/\1>/gi;

const DANGEROUS_SELF_CLOSING_REGEX =
  /<(script|style|iframe|object|embed|form|input|button|textarea|select|meta|link)\b[^>]*\/?>/gi;

function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('//')) return false;

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:')
  ) {
    return false;
  }

  return (
    lower.startsWith('http://') ||
    lower.startsWith('https://') ||
    lower.startsWith('mailto:') ||
    lower.startsWith('tel:') ||
    lower.startsWith('/') ||
    lower.startsWith('#')
  );
}

function cleanAttributes(tagName: string, rawAttrs: string): string {
  const safeAttrs: string[] = [];
  const attrRegex = /([a-zA-Z0-9:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    const attrName = match[1].toLowerCase();
    const attrValue = (match[2] ?? match[3] ?? match[4] ?? '').trim();

    // Drop all event handlers (onclick, onload, onerror, etc.)
    if (attrName.startsWith('on')) continue;

    if (tagName === 'a') {
      if (attrName === 'href' || attrName === 'title') {
        if (attrName === 'href' && !isSafeUrl(attrValue)) continue;
        safeAttrs.push(`${attrName}="${attrValue.replace(/"/g, '&quot;')}"`);
      }
    } else if (tagName === 'table') {
      if (['border', 'cellpadding', 'cellspacing', 'class'].includes(attrName)) {
        safeAttrs.push(`${attrName}="${attrValue.replace(/"/g, '&quot;')}"`);
      }
    } else if (tagName === 'th' || tagName === 'td') {
      if (['colspan', 'rowspan', 'align', 'valign', 'class'].includes(attrName)) {
        safeAttrs.push(`${attrName}="${attrValue.replace(/"/g, '&quot;')}"`);
      }
    } else if (['span', 'p', 'div', 'code'].includes(tagName)) {
      if (attrName === 'class') {
        safeAttrs.push(`class="${attrValue.replace(/"/g, '&quot;')}"`);
      }
    }
  }

  if (tagName === 'a') {
    safeAttrs.push('target="_blank"');
    safeAttrs.push('rel="noopener noreferrer nofollow"');
  }

  return safeAttrs.length > 0 ? ' ' + safeAttrs.join(' ') : '';
}

/**
 * Simple TypeScript Sanitizer for Rich Text / HTML Formatted Content.
 */
export const sanitizeRichText = (
  rawInput: string | null | undefined,
  maxCharacters = 50000
): string => {
  if (rawInput === null || rawInput === undefined) {
    return '';
  }

  // 1. Strip invisible control characters (preserve tabs, newlines, carriage returns)
  let cleanInput = rawInput.replace(
    /[\u0000-\u0008\u000B-\u000C\u000E-\u001F\u007F-\u009F]/g,
    ''
  );

  // 2. Bound total length
  if (cleanInput.length > maxCharacters) {
    cleanInput = cleanInput.slice(0, maxCharacters);
  }

  // 3. Remove dangerous blocks & tags completely
  cleanInput = cleanInput
    .replace(DANGEROUS_BLOCK_REGEX, '')
    .replace(DANGEROUS_SELF_CLOSING_REGEX, '');

  // 4. Filter opening/closing tags against allowlist
  const result = cleanInput.replace(
    /<\/?([a-zA-Z0-9-]+)([^>]*)>/g,
    (fullMatch, rawTag: string, rawAttrs: string) => {
      const tag = rawTag.toLowerCase();
      const isClosing = fullMatch.startsWith('</');

      if (!ALLOWED_TAG_SET.has(tag)) {
        return '';
      }

      if (isClosing) {
        return `</${tag}>`;
      }

      const selfClosing = rawAttrs.trim().endsWith('/') ? ' /' : '';
      return `<${tag}${cleanAttributes(tag, rawAttrs)}${selfClosing}>`;
    }
  );

  return result.trim();
};

/**
 * Strips all HTML tags to produce pure plain-text.
 */
export const stripHtml = (htmlContent: string | null | undefined): string => {
  if (!htmlContent) return '';
  return htmlContent
    .replace(DANGEROUS_BLOCK_REGEX, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};