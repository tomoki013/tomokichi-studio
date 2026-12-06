import { describe, expect, it } from "vitest";
import config from "../cloudflare.config";
import { supportApps } from "./support/types";

type WorkerBinding = { type: string; exportName?: string; props?: Record<string, unknown> };
const services = Object.values(config.worker.env as Record<string, WorkerBinding>).filter(
  (binding) => binding.type === "worker",
);

describe("INQUIRY binding", () => {
  const binding = config.worker.env.INQUIRY as WorkerBinding;

  it("reaches the platform's intake door, never the whole of it", () => {
    expect(binding?.exportName).toBe("Intake");
    expect(services.some((service) => service.exportName === "AdminCore")).toBe(false);
  });

  it("is granted every app the support form offers, and Remeet for reports", () => {
    const projects = binding?.props?.projects as string[];
    for (const app of supportApps.filter((slug) => slug !== "other")) {
      expect(projects).toContain(app);
    }
    expect(projects).toContain("remeet");
    // "other" is the form's way of saying "no app in particular".
    expect(binding?.props?.allowUnassigned).toBe(true);
  });
});
