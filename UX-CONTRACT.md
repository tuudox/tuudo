# TUUDO UX contract

## Canonical UI Map

| Capability | Canonical owner | Source of truth | Allowed variants | Verification |
|---|---|---|---|---|
| Select/Listbox | Native HTML select | `premium-ui.json` and browser platform | Compact account, card, and category choices | `tests/quick-entry-preferences.spec.ts` |
| Date | Native date input with ISO date-only state | Existing financial date helpers | Quick entry defaults to the current São Paulo date | `tests/quick-entry-preferences.spec.ts` |
| Form | Feature-owned form with inline errors | `QuickEntryDialog.tsx` and shared `entry-actions.ts` | Quick expense, income, and single-payment card purchase | `tests/quick-entry-preferences.spec.ts` |
| CRUD | Shared finance actions | `entry-actions.ts` | Quick-entry variant for frequent transactions | `tests/quick-entry-preferences.spec.ts` |
| Scrollbar | Global browser scrollbar theme | `src/index.css` | None | Global CSS review and mobile route checks |

## Preferences

- Theme and value visibility are device preferences stored in `localStorage` under `tuudo.ui-preferences.v1`; they do not change financial records or sync to another device.
- Dark theme is the default. Theme selection is available in Mais → Preferências and is applied before the app renders to avoid a flash of the wrong theme. The first migration to the approved appearance preserves privacy settings and subsequent theme choices.
- The header eye control toggles monetary amounts across the app, including quick-entry history and the amount field. The quick-entry field can be revealed locally when editing. It preserves the underlying values and does not hide dates, percentages, quantities, or counts.

## Quick financial entry

- On phone layouts, the persistent “Lançar” action sits above the bottom navigation and opens the quick-entry dialog inside Finanças.
- The dialog supports expense, income, and a single-payment card purchase. It starts with the amount, uses the current São Paulo date, and offers prior descriptions with their previous amount, account or card, and category.
- An expense or income must use an active day-to-day account. Nomad, Rico, and accounts attached to investment records are excluded. Saved expenses and income are marked paid/received and update the account balance through the shared financial entry action.
- A quick card entry goes to the next available invoice as a single payment. Installments, recurring purchases, transfers, and other advanced choices remain in the full Lançamentos form.
- Validation errors stay in the dialog with its values intact. Cancel closes without saving; success confirms the result and then returns to the entries list.
