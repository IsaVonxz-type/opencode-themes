# opencode-themes

`opencode-themes` adds 22 color themes to OpenCode Desktop. Preview both variants in Settings under IsaVonxz Themes, then select a theme in Appearance.

## Included themes

- Aurum Tide
- Autumn
- Blood Frost
- Deep Ocean (black background in dark mode)
- Emberwave
- Espresso
- Graphite (blue and orange diffs)
- Harbor Blue
- Iris Dusk
- Matcha
- Midnight Earth
- Moonlight
- Nord Glacier (blue and orange diffs)
- Obsidian (black background in dark mode)
- Pine Frost
- Rosewood
- Rustic Winter
- Saffron Paper
- Sakura
- Slate Mist
- Thirteen Grove
- Velvet Tide

## Preview

![Light and dark previews of all included themes](assets/theme-gallery.svg)

*These palette-driven previews are generated from the theme files; they are not screenshots of the OpenCode interface.*

## Requirements

- OpenCode Desktop with the current GUI plugin API

The GUI plugin uses the `plugin.toml` manifest and CommonJS entry point required by current OpenCode Desktop releases.

This is a GUI-only plugin. It does not add commands or features to OpenCode's terminal interface. OpenCode's GUI plugin API is experimental and may change between releases.

## Install

Once published, install the package from the public npm registry with:

```sh
opencode plugin add opencode-themes
```

To add it to another Node.js project with pnpm, run `pnpm add opencode-themes`; this alone does not activate it as an OpenCode plugin.

You can also add the package to your OpenCode configuration file (`opencode.json` or `opencode.jsonc`):

```jsonc
{
  "plugins": ["opencode-themes"]
}
```

To use a local checkout before or instead of an npm release, build it and add its absolute path to the same `plugins` array:

```sh
npm install
npm run build
npm run validate:themes
npm run generate:gallery
```

```jsonc
{
  "plugins": ["/absolute/path/to/opencode-themes"]
}
```

On Windows, use the absolute path to the folder, for example `C:/Users/you/src/opencode-themes`.

## Choose a theme

In OpenCode Desktop, open **Settings > Appearance > Theme** and select one of the themes. If the plugin is not listed, check that it is enabled under **Settings > Extensions > Plugins**, then reload the plugin.

The themes respect OpenCode's light and dark appearance variants. Select a theme once; OpenCode uses the matching variant for the current appearance.

## Update or remove

For an installed plugin, update it with:

```sh
opencode plugin update opencode-themes
```

To remove it, run `opencode plugin remove opencode-themes` or remove it from the `plugins` array in your config. For a local installation, remove its path from that array.

## Development

This repository uses npm (`package-lock.json` is committed). The build embeds theme JSON into the GUI plugin entry point; OpenCode Desktop loads that entry directly without a bundle step.

```sh
npm install
npm run build
npm run validate:themes
```

The build writes `init.js`, loaded through the root `plugin.toml` manifest.

After rebuilding a local checkout, reload the plugin from **Settings > Extensions > Plugins**.

## Add a theme

1. Add a theme JSON file under `src/themes/` using the [OpenCode desktop theme schema](https://opencode.ai/desktop-theme.json).
2. Give it a unique `id`, a display `name`, and `light` and `dark` variants.
3. Run `npm run build` to include it in the GUI plugin.
4. Run `npm run validate:themes` and `npm run generate:gallery`.
5. Check the generated gallery and test the theme in OpenCode Desktop.

The plugin registers each theme with OpenCode's GUI API. Themes appear in **Settings > Appearance > Theme**.

The validator checks theme IDs, registration, gallery previews, and contrast. It requires 7:1 for main text and 4.5:1 for syntax and Markdown across the canvas, panels, code and diff rows. Horizontal rules need 3:1 against the canvas. Selection and word highlights use a 4.5:1 target with the overlay opacities from [Desktop's palette implementation](https://github.com/anomalyco/opencode/blob/v2.6.3/packages/desktop/crates/opencode-ui/src/palette.rs). Check the rendered theme in Desktop as the host's blending and selection settings can vary.

## Versions and releases

Versions follow [Semantic Versioning](https://semver.org/):

- `patch` for fixes and small color adjustments
- `minor` for new themes or backwards-compatible additions
- `major` for breaking changes, such as removing or renaming a theme ID

`npm version patch`, `npm version minor`, or `npm version major` updates `package.json` and `package-lock.json`, then creates a version commit and matching `vX.Y.Z` Git tag. Push the commit and tag, publish release notes in GitHub Releases, and publish to npm with `npm publish` from an authenticated terminal; npm will request your 2FA code. Record user-visible changes in [CHANGELOG.md](CHANGELOG.md).

GitHub Actions runs theme validation, checks that the gallery is up to date, and builds the plugin on pushes and pull requests to `main`.

## License

MIT. See [LICENSE](LICENSE).
