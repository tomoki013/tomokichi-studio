import type { AgentApp, AgentNews } from "@tomokichi/agent/types";
// The sites' own sources, bundled as they are: what the pages show is what
// the MCP returns. A change to any of these redeploys this Worker (ci.yml).
import { getNewsPosts as colorviaNews } from "../../colorvia/src/lib/news";
import { apps as mainApps } from "../../main/src/data/apps";
import { getNewsPosts as remeetNews } from "../../remeet/src/lib/news";
import { getNewsPosts as triporyNews } from "../../tripory/src/lib/news";
import { getNewsPosts as yohakuNews } from "../../yohaku/src/lib/news";

export const apps: readonly AgentApp[] = mainApps;

const both = (posts: (lang: "ja" | "en") => AgentNews[string]["ja"]) => ({
  ja: posts("ja"),
  en: posts("en"),
});

/** Brand sites with a news page, by app slug. */
export const news: AgentNews = {
  colorvia: both(colorviaNews),
  remeet: both(remeetNews),
  tripory: both(triporyNews),
  yohaku: both(yohakuNews),
};
