import { describe, it, expect, afterEach } from "vitest";
import { jetonAgentValide } from "@/lib/acces-agent";

describe("accès agent", () => {
  afterEach(() => { delete process.env.AGENT_ADMIN_TOKEN; });
  it("refuse tout si la variable est absente ou trop courte", () => {
    expect(jetonAgentValide("x".repeat(64))).toBe(false);
    process.env.AGENT_ADMIN_TOKEN = "court";
    expect(jetonAgentValide("court")).toBe(false);
  });
  it("n'accepte que le jeton exact", () => {
    process.env.AGENT_ADMIN_TOKEN = "a".repeat(64);
    expect(jetonAgentValide("a".repeat(64))).toBe(true);
    expect(jetonAgentValide("a".repeat(63) + "b")).toBe(false);
    expect(jetonAgentValide(null)).toBe(false);
  });
});
