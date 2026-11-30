import { describe, expect, it } from "vitest";
import { en } from "../dictionaries/en";
import { faAF } from "../dictionaries/fa-AF";

function collectShape(obj: unknown, prefix = ""): string[] {
  if (Array.isArray(obj)) {
    const paths = [`${prefix}[] (len=${obj.length})`];
    obj.forEach((item, index) => {
      paths.push(...collectShape(item, `${prefix}[${index}]`));
    });
    return paths;
  }

  if (obj !== null && typeof obj === "object") {
    const keys = Object.keys(obj as Record<string, unknown>).sort();
    const paths: string[] = [];
    for (const key of keys) {
      const nextPrefix = prefix ? `${prefix}.${key}` : key;
      paths.push(nextPrefix);
      paths.push(
        ...collectShape((obj as Record<string, unknown>)[key], nextPrefix)
      );
    }
    return paths;
  }

  return [];
}

function assertNoEmptyStrings(obj: unknown, path = "root"): void {
  if (typeof obj === "string") {
    expect(obj.trim().length, `Empty string at ${path}`).toBeGreaterThan(0);
    return;
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => assertNoEmptyStrings(item, `${path}[${idx}]`));
    return;
  }
  if (obj !== null && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) {
      assertNoEmptyStrings(v, `${path}.${k}`);
    }
  }
}

describe("i18n dictionaries", () => {
  it("en and fa-AF have identical keys and structure", () => {
    expect(collectShape(faAF)).toEqual(collectShape(en));
  });

  it("all translated strings are non-empty", () => {
    assertNoEmptyStrings(en, "en");
    assertNoEmptyStrings(faAF, "fa-AF");
  });
});
