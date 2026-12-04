# UI components

The files in this folder are a subset of a component library I wrote for my other tools and reuse across them. They are copied in ("vendored") rather than installed, so this repository builds on its own.

## What belongs to the copy

| Path | Content |
|---|---|
| `app/components/ui/**`, `app/components/layout/Modal.vue` | The components (`<UiButton>`, `<UiListTable>`, `<UiInput>`, `<UiSidebar>`, …) |
| `app/composables/useUi*.ts`, `useAnchoredFloating.ts`, `useFloatingTarget.ts`, `useNoAutofill.ts` | Helpers the components import |
| `app/utils/ui*.ts` | Icon paths, list types, date and number helpers, tone and variant maps |
| `app/plugins/tooltip.ts`, `app/plugins/ui-text-roles.ts` | Tooltip directive and text-role helper |
| `app/theme/base.css`, `app/theme/stil-vertrag.json` | Structure tokens (spacing, radius, control sizes) and the text-role contract |

Treat these as read-only here. Comments inside them are partly in German, as in the original.

## What is local to this project

- `app/composables/useTableView.ts`: `<UiListTable>` reports the sort and filters the user chose but leaves applying them to the page. This composable sorts and filters the rows the API returned. It never computes a figure.
- `app/utils/tableLabels.ts`: English texts for the table (the library defaults to German).
- `app/layouts/default.vue`: the shell grid around the sidebar.

## Differences from the original

- `app/composables/useUiLinkTag.ts`: the original appends an account parameter for a single sign-on service that this project does not have; that call is removed. `NuxtLink` is imported from `#components` instead of resolved by name.
- Only components without a dependency on that sign-on service or on a chat service are included, which is why there is no app shell or top bar.
- Comments that named other internal tools were shortened.

## Colours

Components contain no literal colours. All colours derive from seven base values in `app/assets/css/ui-theme.css` (light and dark). Change the look of the application there.

## Icons

Icon paths in `app/utils/uiIconPaths.ts` come from [Lucide](https://lucide.dev), ISC licence, see `LICENSES/lucide.txt`.
