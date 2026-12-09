# Wokweek release verification

Tested on 2026-12-08 (America/Los_Angeles).

## Automated checks

- `npm run check`: all JavaScript modules parse successfully.
- `npm test`: 22 passing tests, including 6,144 diet/exclusion/time/heat combinations at a restrictive ingredient budget.
- `npm run build`: static production output generated without dependencies or credentials.

## Browser checks

Chrome desktop and 390 × 844 responsive viewport:

| Flow | Result |
| --- | --- |
| Initial menu and original illustration | Rendered successfully |
| Plant-based plan for 3 people, excluding peanuts | All five selected dishes matched |
| Lock a dinner, then shuffle | Locked recipe retained its position |
| Choose a specific swap | Dinner, totals, and groceries updated |
| Aggregate repeated recipes and household servings | Quantities matched the scaled ingredients |
| Check a grocery item, reload, reopen list | Checkmark and progress retained |
| Plant-based, soy excluded, 15-minute limit | No-match message and disabled build button; exclusions not relaxed |
| Mobile recipe dialog | Readable, scrollable, no horizontal overflow |
| Increase recipe servings from 3 to 4 | Tofu 540 g → 720 g; noodles 180 g → 240 g; per-serving nutrition unchanged |
| Check a cooking step, save the recipe | Step stayed checked and saved recipe appeared in the recipe book |
| Search for a nonexistent dish | Empty state with working clear-filters recovery |
| Open a generated share link | Exact selected recipes, servings and dates shown; original plan preserved |
| Save mixed-diet shared plan into plant-based preferences | Three conflicting dishes disclosed; matching-version action replaced them |
| Prep guide | Quantities and daily tips reflected the current plan; checklist usable |
| Full-plan download | Real text file created with recipes and grocery list |
| Calendar download | Real `.ics` file created with five dinner events |
| Browser error/warning log during core-flow checks | No app errors or warnings reported |

The browser automation download-event listener timed out, but the download itself succeeded. Both output files were independently found and inspected in the local Downloads directory. Intermittent browser-control dispatch delays were resolved through the supported accessibility controls.

## Corrections made during QA

- Fried-rice timing now includes cooking rice from dry; the faster leftover-rice option is described separately.
- Mobile hero wording retains a space when the desktop line break is hidden.
- Shared plans show a neutral shared-snapshot label instead of claiming to satisfy the viewer's filters.
- Repeated-meal copy also covers intentional repeated dishes from swaps.
- Floating-point cost comparisons in tests use a small numeric tolerance.

## Not verified or not offered

- Recipes have not been kitchen-tested as a commercial menu; nutrition is not professionally reviewed.
- Calendar file contents are verified, but importing into every calendar application is not tested.
- Print styling is implemented; physical printing and every browser's print preview are not tested.
- No delivery, checkout, payment, retailer integration, account sync, or medical meal prescription is offered.
