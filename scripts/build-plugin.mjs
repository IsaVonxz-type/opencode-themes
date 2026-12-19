import { readdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const themeDirectory = fileURLToPath(new URL("../src/themes/", import.meta.url))
const packagePath = new URL("../package.json", import.meta.url)
const manifestPath = new URL("../plugin.toml", import.meta.url)
const files = (await readdir(themeDirectory)).filter((file) => file.endsWith(".json")).sort()
const themes = await Promise.all(files.map(async (file) => JSON.parse(await readFile(join(themeDirectory, file), "utf8"))))
const packageJson = JSON.parse(await readFile(packagePath, "utf8"))
const manifest = await readFile(manifestPath, "utf8")
const gallery = await readFile(new URL("../src/gallery.js", import.meta.url), "utf8")
const source = [
  'const plugin = require("@opencode/plugin")',
  `const themes = ${JSON.stringify(themes)}`,
  gallery,
  "",
  "module.exports = plugin.defineWindow((ctx) => {",
  "  for (const theme of themes) ctx.AddTheme(theme)",
  "  addGallery(ctx, themes)",
  "})",
  "",
].join("\n")

await writeFile(manifestPath, manifest.replace(/^version\s*=\s*"[^"]*"/m, `version = "${packageJson.version}"`))
await writeFile(new URL("../init.js", import.meta.url), source)
console.log(`Built GUI plugin with ${themes.length} themes.`)
