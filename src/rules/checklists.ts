import type { Category, Decision, Priority, ProjectType } from '../core/types.ts';

/**
 * The important decisions each kind of project must settle. A decision is settled only
 * by a Confirmed item; otherwise it shows as Missing.
 */
const d = (id: string, label: string, priority: Priority, category: Category, question: string): Decision => ({
  id,
  label,
  priority,
  category,
  question,
});

const DEADLINE = d('deadline', 'Deadline', 'blocker', 'date', 'What is the exact date you need the final delivery by?');
const BUDGET = d('budget', 'Budget', 'blocker', 'budget', 'What budget have you set for this project? A fixed amount or a range is fine.');
const REVISIONS = d('revisions', 'Revision rounds', 'nice', 'constraint', 'How many rounds of revisions should the price include?');
const DONE = d(
  'definition_of_done',
  'Definition of done',
  'blocker',
  'constraint',
  'How will we both know the project is finished? For example: live on your domain, final files delivered, or your written sign-off.',
);

export const CHECKLISTS: Record<ProjectType, Decision[]> = {
  website: [
    d('pages', 'Pages', 'blocker', 'deliverable', 'Which pages do you need? For example: Home, About, Services, Contact.'),
    d('features', 'Features', 'blocker', 'feature', 'Which features must the site have? For example: contact form, booking, payments, blog.'),
    d('content_owner', 'Content (text and images)', 'blocker', 'responsibility', 'Who will provide the text and images: you, or should I write or source them?'),
    DEADLINE,
    BUDGET,
    DONE,
    REVISIONS,
    d('hosting_domain', 'Hosting and domain', 'nice', 'responsibility', 'Do you already have a domain and hosting, or should I set them up?'),
  ],
  mobile_app: [
    d('platforms', 'Platforms', 'blocker', 'constraint', 'Which platforms do you need: Android, iOS, or both?'),
    d('features', 'Features', 'blocker', 'feature', 'Which features must the app have in the first version?'),
    d('accounts_backend', 'User accounts and data', 'blocker', 'feature', 'Do users need to sign up or log in, and where should their data be stored?'),
    DEADLINE,
    BUDGET,
    DONE,
    d('design_source', 'Design', 'nice', 'responsibility', 'Do you have screen designs ready, or should I design them?'),
    d('store_publishing', 'App store publishing', 'nice', 'responsibility', 'Should I publish to the Play Store / App Store, and under whose developer account?'),
    REVISIONS,
  ],
  design: [
    d('design_deliverables', 'Final files and formats', 'blocker', 'deliverable', 'Which final files do you need? For example: PNG, SVG, PDF, or editable source files.'),
    d('concepts', 'Number of concepts', 'blocker', 'deliverable', 'How many initial concepts would you like to choose from?'),
    { ...REVISIONS, priority: 'blocker' },
    DEADLINE,
    BUDGET,
    DONE,
    d('style_references', 'Style references', 'nice', 'constraint', 'Can you share 2-3 examples of designs you like?'),
    d('usage_rights', 'Usage and ownership', 'nice', 'constraint', 'Do you need full ownership of the final design, including source files?'),
  ],
  content: [
    d('quantity', 'Quantity', 'blocker', 'deliverable', 'How many pieces do you need (videos, posts, articles)?'),
    d('length', 'Length', 'blocker', 'constraint', 'How long should each piece be? For example: a 60-second reel or an 800-word article.'),
    d('source_material', 'Source material', 'blocker', 'responsibility', 'Who provides the raw material (footage, script, product details), and by when?'),
    DEADLINE,
    BUDGET,
    DONE,
    d('channel', 'Where it will be published', 'nice', 'constraint', 'Where will this be published? For example: Instagram, YouTube, your website.'),
    REVISIONS,
  ],
  automation: [
    d('data_source', 'Input data', 'blocker', 'constraint', 'Where does the input data come from? For example: a Google Sheet, emails, a website.'),
    d('expected_output', 'Expected output', 'blocker', 'deliverable', 'What should the result be? For example: a report, an updated sheet, a notification.'),
    d('access', 'Access and tools', 'blocker', 'responsibility', 'Which accounts or tools will I get access to?'),
    DEADLINE,
    BUDGET,
    DONE,
    d('frequency', 'How often it runs', 'nice', 'constraint', 'How often should it run: once, daily, or every time new data arrives?'),
    d('handover', 'Maintenance and handover', 'nice', 'responsibility', 'Do you need documentation or ongoing maintenance after delivery?'),
  ],
  general: [
    d('deliverables', 'Deliverables', 'blocker', 'deliverable', 'What exactly should be delivered at the end?'),
    d('responsibilities', 'Who provides what', 'blocker', 'responsibility', 'What will you provide (content, access, assets), and what is my responsibility?'),
    DEADLINE,
    BUDGET,
    DONE,
    REVISIONS,
  ],
};

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  website: 'Website',
  mobile_app: 'Mobile app',
  design: 'Design / logo',
  content: 'Content / video',
  automation: 'Automation / data',
  general: 'General',
};

export function getChecklist(type: ProjectType): Decision[] {
  return CHECKLISTS[type];
}
