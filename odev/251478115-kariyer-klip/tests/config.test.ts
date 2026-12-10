import { describe, expect, it } from "vitest";
import { jevConfigFromEnv, jevEndpoint } from "../src/core/config";

describe("JEV adresi", () => {
  it.each([
    [undefined, "https://api.typesafe.ai/v1/systemone"],
    ["https://api.typesafe.ai", "https://api.typesafe.ai/v1/systemone"],
    ["https://api.typesafe.ai/", "https://api.typesafe.ai/v1/systemone"],
    ["https://api.typesafe.ai/v1", "https://api.typesafe.ai/v1/systemone"],
    ["https://api.typesafe.ai/v1/systemone", "https://api.typesafe.ai/v1/systemone"],
  ])("%s → %s", (raw, want) => expect(jevEndpoint(raw as string | undefined)).toBe(want));
  it("anahtar yoksa JEV kapalı", () => expect(jevConfigFromEnv({})).toBeUndefined());
  it("eski projenin .env'i (kök adres) doğru uca gider", () =>
    expect(jevConfigFromEnv({ TYPESAFE_API_KEY: "k", JEV_BASE_URL: "https://api.typesafe.ai" })!.baseUrl).toBe("https://api.typesafe.ai/v1/systemone"));
});
