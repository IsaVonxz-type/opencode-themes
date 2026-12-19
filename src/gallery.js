const ui = require("@opencode/ui")

function addGallery(ctx, themes) {
  const spanish = ctx.GetService("I18n").Locale().id === "es"
  const changed = ctx.CreateSignal()
  let selected = themes[0]
  const options = themes.map(({ id, name }) => ({ value: id, label: name }))

  function preview(title, { palette, overrides }) {
    const code = (text, color) => ui.text(text, { mono: true, size: 13, color })
    return ui.col({ w: "full", pad: 16, radius: 8, gap: 9, fill: palette.neutral }, [
      ui.text(title, { size: 15, weight: "semibold", color: palette.ink }),
      ui.col({ w: "full", fill: overrides["background-stronger"], gap: 6, pad: 10, radius: 4 }, [
        code(`// ${selected.name}`, overrides["syntax-comment"]),
        ui.row({ gap: 6, wrap: true }, [
          code("const", overrides["syntax-keyword"]),
          code("limit", overrides["syntax-variable"]),
          code("=", overrides["syntax-operator"]),
          code("clamp", overrides["syntax-primitive"]),
          code("(MAX_SIZE)", overrides["syntax-constant"]),
        ]),
        code("- mode: 'auto'", palette.diffDelete),
        code("+ mode: 'manual'", palette.diffAdd),
      ]),
      ui.row({ w: "full", gap: 4 }, ["primary", "accent", "success", "warning", "error", "info"].map((key) =>
        ui.box({ grow: 1, h: 16, radius: 3, fill: palette[key], help: `${key}: ${palette[key]}` }),
      )),
    ])
  }

  ctx.AddSettingsPage({
    id: "theme-gallery",
    title: "IsaVonxz Themes",
    render: (view) => view.Memo("gallery", changed.Version(), () => ui.col({ w: "full", pad: 16, gap: 14 }, [
      ui.text(spanish ? "Vista previa de temas" : "Theme preview", { size: 20, weight: "semibold" }),
      ui.text(spanish ? "Para aplicar un tema, elígelo en Apariencia." : "To apply a theme, select it in Appearance.", { color: "text-weak" }),
      ui.select({
        label: spanish ? "Tema" : "Theme", value: selected.id, options,
        onChange: view.Handler(({ value }) => {
          selected = themes.find((theme) => theme.id === value) ?? selected
          changed.Fire()
        }),
      }),
      preview(spanish ? "Claro" : "Light", selected.light),
      preview(spanish ? "Oscuro" : "Dark", selected.dark),
    ])),
  })
}
