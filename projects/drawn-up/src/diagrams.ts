export type Section = "local" | "recipes" | "golf" | "upcoming";

export interface Diagram {
  slug: string;
  type: string;
  section: Section;
  title: string;
  shows: string;
  mermaidLoses: string;
}

export const DIAGRAMS: Diagram[] = [
  {
    slug: "architecture",
    type: "Architecture",
    section: "local",
    title: "Where a tap goes",
    shows: "The phone talks to Supabase directly. Only Google, OMDb and page unfurls go through Next.js API routes, so the server keys stay on the server.",
    mermaidLoses: "Every box and arrow has the same weight, and Mermaid picks the layout. Nothing tells you which box matters.",
  },
  {
    slug: "data-model",
    type: "Data model",
    section: "recipes",
    title: "Two ways to tag, one way to play",
    shows: "Shares and Local tag through a join table. Recipes skip it and keep eight fixed tags in a text[] column (ADR 0001). Golf derives Played from rounds.",
    mermaidLoses: "The six tables land in Mermaid's order, and recipes.tags, the column the ADR is about, looks like every other row.",
  },
  {
    slug: "recipe-stage",
    type: "State machine",
    section: "recipes",
    title: "A recipe only moves one way",
    shows: "To Try becomes Tried once, when you rate it. A database check constraint keeps status, rating and tried_at in step.",
    mermaidLoses: "Same states and transitions. The one-way rule is the point, and Mermaid has nowhere to say it.",
  },
  {
    slug: "add-a-course",
    type: "Sequence",
    section: "golf",
    title: "Adding a course from Google",
    shows: "Your search gets “golf course” appended, Google answers twice, and only then does a row land in Supabase.",
    mermaidLoses: "The closest of the six, since Mermaid is good at sequences. It can't pick out the two calls that matter.",
  },
  {
    slug: "want-vs-played",
    type: "Venn",
    section: "golf",
    title: "Want to Play and Played overlap",
    shows: "Want to Play is a flag and Played comes from rounds, so a course can be in both. The golf tabs overlap on purpose.",
    mermaidLoses: "mermaid-cli 11.12 has no Venn diagram, so you get a flowchart and the overlap is gone.",
  },
  {
    slug: "timeline",
    type: "Timeline",
    section: "upcoming",
    title: "Twenty months of Side by Side",
    shows: "Spaced by date, so the quiet stretch before the July 2026 redesign shows up as a gap.",
    mermaidLoses: "Mermaid's timeline spaces events evenly, so the six quiet months before recipes look like two.",
  },
];
