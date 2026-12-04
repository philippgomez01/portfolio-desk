# UI components

The files in this folder are a subset of a component library I wrote for my other tools and reuse across them. They are copied in ("vendored") rather than installed, so this repository builds on its own.

## What belongs to the copy

| Path | Content |
|---|---|
| `app/components/ui/**` | The components (`<UiButton>`, `<UiDataTable>`, `<UiSidebar>`, …) |
| `app/composables/useUi*.ts` | Helpers the components import |
| `app/utils/ui*.ts` | Icon paths, tone and variant maps, chart and number helpers |
| `app/plugins/tooltip.ts`, `app/plugins/ui-text-roles.ts` | Tooltip directive and text-role helper |
| `app/theme/base.css`, `app/theme/stil-vertrag.json` | Structure tokens (spacing, radius, control sizes) and the text-role contract |

Treat these as read-only here. Comments inside them are partly in German, as in the original.

## Differences from the original

- `app/composables/useUiLinkTag.ts`: the original appends an account parameter for a single sign-on service that this project does not have; that call is removed. `NuxtLink` is imported from `#components` instead of resolved by name.
- Only components without a dependency on that sign-on service or on a chat service are included. That is why there is no kit text input, app shell or top bar here: the shell grid lives in `app/layouts/default.vue`, and the two form controls in `app/components/form` are small local components styled with the same tokens.

## Colours

Components contain no literal colours. All colours derive from seven base values in `app/assets/css/ui-theme.css` (light and dark). Change the look of the application there.

## Icons

Icon paths in `app/utils/uiIconPaths.ts` come from [Lucide](https://lucide.dev), ISC licence, see `LICENSES/lucide.txt`.
