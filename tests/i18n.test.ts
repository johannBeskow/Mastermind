import { describe, expect, it } from "vitest";
import { en } from "../src/i18n/en";
import { es } from "../src/i18n/es";

type Tree = { [key: string]: string | Tree };

function keys(tree: Tree, prefix = ""): string[] {
  return Object.entries(tree).flatMap(([k, v]) =>
    typeof v === "string" ? [`${prefix}${k}`] : keys(v, `${prefix}${k}.`),
  );
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{\{\s*(\w+)/g)].map((m) => m[1]!).sort();
}

function get(tree: Tree, path: string): string {
  return path.split(".").reduce<Tree | string>((node, k) => (node as Tree)[k]!, tree) as string;
}

describe("translations", () => {
  it("Spanish and English have the same keys", () => {
    expect(keys(en as unknown as Tree).sort()).toEqual(keys(es as unknown as Tree).sort());
  });

  it("both languages use the same placeholders", () => {
    for (const key of keys(es as unknown as Tree)) {
      expect(placeholders(get(en as unknown as Tree, key)), key).toEqual(
        placeholders(get(es as unknown as Tree, key)),
      );
    }
  });

  it("no string is empty", () => {
    for (const key of keys(en as unknown as Tree)) {
      expect(get(en as unknown as Tree, key).trim(), key).not.toBe("");
    }
  });
});
