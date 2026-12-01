# Recon map: Jira Cloud dashboards (web)

Scope: dashboards and gadgets only (list, create, edit layout, gadgets, configure).
For: this task app's org users.
Date: 2026-12-01
Method: clean-room, from public Jira Cloud help docs (support.atlassian.com, "Dashboards" and "Gadgets" sections) as already known; no pages browsed this session, no code/assets/copy taken.

## Core loop
Open a dashboard, see the work that matters to you in configurable gadgets, rearrange it in edit mode.

## Screens
| ID | screen | route | states |
| --- | --- | --- | --- |
| S01 | All dashboards | /dashboards | empty, filled, no search match, loading |
| S02 | Dashboard view | /dashboards (select one) | default layout, empty, loading |
| S03 | Edit mode + layout picker | S02 > Edit | 1/2/3 columns |
| S04 | Gadget catalog | S03 > Add gadget | |
| S05 | Gadget settings (in place) | gadget menu > Configure | missing filter |

## Flows
F01 Create a dashboard: S01 > New Dashboard > name > Create (3 clicks)
F02 Add a gadget: S02 > Edit > Add gadget > Add (3 clicks); Filter Results opens settings straight away
F03 Configure a gadget: gadget menu > Configure > Save (3 clicks)
F04 Change layout / move: Edit > columns; gadget menu > Move left/right/up/down
F05 Star / copy / rename / delete: header star and "..." menu

## Data model
Dashboard.layout (JSON, validated by `layoutSchema` in lib/dashboard-gadgets.ts):
`{ columns: 1|2|3, starred?, gadgets: [{ id, type, column, minimized?, config: { title?, filterId?, statistic?, yStatistic?, limit?, days? } }] }`

## Out of scope
Sharing permissions (needs schema), gadget marketplace, auto-refresh timer.

## Size
S: 5 screens, 5 flows, no new entities.
