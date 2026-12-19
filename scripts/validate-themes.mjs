import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { Script } from "node:vm"

const themeDirectory = fileURLToPath(new URL("../src/themes/", import.meta.url))
const manifestPath = new URL("../plugin.toml", import.meta.url)
const buildPath = new URL("./build-plugin.mjs", import.meta.url)
const pluginPath = new URL("../init.js", import.meta.url)
const files = (await readdir(themeDirectory)).filter((file) => file.endsWith(".json")).sort()
const errors = []
const ids = new Set()
const names = new Set()
let minimumInkContrast = Infinity
let minimumTextContrast = Infinity
let minimumRuleContrast = Infinity
let minimumSurfaceContrast = Infinity
let minimumSelectionContrast = Infinity

function overlay(base, color, opacity) {
  return "#" + [1, 3, 5].map((offset) => {
    const channel = (hex) => parseInt(hex.slice(offset, offset + 2), 16)
    return Math.round(channel(base) * (1 - opacity) + channel(color) * opacity).toString(16).padStart(2, "0")
  }).join("")
}

function checkSurfaces(file, mode, { palette, overrides, v2Overrides }) {
  const layers = ["deep", "layer-01", "layer-02", "layer-03", "layer-04"].map((name) => v2Overrides?.[`background-bg-${name}`])
  const code = overrides?.["background-stronger"]
  const { neutral, ink, diffAdd, diffDelete, accent, interactive } = palette
  if (![...layers, code, diffAdd, diffDelete, accent, interactive, ink].every(isHexColor)) {
    report(file, `${mode} missing or invalid surface or foreground`)
    return
  }
  const dark = mode === "dark"
  const lines = [diffAdd, diffDelete].map((color) => overlay(code, color, dark ? 0.1 : 0.05))
  const selected = overlay(code, accent, 0.2)
  const backgrounds = [neutral, ...layers, code, ...lines]
  const words = lines.map((line, i) => overlay(line, [diffAdd, diffDelete][i], dark ? 0.4 : 0.2))
  const selection = Math.min(...[...words, overlay(neutral, interactive, 0.3)].map((bg) => contrastRatio(ink, bg)))
  minimumSelectionContrast = Math.min(minimumSelectionContrast, selection)
  if (selection < 4.5) report(file, `${mode} selected text contrast ${selection.toFixed(2)}:1`)
  for (const [key, color] of Object.entries({ ...palette, ...overrides, ...v2Overrides })) {
    if (!isHexColor(color) || /^(background-|surface-|border-weak|neutral$|markdown-horizontal-rule$)/.test(key)) continue
    const ratio = Math.min(...backgrounds.map((bg) => contrastRatio(color, bg)))
    minimumSurfaceContrast = Math.min(minimumSurfaceContrast, ratio)
    if (ratio < (key === "ink" ? 7 : 4.5)) report(file, `${mode} ${key} on surfaces ${ratio.toFixed(2)}:1`)
    if (key.startsWith("syntax-") || key === "interactive") {
      const contrast = contrastRatio(color, selected)
      minimumSelectionContrast = Math.min(minimumSelectionContrast, contrast)
      if (contrast < 4.5) report(file, `${mode} ${key} on selected line ${contrast.toFixed(2)}:1`)
    }
  }
}

function luminance(hex) {
  const channels = hex.slice(1).match(/../g).map((channel) => parseInt(channel, 16) / 255)
  const linear = channels.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
}

function contrastRatio(first, second) {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a)
  return (values[0] + 0.05) / (values[1] + 0.05)
}

function isHexColor(value) {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)
}

function report(file, message) {
  errors.push(`${file}: ${message}`)
}

if (files.length === 0) errors.push("src/themes: no theme JSON files found")

for (const file of files) {
  const filePath = join(themeDirectory, file)
  let theme

  try {
    theme = JSON.parse(await readFile(filePath, "utf8"))
  } catch (error) {
    report(file, `invalid JSON (${error.message})`)
    continue
  }

  if (typeof theme.id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(theme.id)) {
    report(file, "id must be lowercase kebab-case")
  } else if (ids.has(theme.id)) {
    report(file, `duplicate id "${theme.id}"`)
  } else {
    ids.add(theme.id)
  }

  if (typeof theme.name !== "string" || theme.name.trim() === "") {
    report(file, "name must be a non-empty string")
  } else if (names.has(theme.name)) {
    report(file, `duplicate name "${theme.name}"`)
  } else {
    names.add(theme.name)
  }

  for (const mode of ["light", "dark"]) {
    const variant = theme[mode]
    if (!variant || !variant.palette || typeof variant.palette !== "object") {
      report(file, `${mode} variant must define a palette`)
      continue
    }

    const { palette, overrides = {} } = variant
    for (const key of ["neutral", "ink", "primary", "accent", "success", "warning", "error", "info", "interactive", "diffAdd", "diffDelete"]) {
      if (!isHexColor(palette[key])) report(file, `${mode}.palette.${key} must be a six-digit hex color`)
    }

    for (const [key, value] of Object.entries(palette)) {
      if (!isHexColor(value)) report(file, `${mode}.palette.${key} must be a six-digit hex color`)
    }

    for (const [key, value] of Object.entries({ ...overrides, ...variant.v2Overrides })) {
      if (!isHexColor(value)) report(file, `${mode}.overrides.${key} must be a six-digit hex color`)
    }

    if (!isHexColor(palette.neutral) || !isHexColor(palette.ink)) continue
    checkSurfaces(file, mode, variant)

    const inkContrast = contrastRatio(palette.ink, palette.neutral)
    minimumInkContrast = Math.min(minimumInkContrast, inkContrast)
    if (inkContrast < 7) report(file, `${mode} ink/neutral contrast is ${inkContrast.toFixed(2)}:1; expected at least 7:1`)

    for (const [key, value] of Object.entries({ ...palette, ...overrides })) {
      if (!(key in palette || /^(syntax-|markdown-|text-weak$)/.test(key)) || key === "neutral" || !isHexColor(value)) continue
      const ratio = contrastRatio(value, palette.neutral)
      if (key === "markdown-horizontal-rule") {
        minimumRuleContrast = Math.min(minimumRuleContrast, ratio)
        if (ratio < 3) report(file, `${mode} ${key}/neutral contrast is ${ratio.toFixed(2)}:1; expected at least 3:1`)
      } else {
        minimumTextContrast = Math.min(minimumTextContrast, ratio)
        if (ratio < 4.5) report(file, `${mode} ${key}/neutral contrast is ${ratio.toFixed(2)}:1; expected at least 4.5:1`)
      }
    }
  }
}

const manifest = await readFile(manifestPath, "utf8")
const build = await readFile(buildPath, "utf8")
const plugin = await readFile(pluginPath, "utf8").catch(() => "")

for (const field of ["id", "name", "version", "contract"]) {
  if (!new RegExp(`^${field}\\s*=`, "m").test(manifest)) report("plugin.toml", `missing ${field}`)
}

if (!build.includes('require("@opencode/plugin")') || !build.includes("plugin.defineWindow") || !build.includes("ctx.AddTheme(theme)")) {
  report("scripts/build-plugin.mjs", "must define a GUI plugin that registers every theme with AddTheme")
}

for (const file of files) {
  const theme = JSON.parse(await readFile(join(themeDirectory, file), "utf8"))
  if (!plugin.includes(JSON.stringify(theme))) report("init.js", `${file} is missing from the generated plugin; run npm run build`)
}

function verifyGallery(locale) {
  const themes = []
  const module = {}
  const ui = new Proxy({}, { get: (_, type) => (props, children) => ({ type, props, children }) })
  new Script(plugin).runInNewContext({
    module,
    require: (name) => name === "@opencode/ui" ? ui : { defineWindow: (setup) => setup },
  })
  let page
  let version = 0
  module.exports({
    AddTheme: (theme) => themes.push(theme),
    GetService: () => ({ Locale: () => ({ id: locale }) }),
    CreateSignal: () => ({ Version: () => version, Fire: () => version++ }),
    AddSettingsPage: (spec) => { page = spec },
  })
  if (themes.length !== files.length) report("init.js", "unexpected number of registered themes")
  const view = { Memo: (_, key, build) => build(), Handler: (fn) => fn }
  const render = () => page.render(view).children
  const select = render().find((node) => node.type === "select")
  if (select.props.options.length !== themes.length) report("gallery", "missing options")
  for (const theme of themes) {
    const before = version
    select.props.onChange({ value: theme.id })
    const preview = render()
    const panels = preview.filter((node) => node.type === "col")
    if (version === before || panels[0]?.props.fill !== theme.light.palette.neutral || panels[1]?.props.fill !== theme.dark.palette.neutral) {
      report(theme.id, `${locale} gallery did not update both previews`)
    }
    if (panels[0]?.children[0]?.props !== (locale === "es" ? "Claro" : "Light")) report(theme.id, "incorrect preview language")
  }
}

if (!errors.length) {
  verifyGallery("es")
  verifyGallery("en")
}

if (errors.length > 0) {
  console.error(errors.map((error) => `- ${error}`).join("\n"))
  process.exitCode = 1
} else {
  console.log(`Validated ${files.length} themes and ${files.length * 2} variants.`)
  console.log(`Minimum contrast: ink ${minimumInkContrast.toFixed(2)}:1, text ${minimumTextContrast.toFixed(2)}:1, rules ${minimumRuleContrast.toFixed(2)}:1.`)
  console.log(`Minimum contrast on surfaces: ${minimumSurfaceContrast.toFixed(2)}:1; modeled selections and changed words: ${minimumSelectionContrast.toFixed(2)}:1.`)
}
