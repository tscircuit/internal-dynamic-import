import { getModuleName, supportedModules } from "./supported-modules"

declare global {
  interface Window {
    TSCIRCUIT_JSCDN_BASE_URL?: string
  }
}

const defaultBaseUrl = "https://jscdn.tscircuit.com"

function getConfiguredBaseUrl(): string | undefined {
  if (typeof window === "undefined") return undefined
  const configured = window.TSCIRCUIT_JSCDN_BASE_URL?.trim()
  return configured ? configured : undefined
}

const supportedModuleSet = new Set<string>(supportedModules)
const browserEntrypoints = new Map<string, string>([
  ["@tscircuit/circuit-json-schematic-placement-analysis", "dist/browser.js"],
])

function assertSupportedModule(specifier: string) {
  if (!supportedModuleSet.has(getModuleName(specifier))) {
    throw new Error(`Unsupported module: ${specifier}`)
  }
}

function parseVersion(specifier: string, moduleName: string): string {
  if (specifier.length === moduleName.length) return "latest"
  const version = specifier.slice(moduleName.length + 1)
  if (
    !version ||
    version === "." ||
    version === ".." ||
    /[/\\?#\s]/.test(version)
  ) {
    throw new Error(`Invalid module version in specifier: ${specifier}`)
  }
  return version
}

export const getImportUrl = (specifier: string): string => {
  assertSupportedModule(specifier)
  const moduleName = getModuleName(specifier)
  const version = parseVersion(specifier, moduleName)
  const entrypoint = browserEntrypoints.get(moduleName) ?? "+esm"
  const configuredBaseUrl = getConfiguredBaseUrl()
  const baseUrl = (configuredBaseUrl ?? defaultBaseUrl).replace(/\/+$/, "")
  const url = `${baseUrl}/${moduleName}/${version}/${entrypoint}`
  return configuredBaseUrl ? new URL(url, window.location?.href).href : url
}

export const getImportUrls = (specifier: string): string[] => {
  const url = getImportUrl(specifier)
  return getConfiguredBaseUrl() ? [url] : [url, `https://esm.run/${specifier}`]
}
