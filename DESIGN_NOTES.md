# IBMS Redesign — Design Notes

The rules and small decisions this app follows. Several of them were explicit requests after review,
so keep them unless the product owner changes them. When you change one, update this file in the same commit.

---

## 1. Source of truth

- **Figma file:** `IBMS` (file key `sdIfB3NDRRRENCUi2MfLfU`). The design system lives on its *Design System* pages
  (Color & Typo, Button, Text Input Field, Search, Top Nav Bar, Alert, Table, Tabs, Dropdown, Tag/Chips/Status,
  Dialog, Other Component).
- **Never change anything in the existing Figma design system.** Read from it only.
- **Every design follows the style guide** (`public/style-guide.html`, live at `/style-guide.html` on the preview):
  colours only from theme tokens, text only from the type scale. A new size, weight or colour needs the product
  owner's OK and goes into the theme and the guide first, never into a page.
- Building screens in Figma is **not needed**. An `IBMS Theme` variable collection (Light/Dark) was added to the
  file earlier with approval; it aliases the existing Minimals colours and changes nothing else.
- Product spec: *IBMS — Product, Workflow & UI Specification* (the PDF this app was built from).
- All data is demo fixtures in `src/data/mock.js`. Tariff values are an invented reference and the UI says
  **"not legal rates"** wherever tariffs appear. The header shows a **DEMO DATA** label.

## 2. Colours (`src/theme/palette.js`)

Values come from the Figma colour styles. Use theme tokens (`primary.main`, `warning.text` …), never raw hex in pages.

| Palette | Lighter | Light | Main | Dark | Darker | Text on tint |
|---|---|---|---|---|---|---|
| Primary (Forest Green) | `#D6FFE9` | `#ADFFD3` | **`#008F40`** | `#00662E` | `#002912` | `#00753A` |
| Info (Sky Blue) | `#EFF3FF` | `#BDCFFF` | `#4166FB` | `#0C1BC7` | `#141E87` | `#0C1BC7` |
| Success | `#D8FBEC` | `#86E8BF` | `#1A9C65` | `#1B8056` | `#0A5536` | `#1B8056` |
| Warning (Orange) | `#FFF6E7` | `#FFE4B5` | `#FFA70F` | `#E8980E` | `#B5770B` | `#945700` |
| Error | `#FFF1F1` | `#FF9D9D` | `#FF3030` | `#C80D0D` | `#881414` | `#C80D0D` |

- **Greys:** 100 `#F4F5F7`, 200 `#EAECF0`, 300 `#DFE3E8`, 400 `#C4CDD5`, 500 `#919EAB`, 600 `#677481`,
  700 `#49525B`, 800 `#2B3136`. (900 `#161B1F` is ours, for dark-mode surfaces only.)
- **Text:** primary `#2B3136`, secondary `#677481`, disabled `#919EAB`.
- **Secondary palette = Sky Blue.** The design system has no secondary colour.
- **Text on soft tinted backgrounds** (status labels, KPI icon tiles, avatars) uses the palette's `text` shade in
  light mode and its `light` shade in dark mode. Never use `warning.dark` for text: `#E8980E` is unreadable on a tint.
- **Translucent overlays** (hover, selected, borders, dividers, scrollbars) are tints of Grey/800 in light mode and
  Grey/500 in dark mode, matching the design system's `Grey/8–48%` styles.
- **Dark mode:** background `#161B1F`, paper `#22292F`, neutral `#2E363D`, text white / Grey 500. The toggle is in
  the header and the choice is remembered in `localStorage`.
- **Charts:** don't use `primary.light` (`#ADFFD3`) for a series; it disappears on white. Use `primary.dark`.
- **Money:** write amounts as `BDT 1,234.56` (`formatBDT`). Don't use the ৳ sign: Public Sans lacks it and it
  renders from a fallback font.

## 3. Typography (`src/theme/index.js`)

Public Sans (bundled through `@fontsource/public-sans`, weights 400–800). Desktop scale from Figma:

| MUI variant | Figma style | Size / line height | Weight |
|---|---|---|---|
| h1 | H1 | 64 / 80 | 700 |
| h2 | H2 | 48 / 64 | 700 |
| h3 | H3 | 32 / 48 | 700 |
| h4 (page titles) | H4 | 28 / 36 | 700 |
| h5 | H5 | 24 / 32 | 700 |
| h6 (card titles) | H6 | 20 / 30 | 700 |
| subtitle1 | Body1/Semibold | 16 / 24 | 600 |
| subtitle2 | Body2/Semibold | 14 / 20 | 600 |
| body1 | Body1/Regular | 16 / 24 | 400 |
| body2 | Body2/Regular | 14 / 20 | 400 |
| caption | Caption/Regular | 12 / 16 | 400 |
| overline | Caption/Bold, uppercase | 12 / 16 | 700 |
| button | Body2/Semibold | 14 / 20 | 600 |

Plates, manifest IDs and references use a monospace font: `fontFamily: 'monospace'` resolves to the theme's
`typography.monospace` stack (SF Mono, Menlo, Consolas by platform). Give it a size from the scale above.

- **Use only the scale.** No other font sizes or an 800 weight in pages; use `typography: '<variant>'` in `sx`.
- **Exceptions:** collapsed-nav labels and badges are 10px (caption clips in the 88px rail); the Weighbridge live
  reading is fluid, 32–56px; KPI card values are h3 that shrinks with the card, down to 16px.
- **White and black** come from `common.white` / `common.black`, never `#fff` / `#000`.
- **TV sizes** (the Port operations screen only, 2026-12-10): `wallHero` 72/80 bold, `wallTitle` 40/48 bold,
  `wallLabel` 28/36 semibold, `wallBody` 24/32 regular. Nothing on that screen is under 24px. Other pages never use
  them.
- `public/style-guide.html` shows these colours and styles; update it in the same commit as the theme.

## 4. Icons (`src/components/icons.jsx`)

- **Hugeicons, Stroke Rounded, 1.5px stroke** (`@hugeicons/react` + `@hugeicons/core-free-icons`), as in the Figma file.
  Don't add `@mui/icons-material` back.
- Import icons from `src/components/icons.jsx` only. Each export keeps the old MUI-style name
  (e.g. `LocalShippingRoundedIcon`) and accepts `fontSize`, `color` and `sx`. Add new icons there.
- Figma's `torii-gate` icon is in the paid Hugeicons set only, so the inland gate uses `signpost`.
- Trucks use `container-truck-02`, search `search-01`, timers `stop-watch`, "more" `more-vertical`.

## 5. Logo

- BLPA logo at `src/assets/blpa-logo.png`, top-left of the navigation in both full and collapsed states.
- Shown at 40×40 on a white circle with 2px padding, so its dark-green ring stays visible in dark mode.

## 6. Buttons

- **Sizes = Figma CTA sizes:** Large 48px (16px label, 20px side padding); Medium 40px (14px SemiBold, 16px side
  padding); Small 36px (14px SemiBold, 16px side padding). 8px corner radius, 8px icon-to-label gap, labels never wrap.
- **Every primary action is a filled primary-green button (`#008F40`)**, including page-header actions
  (Export, Create role, New user, New rule, Create facility, Add equipment, Record bank fallback, Create port,
  Register unexpected truck …) and dialog confirms (including "Admit and flag"). Never use dark/black filled buttons.
- **Destructive confirmations stay red:** Block zone, Deactivate user, Reject (Inbox).
- **All buttons in one action row are the same size.** If the main action is Large, the secondary and text buttons
  beside it are Large too (e.g. Report problem / Admit truck; Re-weigh / Enter manually / Confirm weight).
- Still outlined (secondary) in page headers: "Import …" (Platform setup), "Import rules" (Storage rules),
  "Export" (Audit log).
- **A button must look like a button (#66).** Any action sitting in running content — inside an alert, a camera card,
  a card header or a page header — is outlined (`variant="outlined"`, `color="inherit"`, or `color="error"` for a
  destructive one), never a bare text button. This covers Check again, Re-read plate, Check position again, Raise
  requisition, Enter manually, Posting's header links, and the Warehouse layout and Platform setup card actions.
  Text buttons stay only as table row actions (Edit, View details) and dialog Cancel/Previous; green text links stay
  for navigation and fill-in shortcuts (Move all, Deliver all).
- **Alert buttons wrap:** an alert's button moves under the message when the message would get narrower than 200px
  (theme rule on `MuiAlert`), so a narrow record column never squeezes the message into a thin strip.

## 7. Row actions and alignment

- **A row action must never shift position when another action is absent.** Give each action its own table column
  (C&F portal: "Pay now" column + "View details" column) or a fixed-width slot (Transshipment receivers: 96px status
  slot + 136px action slot).
- Swapping actions in the same slot is fine (Roles: Copy ↔ Edit after "View access").

## 8. Tables

- **Never shrink columns.** In full-size data tables, cell content stays on one line (`white-space: nowrap`, set in
  the theme for every non-`small` table). When a table is wider than its card, it **scrolls sideways inside the card**
  (cards have `overflow-x: auto`). Full-size tables have a minimum width of 680px.
- Compact tables (`size="small"`) in side panels and dialogs may wrap.
- **A drawer never scrolls sideways.** Only a table may, inside its own area: wrap any table in a drawer in
  `TableScroll` (`src/components/common.jsx`). Drawers keep `maxWidth: '100vw'` so they fit a phone.
- **Text columns are left-aligned; figures are right-aligned** (amounts, weights, counts), as M2 Annex 24 sets and
  `ResponsiveTable` does. Figures never wrap; descriptions take the extra lines. Row actions sit at the right.
- **On a phone every table becomes cards** (`RowCards` in `src/demo/ui.jsx`, used by `ResponsiveTable` and
  `DataTable`), so nothing scrolls sideways. A row that opens something is a keyboard stop with a chevron.
  Don't use `align="right"` / `align="center"` on table cells or DataTable columns.
- Two-line cells are intentional where used: an ID with a secondary line under it (manifest + product,
  receipt + date, payer + method).
- First column has 24px left padding (`pl: 3`), last column 24px right padding (`pr: 3`); totals rows follow the same.

## 9. KPI cards (`KpiCard` in `src/components/common.jsx`)

- 16px padding; 40×40 icon tile (10px radius, tinted background, `text` colour icon) at the top right.
- Title: subtitle2, secondary colour.
- Optional **note** under the title: caption size, in round brackets, e.g. **"(View queue)"**; it is a link when
  `noteTo` is set (Trucks in port → `/border-gate`). Use a note instead of an extra line under the value.
- **Value sits under the title/icon row, 12px below it, on one line only** (never wraps). Its size scales with the
  card: `clamp(16px, 13cqi, 32px)` (the card is a size container). All cards in a row share a size, so their values
  match.
- KPI grids: `xs 12 · sm 6 · lg 3` (4-up rows) or `lg 4` (3-up rows).
- Optional `status` (a status word, shown as a pill before the caption) and `onClick` + `ariaLabel` (the whole card
  becomes one button that names its value in words). Inside `WallDensity` the card uses the wall sizes: title
  `wallLabel`, value `wallHero`, caption `wallBody`, 56px icon tile (2026-12-10).

## 10. Layout and responsive behaviour

- **Navigation:** at 1200px and wider, full sidebar (280px). From 900 to 1199px (iPad landscape), the 88px icon rail by
  default (the arrow expands it). Below 900px (iPad portrait), the sidebar is hidden and a ☰ menu button in the header
  opens it as a drawer, which closes after a page is chosen.
- **Header:** paddings shrink on small screens; lookup and port sit at the left (the port label hides on the Dashboard, whose tabs all have their own Port picker; 2026-12-21), bell, full screen and user at the right; a Beta tag sits beside the logo in the navigation (2026-11-25, replacing the header's environment tag); the full-screen button hides below 600px; the user's
  name hides below 900px (avatar stays).
- **Content area** is a named size container, `main`. Layout breakpoints use `@container main (…)` queries, so they
  respond to the space actually available with the navigation open or collapsed.
- **Workbenches** (Border gate, Inland gate, Weighbridge, Posting, Warehousing): **queue, record and camera/details
  columns stay side by side down to tablet width.** Never move the third column under the record there.
- **Benches** (`Bench` in `src/demo/ui.jsx`: Border gate, Inland gate, Weighbridge, Posting, Warehousing) size their
  columns from the content area (`@container main`), so an open navigation counts: three columns from 600px of
  content (product owner, 2026-11-30), stacked below that; see "Bench columns" in section 15 for the widths.
  The record card is a size container; its hero plate scales from h3 down to h5 and Facts drop to fewer per row.
  - **Phone exception (user decision 2026-11-25):** when the content area is 600px or narrower the columns stack:
    queue (no longer sticky, list capped at 280px), then record, then camera/details. Three columns cannot fit a phone.
  - Queue column `clamp(200px, 27cqi, 296px)`, right column `clamp(196px, 25cqi, 272px)`, record takes the rest.
    Gap 24px, 16px when the content area is 900px or narrower.
  - On smaller screens **the middle column adapts its content**. It is a size container named `record`; below 520px:
    card side padding 16px, plate (`.record-plate`) 1.125rem, action rows (`.record-actions`) become full-width
    buttons stacked with the main action on top.
  - Form fields in a record (`.record-fields`) use an auto-fit grid (min 220px) so they go one per row when narrow.
  - Detail rows (`DetailRow`) put the label above the value when there's no room beside it.
  - Side columns: queue status labels wrap; "Plate read" and its match label wrap; Recent movements is a compact
    list (plate with the time under it, In/Out label on the right). Nothing may overflow a narrow column.
- **Cards side by side share a height:** in a grid row, every card takes the height of the tallest card in that row.
  A global theme rule makes a card that is the only item in its grid cell fill the row (`height: 100%`). Cards
  stacked inside one column keep their natural heights.
- **Page and card headers** wrap their action buttons below the title instead of overflowing.
- Side panels in Port setup and Warehouse layout are 3/9 columns from `lg`, stacked below that.
- Checked sizes: iPad portrait 768 / 820, iPad landscape 1024 / 1180, iPad Pro 1366, laptop 1440, wide 1920.
  No page may scroll sideways; only tables scroll, inside their cards.
- Desktop app (Electron) minimum window: 1024×700.

## 11. Scrollbars

- **Hidden by default; visible only while that area is scrolling**, hiding again about 0.9s after scrolling stops.
- `src/hooks/useAutoHideScrollbars.js` adds an `is-scrolling` class to whatever scrolls; the theme makes scrollbars
  transparent except under `.is-scrolling` (`scrollbar-color`, with a WebKit fallback for older Safari).

## 12. Screen-specific decisions

- **Audit log:** the flag filters (Override, Recorded offline, Manual pending reconciliation) are **checkboxes**. They
  combine: an event shows if it has any ticked flag; with none ticked, all events show.
- **Billing:** totals are computed from the bill lines (don't copy the spec's inconsistent sample total). Bank fallback
  payments stay pending until a *different* officer confirms them; the recorder's own Confirm button is disabled.
- **Inbox:** you can't approve your own request ("Your request" label instead of buttons). Approve/Reject require a reason.
  - **Layout (2026-12-14, matches the reference screenshot):** one filter card (search, Type, Raised by, Waited,
    Sort, "N items · M overdue", count chips All / Needs my approval / Needs attention / Alert / Reconciliation /
    Decided), then a list of item cards on the left and the chosen item on the right. A card shows an icon, title,
    reference · party, a one-line summary, its chip and how long it has waited; the left bar is the chip's colour
    (grey once decided or read) and the selected card has a green outline. The detail panel shows owner and
    deadline, a table of the record's values, "What happened" from the event log, then the item's buttons (the
    same decision rules as before). On a phone the list fills the screen and an item opens with "Back to the list".
  - Every item comes from one adapter, `useInboxItems` in `Inbox.jsx`, so list, filters, counts and detail agree.
    Owners are the named people of the role that decides. A deadline and "overdue" come only from Port setup
    approval limits and back-entry due times; other items show how long they have waited but are never overdue.
  - "Request override" and "Alerts you follow" are header buttons that open side drawers.
- **Posting:** bays that break an active (symmetric) separation rule or zone category are marked "not allowed".
- **Warehouse layout:** remove/shrink/re-grid is refused while a zone holds cargo, with the reason shown.
- **Roles (demo switcher):** the profile menu in the top right has a *Role* section (Super-Admin, Admin, BLPA
  Manager) with a tick on the current role; the role's name replaces the job title under the user's name. Roles and
  the screens each one can open live in `src/RoleContext.jsx` (`paths: null` = every screen, `hidden` = screens taken
  away). Super-Admin is the default and sees everything; Admin sees everything except Port setup; BLPA Manager sees only Home, Dashboard and
  Border gate. The left navigation, the Home shortcut tiles and Home's "Review inbox" button hide what the role can't
  open, and empty nav groups disappear. Opening a hidden screen by URL goes back to Home. The choice is remembered in
  the browser. Add future roles (Border Gate Manager, Warehouse Manager, …) to the `roles` list.
  - **Inbox and Manifest tracking for every role (2026-12-14):** every role can open both, added once in `canOpen`
    rather than per role. This includes the outside parties (C&F agent, importer, bank counter, BGB, Immigration),
    a product decision taken knowing that Manifest tracking lists every agency's manifests and offers BLPA actions
    (change C&F agent), and the Inbox shows BLPA and Customs decisions. Neither page filters by role yet.
- **Port setup:** ports are **compact tabs** (status dot · name · code), not cards, so the page focuses on the selected
  port's details. The tab row scrolls sideways when ports don't fit. Status dot colours: green Live, blue Awaiting
  approval, amber Setting up. The selected port's status label, readiness % and progress bar sit at the top of the
  steps panel. Switching tabs returns to step 1.
- **Gates:** departure checklists block exit on holds, unpaid balance or an invalid pass. Admitting asks for confirmation.
- **Phase 1, pre-arrival and IGM** (from the 28–29 Oct 2026 stakeholder minutes; report: *IBMS Phase 1 — Pre-arrival
  and IGM: Design Report*):
  - At land ports Customs usually keys the IGM only when the goods reach zero point. A consignment expected before
    its IGM uses an IBMS **pre-arrival reference** (`PA-…`) and shows **No IGM yet**.
  - **C&F portal → Trucks:** the agency adds, edits and removes foreign trucks (vehicle number, driver, truck class)
    per manifest or pre-arrival reference. A truck is locked once it enters the port. A new or edited truck is
    **Entered by C&F** until Customs validates it; changing a validated truck sends it back for validation, and
    "Save changes" stays disabled until a field actually changes. The truck class field shows the demo entrance and
    weighing rates for that class once one is picked. Class sets the entrance and weighing charges (F8); the rates are
    demo values in `truckClassRates` and the classes themselves still need BLPA's confirmation.
  - **Border gate:** admission is blocked until the IGM is received *and* Customs has validated the truck details.
    "Check again" stands in for the BNSW status update in the demo. A camera mismatch still only warns.
  - **Perishable** trucks carry an amber label with a timer icon, in the queue and on the record.
  - Behaviour that rests on an open decision carries an `AssumptionNote` (amber "Assumption · F-number" label +
    one line), so reviewers can tell it from agreed behaviour. Remove the note once the decision is made.
- **Phase 2, Car Pass and foreign dispatch** (consultation minutes, item 4 and F11):
  - The Car Pass stays on paper. IBMS has no digital Car Pass.
  - C&F agents never upload or photograph a Car Pass. BLPA receives it from Customs.
  - A missing Car Pass never blocks Admit, because Bhomra doesn't fully use one. The C&F drawer and the border gate
    only carry a one-line note.
  - No screen asks for the immigration paper or token.
  - India's Car Pass and manifest data stays a future option, with no placeholder screen until an agreement exists.
- **Phase 3, zero point and entry** (consultation minutes, item 5 and F13):
  - Customs enters before BLPA. The border gate's Admit stays blocked until Customs has keyed the IGM and validated
    the truck.
  - BLPA does not re-key truck or cargo details at entry. Admit confirms data that arrives through BNSW and from the
    C&F agent. The only hand entry is *Register unexpected truck*, which is flagged for management review.
  - No truck is weighed before it has passed the entry gate; each checkpoint needs the previous one complete.
  - No screen asks for the LC number at entry.
  - The border gate charges the entrance fee on the truck class Customs records at zero point. The C&F agent's class
    is advance information; a difference is flagged on the record, not charged.
- **Phase 4, weighing** (consultation minutes, item 6, F16 to F18):
  - Weight capture, manual entry and confirmation stop until the plate read matches the expected truck, the truck has
    passed the entry gate, and the bridge camera shows the whole truck inside the marked area.
  - The weight-tolerance flag against the declared weight is information only. It never deducts weight or changes the
    scale reading; the figure (proposed 5%) waits on BLPA and Customs.
  - The weighing charge follows the truck class Customs recorded, like the border gate fee; a different C&F class is
    flagged, not charged.
  - Every confirmed weight is written to the audit log against the user. A manual weight needs a reason and is flagged
    Override and Manual pending reconciliation.
- **Phase 5, routing to yard / shed** (consultation minutes, item 7, F19 to F23):
  - Posting is a proposal: the posting officer picks bays by volume (m³) and goods type, the warehouse in-charge
    accepts or rejects, and a rejection goes back to the officer with the reason.
  - One truck can carry several consignments. Each product is its own posting line, checked against its own
    category's storage rules and posted to its own zone; the record lists every consignment on the truck and its stage.
  - Accepting a posting alerts the C&F agency in its portal with every drop point (facility, bay, m³), so the agent
    can call the driver. The acceptance is written to the audit log.
  - Stone and cotton cannot be unloaded in the port. At posting they get an outside-yard route instead of the bay
    grid: the yard, who carries it (the Indian truck, or Bangladeshi trucks counted, not recorded by plate) and an
    outing fee per trip. Who approves the route waits on BLPA (F62), so the posting officer routes it in the demo and
    the audit entry is flagged Exception. The outing fee is a demo rate.
  - Vehicle fitness is shown by source and is a warning only (F19, #45). BRTA covers Bangladeshi trucks: the inland
    gate shows the BRTA status and warns when it is expired or unfit, and admitting still goes ahead. Indian trucks at
    posting show "No record: Indian-registered, BRTA does not cover it", never an invented status.
  - Only BLPA changes a manifest's C&F agent, from Manifest tracking, with a written reason (#46). Licensed agents
    for the port are offered; an expired licence can't be picked. The change is kept on the manifest, written to the
    audit log, and both agencies are alerted; the C&F portal follows the new agent.
  - A posting line whose goods description does not name the goods ("and others", "etc.", "miscellaneous") shows a
    "Description incomplete" warning in the queue, at posting and to the warehouse in-charge (#47, F22). Warning only:
    storage rules are checked against the guessed category, and the lasting fix is the NBR rule in #48.
  - Open: product data through BNSW (#48) and the terminal master plan (#49).
- **Phase 6, yard / warehouse and Bill of Entry** (consultation minutes, item 8, F24 to F29):
  - A truck reaches Warehouse receipt when the warehouse in-charge accepts its posting (#51). Posting, Warehouse
    receipt and Labour requisitions share one store (`src/WarehouseContext.jsx`).
  - Unloading starts only when the handheld plate read matches the expected truck (#52), as at the weighbridge.
  - The shed raises a labour requisition; the contractor and labour union assign the gang and the equipment sent.
    The in-charge never picks a gang. Start unloading waits for an assigned gang, and the record shows the
    labourers the contractor named and any equipment that differs from the request (#53). How the contractor or
    union confirms is open with BLPA (#60).
  - The receipt splits its weight between hand and equipment and counts lifts per equipment item. Crane plus
    forklift is double handling, billed twice. Lifts from the contractor's device are shown as such and locked;
    the rest are entered by the in-charge (#54).
  - The receipt weight is the higher of the declared and weighbridge weight, Benapole's rule, labelled as an
    assumption until BLPA confirms it for every port (#55). The unloaded quantity stays as the physical count.
  - The Bill of Entry number and Customs channel show at the shed. Yellow and red channel goods carry an
    examination notice so the shed keeps them reachable; it is a demo BNSW status until NBR confirms (#56, #61).
  - Goods moved inside a shed are recorded with from and to bay, tonnes and a reason; a per-tonne fee (demo rate)
    is charged to the owner of the goods moved and written to the Audit log (#57).
  - The monthly contractor bill is computed from completed requisitions: tonnes by hand and with equipment, double
    handling and lifts, at demo rates (#58).
- **Phase 7, transshipment and perishables** (consultation minutes, item 9, F32, F62):
  - Transshipment works from a queue of work orders, one per source truck. Perishables come first, then the longest
    wait, and each shows how long it has waited (#62).
  - Receiving trucks are only those the C&F agent registered for the manifest that have entered at the inland gate;
    the order shows registered, entered and in-use counts (#63).
  - Each transfer needs the handheld plate read to match the receiving truck, records the kg moved, can't exceed the
    remaining weight, and is written to the Audit log (#64).
  - Labour comes from a Transshipment requisition, as at the shed. Finishing a work order records the handling split
    and completes the requisition, which feeds the contractor bill (#65).
  - Non-perishables go across only with Customs' permission: transfers stay stopped until it is Granted. It is a demo
    BNSW status until NBR confirms (#66, #69). Products & routing warns when a non-perishable is routed to
    Transshipment.
  - Truck-to-truck transfer when sheds are jammed is its own work-order type (#67). It and non-perishable
    transshipment are billed as unloading plus loading (two handlings); true transshipment of perishables is one.
    The rate is a demo value, and who declares sheds jammed waits on BLPA (#70). Both exceptions are flagged
    Exception in the Audit log.
- **Phase 8, foreign truck exit** (consultation minutes, item 10, F16, F30, F31). One truck-weight record
  (`TruckWeightsContext`) is shared by the Weighbridge, the Border gate, the Inbox and the C&F portal:
  - A foreign truck can't leave until its tare is valid. A missing or expired tare, or an open re-weigh order, blocks
    departure and puts the truck in the Weighbridge's Empty & returned queue. The empty weighing becomes the new tare
    and clears the block. Trucks emptied at a shed or in transshipment join the gate's Leaving list (#71).
  - The border gate releases a foreign truck on a plate scan matched to its entry record. A mismatch blocks it, with
    Re-read plate. No image comparison: BLPA staff have no time for it at the gate. Departures go to the Audit log, and
    the Car Pass stays with the driver (#72). The Border gate lists foreign trucks only; the inland gate, local ones.
  - Tare validity is the interval set in Port setup (default 3 months). Age counts from the last empty weighing (#73).
  - BLPA or Customs can order a re-weigh at any time, with a reason. The weighbridge is told through the header
    notifications, and the truck can't leave until weighed empty. Who may order is an assumption (#74, #78, #79).
  - A C&F agent applies for an early re-weigh from the manifest, with a reason. The Customs AC and the BLPA AD each
    decide in the Inbox, with mandatory remarks; both approvals create the re-weigh order, one rejection closes it, and
    the C&F agency is told. In the demo one person decides for the pending authority (#75, #78).
  - The weighbridge record shows the truck's tare history. A new tare more than 300 kg below the last is flagged
    Exception in the Audit log for information only; nothing is blocked. 300 kg is a demo figure until BLPA decides
    (#76, #79).
- **Phase 9, assessment, duty and Customs release** (consultation minutes, items 11 and 2, F5, F45). BLPA takes no
  Customs decision; it acts on the result:
  - One Customs status per consignment (`CustomsContext`) is read by Manifest tracking, the C&F and Importer portals,
    Warehouse receipt, both gates and the Exit pass, so no two screens can disagree. Its steps: Bill of Entry filed
    (with its channel), Examined for Yellow and Red, Assessed, Duty paid, Released; a hold can stop any step. Each
    step arrives through BNSW; in the demo the manifest's Customs tab has buttons that stand in for it (#80).
  - Screens show each step with its time and source, never the duty amount: BLPA needs signals, not confidential
    Customs data. Released covers every agency certificate, so BLPA checks nothing else (#81).
  - A release or a hold alerts the C&F agency and appears in the header bell, and goes to the Audit log (#82).
  - The Exit pass takes Customs' release as its Customs approval; no Customs officer signs in IBMS. The shed in-charge
    and the C&F signer still sign, and the pass can't be issued before the release or during a hold (#83, F45).
  - If BNSW sends nothing, an officer records the release from the paper Release Order number. A second officer
    confirms it in the Inbox, the maker can't confirm their own, and the step shows "From paper" everywhere (#84, F5).
- **Importer / exporter portal (#50):** each manifest row has View details, opening a read-only page with the summary,
  what still stops the manifest from closing, its trucks and Pay now for a balance due (minutes, item 14: the importer
  can pay the BLPA bill). Operational actions stay with the appointed C&F agency.
- **Posting is a proposal (F21):** the posting officer picks bays and splits the cargo by volume; the warehouse
  in-charge accepts or rejects it. IBMS shows free space in m³ and marks rule breaks, and people decide.
- **Weighbridge (F17):** weight capture, manual entry and confirmation stop until the truck has passed the entry gate
  and the camera plate matches. "Re-read plate" stands in for a corrected camera read in the demo.
- **Screens added from the consultation backlog:** Labour requisitions (F24), Exit pass (F45), Part delivery (F39, F40),
  Cargo vehicle terminal (F23), Auction and destruction (F28, F29), Export (F49, F50), Rail cargo (F51), Passenger
  (F52–F54), Exception catalogue (F62), Truck queue (F34), and local truck booking in the C&F portal (F32, F33, F35).
  Anything resting on an open decision carries an `AssumptionNote`.

## 13. Working on this repo

- After a change, verify in a browser at the sizes above (no page-level sideways scroll, nothing spilling out of
  cards, main flows still work: admit truck, weigh, approve in Inbox, record bank fallback).
- **M2 work goes to the `dev` branch. `main` stays frozen**; don't push or merge to it without the product owner's
  explicit go-ahead.
- **`dev` is the live preview:** every push to `dev` deploys to https://rms1585.github.io/IBMS-Redesign/ through
  GitHub Pages (2026-11-25; it replaced the Blocks hosting, sign-in and shared storage). Anyone with the link can
  open it; each viewer's edits stay in their own browser.
- `redesign-v02` is previewed at https://rms1585.github.io/IBMS-Redesign-v02-preview/. That repo holds only the
  built files: run `npm run build` and push `dist/` to its `main` branch after each change.
- Pushing a `v*` tag builds desktop installers into a GitHub Release (from `main` only).
- After a deploy, hard-refresh (Ctrl/Cmd + Shift + R) to see changes.

## 14. M2 realignment (branch `dev`, cards #88–#110)

The prototype now follows the M2 report and its annexes. Where these notes disagree with M2, M2 applies
(Annex 24: "where it differs from the report or the standard, the prototype is wrong").

- **One operating record** (`src/demo/PortStore.jsx`): manifests and lines, truck visits (one visit carries
  every manifest on the truck), Bills of Entry with releases and per-truck exit notes, named holds, Delivery
  Requests, Exit Passes, bills and an event log with the source of every value. Kept in the viewer's browser
  between pages and reloads, never shared; "Reset demo" in the user menu restores the seed (`src/demo/seed.js`).
- **BNSW simulator** (External status, M-14): the only demo tool. Sends manifests, releases, exit notes and
  holds, and takes BNSW or the exit check down.
- **Roles** are the Annex 8 template roles, each with a named person who signs what the role does.
- **Interface standard** (Annex 24) is in the style guide: five status tones, source markers, YYYY-MM-DD 24-hour
  dates, plates in plain bold, in-place editing, no sideways scrolling, the fixed bench layout, Bangla and English.
- **Replaced:** Part delivery by the Delivery Request (M2 3.4.10), Truck queue by the holding area (3.4.5), the
  Exit pass screen by the inland gate's Exit Passes (3.4.11). Their old routes redirect.
- **Removed (2026-11-24, with the user's OK):** the replaced pages (Trader manifest, Part delivery, Truck queue, Exit
  pass), their components and the old per-area stores (`src/*Context.jsx` other than Role and ColorMode), plus the
  mock data only they used. Earlier sections that name those stores describe the redesign-v02 prototype.
- **Settled by M2 against earlier decisions:** the Customs ARO signs the Exit Pass again (C1); paper release is
  BNSW-down mode at the revenue desk (C2); examination is not tracked (C3); release runs per Bill of Entry (C4);
  holds belong to the body that placed them (C5); the tare rule is national (C11).

## 15. M2 compliance (2026-11-25)

The product owner ruled that M2 (report and annexes) is the updated requirement and overrides earlier decisions,
with one exception. Source: M2 compliance audit, `~/IBMS Audits/M2-compliance-audit-2026-11-25.md`.

- **Kept against M2 (product owner's decision):** create forms open in a drawer from the right (`FormDrawer`),
  although Annex 24.4 asks for in-place panels. Edits of existing records stay in place. Treat this as a change
  request to Annex 24.
- **D2 / A1, A2:** EXC-12 and EXC-13 are withdrawn. Only perishables go truck to truck; Products & routing refuses
  Transshipment for anything else. The Exception catalogue is replaced by the read-only Annex 3.5 register
  (`src/data/exceptions.js`, EXC-01 to EXC-38 without 12 and 13). The Phase 7 notes about non-perishable
  transshipment and jammed-shed transfers in section 12 no longer apply.
- **D3 / A3, A4:** every passenger pays; passenger categories record assistance, never an exemption. Phone numbers
  take a country code.
- **D4:** Auction and aging is a view of Warehousing ("Aging and auction"), the cargo vehicle terminal a view of
  Posting, and Export a view of the Inland gate. None is in the module index; old links open the view.
- **D5:** the "Demo presenter" role is labelled as a demo aid, not a live role.
- **A6:** Equipment & labour holds categories and how each is charged (no prices, no named gangs), an
  unavailable/available action with a reason, and an upload with a row-by-row check.
- **A7–A11:** Customs manifest numbers everywhere; status words beside colours; "Send for approval", never
  "Submit"; a plain notice instead of a silent redirect; no green background behind text on Home.
- **Step 2, interface standard (Annex 24):** top bar keeps M2's order: lookup and port on the left (product owner's
  decision), then language, bell, full screen and user on the right (language also stays in the user menu for phones). Drawers ask before discarding typed input
  and the browser warns on leaving; a disabled main action shows its reason beside it. Bay and terminal-slot
  details show in a line under the grid, not only in tooltips. `prefers-reduced-motion` makes every transition
  instant and charts skip animation. Buttons and inputs are 48px tall and icon buttons 44px on a phone. Dashboard
  > Reports shows skeleton loading and the system-error state with a help-desk reference, and records downloads.
  Contrast: bell badge and filled error messages use Error Dark, filled success messages Success Dark, table
  headers grey 700, outlined labels the text shade.

- **Step 3a, settings drive operations (B18):** `effectivePort()` and `effectiveTariff()` in `src/demo/PortStore.jsx`
  read Port setup's per-port module switches and weight tolerance, and the tariff order head office activated.
  Switching a module off removes its screens from the menu and Home and shows a notice on its address; Products
  & routing and Posting follow the warehousing and outside-yard switches; the Inland gate's Export view follows
  export storage. The weighbridge uses the port's tolerance. Platform setup > Tariff orders: a recorded draft
  gets its rates entered and is activated; new bills use the active order, and What this port charges shows the
  rates bills use now. Still local to their screens: vehicle classes, storage rules (enforced in step 4, B5),
  users and roles.
- **Step 3b, manual procedure and back-entry (B13; Report 4.16, Annex 7.13, 24.10):** Access and control >
  Outage and back-entry (`src/pages/Outage.jsx`). The BNSW simulator's "Connection to NDC Agargaon" drops the
  primary link (amber "Reconnecting" strip) or both links (red strip that also says sign-in fails), and restores
  the link. The port in-charge declares the manual procedure, then recovery (amber strip on every screen), then
  normal working, which is refused while the three counts (forms used, entered with void, checked) differ or a
  class D/E case has no owner. Back-entry refuses numbers outside the port's pre-issued range or already entered,
  orders by the event time on the form, holds first, and needs a second person to confirm. Exceptions are sorted
  into classes A–E (A duplicate logged, B one match linked, C adjustment bill raised, D hold wins, E security
  incident referred to Customs and BLPA, never closed as a correction). Missing form numbers and the
  reconciliation report are their own tabs. The demo has no sign-in page, so the red strip carries that notice.
- **Step 3c, dashboard indicators (B10; Annex 11):** `src/data/indicators.js` holds all 42 Annex 11 indicators
  (Performance 14, Revenue 8, Resources 7, Control and security 13) with definition, source, owner, baseline,
  per-port demo values and the same period last year. Dashboard > Performance, Revenue, Resources and Control
  show them as cards with a "How it's calculated" panel; Benapole figures the record can compute are marked Live.
  A Benapole / Bhomra / Burimari / All ports switch sits beside the period. Every chart has an "In words" line.
- **Step 3d, inland gate exits (B1; Annex 3.7 Table 31, 7.10):** Inland gate > Other exits handles receiving
  trucks for a transfer (they cannot leave before the foreign truck), loaded export trucks against the Bill of
  Export (a cancelled one is refused), stone trucks to the outside yard (exit note or written controlled-movement
  proof; follows the outside-yards switch), empty export trucks after the return fee, returned export trucks on a
  return-inland pass, and self-driven vehicles off a train (follows the rail switch). Every exit also checks for a
  hold or BGB stop. When the plate reader fails, staff type the plate with a reason (EXC-01) and the check still
  runs. Local trucks on an Exit Pass stay on Exit lanes.
- **Step 3e, C&F portal flows (B7):** the portal has Open and Closed consignment lists, an Exports tab (enter an
  export truck against a road Bill of Export, or send the wagon list for a rail one; a cancelled Bill of Export
  refuses both) and a Re-export tab (a declaration that differs from its temporary-import lot is flagged, EXC-38).
  On a consignment: a truck admitted on its Car Pass before the manifest arrived waits until the agency enters its
  plate (BNSW no longer ties it automatically); perishable lines get a transfer request with up to three
  receiving-truck plates; documents are uploaded and their fields shown against the record (the demo misreads the
  weight on purpose); "Download the record" saves a CSV of the consignment. All actions are refused while the
  agency's licence is not valid. Bangla for these new screens is still to do.
- **Step 4 batch 1, gate, weighbridge and posting (B2–B4):**
  - Border gate:
    - "Plate read at the lane" shows a short list to pick from when the plate matches several expected trucks.
    - A plate that already has an open visit is a hard stop (EXC-03).
    - "Vehicle with no plate" parks the vehicle under its Car Pass number until BLPA rules on it (EXC-30).
    - In BNSW-down mode the gate keys the Car Pass manifest lines for a late truck. Admission waits on those lines.
    - The action bar of every bench sticks to the bottom of the window, so "Admit truck" is in view at 1366×768.
  - Weighbridge:
    - The supervisor ties each unmatched raw reading to a visit or voids it, with a reason.
    - The stone weigh-back weighs the empty truck back from the unloading zone before any top-up bill. It is a
      preview for Bhomra and Burimari: the stone route stays disabled until NBR and BLPA decide its control.
  - Posting:
    - A truck whose lines take different routes shows its drop points in order. The transshipment bay comes last.
    - Posting staff can send a truck back down the queue or escalate it to the supervisor, each with a reason.
    - A place whose storage rule does not take the goods category blocks the posting until the supervisor
      overrides it with a reason.
    - Demo manifest 2026/601/08886 now has a second line (cast-iron parts) to show two drop points.
- **Step 4 batch 2, warehousing, transshipment and billing (B5, B6, B9):**
  - Warehousing:
    - A shortage or damage at receipt needs a photo before the receipt locks, and Custody shows it on the lot.
    - The shed requisitions equipment from the port's list. A machine marked unavailable cannot be chosen.
    - Custody shows aging flags: flagged at 30 days, referred to the port in-charge at 60. These are demo limits
      until batch 4 adds them to Port setup.
    - A shift records the place, the lifts, the reason and the owner. A blocked bay is refused outright, and a bay
      whose storage rule does not take the goods needs the supervisor's approval.
    - Recording a disposal needs the disposal decision reference.
  - Transshipment:
    - Each receiving truck's Exit Pass is approved for the goods it took.
    - The warehouse manager enters each transfer's start and end times. The end may not come before the start.
    - Damaged, short or refused cargo is raised as an exception, and the agency is told.
    - The request cannot close while any balance is unexplained.
  - Billing has three new tabs:
    - Supplementary bills and credits: raised from resolved reconciliation cases and approved by a second person.
    - Customs decisions by reference: temporary-import terms, disposal and dues settlement.
    - Finance: collections by channel, bills raised against payments received each day, and payments that did
      not arrive.
- **Step 4 batch 3, inbox, roles, access and audit (B11, B12, B14–B16):**
  - Start page: the supervisor, port in-charge, bill approver and head-office approver start on the Inbox only
    when something waits for them. Otherwise they start on their usual screen (`src/demo/inbox.js`).
  - Inbox:
    - Four tabs, each with a count: Approvals, Needs attention, Reconciliation and Alerts.
    - Reconciliation lists back-entry exceptions, values keyed while BNSW was down, and payments that never
      arrived.
    - Alerts are newest first and marked unread, with a choice of alert types to follow.
  - Approvals:
    - A correction is approved only after a signature drawn on the device and a six-digit second-factor code.
      The decided item shows the signature image.
    - Approvals also takes override requests with a reason. The six never-overridable acts are listed but refused
      for every role.
    - The person who asked for an override never sees Approve.
  - Roles: the demo role switcher and the role templates gain the eight missing roles: TR-03, 08, 10, 11, 18,
    19, 20 and 27. The Finance officer starts on Billing > Finance. The roles list in the demo record is renamed
    `rolesV2` so the new templates show.
  - Users:
    - "Upload staff list" checks each row (name, email, duplicate account, role, port) and imports only the good
      rows. A demo file is built in.
    - "Add role assignment" refuses role pairs that must stay with different people: Billing officer and Bill
      approver, Revenue configurator and Head-office approver, Access administrator and Head-office approver.
  - Audit log:
    - Filters for person, role and period, and "only keyed, typed or back-entered values".
    - Export first shows a notice. The export itself is written to the audit trail, with the filters used.
- **Step 4 batch 4, the last batch (B8, B17, B19–B22, Bangla):**
  - Port setup has a new step, "Rules and limits", saved per port in `src/demo/portRules.js`. The benches read it:
    - The "Other" manifest switch. With it off, the gate refuses BNSW-down keyed lines and the truck waits.
    - Optional fields: driver mobile and truck colour at the border gate, seal number at the weighbridge.
    - Holding-area places and call time, shown on Posting.
    - Aging limits, used by Warehousing > Custody.
    - Approval time limits with night delegates.
    - Open-record limits with owners.
  - A tariff order now needs its legal reference (SRO or gazette notice). Reading a scanned tariff is not built.
  - Rail:
    - A train arrival is keyed in BNSW-down mode and marked keyed.
    - A notice releases the empty wagons.
    - Export wagons are loaded and sealed per wagon.
    - The hand-over is refused without every wagon loaded, Customs' release, the bill paid and no hold. The
      departure closes the record.
  - Licences: a renewed licence needs a copy and the licensing authority's reference. Both show as evidence.
  - Labour:
    - A Workers tab holds profiles and card status.
    - Attendance has a demo card reader. It refuses unknown cards, blocked cards and a card already in use.
    - A worker can be marked present without a read only with a reason, and the record shows "By hand".
  - Importer portal:
    - "Download the record" on each consignment.
    - "Can't find your consignment?" raises a BIN mismatch case to Customs when the manifest names another
      importer.
  - The Customs workspace for BGB and Immigration has a Passengers tab: fee receipts and whether each ticket was
    used at the checkpoint.
  - Bangla: 150 strings already set up for translation got Bangla, including every C&F 3e string. Many headings
    and help texts added in step 4 are still plain English in the code and are not translated yet.
- **Step 4 Bangla pass:**
  - The fixed text on the step 4 screens is now set up for translation and has Bangla: about 435 strings, on top of
    the 150 from batch 4. That covers headings, help text, labels, buttons, table columns, checks, the bench context
    strip, Billing tabs, Port setup steps, the override rules and the disabled-action reasons.
  - `Bench` and `Checklist` now translate their context labels and check descriptions.
  - Still in English on purpose: record data (names, plates, goods, audit entries) and sentences built with live
    values, such as "4,000 kg is left unexplained".
- **M2 recheck fixes (2026-11-26, from `~/IBMS Audits/M2-recheck-2026-11-26.md`):**
  - N1: the Export view crashed because it never read the port record. It now does and names the current port.
  - Every screen now sits inside `ScreenErrorBoundary`. A failing screen shows the Annex 24.4 system-error state
    with a help-desk reference, and the menu and top bar keep working.
  - N2: the screen-reader-only text was sized 1 (MUI reads that as 100%). It is now 1px with a -1px margin.
  - N3: page-header actions can wrap, so the Dashboard no longer scrolls sideways on a phone.
  - N5: transfer requests raised in the C&F portal now reach the inland gate and Transshipment
    (`src/demo/transfers.js`). The gate admits receiving trucks against the request's slots, checking that the
    foreign truck is inside and has no hold. Transshipment lets you pick the request and keeps moves, exceptions
    and the closed state per request.
  - B18: Posting checks the active storage rules (Administration > Storage rules) against what the chosen place
    holds. A clash blocks the posting until the supervisor overrides it.
  - C6, phone touch targets:
    - Toggle buttons are 44px.
    - The cargo vehicle terminal reflows into 44px slots, each still labelled with its slot code.
    - Warehouse layout bay map (M2 Annex 24.8, 2026-11-30, replacing the product owner's 2026-11-26 pan): nothing
      scrolls sideways, inside or outside the card. On a phone it shows one row at a time, picked with 48px row
      buttons, as wrapping 48px bays each labelled with its column code; wider screens show the whole grid with
      the bays sharing the card's width. Bay details show in the line under the map, not only on hover. The
      facility buttons above the map wrap.
  - Not changed, because they conflict with later product-owner decisions:
    - The drawers (D1): kept on 2026-11-25, after the M2 ruling.
    - Lookup and port on the left (C1): asked for on 2026-11-25, after the M2 ruling.
    - The primary green (C9): on 2026-11-26 the product owner chose to keep #008F40 for filled buttons and green
      text, knowing white on it is 4.20:1 and green on its tint 3.79:1, against Annex 24.8's 4.5:1. Treat this as
      a change request to Annex 24.8, like the drawers.
- **M2 recheck 2 (2026-11-26):**
  - "Reset demo" now asks first, in a pop-up titled "Reset demo data?" with Cancel and "Reset demo data". Annex
    24.4 allows a pop-up for an action that cannot be undone.
  - FormDrawer's panel has `role="dialog"` and `aria-modal="true"`, so screen readers announce it as a dialog with
    its title.
- **Annex 9 batch A (2026-11-26, from `~/IBMS Audits/M2-annex9-stories-2026-11-26.md`):**
  - **HO-1, tariff approval:**
    - A recorded tariff order gets its rates entered and is then sent for approval. It no longer activates at once.
    - A head-office approver decides it in Inbox > Approvals. The card shows the legal reference, the effective
      date, every rate, and each change against the order in force. The sender sees no Approve button, and a
      rejection needs remarks.
    - `effectiveTariff()` puts in force the latest approved order whose effective date has come.
    - Earlier orders stay listed with their rates, marked Replaced.
    - Reading the source document is not built, and the card says so.
  - **RC-2, rate coverage:**
    - `src/demo/tariff.js` maps each module to the charges it can create. The seed order now prices rail wagon
      handling, the bus terminal and the stone route.
    - What this port charges lists every charge the switched-on modules can create, with the rate or "No rate".
    - The go-live check refuses when a rate is missing, naming the charge. Example: switch export storage on.
  - **BO-7, stone bills:** one shared shipment record (`src/demo/stone.js`) drives the Weighbridge weigh-back and
    Billing > Stone route (preview).
    - The up-front bill covers stone on the declared weight plus each truck's expected charges.
    - After the weigh-back, a top-up is raised only for what is owed above the prepaid share.
    - Each truck's exit lock lists what still holds it, and lifts when the bills are paid and Customs' release is
      in.
    - The route stays disabled at the pilot ports, so this is a Bhomra preview.
  - **CF-9, Delivery Request extras and closing:**
    - "Add an extra truck" adds a slot above the ceiling with its own top-up bill (EXC-16). The slot opens, and
      the inland gate admits the truck, only once that bill is paid.
    - "Close for the day" needs a remark for each unused slot (EXC-18). It records slots used against slots paid,
      and closed requests admit no more trucks.
- **Annex 9 batch B (2026-11-26):**
  - **SV-8, typed exit plates:**
    - A plate typed by hand at an exit lane is kept with the camera still, the typed plate, the reason, the
      operator and the time (`src/demo/typedPlates.js`).
    - Inbox > Needs attention shows the day's list. The supervisor marks each reviewed, or flags a mismatch with a
      reason, which goes to the port in-charge.
  - **BC-4 / FN-3, payments:**
    - A bill the provider confirmed today shows "Paid, not yet settled". Billing > Finance shows it apart from
      arrears.
    - While the port cannot reach IBMS, the bank counter refuses payments. Agencies can still pay older bills
      online.
  - **PO-4, change a posting:** "Change place" on Posting > Accepted, not yet unloaded.
    - The new place gets the same space and storage-rule checks, and the new shed decides it again.
    - The earlier place stays on the truck's record.
    - It is refused once receipt has started: the shed must shift the cargo.
  - **YD-2, route correction:** yard staff correct a line's route with a reason. Only routes the port has switched
    on are offered, and the original route, the new route, who and why stay on the truck.
  - **AU-2, two-person audit:**
    - The audit log lists every two-person decision with who asked and who decided, and has a "Same person did
      both" filter (expected empty).
    - When someone tries to approve their own correction, override or tariff order, the attempt is refused and
      recorded. The audit log has a filter for these.
  - **XC-7, night delegate:** an Exit Pass, load lock or truck change waiting past its Port setup time limit, or
    at night (22:00 to 06:00), shows "Escalated to <night delegate>".
  - **TS-4, after a transfer:** once a request closes, lines still aboard the foreign truck go to posting (the
    transferred line drops out of its drop points). With nothing left aboard, the truck goes to exit.
- **Annex 9 batch C (2026-11-26):**
  - **SA-1, switched-off modules:** the platform super admin (and the demo presenter) sees a switched-off module in
    the menu marked Off, and can open it under a banner saying no one else at the port can. Every other role
    still gets the ModuleOff notice.
  - **BG-3, border admission:** admitting a truck logs "Arrival sent to BNSW (request 2)", or "queued" while BNSW
    is down, and an alert to the tagged C&F agencies. The alert shows in the agency's portal Alerts.
  - **PI-2, port in-charge decisions:** an override of an aging limit or the holding-area call time needs the port
    in-charge; a supervisor sees "Needs the port in-charge". The decision is logged with the decider's name and
    role, and the requester is told.
  - **MG-7, manual-procedure exits:** Outage and back-entry > Exit review lists every exit back-entered from paper:
    form number, event and entry times, and the check against holds, release and payment. A class E breach is
    marked a security incident owned by Customs and BLPA; remarks add up but never close it.
  - **IS-3, events in order:** holds already apply at once, because there is one shared record. The BNSW simulator
    can now send two amendments of a manifest out of order. The later version wins, and the manifest record lists
    every version with its arrival time, including the one not applied.
- **Bench columns and screen fields (2026-11-29, product owner):**
  - The queue column and the checks column (with the camera view) are fixed: 340px, or 300px on windows narrower
    than 1440px. The record in the middle takes the rest. At 1366×768 that is 300 | 363 | 300px, and the camera
    view is 260px wide (it was 229px).
  - Since 2026-11-30 (product owner), three columns hold from 600px of content, tablets included. Where the
    content cannot spare 300px a side, both side columns narrow together so the record keeps at least 260px:
    1000px window gives 286 | 260 | 286px, iPad portrait (768px) 214 | 260 | 214px. Below 600px (phones) the
    columns stack, and the camera view drops below the checks and the main action.
  - The weighbridge camera had shrunk on 2026-11-25 (bf76440), when bench columns started following the content
    width. M2 did not ask for that; it asks for the live reading beside a camera view of the deck.
  - The driver mobile field is removed. M2 limits driver data to the name and NID number from the Car Pass. Truck
    colour and seal number stay as switched-off examples, labelled in Port setup as demo fields, not M2 fields.
- **Camera boxes (2026-11-30, M2 Annex 24.3 and 24.8, replacing the product owner's 2026-11-29 autoplay):**
  - Every camera box shows a still at the same 16:9 size: border gate entry and exit, weighbridge, inland gate
    entry, exit and other exits, and the Inbox typed-plate review. At 1366×768 that is 260×146 in a bench; on a
    phone the full width. `CameraStill` uses `src/demo/DeckCamera.jsx` by default.
  - The still is the 0:12 frame of `public/media/weighbridge-demo.mp4`, "Commercial Trucks Lining Up On A
    Weighing Scale" by Suraphat Nuea-on (Pexels 3817901, Pexels licence), SD 426×240, 3.1 MB. The overlay shows
    "CAM · <lane>", a DEMO tag and the time the still was taken (it does not tick).
  - Nothing plays on its own. "Play camera clip" under each box plays 0:02 to 0:13 once, muted, then returns to
    the still; "Stop camera clip" stops it. The Pexels credit sits beside the button.
  - If the file cannot load, a still SVG drawing of the deck stands in.
- **Keyed-values strip (2026-11-30, M2 Annex 24.10, replacing the closable notice of 2026-11-26):** "N keyed
  values waiting to be checked against BNSW" shows in amber under the top bar on every screen while any keyed
  value waits. It cannot be closed; "See the keyed values" opens External status.
- **M2 regressions fixed (2026-11-30, from the audit's v02-preview comparison):**
  - **BRTA fitness (Report 3.4.10; #45, F19):** the inland gate entry bench lists the local truck's BRTA fitness in
    its checks: Fit or No record as a grey information mark, Expired or Unfit as an amber "needs attention" mark
    (Annex 24.5). It never blocks: Admit still goes ahead. An Indian-registered plate gets no status. It shows only
    where the BRTA link is in place: Port setup > Rules and limits > BRTA link, on for Benapole. Demo records in
    `src/demo/fitness.js`. The checklist now has a fourth state, `warn`, for this.
  - **Home tiles (Annex 24.3):** each operational tile shows one or two live lines from the port record, such as
    "3 trucks expected · oldest 93 h" or "Nothing waiting". Red only when something is blocked (BNSW down, exit
    check down, holds open), amber when it needs attention (decisions, bills due, keyed values). Set-up tiles have
    no line. Four across on desktop, two on a phone; Bangla fits.
  - Warehouse layout's facility list says "1 zone" and "0 bays" (singular and plural, in Bangla too).

## Border gate layout (2026-11-30)
Product owner's reference layout, adjusted to M2:
- Queue: search (plate, manifest or Car Pass) and the Arriving / Leaving switch at the top; trucks in labelled groups with counts; the selected row has a green leading bar. The context strip is gone; page subtitles were later removed too (2026-12-15).
- Record: hero plate, "Foreign truck · class" and a visit tag; a banner naming the agency that entered the truck; "Vehicle and driver" and "Shipment details" cards (side by side when the record card is 620px or wider).
- Right column: lane camera (a still, not "Live", Annex 24.3/24.8), camera plate with Matches / Does not match, "Read the plate again", the checks folded to "N checks pass" unless one fails or needs attention, the action, and "Type the plate by hand".
- Left out from the reference: Customs release (an import is not released at entry), Entry fee (not asked by M2; charges go on the importer's bill), "Local Truck Manual Register" (local trucks use the inland gate).
- Cards fill the window (`<Bench fill>`): the three cards take the height left below them and scroll inside; the page does not scroll. Only with three columns and when that leaves at least 420px; on a phone or a very short window the page scrolls as before. The action stays pinned at the bottom of the right card.
- Blank state: on arrival, and after each admit or exit, no truck is selected. The middle card says "No truck selected" with the number waiting (or "No truck expected" when the queue is empty); the camera stays on the lane and the action is disabled until a truck is picked.
- Vehicle with no plate (EXC-30, option A chosen 2026-11-30): Car Pass number plus an optional "Vehicle number (if painted or temporary)"; the action is "Send to exception lane", never Admit, and BLPA rules on it. The vehicles waiting show under the queue.
- New shared pieces in `src/demo/ui.jsx`: `QueueGroups`, `DetailCard`, `CheckSummary`, ready for the other benches once this one is approved.

## Full-width content (2026-11-30)

The page content no longer stops at 1600px and centres. It fills the space between the sidebar and the right edge on any screen, with the usual side gutter (16 / 24 / 40px). Product-owner request. M2 sets no maximum width; it only forbids sideways scrolling (Annex 24.8), which still holds.

On screens 1900px and wider, the bench's right column (camera, checks and the action) is 520px instead of 340px. The camera keeps its 16:9 shape, so it grows taller in proportion (480×270 instead of 300×169). Applies to every screen built on Bench.
Below 1900px the right column is always 340px, including windows under 1440px where the queue narrows to 300px (product owner, 2026-11-30).

## Home tiles: icon and title only (2026-11-30)

Product owner's decision, made knowing it departs from M2. Annex 24.3 asks each Home tile to say "in one or two live
lines" what waits there (a count and the oldest wait, or what is blocked). The tiles now show only the icon and the
module name, so a blocked module (BNSW down, an open hold) is no longer visible from Home; the Inbox, the status
strips at the top of the page and each module still show it. Recorded as a change request to Annex 24.3, like the
drawers, the top-bar order and the brand green.

## Billing and payment: Bills only (2026-11-30)

Product owner's decision, made knowing it departs from M2. The tabs are gone and the page shows only the bills. These
sections were deleted, and nothing else in the app replaces them:
- Lines not priced
- Supplementary bills and credits (Annex 3 / 7.9, RC-3: raised from a resolved reconciliation case, second-person approval)
- Customs decisions by reference
- Release from Customs' reference (the BNSW-down fallback for recording a release)
- Finance (TR-11: paid not yet settled, collections by channel, payments that did not arrive)
- Stone route (preview): top-up bills and exit locks
The bank counter role still has its own Take payment page. `src/data/finance.js` is no longer used. To bring any of
these back, restore them from commit 5796530.

## Inland gate: full-height cards (2026-11-30)

The Entry, Exit lanes and Other exits benches use the same fill mode as the border gate: the three cards share one
height that fills the window, and each scrolls inside. Phones keep normal page scrolling.

## Inland gate: Entry only (2026-11-30)

Product owner's decision, made knowing it departs from M2 (M-10). The view switch is gone and the page shows only the
Entry bench. Deleted, with nothing in the app replacing them:
- Exit lanes: the one automated exit check for loaded local trucks
- Other exits: empty trucks and other vehicles leaving
- Exit Passes: the register with the three named approvals (shed in-charge, Customs ARO, C&F authorized signer)
- Export: outgoing cargo
Local trucks can enter but the demo has no way for them to leave. The old `/export` link now opens the inland gate.
`src/pages/ExportCargo.jsx` is no longer used. To bring any view back, restore it from commit e1aa848.

## Labour and roster removed (2026-12-01)

Product owner's decision, made knowing it departs from M2: module M-19 (Annex 7.19) is gone from the sidebar, Home and
the routes; the old `/labour` link opens Home. Its two roles, Workforce officer (TR-26) and Labour association or
equipment contractor (TR-27), are taken out of the role switcher because they had no other screen; the warehouse
manager (TR-07) loses the link. Missing as a result: tagging the labour association to a job, the RFID or day-card
attendance, lifts and shifts, and the monthly contractor bill. Equipment and labour (M-08) under Administration is a
separate page and stays. `src/pages/Labour.jsx` is no longer used; restore from commit 11dcbc5 if needed.

## Warehousing cards fill the screen (2026-12-02)

Product owner's request: on a wide screen the truck list and the record card are the same height and end just above the
window's edge, like the Inland gate. Each card scrolls on its own and the page itself does not, so the Approve or
Unloaded button stays pinned at the bottom of the record card. Below the three-column width the cards stack and the page
scrolls as before.

## Billing: bill table with a payment drawer, and "Payment received" by hand (2026-12-02)

Product owner's decision, made knowing it departs from M2 Report 7.11 ("A bill is marked paid only on the provider's
confirmation, and no user can mark it paid by hand"). Billing is now one table, one row per bill: manifest number,
delivery request, C&F agency, total and balance; no status column. The manifest number opens a drawer with the payment
details (payment ID, agency, when raised, lines, Net, VAT, Total, Paid, Balance) and, while a balance is due, a
**Payment received** button. A port user clicking it marks the bill paid. The audit log records the person and marks
the entry "Typed by hand", so it can be checked against the bank's statement; the drawer then shows "Marked received by"
and the time. Risk: a bill can show as paid with no money behind it, and the confirmation to Customs through BNSW would
rest on that click. The bank counter role keeps its own "Take payment" screen, confirmed through the bank interface.
Five unpaid demo bills (BILL-0320 to 0324) were added for the inland delivery requests that already pointed to them.

## Posting: "Accepted, not yet unloaded" removed; cards fill the screen (2026-12-03)

Product owner's decision. The list of trucks whose posting was accepted but not yet unloaded is gone from Posting, with
its two actions: **Change place** (move a posting to another shed before receipt starts, the new shed deciding again;
M2 PO-4) and **Correct a line's route** (yard staff change a line's route with a reason; M2 YD-2). No other screen
offers them now, so a wrong posting or route can only be corrected through the Inbox correction flow. The store actions
(`changePosting`, `correctRoute`) stay, unused, so the screen can come back from commit ab744e9.
The queue and the record card now fill the window at equal height and scroll inside, like Warehousing and the Inland
gate; the Place in holding area and Propose posting buttons stay pinned at the bottom of the record card.

## Port operations dashboard and wall display (2026-12-10, branch `dashboard-tv`)

- **TV screen is the desktop design (product owner, 2026-12-13):** `/operations/tv` now renders the desktop
  Dashboard itself on a 1920×1080 canvas, outside the app's navigation: same header, pickers, tabs, journey table,
  charts and Space used. To fit one screen the table sits at full width on the left (it needs 1,040px) and the two
  charts (110px tall) and Space used stack in a 520px column on the right. The TV button becomes Exit TV. The remote's
  arrows move between controls and Back leaves a journey; a journey view or All ports may scroll. The wall-size
  bands (Now, the TV journey table, Trend, top bar) are no longer used.
  The table card stretches to the right column's height and its rows share it; the charts take any height left
  over. On the scaled canvas MUI's sliding tab indicator measures the scaled tab and lands short, so on the TV the
  selected tab draws its own 2px underline in the indicator's colour.
  Every text size on the TV is 2px bigger than on desktop (product owner, 2026-12-13): the TV's theme adds 2px to each
  type-scale variant (line gaps kept), to the table header, menu items and button sizes, to the page title and to the
  charts' axis labels (12 → 14px). To keep one screen, the TV's two charts are 90px tall (240px when there is no
  passengers chart), and a chart under 150px shows fewer axis values.
  **Every TV view fits one screen, with no scrolling (product owner, 2026-12-13).** The TV uses tighter gaps between
  blocks (16px, `theme.tv`), and the Import and Rail flows put their middle lanes side by side (Warehouse beside
  Transshipment, Cargo beside Other). A view still taller than the screen is drawn smaller to fit, and wider to keep
  the screen's shape; it is hidden for the moment that takes, so it never jumps. Measured at 1920×1080: overview, All
  ports and Rail at full size; Import 96–97%, Export 96%, Passengers 87% at Benapole (three lanes), 98% elsewhere.
- **Needs attention off the desktop page for now (product owner, 2026-12-13):** the strip (`AttentionStrip.jsx`)
  is not shown above the journey table. The TV screen's Needs attention band (`AttentionBand.jsx`) is off too; the
  freed height goes to the journey table and the two trend charts.
- **Renamed to Dashboard (product owner, 2026-12-13):** the menu, page title and Home button say Dashboard and
  open this page; the TV heading reads "{port} dashboard". The earlier tabbed dashboard (`pages/Dashboard.jsx`) is
  hidden: it is off the menu and `/dashboard` redirects here. Roles that could open it now open this page.

Built from the "Dashboard · port operations" wireframe and the UI/UX audit's hierarchy review
(`IBMS Audits/dashboard-tv-wireframe-hierarchy-review-2026-12-10.md`). The desktop page has every view of the
wireframe: the overview, the four journey views and the HQ view across ports. The TV screen has the overview only.

- **A separate page** (`/operations`, "Port operations" under Overview), next to the existing Dashboard, which stays as
  it is (product owner). Demo figures in `src/data/portOperations.js` for the three pilot ports.
- **Desktop first, TV parked** (product owner, 2026-12-10, replacing the TV-first single screen, which read too
  big on a desktop). `/operations` is an ordinary page in the app layout, built like the Dashboard: page header with
  port and period buttons and a "TV display" button, journey tabs, section cards at the normal type sizes.
  `/operations/tv` keeps the TV screen (full screen, scaled 1920×1080 canvas, TV sizes) until its design is decided.
- **Everything in the wireframe stays:** the Every journey table keeps In, Out, In port now, Time through the port
  (bar against usual, with the slowest stage under it: the wireframe's Slowest stage column, folded in to keep the
  table to one screen width) and Revenue with its share of the port. Passengers and Buses are separate rows, and the
  port's totals sit under the table. Then trucks and passengers hour by hour (or day by day), and Space used: sheds,
  import holding area, transshipment yard, average days in shed, and lots 30 to 60 and over 60 days.
- **The table keeps its columns** and scrolls sideways below about 1,100px rather than squeezing its notes.
- **Order on the page:** Needs attention (0–3 items, most serious first, or "Nothing needs attention"), then Every
  journey for the chosen period, then the two charts and Space used. The TV screen also has a Now band of live
  cards. Each attention item, Now card and journey row opens its journey.
- **One comparison**, named above the Every journey table ("compared with the same hours yesterday").
- **Journey views** (Import, Export, Passengers and buses, Rail; a tab each, only where the port has that journey).
  Each follows the wireframe: six headline cards (figure, comparison, a split bar with a key), the journey as stages
  left to right, then a chart, a live or reconciliation card and the charges by head with VAT on top. A stage shows
  how many are there now (big), minutes per truck against usual (bar, the tick is usual; amber from 10 min over) and
  what was done in the period. Stages outside the port are dashed; another agency's step or an exception is grey,
  with "Not in IBMS" where IBMS cannot see it. Export keeps its exceptions row (returned loaded, cancelled by Customs,
  re-export lots due soon). Passengers keep the departing, arriving and bus lanes. The flow card never scrolls on its own
  (product owner, 2026-12-10): it grows with its stages and the page is the only scroll. Below 1,536px the charges
  card takes its own row, and a headline figure shrinks to fit its card rather than being cut off.
- **HQ view across ports:** "All ports (3)" at the top of the Port dropdown (not for a port in-charge), instead of
  the wireframe's Port in-charge / HQ switch, since the role already comes from the signed-in user. Six headline
  cards added up across ports (time in port weighted by each port's foreign trucks), four rankings (revenue, trucks,
  passengers, time in port with usual), each port row opens that port, and three trends: the last 7 days and today,
  the chosen period drawn at full strength and the rest faint. The wireframe lists 20 ports; the demo has the three
  pilot ports, so the "N other ports" roll-up is not shown.
- **Colour:** journeys have a coloured icon tile (import green, export blue, passengers orange, rail violet: #8A4FBF from the live-dashboard mock-up, a palette
  colour added 2026-12-21 because grey made the Rail tab look like a wireframe; not in the Figma design system yet) and always
  their name. In the chart, in is brand green and out brand blue, as on the Dashboard (product owner, overriding the
  audit's neutral-grey advice). Status stays as before: slow is amber, red only for holds and stops, and attention
  items are tinted in their status colour with the word in a pill.
- **Rail tab, wagons in the siding now** (2026-12-21, from the second mock-up): under the figures, one block per wagon in the
  siding, coupled like a train with two wheels each. Violet for unloading into a shed or yard, light violet for going onto
  road trucks, outlined for waiting, with a count key under the track.
- **Formats:** money in M2's form, `BDT 1,234.56` on desktop and whole taka on the wall (product owner: follow M2,
  no lakh). Durations as text, "2 h 40 min". Dates `2026-12-10 (Thu)`.
- **No automatic return** to the overview (product owner, following Annex 24.8). On the TV screen, "All journeys" and
  the remote's Back key return to the overview; there is no separate "Back to overview" button (product owner,
  2026-12-10).
- **Remote and mouse:** arrow keys move to the nearest control in that direction (`useArrowNavigation`); OK opens;
  Back goes up one level; focus starts on the selected journey and returns to the opened item. The pickers are large
  buttons, not dropdowns. Test on the actual TV browser before go-live.
- **Freshness:** "Updated HH:MM" by the clock; an amber strip after 2 minutes without an update, red when the
  connection is lost (Annex 24.10). Nothing flashes.
- **A port in-charge sees only their own port** (no port picker); other roles with access choose among the pilot ports
  or All ports. The TV screen shows one port; opened from All ports, it shows the port in the address (Benapole).
- **What the wall may show: everything** (product owner), including revenue and, from phase 3, record lists. This is
  safe only if the TV signs in with a read-only display account (no editing, approvals, Inbox or export) in a locked
  kiosk browser. The demo cannot enforce that; the product must.
- **TV journey table:** the header matches the app's data tables (grey 700 on the neutral band, solid rule
  under it), rows have 8px above and below and share the card's height without ever shrinking under the header;
  the bands sit 8px apart to make that room on a 1920×1080 screen (product owner, 2026-12-13).
- **No search** on this screen (no on-screen keyboard on a TV). The journey and period buttons sit under the top
  bar; the port buttons sit in the top bar. The Trend band shows trucks in and out and, at ports with passengers,
  passengers arrived and departed, as in the wireframe (product owner, 2026-12-13); each chart has a one-line sentence.

## Port setup: port picker (2026-12-13, branch `dashboard-tv`)

- **Ports are picked from a dropdown, not tabs (product owner):** with 15 to 20 ports, tabs scroll out of sight. The
  `Port` field (420px) sits at the right of the page title, level with it, and wraps under the title on narrow
  screens. It shows the chosen port's name, code and status label; the list shows the same for every port and
  scrolls past 440px. Under it, as the field's helper text, a count: ports, live, in setup, not started.
- **18 demo ports:** 13 more land ports were added to `data/mock.js`, with a new status **Not started** (grey label,
  0% ready, no administrator yet). Other screens that list ports (Users, Platform setup) now list all 18; Platform
  setup keeps a saved list, so it shows the new ports after the demo data is reset.

## Keyed-values banner removed (2026-12-13, branch `dashboard-tv`)

- **Off on every screen (product owner):** the amber strip "N keyed values waiting to be checked against BNSW" no
  longer shows above any page. What is waiting is still listed on External systems (`/external`). The other status
  strips (connection lost, reconnecting, recovery, BNSW-down mode, exit check down) are unchanged.

## Tabs: hairline and green indicator (2026-12-15, branch `dashboard-tv`)

- Every tab bar has a subtle hairline (`divider`) under its full width, and the selected tab's indicator is green
  (`primary.main`). Both are set once in the theme (`MuiTabs`), so every page's tabs match. The wall display's
  tabs use the same green.
- First-level page switchers are tabs, not segmented buttons (2026-12-15): Posting and holding area (Assign posting /
  Holding area), Warehousing (management / history) and Transshipment (management / history). Segmented buttons stay
  only for second-level choices inside a card (e.g. "Approval needed / Waiting for unloading").

## No page subtitles (2026-12-15, branch `dashboard-tv`, product owner)

- A page shows its title (and breadcrumbs where it has them) with no subtitle line under it. `PageHeader` no longer
  takes a `subtitle`. The Home welcome card shows the date, the greeting and its buttons, with no summary sentence.
- What went with them: the Dashboard's period line ("today 00:00 to …, compared with …, Updated …, Demonstration
  figures"), the gate and lane on Border gate, the agency on C&F portal, the importer on Trader portal, and the
  tariff version on Billing. Dialog and drawer subtitles and card subheadings are unchanged.
- The page header is always at least 40px tall (a medium button), so a page's tabs and content stay in the same place
  whether or not the header has a button (e.g. Warehousing's "Scan number plate" on one tab only).

## Inbox: smaller filter chips (2026-12-15, branch `dashboard-tv`)

- The Inbox chips (All, Needs my approval, …) use the small button size (36px, 14px text) with a 20px count badge.
  On phones the theme's 48px touch height for buttons still applies.

## Inbox: bench layout like Weighbridge (2026-12-15, branch `dashboard-tv`)

- On a wide screen the Inbox uses the same `Bench fill` as Weighbridge, Posting and Warehousing: the list column is
  the bench's fixed side width (340px, 300px below 1440px) and the detail takes the rest. Both cards fill the window
  below the filters and scroll inside; the page itself does not scroll. Below the fill minimum (cards under 420px)
  the page scrolls as on the other benches. Phones keep list, then detail with "Back to the list".
- Item cards are compact like the bench queue rows: 10px padding, 3px coloured leading edge, title in subtitle2, the
  reference and summary in body2, the waited time in caption, small icon.

## Manifest tracking: detail page after the 2026-12-08 reference (2026-12-15, branch `dashboard-tv`)

Rebuilt to follow the reference exactly (product owner: "replicate the page following exactly everything from the
html reference"). Two deliberate differences: **foreign trucks are orange (`warning`), not red**, so a foreign truck
does not read as an error; and **the reference's "The journey" strip is left out**.

- **One long page, not tabs.** Title, crumb (links back to Manifest tracking), Closed / Open / On hold and version
  tags, Download PDF and CSV; a facts card (importer, C&F agency, received, time in port); active holds and "Before
  it can close"; six figures; then a segmented switcher that scrolls to each section: Cargo flow, Trucks, Bills of
  Entry, Charges and payments, Parties & changes, Timeline.
- **Timeline** opens on "Key events" with filters Everything, Trucks and goods, Customs, Money, Changes; events are
  grouped by day ("Day 1 · Sat 5 Dec"), each with the reference's stage icon and colour.
- **Truck view:** selecting any plate opens the truck's own view in a side panel: every manifest it carried (the
  other one links through), its steps, driver and weights, and what happened to it.
- **Downloads:** CSV is the reference's record file for its manifests, otherwise the timeline in the reference's 13
  columns. Download PDF opens the reference's printable report in a new window and prints it ("Save as PDF"); if
  pop-ups are blocked it saves the report as an HTML file. No library was added.
- **Styling:** the reference's class names (`mv-*`) are kept in one stylesheet, `src/pages/manifest/journeyStyles.js`,
  with its colours mapped onto the theme palette. Its width breakpoints follow the page's own width (a container
  query), since here the page sits beside the navigation. Plates and identifiers wrap, never cut.
- **Data:** the reference's two manifests, IGM-2026-00460 and IGM-2026-00461 (one foreign truck carries both), use
  the reference's own data (`src/demo/manifestJourneys.js`) and are listed in Manifest tracking. They replace the
  earlier closed demo manifest 2026/601/08460, which a saved record loses. Every other manifest is worked out from
  the port record into the same shape (`src/pages/manifest/model.js`), so an open one shows what has happened so far
  and what still stops it closing.
- Not built for store manifests: rail wagons (no demo manifest uses rail) and the per-importer split of a shared
  truck's charges.

## Audit log entries in the timeline layout (2026-12-15, branch `dashboard-tv`)

- Audit log entries now look like the manifest tracking timeline: grouped by day, newest first, with a green "Today"
  or "Yesterday" badge on those days (no "Day N": the log has no starting point). Each entry has its time, a round
  icon for the kind of action, the action in bold, the person and role, then the record and how it was recorded.
- The icon comes from the entry's wording (`eventStage` in `src/pages/manifest/journey.js`), shared with the manifest
  timeline: corrections and overrides orange, holds and refused self-approvals red, Customs blue, money green.
  Anything not recognised gets a plain document icon. Filters, search, export and two-person decisions are unchanged.

## Manifest tracking: All manifests and Open records tabs (2026-12-15, branch `dashboard-tv`)

- The list has the standard first-level tabs: "All manifests" and "Open records (N)", where N counts manifests not
  yet closed (anything that still stops closing: undelivered cargo, unpaid bills, no visit yet). The tab is kept in
  the address (`?tab=open`); search works within the tab. Bangla labels added.

## Posting and holding area: three tabs (2026-12-15, branch `dashboard-tv`)

- Tabs with icons, no counts (product owner, 2026-12-15): "Assign posting", "Proposed to the sheds", "Holding area". Icons are
  from the app's Hugeicons set (clipboard list, sent, square parking). The selected tab keeps the app's green
  indicator.
- **Proposed to the sheds** (new): every posting waiting for the shed's answer, oldest first, with where each line
  goes, who proposed it and how long it has waited. A posting the shed **rejected** stays here, marked in red with
  the shed's reason, and **Post again** sends the truck back to Assign posting (the rejected posting stays on the
  truck's record and in the audit log). Before this, a rejected truck dropped out of every queue.
- The tab is kept in the address (`?tab=proposed`, `?tab=holding`). The action foot stays on every truck, greyed
  while the shed has not answered, so the layout does not move between trucks.
- **Search and Arrival** (2026-12-15): at the top of the left (queue) card on every tab, side by side and sticky
  while the trucks scroll: a search ("Search trucks": plate, manifest, C&F agency or goods) and a filter icon. The
  icon opens a menu, "Arrival": First in (default, oldest arrival at the port first) or Last in; it turns green while
  Last in is chosen. Both stay set while switching tabs. A truck sent back down the queue stays behind the others in
  either order. The holding place number on a held truck does not change with the filter. The sticky head is the
  shared `StickyQueueHead` in `src/demo/ui.jsx`, also used by Warehousing's tabs.

## Warehousing: three segmented tabs in the left card (2026-12-15, branch `dashboard-tv`)

- At the top of the left card, a pill-style tab bar after the product owner's reference: "Approval needed",
  "To unload", "To load", each with a live count badge (dark on the chosen tab, grey on the others). It replaces the
  two-way "Approval needed / Waiting for unloading" switch.
- Approval needed holds both kinds of truck under their Foreign / Inland tags; To unload holds approved foreign
  trucks; To load holds approved inland trucks (so the tags are not repeated there).
- Pills hug their content. When they are wider than the card (always at 1366, nearly at 1440), the track scrolls
  sideways with no scrollbar and the chosen pill slides to the middle, so the pills on either side stay partly in view
  and easy to click; the first and last pills stop at the track's edge. Arrow keys move between tabs.
- The tab bar is sticky at the top of the left card: the trucks scroll under it, it never scrolls away.
- Below the tabs, in the same sticky head: "Search plate" and a small scan-icon button (2026-12-15). The search
  narrows every tab and the badges count the matches. The scan button replaces the green "Scan number plate" button
  that sat in the page header; it clears the search and opens the plate it reads on its tab.
- Built once as `SegmentedTabs` in `src/demo/ui.jsx`, for reuse.

## Dropdown shadow (2026-12-15, branch `dashboard-tv`)

- Every dropdown and pop-up menu (menus, select lists, autocomplete lists, pop-overs) uses one stronger shadow, set
  once in the theme (`dropdownShadow` in `src/theme/index.js`): a faint 1px ring for the edge, a tight shadow and a
  wider soft one below. The old one (the dialog shadow, thrown down-left) blended into the cards behind.

## Less space under the page title (2026-12-15, branch `dashboard-tv`)

- The shared page header leaves 16px below it instead of 32px, on every module. With the 40px space kept for a
  header button (so pages with and without one still line up), the title now sits 24px above the tabs or content,
  down from 40px.

## Transshipment queue head (2026-12-15, branch `dashboard-tv`)

- Same head as Warehousing: pill tabs "Approval needed" / "Waiting for unloading" with counts, then "Search trucks"
  (plate, manifest, agency, goods or a Bangladeshi truck's plate) and a scan-icon button, all sticky at the top of the
  left card. The "Sent for transshipment" heading and the two-part toggle are gone. The counts show search matches
  on each tab; a scan clears the search and opens the plate it reads on its tab.

## Chip tabs (2026-12-15, branch `dashboard-tv`)

- The pill tabs in the Warehousing and Transshipment queue cards are now separate pill chips, 8px apart, with no
  grey track. Chosen chip: light green fill, green border, green count, dark green text. Others: white with a
  hairline border and a grey count; hover greys them slightly. Still hug content, scroll sideways without a
  scrollbar, centre the chosen chip, and move with the arrow keys (`SegmentedTabs` in `src/demo/ui.jsx`).

## Posting: where each line is unloaded, as radio blocks (2026-12-15, branch `dashboard-tv`)

- Each line: goods name with "kg · packages · category · importer" below it, then every shed and yard as a radio
  block (nothing hidden), in a grid that wraps (about 220px a block; one column on a phone). One tap picks a place.
- Order: the suggested place first, then the places that take the goods, then the rest; most free space first.
- Block: radio, place name and a green "Suggested" tag, then "171 t free · 2 trucks on the way". A place that does
  not take the goods adds "Takes chemicals only" in red but can still be picked (shed rules can be overridden).
  Chosen block: green border with an inset ring (no layout shift) and a light green fill; hover greys the others.
- Under the blocks, one sentence: "Fits. Shed 31 will have 165 t free after this truck." in green, or "Too big.
  Shed 7 has only 0 t free; this truck needs 3.6 t." in red. Lines sharing a place name each other.
- "One place for all": "All lines go to" with the same blocks (each also says what it takes) and one sentence; each
  line shows "→ Shed 31" on the right. Perishable lines show "→ Transshipment".

## Choice blocks in Warehousing and Transshipment (2026-12-15, branch `dashboard-tv`)

- One shared `ChoiceBlocks` (`src/demo/ui.jsx`) replaces dropdowns for picking things: radio blocks for one choice,
  checkbox blocks for several. Same look as Posting's places, which now use it too.
- Labour association (Warehousing approve, inland loading approve, Transshipment approve): three radio blocks,
  required, with the helper line below.
- Equipment needed (`EquipmentField`, same three places): one checkbox block per machine with "Charged per hour"
  etc.; an unavailable machine is faded, shows the reason in red and cannot be picked. Any number, or none.
- Filters (for example Warehousing history's truck type) stay dropdowns: they narrow a list, they are not choices
  recorded on a truck.

## Read vs decide (2026-12-15, branch `dashboard-tv`)

- Read-only information sits on a flat light-grey surface (`infoSurface` in `src/demo/ui.jsx`: 6% grey tint, lighter than grey 100, no border,
  no hover): the Space needed / Weighed / Packages tiles, "Where each line goes" cards, Bangladeshi truck cards on
  the approve tab, held-truck reasons, proposed lines and the approval summaries.
- Anything acted on stays white with a border: choice blocks, Warehousing's "To unload" line cards (they open the
  slot map) and Transshipment's receiving-truck cards on the unload tab (they hold the timers).
- Decisions sit in a `DecisionSection`: a divider from the facts, a green "YOUR DECISION" label, then the choices;
  the action button follows. Posting's lines sit straight in it (no card each, dashed rule between them; a line
  with a problem gets a red outline), so the places are the only boxes.
- Reading order on every record: facts (grey) → your decision (white, interactive) → act (green button).

## Lighter placeholders (2026-12-15, branch `dashboard-tv`)

- Placeholder text in every text field is grey 400 (#C4CDD5; grey 600 in dark mode), set once in the theme
  (`MuiOutlinedInput`). Helper text under a field stays text.secondary (grey 600), so the two no longer look alike.
  Chosen values (for example "Every source") are real values, not placeholders, and stay dark.

## Transshipment approval: facts behind "Show info" (2026-12-15)

On the Approval needed tab the plate and its one-line summary stay on top, and the rest of the truck's facts (space
needed, weight, packages, where each line goes, the Bangladeshi trucks) fold away behind a "Show info" link. The
decision comes first; the facts are one tap away. The section starts closed and closes again when another truck is
opened. The link reads "Hide info" when open, with a chevron that turns, and tells screen readers whether it is open.
On Waiting for unloading nothing is folded, because the loading timers on the Bangladeshi trucks are the work.
Built as `InfoReveal` in `src/demo/ui.jsx` so other modules can use it.

The plate is the smaller `large` size (24px) on Transshipment, and the "Show info" link sits on the far right of
the plate's row (`InfoReveal`'s `head` prop) rather than on a line of its own.

## Smaller plate title everywhere, and "Show info" in Warehousing approvals (2026-12-15)

The plate at the top of every record (Gate, Weighbridge, Posting, Warehousing, Transshipment, inland gate) is now
24px (`h5`) instead of 36px. `Plate size="hero"` and `size="large"` are the same size now.

Warehousing's Approval needed tab folds the truck facts behind "Show info", on the plate's row, like Transshipment:
foreign trucks (space, weight, packages, where each line goes) and inland trucks (to load, Bill of Entry, manifests).
Holds on a foreign truck stay visible below the fold, because they can stop the truck. To unload and To load show
everything, because the slot choice sits inside the line cards.

Posting keeps its facts open: space needed, weight and packages are what the place choice depends on, and the
holding tab's "Why it is held" is the reason for the decision.

## Sortable table headers (2026-12-15)

Every table column with a header sorts. Click once for ascending, twice for descending, a third time to go back to
the order the screen chose. Icons: a grey (grey 500, grey 700 on hover) up-and-down arrow when the column is not sorted; A→Z / Z→A for words;
1→9 / 9→1 for numbers, amounts, dates and durations. The active icon and header are green and dark. The header is a
button with a focus ring, and `aria-sort` tells screen readers the order.

Built once in `src/components/tableSort.jsx` (`useTableSort`, `SortHeadCell`) and used by `ResponsiveTable`,
`DataTable`, Port setup's resources and the equipment upload preview. The value is read from the cell's text, so
"৳1,200", "6,230 kg", "2026-12-14 16:07", "Today 13:44" and "2 h 51 min" sort as values; a column can pass
`sortValue(row)` or `sortable: false`. Empty cells ("–") always go last. Columns without a header (row actions) and
tables with one row do not sort.

Not sortable on purpose: the passenger fee receipt (ends in a grand total) and the storage-rule CSV column guide
(a fixed reading order). On a phone, tables turn into cards with no header, so they keep the screen's order.

## Manifest tracking: no late-manifest banner (2026-12-15)

The yellow banner above the manifest list ("… was admitted with manifest … not yet available (EXC-04)") is removed
(product owner). A truck waiting for its manifest is still shown where the work happens: Posting's holding area.

## Billing and payment: five tabs (2026-12-15)

Product owner's request, partly reversing "Bills only" (2026-11-30). The page has tabs with icons, like Posting:
- **Bills**: the bill table and payment drawer, unchanged.
- **Lines not priced**: a line the tariff in force has no rate for. Type the net price and "Price it"; no pass is
  issued while one is open.
- **Payment cases**: payments that did not arrive, overpayments and unconfirmed mobile payments, with owner and due
  time (red with days overdue when late). "Close the case" asks for how it was settled; the audit log records it.
- **Customs references**: record Customs' decision on a lot by its reference (Held, Sample taken, Temporary-import
  terms; Released only while BNSW is down), with the list of recorded decisions below.
- **Truck bills**: the per-visit charge for a foreign truck (nights and weighings, with VAT), paid at the border
  gate in cash or online before it leaves.

The tab is in the address (`#/billing?tab=cases`), so a link opens the right tab. The bank counter role still sees
only Take payment. Demo data lives in the port record (`unpricedLines`, `paymentCases`, `customsReferences`,
`truckBills`); code in `src/pages/BillingTabs.jsx`. Dates use the app's format (2026-12-14 14:57), not "Mon 14 Dec".

## Warehousing: views behind a filter icon (2026-12-15)

The Approval needed / To unload / To load chips are gone from the left card. A filter icon sits beside the scan
icon (same 40px bordered button) and opens a "Show" menu listing the three views with their counts and a check on the
current one. A line under the search row names the view and its count ("Approval needed · 11"), so the list never
reads as everything. Built as `QueueViewMenu` and `QueueViewCaption` in `src/demo/ui.jsx`. Transshipment does the same for its two
views (Approval needed, Waiting for unloading).

## Choice blocks: equal height, "Unavailable" tag (2026-12-15)

Every block in a set of choice blocks is the same height, across rows (`gridAutoRows: 1fr`), in Posting,
Warehousing and Transshipment. A machine that cannot be used shows an amber "Unavailable" tag at the bottom of its block, below "Charged per …", (as on the Equipment page) and is
greyed out; the repair reason is no longer shown on the block (it stays on the Equipment page).

## Customs workspace: standard page tabs (2026-12-16)

The tabs (Holds, Weight flags, Co-approvals, Re-weigh flags, Trucks) no longer sit in their own white card. They use
the first-level pattern of the other modules: on the page background, a full-width line below, 24px to the content.
The BGB and Immigration views share the same bar.

`Labour.jsx` and `ExportCargo.jsx` got the same tab bar, so no page file has boxed tabs left. Neither page is
reachable in the app today: both were removed by product-owner decision (2026-11-30 and 2026-12-01).

## Login page (2026-12-16)

The app opens on a login page (`src/pages/Login.jsx`) that follows the current IBMS login: BLPA logo, "Welcome",
email, password, Remember me, Login, and a language menu at the top right.

- **Layout and background (branch `login-illustration`, from a reference design by the product owner):** title on the
  left ("Bangladesh Land Port Authority" in primary.dark, then "Integrated Border Management System" as the page's h1,
  800 weight, primary.darker, 2 to 4.25 rem by screen), login card on the right (400 wide, "Welcome" is now an h2). On a
  phone the title stacks centred above the card. Background `src/assets/login-port-illustration.svg`, drawn by
  `scripts/login-illustration.py`: an all-green land port at sunrise (border gate with the Bangladesh flag in front of a
  large pale-yellow sun, palms, a long gable-roofed warehouse seen from its corner (narrow gable end, long side running back), lamp posts, a lattice tower, a spaced row of loaded trucks), depth by lighter to
  darker greens, light paper grain. 1920x1080, anchored to the bottom so the trucks always show. The scene is drawn at 80%
  of the frame (sky stays full), so the title has open sky to breathe; ground and trucks are drawn wider to reach both edges. No overlay: the
  illustration is light, so the dark title reads on it. Same in dark mode, where only the card turns dark. The radio tower's foot stands
  behind the tree line, so it never looks like it floats (2026-12-20).
- **Open to everyone:** a demo email and password are filled in, and any other values work. Nothing is checked, sent or
  stored about the account, so this is not security. `src/SessionContext.jsx` only remembers that Login was pressed:
  until the tab closes, or until logout with Remember me.
- A shared link shows the login first, then opens its own screen. The role stays as last chosen.
- **Logout** is in the user menu. The TV display (`/operations/tv`) opens without login, for unattended wall screens.

## Dashboard tables: no support lines (2026-12-17, branch `dashboard-tv`, product owner)

The Every journey table, on the Dashboard and the TV display, shows only the figures: no note under In, Out or In port
now, and no "usual" or "Slowest" lines under Time through the port. The % change, the "+15 min" label, the bar with its
usual tick and the share of port revenue stay. In, Out and In port now are left aligned, header and
figures; Revenue stays right aligned. Cards on the journey pages keep their support texts, so the slowest
stage is read there. This replaces the "slowest stage under it" part of "Everything in the wireframe stays" above.

## Dashboard stage cards: nothing leaves the card (2026-12-17)

In the journey stage cards (`StageCard`), "usual N" sits at the right of the minutes line and drops to its own line
when the card is narrow; a status tag drops under the stage name the same way. Content starts at the top of the card,
so the stage names line up across a row. Applies to every journey page and the TV display.

## Posting queue cards: weighed time, then waiting time (2026-12-17)

Each truck card under Posting → Assign posting reads "Weighed today at 05:03 · 2 lines" (or "Weighed on 2026-12-02
at 14:05" for an earlier day), then "Waiting for 6 h 12 min" on the line below. The waiting time counts from the
weigh, in Bangladesh time, and sits in a soft Warning chip with a clock (the shared `Label`, regular weight), its tint deepened from 16% to 24% so it
reads as orange; no colour outside the design system because it decides who goes next.
Holding area cards are unchanged.

## Direct posting; shed approval only above a fill limit (2026-12-17, branch `posting-direct-assign`)

**Business rule (product owner).** The posting officer chooses any place and the posting is final: no warehouse
approval. Only when a chosen place is already at or above the port's limit (default **60 %** full) does the posting go to
that shed, which can approve it or deny it with a reason.

- **How full:** stored goods plus trucks already posted there and not yet unloaded, before this truck. Each place
  block in Assign posting shows it ("77% full · 137 t free · 6 trucks on the way").
- **Assign posting:** the main button reads **Assign posting** when every chosen place is under the limit, and
  **Propose posting** when one is not, with an amber line under that place saying it may deny. Same button, same spot.
- **Several places:** only the places at the limit decide; the shed's answer covers the whole truck. A denial sends the
  truck back ("Denied by Shed 12", **Post again**) with the reason kept on its record.
- **No answer:** the posting waits; it is not approved by silence.
- **Warehousing:** Approval needed holds only these proposals, with why ("Shed 12 was 77% full, at or over the 60%
  limit") and a **Deny** button next to Approve (reason required). A direct posting goes straight to To unload as
  "Posted, to unload"; the labour association (required) and equipment are chosen there, before Unloading completed.
  Trucks going only to the transshipment bay no longer show in Warehousing.
- **Setting:** Port setup → Rules and limits → Shed approval, "Ask the shed when it is this full (%)".
- **Demo data:** proposals saved before this change wait on every stop; reset the demo data to see the new seed
  (WB 26 G 2215 to Shed 31 is posted directly).

## Warehouse view, cargo moves, aging and auction tags (2026-12-19, branch `warehouse-view`)

**Request (product owner).** Tag old goods for auction, and give the warehouse manager a view of the warehouse where
cargo can be shifted to another slot or to another warehouse. Warehousing now has four tabs: Warehouse management,
**Warehouse view**, **Aging and auction** and Warehouse history.

- **One cargo list** (`src/demo/cargo.js`): one lot per slot, 48 slots in each shed or yard. The map, the aging lists, the
  unloading and loading slots and the "% full" figures on Posting and the Dashboard all read it. Goods unloaded in
  Warehouse management appear on the map in the slot chosen there. A move never resets a lot's days in store.
- **Warehouse view:** warehouses (with % full and tag counts) above the slot map, a lot search beside the name, the
  chosen lot on the right. The map keeps eight slots a row, as in the shed, until a slot would be under 44px wide. Each used slot shows its days in store, so colour is never the only sign.
- **Moving cargo:** Move cargo → warehouse → free slot on the map → reason. Blocked, used and reserved slots, places that
  do not take the goods and places without room cannot be chosen, and the reason shows.
  - Inside one warehouse: final at once.
  - To another warehouse: final when it is under the port's fill limit (60 %, Port setup, same rule as Posting).
    Otherwise **Propose move**: the slot is reserved and the lot stays put until that shed answers under Warehouse
    management → Approval needed → Cargo moves. Denying needs a reason. The asker can cancel.
  - The warehouse manager cannot approve their own request; the shed in-charge sees the map but cannot move cargo.
  - Every move is in Warehouse history → Cargo moves, on the lot, and in the audit log.
- **Aging and auction:** tag **Aging** from 30 days and **Auction due** from 60 (Port setup → Aging limits). Then Send
  notice → Mark for auction (reason) → tag **For auction**, which can be undone. A tagged lot can still be moved. Destruction works as before. Bidding and
  sale are not part of this.
  The reason form closes when you switch lists, and a typed reason never carries over to another lot (2026-12-20).
- **Demo data:** Shed 9 (general goods, 30 % full) joins the port's sheds, as Port setup already listed it. Without it no
  other warehouse could take general goods directly. It also shows on Posting and the Dashboard.
- The old `?view=load` and `?view=custody` links, whose screens were removed earlier, open Warehouse management.

## Transshipment: typed times, and "transshipment" instead of "unloading" (2026-12-19, branch `transshipment-times`)

- **Wording (product owner).** The goods go straight from truck to truck, so this module says transshipment: "Waiting for
  transshipment", "Transshipment completed", "Transshipment time". Warehousing keeps "unloading".
- **No live timer.** The clock with Start now and Stop now on each Bangladeshi truck is gone. The officer types
  Transshipment started and Transshipment ended as hh:mm, with the same fields and checks as Warehousing.
- **One pair of times for the whole foreign truck,** however many Bangladeshi trucks it fills. The Bangladeshi truck
  cards are read only on both views, and Transshipment history shows their plates and one total time. This replaces the
  per-truck timers of the earlier notes.

## Inland gate: scan the plate, like the Border gate (2026-12-19, branch `inland-gate-scan`)

- **Request (product owner).** The truck number must be scannable; the page had no button for it. The Inland gate now
  uses the Border gate's flow and the same parts (`src/demo/capture.jsx`): an empty record, the lane camera, **Capture
  vehicle plate** and **Add manually**, then Admit truck.
- The list of expected trucks, the "Plate at the lane" field, the strip on top and the checks list are gone. What the
  checks said is in the record: payment, delivery day and the BRTA fitness tag. A check that fails still blocks Admit
  and says why.
- **Different from the Border gate on purpose:** a typed plate that is on no Delivery Request or transfer request is
  refused, because this gate only admits trucks on a paid request. "Vehicle is not in the system" is therefore not among
  the reasons. A typed plate that is expected fills the record at once, and the reason goes to the audit log.
- In the demo a capture reads a truck that can be admitted first (Khulna-TA 12-4410), then the others in turn, blocked
  until their bill is paid in Billing and payment.

## Billing: search, accept payment, cashless (2026-12-19, branch `billing-search`)

- **Request (product owner).** The main job in Billing is to find a bill by its manifest or delivery request number and
  accept the payment. The delivery request is raised when the C&F agency sets how many local trucks are coming. Bills now
  has a search field above the table (manifest, delivery request, payment ID also works). A row opens the same drawer,
  which also shows the number of local trucks.
- **Cashless.** "Payment received" is now **Accept payment**, off until a payment method is chosen: Card, Mobile banking
  or Bank transfer. The method is kept on the bill and in the audit log. Only the bank counter role takes cash; its
  screen now finds bills by manifest too.
- The Passenger terminal's "Cash at counter" option is gone too, for the same rule.
- **Removed:** the Lines not priced and Truck bills tabs (added 2026-12-15). Nothing else depended on them. The first bill
  of a Bill of Entry still carries the foreign truck's charges as a line.

## Pinned action foot covers outlined rows (2026-12-20)

- On Posting, a line with a problem has a red outline that is wider than the pinned buttons, so its sides showed beside
  them while scrolling. The shared action foot (`ActionFoot`) now has a background 16px wider on each side. The buttons
  and the dividing line did not move. This applies to every module that uses it.

## Phone apps: no total card on Bills (2026-12-20)

Product owner's decision. The green "Total owed" card with its **Pay all** button is removed from the Bills screen of
both phone apps, importer and C&F agent; the tabs come first. Bills are paid one by one. The total
still shows on each Home screen ("Payment due", "Bills due"), and each manifest group keeps its own subtotal.

## Phone apps: alert cards (2026-12-20)

Product owner's decision, both phone apps. The time ("4 h ago") sits under the detail text, above the buttons. The
buttons use the standard button shape (8px corners) instead of pills, which read as tags: the main action is filled, the
second one is outlined. They are 44px high on a phone, the smallest touch target allowed. A dashed divider
separates them from the text, as on the bill cards, and they sit on the right with the main action last.

## C&F and Importer portals follow the phone apps (2026-12-20, branch `portals-match-mobile`)

Product owner's decision: the phone apps are the reference for both desktop portals, journey by journey. **This section
replaces the earlier portal notes above** (Phase 1 trucks and pre-arrival references, #46, #50, Step 3e, batch 4) where
they differ.

- **One set of rules.** The portals read the same hooks as the phone apps (`src/pages/portals/cfData.jsx`,
  `useDashboard`, `useTrucks` and `useAlerts` in `CfMobile.jsx`, `useImporter` and `useImporterAlerts` in
  `ImporterMobile.jsx`) and open the same Upload, Assign and Find forms. `Sheet` is a bottom sheet on a phone and the
  app's side drawer in a portal. Change a rule once and both follow.
- **C&F portal tabs:** Home, Manifests, Trucks, Bills, Alerts; Need approval opens from Home; the profile is the name at
  the top right. A manifest shows its Bills of Entry, foreign trucks, inland trucks (Warehousing only), billing and
  documents. Approve **and Reject** are both there.
- **Importer portal tabs:** Home, Manifests (Current, History), Bills, Alerts and the profile. The importer assigns a C&F
  agent per Bill of Entry, changes it, gives it more Bills of Entry, or removes it. An agent is locked once Customs
  releases the goods and cannot be removed, only changed, while they are at the port. The importer pays any of its
  bills, not only delivery-request ones. The demo importer picker is gone.
- **C&F Trucks table has a Status column** (2026-12-22): Expected (grey), At the port (amber), Left the port (green),
  the same three the Status filter offers, so a filtered list explains itself. It sorts in that order, and sits before
  Last step, which still names the exact step.
- **Each tab has its own address** (`/cf-portal/bills`, `/trader-portal/manifests/<number>`), so the browser's Back works.
- **Kept on the desktop only:** Download the record, the Track timeline, sortable columns, and tying a truck that
  arrived before its manifest.
- **No longer in the C&F portal, because the phone app has none of it:** recording a Bill of Entry by hand, raising a
  Delivery Request, putting local plates on its slots, asking for an extra truck or closing a request, signing Exit Passes,
  proposing a truck change, and the transfer request for perishables. The store and the gates still support them, and
  the seeded requests still work in Billing and at the Inland gate. **Open:** an inland truck assigned in the portal or
  the app does not create a Delivery Request, so it does not reach Billing or the Inland gate.
- **Corrected in both:** "Owed" in the C&F manifest list counted delivery-request bills only; it now matches the Bills tab.
- **Bangla:** the Importer app and portal had none; about 110 phrases added. "2 of 3" is now "2 / 3" in Bangla, because
  the earlier wording read the other way round. The new wording still needs a reading by a native speaker.
- `ResponsiveTable` takes `canOpen(row)`; a row with nothing to open (an export manifest) has no arrow and is not a link.

### Portal filters behind one icon (2026-12-20, product owner)

- The chip rows on the portal pages (All / Foreign / Inland, Due / Paid, the alert types, Current / History, Need
  approval / Active) now sit behind the filter icon beside the search field, the same menu as Warehousing and Transshipment.
  The open view and its count show as a line below, so the list never reads as everything.
- `FilterBar` in `src/pages/portals/shared.jsx` draws this row on every list page. Bills and Alerts got a search field
  for it. On the Importer Home card, which has no search, the icon sits beside "View all". The phone apps keep their chips.

### Task pop-ups open as side drawers (2026-12-20, product owner)

- In both desktop portals Pay opens the standard drawer from the right (`FormDrawer`) instead of a window in the middle.
  The two payment methods sit one under the other. The phone apps keep their bottom sheet. Both are in `PayDialog.jsx`.
- The same goes for every other pop-up that asks for input or a choice: place a truck in the holding area, deny a posting,
  deny a cargo move, request an override, alerts you follow. Typed input asks before it is discarded.
- A short yes or no check before something risky stays a small centred pop-up (Reset demo data, Remove agent).

## Live map on the Dashboard (2026-12-20, branch `live-gps-map`)

- From the product owner's mock-up (`dashboard-live.html`). A new "Live map" tab, first in the row and the page's default
  view since 2026-12-21 (the TV's Back key returns to it; "All journeys" got its own icon, an overview of tiles, the same day): every truck with
  a GPS device on the port's site plan, over satellite imagery at Benapole. "All ports" has Summary and Live map; its map shows
  the country with one bubble per port. The TV display has both.
- **Simulated.** Trucks, drivers, plates and positions are invented in `src/live/` and are not in the demo record, so a truck on
  the map cannot be opened in Manifest tracking. The starting counts and "Trucks in / out today" come from the Dashboard's own
  figures, so the tabs agree. The time is the real Bangladesh time. Real use needs a GPS feed and surveyed positions.
- **Only the three pilot ports**, not the mock-up's twenty. Bhomra and Burimari have no imagery, only the drawn plan. Places are
  drawn for the demo, not surveyed, and the map says so.
- **Colour has one job each.** Blue and green say whose truck it is (foreign, local); amber and red outlines say it waits too
  long or is held up. On the country map the ring shows status instead, so the legend changes with it. Colours come from the theme.
- **Details open in the side panel**, not over the map, with a way back (place, then truck). Places, sheds and waiting trucks are
  therefore also reachable by keyboard; any tracked truck is found by search. The map itself takes arrows, plus, minus and 0.
- Map layers: satellite or plan; GPS or "Scans only", which shows what the map could tell without GPS devices. A port's map
  opens on Plan with Scans only (2026-12-21); the end of the tab row shows "● Live 15:07:10" on every tab, from the
  mock-up: a still dot, amber with "Demo time" while the demo clock is sped up, hidden on phones (the map's legend says
  Scans only or GPS, so the clock does not repeat it); the page always keeps the scrollbar's space, so switching to the
  Live map, which does not scroll, no longer moves the right-hand controls; clicking a tab no longer rebuilds the whole screen (the error
  safety net was keyed to the full address, so on narrow screens the tab row lost its scroll arrows for a frame and
  flickered; it now resets on a tab change without rebuilding, in every module with URL tabs); the all-ports map opens on satellite. Hovering a
  shed shows its number and how full it is on every layer, Scans only included (2026-12-21).
- The Demo menu (not on the TV) speeds up the clock or follows one truck through a whole journey. "Back to live" starts afresh.
- **One screen, no page scroll** (product owner, 2026-12-21): the figures sit on top and the map, the band under it and the
  right-hand panel take the height left below them, with a 24px gap at the foot instead of the page's usual 64px, measured, not
  assumed. Only the panels scroll, inside themselves (product owner, 2026-12-21): a short window makes the map smaller rather than the page scroll, down to a floor that only a window under about 600px tall reaches. The figure strip is
  two lines per figure: the label, then the number with a short note beside it ("166 inside", "+4 vs yesterday", compared at
  the same time of day). A note too long for its column is cut with "…" and shown whole on hover.
- **Layout from the second mock-up** (product owner, 2026-12-21, `ibms-live-dashboard 2`): the map at top left; a band of
  small panels under it (160px); a 220px column down the right, both trimmed on 2026-12-21 so the map gets the room (at 1440×900 it is about 830×475px). On screens wider than 1920px, and always on the TV (its own 1920-wide layout), the column is 360px, so the cameras are bigger and the port rows in the all-ports list wrap less (2026-12-21); 12px between them. Each panel scrolls inside itself when its content does not fit (attention rows, movements), never the page. All text in the band is 11px, a new theme style `micro` for dense panels (not in the Figma style guide yet), with weight telling title, names and notes apart; each panel's header (title and note) is 28px (2026-12-21). The band, for a port: **Needs attention** (worst three places,
  name and count, then why and the longest wait), **Storage** (one column per shed, as tall as it is full, amber at 95%; up to
  eight sheds are named with their percentage, which since the second mock-up's site plan is every port),
  **Last hour** (in and out every five minutes, GPS devices in trucks at the foot) and **Activity** (one line per movement,
  scrolling). For all ports: Needs attention by port, Last hour, Activity. Each panel's note has a line of its own, so the
  panels start level. This replaced the Cameras / Now / Activity tabs; the Now tab's gate queues and yard levels went, as in
  the mock-up, since the map's labels already show them.
- **Site plan from the second mock-up** (product owner, 2026-12-21: "follow the reference … the shed, the holding area"):
  - Sheds: six at Benapole, three at Bhomra, two at Burimari, in one or two rows. Each is a long shed with truck doors on both long
    sides and a lane past each side; the roof ridge runs along it, the fill bar sits at its foot, and the roof reads "Shed 3 64%".
    One shed in-charge per shed. The cargo-to-shed rule is scaled to six sheds.
  - Gone, as in the mock-up: the empty truck terminal (local trucks drive straight to their shed to load), Customs examination
    (an export truck held by Customs waits in the export yard), the open yard and the chemical store.
  - Names follow the mock-up: Posting yard (the map only; the rest of the app keeps "Holding area"), Export yard, and Inland
    weighbridges 5–7 for the inland-side scales.
  - Scans only: the count panels went. The trucks counted at a place fill that place's own spaces on the map, those waiting too
    long or held up first; the place's label carries the count, the gates and weighbridges too, and "On the road".
  - Benapole's **New zone** (port extension): a hatched, dashed, empty box past the stone yard, "New zone, under development"; off
    to the right a dashed marker points to it. No truck goes there.
  - Cameras (product owner, 2026-12-21): four places, each with two to four views. Border gate (in): a plate camera per inbound
    lane (three at Benapole). Weighbridge and Inland weighbridge: a camera per weighbridge, or side and deck where there is
    one. Inland gate (out): a plate camera per outbound lane. The map shows one camera mark per place. The rail siding sits
    under the last shed lane.
- **Right-hand column**: one tile per place, in that order. Under the picture: the place and a view switcher as in the
  mock-up ("2/3" with previous and next arrows, which keep focus and wrap round). LIVE and the view ("Lane 2", "Weighbridge 3",
  "Side") sit on the picture's top-left corner, since the 220px column has no room for them beside the switcher. A place also
  steps to its next view every ten seconds, the tiles one after another; stepping by hand restarts the wait, and a tile under
  the pointer or keyboard focus stays put. The header says "4 of 13 on screen". The demo has one short recording per kind of camera (gate, weighbridge side, deck; the mock-up has two), so each view of a place frames it differently (zoom and corner) and starts it at another point; a playing tile has no player controls, as in the mock-up (on the TV, or with less motion, it keeps Play and the plain picture). Different trucks per view need more recordings. The tiles sit one above the other (opening a camera from the map shows its full name and kind), 220px wide, sharing the height: all four always in view and the
  column never scrolls (2026-12-21); a short window makes the pictures smaller. All ports show the port list there. Opening a place or truck shows it there with a Back bar of the
  same height; its title stays on one line. Both bars are 40px, with a 14px title and an 11px note (2026-12-21).
- **Width rule**: the layout follows the room the dashboard has (a CSS container query), not the window, so it is the same with
  the menu open or closed. Under 720px: stacked (map, band, panel; the band two across from 480px). From 720px: the right-hand
  panel runs the full height and the band sits under the map only, as wide as the map; where the map is narrow the
  band keeps its panels at a floor width and scrolls sideways (product owner, 2026-12-21).
- **Two rows at the top** (product owner, 2026-12-21, every Dashboard tab): the title row went. The tabs share one row with
  the clock, Port, Period and TV, as in the mock-up; the figures are the second row. "Dashboard" stays as a hidden h1 for
  screen readers. The Port in-charge / HQ management switch moved into the top bar beside Lookup (`InTopBar`, a slot that
  `DashboardLayout` keeps); on phones, and on the TV, which has no top bar, it stays on the page. The row follows the page's
  width, not the window's: under 1,240px the tabs other than the open one show only their icon (the name is kept for screen
  readers and on hover) and the TV button only its icon; under 900px the controls take a line of their own above the tabs.
  All ports, with two tabs, keeps the names down to 900px.
- The Live map tab has no period control (Today / Yesterday / Last 7 days), since the map is always now (2026-12-23). The
  header controls are right-aligned, so the tabs and content don't move when it appears on the other tabs.
- On the TV only the view under the tab row shrinks when it is taller than the screen; the tabs and controls keep one size on every tab (product owner, 2026-12-21; the whole page used to shrink, so tabs looked smaller on Import, Passengers and Rail). `src/pages/operations/TvFit.jsx`.
- On the TV the map, band and camera column fill the screen's height, measured on the TV's 1920×1080 canvas like the desk's window, never under 780px (product owner, 2026-12-21; it was a fixed 780px and left about 100px empty at the foot). The room is measured in canvas pixels, so it is the same on any screen shape: on a screen that is not 16:9 the canvas is scaled, and mixing screen and canvas pixels made the map too tall and cut off the band and cameras (fixed 2026-12-21; this applied to `TvFit` too).
- On the TV nothing pulses and cameras wait for Play (Annex 24.8). The mock-up's auto-touring views were left out for the same rule.
- No map library: a canvas (`src/live/MapView.js`). The tab loads only when opened; the Benapole imagery is about 1.9 MB.
- **Before going public:** check the licence for the satellite imagery (Esri, Maxar, Earthstar Geographics; the credit on the map
  must stay) and the camera recordings. The Bangla needs a reading by a native speaker.
- **Port in-charge / HQ management** (product owner, 2026-12-20): a picker beside the Dashboard title, on every tab and on the TV.
  HQ management shows all ports, and "All ports" left the port dropdown, which is switched off meanwhile; going back reopens the
  port that was open before. It changes the view, not the signed-in role. The real Port in-charge role has no picker (Annex 24.9).
  `PageHeader` takes `beside` for a choice next to the title.

## Border gate: gate switcher and today's entries (2026-12-22)

- **The title is the gate.** "Border gate 1 ⌄" opens a menu of the port's border gates (Benapole: 1 and 2). The choice
  is remembered on this device, the camera shows that gate's lane (Gate 1: Lane 2, Gate 2: Lane 3), and every
  admission records the chosen gate and lane (before, every truck was written as Border gate 1). Switching gates
  starts an empty record. The title menu is a `titleMenu` option on the shared `PageHeader`, so the Inland gate or
  the weighbridges can use it too.
- **Today's entries · N** sits under the lane camera. It opens a pop-up table of every truck admitted at this gate
  today, newest first: time, plate, source (camera or typed by hand), manifest, operator, and where the truck is now.
  Plates typed by hand that the portal did not know are in it too. Search (plate, manifest, operator) and the filter
  icon (all, read by the camera, typed by hand, no manifest yet) are the same bar as the other lists, and every
  column sorts.
- **The pop-up keeps one height** (up to 800px, never taller than the screen) with one entry or fifty, so it does not
  jump as the list grows or a search empties it; a long list scrolls inside.
- **Status and Action** (same day): the last columns are Status (where the truck is now: Admitted, Weighed, Posted…)
  and Action, a ⋮ button per row with **Correct plate** and **Reverse admit**. Correct plate opens a small form
  (the plate must be valid, different, and not on another open visit). Reverse admit asks first, then puts the truck
  back to Expected so it can be admitted again and removes its entry charge; a plate typed by hand that the portal
  did not know is taken off the list. Both are logged on the manifest. Both work only while the truck is still at
  the gate (Admitted, or waiting for its manifest): once it is weighed, other records carry the plate, so the menu
  greys them out and says why. A line at the foot of the pop-up confirms what changed.
- **Left out on purpose:** a Direction column (every border-gate entry is an incoming foreign truck, so it would say
  Import on every row).

## Demo data starts fresh each day (2026-12-22)

- The demo's times are set relative to the moment it was created, and the record is kept in the browser. A record
  from an earlier day therefore showed yesterday's trucks and empty "today" lists (Border gate, Today's entries).
- Now the first visit on a new day (Bangladesh time) starts from fresh demo data. Changes made the same day survive
  reloads as before; changes from an earlier day are cleared. Reset demo in the user menu still works any time.

## Icons on every first-level tab (2026-12-22)

- Every first-level tab bar now has an icon on each tab, as Posting, Billing, the Dashboard and the portals already
  did: Manifest tracking, Warehousing, Transshipment, Customs workspace (and the BGB and Immigration views), Platform
  setup, Storage rules, Equipment, Roles, Outage and back-entry, and Passenger. Hugeicons Stroke Rounded, 20px, before
  the label (the theme's default for tabs). The icons live in `components/icons.jsx` as `…TabIcon`.
- Left without icons on purpose: the second tab row inside Warehousing's Aging and auction, which sits under a
  first-level row and would compete with it, and SegmentedTabs (second level).
- **Assign posting icon** (same day): swapped from Hugeicons ClipboardList to Task01. ClipboardList draws its clipboard
  as a filled shape, so it looked bolder than every other line icon. No other tab icon has a filled shape.

## Login: smaller title, "Developed by SELISE" (2026-12-22)
- The headline is about a quarter smaller (3.25rem at its widest, was 4.25rem) and the "Bangladesh Land Port Authority" line above it shrank to match, so the title no longer competes with the login card.
- Under the title: "Developed by" and the SELISE digital platforms logo, 44px tall. Left-aligned on desktop, centred on phones like the rest of the title.
- The logo is `src/assets/selise-logo.png`, cut from the supplied SVG (which only wrapped a PNG) at twice its display size, 18 KB.

## Mobile app login: redesign, smaller title, "Developed by SELISE" (2026-12-22)
- Ships the 21 Dec redesign that had been waiting uncommitted (Figma "Mobile / Sign in"): the port illustration small at the bottom, fading into the artwork's own sky gradient up the screen; the BLPA logo instead of the green "IBMS" box; a see-through card with a hairline border; the test-build note moved inside the card.
- Same change as the desktop login: "Land Port Services" drops from h5 to h6, and "Developed by" plus the SELISE logo (32px tall) sits under the subtitle.

## Sidebar foot: "Developed by SELISE" replaces the demo card (2026-12-22)
- The green "Benapole · BNSW live / Demo data. Reset from the user menu." card at the foot of the desktop sidebar is gone. BNSW-down mode is still announced by the banner at the top of every screen, and Reset demo is still in the user menu.
- In its place: a white box, no border, "Developed by" and the SELISE logo (24px tall), 8px from the bottom edge. It stays at the foot of the sidebar because only the menu above it scrolls. Hidden when the sidebar is collapsed.

## Login: Benapole gate illustration (2026-12-23)

The desktop login background is now `src/assets/login-gate-illustration.jpg`: a flat, illustrated view of the
Benapole Land Port gate (English and Bangla signs, setting sun, a decorated truck, trucks queueing at the barriers,
palms and the brick wall). It was made with an image generator from a reference the designer supplied, at
1536×864, and saved as a JPEG (quality 82) to keep the page light. The generator misspelled কার্গো on the Bangla
sign, so that sign was repainted afterwards in the sign's own blue with both lines (বেনাপোল ল্যান্ড পোর্ট /
কার্গো ইয়ার্ড) set in Kohinoor Bangla Semibold. It still fills the page (`cover`, anchored at the
bottom), so the sky sits behind the title and the card. Known limits: the login card covers most of the English
sign on 1440-wide screens, and the image is slightly soft on screens 1920px and wider. The mobile login keeps
`login-port-illustration.svg`.

The picture's flag fills about the left 13% of the window, a third of the way down, and the title was sitting on
it. On desktop the title block now starts 13% of the window width in (left padding, net of the row's side margin) and
sits 8vh higher (a relative offset), so the text and the SELISE logo stay on plain sky. Margins can't do this:
`Stack` resets its children's margins, which is also why the old `mt: -4vh` never took effect.

## Top bar: lookup removed (2026-12-27)

- The "Plate, manifest, Bill of Entry or pass" lookup is gone from the top bar on every desktop screen, at the product
  owner's request. Each module keeps its own search (Manifest tracking, Border gate, Posting, Warehousing, Billing…).
- This departs from the interface standard's "lookup on every screen" (Annex 24.3) and the 2026-11-25 placement
  ruling above; the port label and the page's own top-bar control (the Dashboard's view switch) now lead the bar.
- The store's cross-record `lookup()` went with it, since nothing else used it.

