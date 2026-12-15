import type { Template, TemplateFrame } from './templates';

const filled = (s: string) => s.trim() !== '';

/** A round title needs a character that is not a space. The DNA has the same rule. */
export function titleReady(title: string): boolean {
  return filled(title);
}

/** A round needs a title with no [blank] left in it, and at least one frame with a name and a question. */
export function canCreate(title: string, frames: TemplateFrame[]): boolean {
  return titleReady(title) && !hasBlank(title) && frames.some((f) => filled(f.name) && filled(f.question));
}

export interface DraftItem {
  title: string;
  description: string;
}

/** What Create stores: items with a title and frames with a name and a question, trimmed. Rows left blank are dropped. */
export function forCreate(
  items: DraftItem[],
  frames: TemplateFrame[],
): { items: DraftItem[]; frames: TemplateFrame[] } {
  return {
    items: items
      .filter((i) => filled(i.title))
      .map((i) => ({ title: i.title.trim(), description: i.description.trim() })),
    frames: frames
      .filter((f) => filled(f.name) && filled(f.question))
      .map((f) => ({ group: f.group.trim(), name: f.name.trim(), question: f.question.trim() })),
  };
}

/** The frames a template puts in the setup form. `null` is "Blank". Copies, so the form can edit them. */
export function applyTemplate(template: Template | null): TemplateFrame[] {
  return template ? template.frames.map((f) => ({ ...f })) : [];
}

/**
 * The title and description after a template is picked. The template fills a field that is blank,
 * or one that still holds the text of the template picked before. Text the steward typed stays.
 */
export function applyTemplateText(
  template: Template | null,
  previous: Template | null,
  title: string,
  description: string,
): { title: string; description: string } {
  const free = (value: string, old: string | undefined) => !filled(value) || value === old;
  return {
    title: free(title, previous?.title) ? (template?.title ?? '') : title,
    description: free(description, previous?.description) ? (template?.description ?? '') : description,
  };
}

/** True while the title still holds a [part in brackets] from a template. */
export function hasBlank(title: string): boolean {
  return /\[[^\]]*\]/.test(title);
}

/** The help under the title field. It says what to fill in while a [blank] is left. */
export function titleHelp(template: Template | null, title: string): string {
  if (hasBlank(title))
    return template
      ? `Replace the part in [brackets] with your own words. For example: "${template.titleExample}".`
      : 'Replace the part in [brackets] with your own words.';
  return template && !filled(title) ? `For example: "${template.titleExample}".` : '';
}

/** The placeholder of an item title in the setup form. */
export function itemPlaceholder(template: Template | null): string {
  return template ? `Title of a ${template.itemTerm}, for example "${template.itemExample}"` : 'Title';
}
