import { defineWranglerConfig } from "wrangler/experimental-config";

export default defineWranglerConfig({
  // The two subsetted fonts the invitation preview is drawn with. resvg is
  // handed their bytes directly: workerd has no system fonts, so a family it
  // cannot find renders as nothing at all.
  rules: [
    {
      type: "Data",
      globs: ["**/*.bin"],
      fallthrough: false,
    },
  ],
  assetsDirectory: "./dist",
});
