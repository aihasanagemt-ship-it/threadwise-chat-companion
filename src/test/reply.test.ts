import { describe, expect, it } from "vitest";
import { extractReply } from "@/lib/reply";

describe("extractReply", () => {
  it("returns plain text as is", () => {
    expect(extractReply("  Hello there  ")).toBe("Hello there");
  });

  it("reads the reply from common JSON keys", () => {
    expect(extractReply('{"reply":"Hi"}')).toBe("Hi");
    expect(extractReply('{"output":"From the agent"}')).toBe("From the agent");
    expect(extractReply('{"text":"Some text"}')).toBe("Some text");
  });

  it("reads n8n's list-wrapped and nested answers", () => {
    expect(extractReply('[{"output":"Listed"}]')).toBe("Listed");
    expect(extractReply('{"message":{"content":"Nested"}}')).toBe("Nested");
  });

  it("returns null when there is no reply", () => {
    expect(extractReply("")).toBeNull();
    expect(extractReply('{"status":200}')).toBeNull();
    expect(extractReply("[]")).toBeNull();
  });
});
