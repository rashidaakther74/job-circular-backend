export const generateSlug = (text: string): string => {
  if (!text) return '';

  return text
    .toString()
    .toLowerCase()
    .trim()
    // Replace whitespace and underscores with hyphens
    .replace(/[\s_]+/g, '-')
    // Remove invalid characters (keep latin letters, bengali unicode \u0980-\u09FF, digits, hyphens)
    .replace(/[^\w\-\u0980-\u09FF]+/g, '')
    // Replace multiple consecutive hyphens with single hyphen
    .replace(/\-\-+/g, '-')
    // Remove leading and trailing hyphens
    .replace(/^-+/, '')
    .replace(/-+$/, '');
};

export const createUniqueSlug = async (
  baseText: string,
  checkExists: (slug: string) => Promise<boolean>
): Promise<string> => {
  const baseSlug = generateSlug(baseText) || 'job';
  let slug = baseSlug;
  let counter = 1;

  while (await checkExists(slug)) {
    slug = `${baseSlug}-${counter}`;
    counter++;
  }

  return slug;
};
