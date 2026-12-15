import users from './users.json';
import pain from './pain.json';
import content from './content.json';

export interface TemplateFrame {
  group: string;
  name: string;
  question: string;
}

export interface Template {
  id: string;
  name: string;
  description: string;
  itemTerm: string;
  /** The starting title. A part in [brackets] is for the steward to replace. */
  title: string;
  /** A finished title, shown as help. */
  titleExample: string;
  /** A title of one item, shown as a placeholder. */
  itemExample: string;
  frames: TemplateFrame[];
}

export const templates: Template[] = [users, pain, content];
