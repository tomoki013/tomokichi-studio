import { describe, expect, it } from "vitest";
import { supportSubject } from "./admin-bridge";

describe("supportSubject", () => {
  it("names the app and the kind, in words a person reads", () => {
    expect(supportSubject("remeet", "question")).toBe("Remeet（ご質問）");
    expect(supportSubject("colorvia", "bug")).toBe("Colorvia（不具合のご報告）");
  });

  it("falls back to the Studio and その他", () => {
    expect(supportSubject("other", "feature")).toBe("Tomokichi Studio（ご要望）");
    expect(supportSubject(undefined, "unknown")).toBe("Tomokichi Studio（その他）");
  });
});
