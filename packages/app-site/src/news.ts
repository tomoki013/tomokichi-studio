/** A news post on an app brand site. Also read by the studio MCP (packages/agent). */
export type NewsPost = {
  id: string;
  date: string;
  datetime: string;
  badge: string;
  badgeTone?: "default" | "note" | "column";
  title: string;
  summary: string;
  body: string[];
};
