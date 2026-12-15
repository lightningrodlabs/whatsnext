import type { Template, TemplateFrame } from './templates';

const filled = (s: string) => s.trim() !== '';

/** A round title needs a character that is not a space. The DNA has the same rule. */
export function titleReady(title: string): boolean {
  return filled(title);
}

/** A round needs a title and at least one frame with a name and a question. */
export function canCreate(title: string, frames: TemplateFrame[]): boolean {
  return titleReady(title) && frames.some((f) => filled(f.name) && filled(f.question));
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
