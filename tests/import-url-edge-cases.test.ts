import { afterEach, expect, test } from "bun:test"
import { getImportUrl, getImportUrls } from "../lib/import-urls"

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window")

afterEach(() => {
  if (originalWindow) {
    Object.defineProperty(globalThis, "window", originalWindow)
  } else {
    Reflect.deleteProperty(globalThis, "window")
  }
})

test("rejects empty version suffixes and path-traversal/URL-injection characters in module versions", () => {
  for (const invalidSpecifier of [
    "circuit-json-to-gerber@",
    "circuit-json-to-gerber@   ",
    "circuit-json-to-gerber@../other-pkg",
    "circuit-json-to-gerber@1.0.0/../../evil",
    "circuit-json-to-gerber@1.0.0?foo=bar",
    "circuit-json-to-gerber@1.0.0#frag",
    "@tscircuit/circuit-json-schematic-placement-analysis@",
  ]) {
    expect(() => getImportUrl(invalidSpecifier)).toThrow(
      /Invalid module version/,
    )
  }
})

test("handles absolute TSCIRCUIT_JSCDN_BASE_URL even when window.location is undefined", () => {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      TSCIRCUIT_JSCDN_BASE_URL: "https://cdn.example.com/bundles/",
    },
  })

  expect(getImportUrl("circuit-json-to-gerber@0.0.84")).toBe(
    "https://cdn.example.com/bundles/circuit-json-to-gerber/0.0.84/+esm",
  )
})

test("treats whitespace-only TSCIRCUIT_JSCDN_BASE_URL as unset", () => {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      TSCIRCUIT_JSCDN_BASE_URL: "   ",
      location: { href: "http://localhost:3076/project/index.html" },
    },
  })

  expect(getImportUrls("circuit-json-to-gerber")).toEqual([
    "https://jscdn.tscircuit.com/circuit-json-to-gerber/latest/+esm",
    "https://esm.run/circuit-json-to-gerber",
  ])
})
