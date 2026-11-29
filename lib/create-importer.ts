import {
  type DynamicModuleRegistry,
  getDynamicModuleRegistry,
} from "./dynamic-module-registry"
import { getImportUrls } from "./import-urls"

type ModuleSpecifier = string

/** Internal dependency seam lets tests observe CDN attempts without a network. */
export function createDefaultDynamicImportResolver(
  importModule: (url: string) => Promise<unknown> = (url) =>
    import(/* @vite-ignore */ /* webpackIgnore: true */ url),
) {
  const pendingByRegistry = new WeakMap<
    DynamicModuleRegistry,
    Map<ModuleSpecifier, Promise<unknown>>
  >()

  return async (specifier: string): Promise<unknown> => {
    const modules = getDynamicModuleRegistry()
    if (Object.hasOwn(modules, specifier)) return modules[specifier]

    let pendingForRegistry = pendingByRegistry.get(modules)
    if (!pendingForRegistry) {
      pendingForRegistry = new Map<ModuleSpecifier, Promise<unknown>>()
      pendingByRegistry.set(modules, pendingForRegistry)
    }

    const existingLoad = pendingForRegistry.get(specifier)
    if (existingLoad) return existingLoad

    const load = (async () => {
      try {
        let lastError: unknown
        for (const importUrl of getImportUrls(specifier)) {
          try {
            const mod = await importModule(importUrl)
            if (Object.hasOwn(modules, specifier)) return modules[specifier]
            modules[specifier] = mod
            return mod
          } catch (error) {
            lastError = error
          }
        }
        throw lastError
      } finally {
        pendingForRegistry.delete(specifier)
      }
    })()

    pendingForRegistry.set(specifier, load)
    return load
  }
}
