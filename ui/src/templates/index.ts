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
  frames: TemplateFrame[];
}

export const templates: Template[] = [users, pain, content];
