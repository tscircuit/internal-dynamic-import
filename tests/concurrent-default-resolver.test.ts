import { afterEach, expect, test } from "bun:test"
import { createDefaultDynamicImportResolver } from "../lib/create-importer"
import { getDynamicModuleRegistry } from "../lib/dynamic-module-registry"

const originalRegistry = globalThis.tscircuitDynamicModules

afterEach(() => {
  globalThis.tscircuitDynamicModules = originalRegistry
})

test("concurrent default resolver requests share one in-flight load and module instance", async () => {
  globalThis.tscircuitDynamicModules = undefined
  const attemptedUrls: string[] = []
  let loadCounter = 0

  const resolve = createDefaultDynamicImportResolver(async (url) => {
    attemptedUrls.push(url)
    await Promise.resolve()
    if (url.includes("jscdn")) {
      throw new Error("primary unavailable")
    }
    loadCounter += 1
    return { importedUrl: url, instanceId: loadCounter }
  })

  const [first, second] = await Promise.all([
    resolve("circuit-to-svg"),
    resolve("circuit-to-svg"),
  ])

  expect(first).toBe(second)
  expect(Object.is(getDynamicModuleRegistry()["circuit-to-svg"], first)).toBe(
    true,
  )
  expect(loadCounter).toBe(1)
  expect(attemptedUrls).toEqual([
    "https://jscdn.tscircuit.com/circuit-to-svg/latest/+esm",
    "https://esm.run/circuit-to-svg",
  ])
})

test("concurrent failed default imports share the rejection and retry cleanly afterward", async () => {
  globalThis.tscircuitDynamicModules = undefined
  let callCount = 0
  const networkFailure = new Error("offline")

  const resolve = createDefaultDynamicImportResolver(async (url) => {
    callCount += 1
    await Promise.resolve()
    if (callCount <= 2) {
      throw networkFailure
    }
    return { recoveredFrom: url }
  })

  const [leftOutcome, rightOutcome] = await Promise.allSettled([
    resolve("circuit-json-to-gerber"),
    resolve("circuit-json-to-gerber"),
  ])

  expect(leftOutcome).toEqual({ status: "rejected", reason: networkFailure })
  expect(rightOutcome).toEqual({ status: "rejected", reason: networkFailure })
  expect(callCount).toBe(2)

  const recovered = await resolve("circuit-json-to-gerber")
  expect(recovered).toEqual({
    recoveredFrom:
      "https://jscdn.tscircuit.com/circuit-json-to-gerber/latest/+esm",
  })
  expect(callCount).toBe(3)
})
