# BOG UI — changelog

Newest first. Every library update adds an entry here. Per-component notes also appear on the docs home page under **What's new** (`docs/components.js` → `BOG_UPDATES`).

## 2026-12-01 — Badges split, Code Input removed

### Changed
- **Badges is now four components**, each with its own docs page, Figma link and place in the list: **Status Badge** (`docs/status-badge.html`), **Currency Badge**, **Loyalty Badge** and **Feature Badge**. The markup and class names (`bog-status-badge`, `bog-currency-badge`, `bog-loyalty-badge`, `bog-feature-badge`) are unchanged, so prototypes keep working. `docs/badge.html` is gone.
- **Status Icon Badge** moved to `docs/status-icon-badge.html` (it was `docs/status-badge.html`, the name the text Status Badge now has).
- **Version** is now v1.5.0.

### Fixed
- **Guidelines on the right pages.** Status Icon Badge showed the Figma *Status Badge* guideline, which is about the text label, and the Badges page showed the *Loyalty Badge* guideline. Now Status Badge shows the Status Badge guideline, Loyalty Badge shows the Loyalty Badge guideline (`docs/guidelines/loyalty-badge.js`), and Status Icon Badge has none until Figma has one.

### Removed
- **Code Input** (`.bog-code`): its page, `components/code-input.css` and its script (`BOG.setCode`, `codechange` / `codecomplete`). For SMS or email codes use **OTP Verification** (`bog-otp`); for a passcode use **PIN code Input**.

## 2026-12-01 — Docs in Georgian, version label

### New
- **Language switch (EN | ქართ)** under **BOG UI** on every docs page: the start page, Layout animations, Tokens and all component pages. Georgian shows the page descriptions, section headings, notes, the Guidelines tab (text, Do / Don't captions, changelog), What's new, the component list and the sidebar in Georgian. The choice is remembered.
- **What stays English:** component names, Figma variant and property names, code, class names and tokens, and the sample content inside component demos, so the markup you copy matches the page.
- **Version label:** the library version (**v1.4.0**) is shown under BOG UI. It is the bog-ui plugin's version: `BOG_VERSION` in `docs/components.js`, bumped together with the plugin.

### How it works
- English is the source. The Georgian text is in `docs/i18n/ka/`: `common.js` for what every page shares and one file per page (`action-card.js`, `index.js` …), each a `BOG_KA({ "English": "ქართული" })` list. `docs/theme.js` swaps the text in when Georgian is on, including text drawn later by scripts.
- Text without a Georgian entry simply stays English, so a new or changed page works straight away. To find what's missing, open the page in English and run `await BOG_I18N.missing()` in the browser console. `python3 tools/i18n-check.py` checks the files (valid lists, HTML tags kept).

### Fixed
- **Code Input, Menu and Wizard Progress** pages didn't load `docs/theme.js`, so they had no dark mode or brand switch. They do now.

## 2026-11-30 — Component guidelines

### New
- **Guidelines tab on component pages.** Each page now has a **Component | Guidelines** switch under its description. Guidelines shows the component's usage guideline from the Figma file *Mobile Component Documentation*: status and development state, Anatomy, Variants & Types, Behavior, Usage, Best practices, Accessibility, Do / Don't and Changelog. The text is copied exactly from Figma, and the pictures are exported from Figma at 2x, so they stay sharp on Retina screens. Section links stay at the top while you scroll. Link straight to the tab with `#guidelines`.
- **30 components have guidelines:** Accordion, Action Card, Action Item, Avatar, Badges (Loyalty Badge), Banner, Checkbox, Checkbox Card, Chip, Currency Input, Empty State, Feedback, File Attachment, File Uploader, Inline Message, List, Modal Dialog, Radio Card, Section Page, Segmented Control, Select, Static List, Status Badge, Sticky Bar, Summary, Tabs, Text Input, Toggle Switch, Tooltip and UI Elements. Radio Button keeps its own hand-built guideline.
- **Do / Don't as text:** each Do / Don't card shows the Figma example as a picture, with the verdict (✓ Do / ✕ Don't) and its caption as real text below it.
- **Several guidelines on one page:** where Figma has more than one (Filter, Assist, Suggestion and Icon only chips; Toast and Inline Feedback; Small Currency Input; Promo and Image Only Banner; Modal Image Only; SectionHeader; Sticky Bar Amount), a switch at the top of the tab picks one.

### Changed
- **Radio Button:** its Documentation tab is now called Guidelines, like every other page.

### Fixed
- **Icons on pages opened from the disk.** Opening a docs page or prototype by double-clicking it in Finder (`file://`) hid every icon drawn as a mask: the checkbox in Checkbox and Checkbox Card, Empty State and status icons, chevrons and more. Browsers block mask images loaded from files there. Every library icon is now built into the new `components/icon-data.css` as a `--bog-i-<name>` variable, and the components use those variables, so the icons show however the page is opened. `data-icon="name"` and the checkbox motion use them too. After adding or changing an icon in `icons/`, run `python3 tools/icon-data.py`.

### Not included
- Figma pages still in progress (🟠 or ❓ in the name): Bottom Sheet, Progress Bar and Phone Number Input. They'll be added when finished.
- Floating Button has a finished guideline but no component in BOG UI yet.
- iOS Liquid Glass rows in the Sticky Bar guidelines are left out, as everywhere in BOG UI.

### Docs
- `docs/guidelines/README.md` explains how to add or refresh a guideline. The library README has a new **Component guidelines** section.

## 2026-11-13 — Icon only chip

### Fixed
- **Icon only chip:** the icon now sits in the centre. It was 4px to the left because it picked up the spacing meant for an icon placed before chip text (`components/chip.css`).

## 2026-11-11 — Account Select, icons

### Changed
- **Account Select opens the Account Picker Page, never a Bottom Sheet.** `data-page="<id>"` points to a full-screen `.bog-account-page` (new `components/account-page.css`). Tap an account, then Choose (`data-page-choose`) to fill the field and go back; Back (`data-page-close`) or Escape leaves the value unchanged. Older `data-sheet` markup is converted into a page automatically. Plain Selects still open a Bottom Sheet.
- **The page uses the Account Picker motion** from the Figma Component Motion Guidelines (`BOG.pickerPageIn`):
  - **Open:** the screen slides in 190 px and fades in, the section title (`data-picker-title`) rises, then the cards rise in turn.
  - **Select:** the selected card's border fades in.
  - **Error:** with nothing chosen, the list shakes.
  - **Back:** the page load in reverse (250 ms). This one is a BOG UI choice, since the guide has no exit motion.
  - Pickers sit in a `.bog-picker-group`.

### Fixed
- **Icons that didn't show up.** `--icon: url(...)` written relative to the page or to a prototype's own CSS was looked up inside `bog-ui/components/`, so the icon 404'd and disappeared (Icon Button, Button, List items, everywhere `.bog-icon` is used). `bog-ui.js` now finds the file and pins its full URL.
- **`data-icon="name"`** now works for every icon in `icons/` (`name.svg`, `name-16.svg` or `name-24.svg`), not only the 12 with CSS rules.
- **A missing icon** now shows the placeholder and a `bog-ui:` console warning instead of an empty space.
- **Code Input keypad:** a keydown from a non-element target no longer throws.

### Docs
- Account Select page rebuilt around the Account Picker Page. README: new **Icons** section, updated Account Select and Account Picker Page rows.

## 2026-11-11 — Colour tokens and brand themes (shared package)

Merged from `bog-ui-update-2026-11-11`. It applied cleanly, and our own components and fixes were kept.
- **`tokens-colors.css`:** Retail light/dark, plus Business, SOLO, Wealth and Express Lombard through `<html data-bog-theme="…">`.
- **New motion:** Chip on/off, Asset Card load-in, Amount currency switch with the odometer (`components/odometer.css`), Numeric Stepper limit shake, Feature Notes layout.
- **UX audit fixes:** fields link their helper and error text, Escape closes only the top modal, read-only rows can't be changed, toast timings, chart summaries.
- **Radio Button:** unselecting the selected option is now opt-in (`data-deselectable`).
- **Docs:** brand picker, Colors section on the Tokens page, Radio Documentation tab.

## 2026-11-04 — Components update (shared package)

- Library reorganised into 76 components in categories.
- New or replaced components: Search, Segmented Control, Tabs, Tooltip, Progress, Tracker, Navigation Bar (`bog-navbar`), Sticky Bar (`bog-stickybar`), Tab Bar (`bog-tabbar`), OTP, PIN, Keyboard Numeric (`bog-keypad`), Choice Card.
- Kept from BOG UI: Wizard Progress, Code Input, Menu.

## 2026-11-03 — Motion update (shared package)

- Motion for Toggle, Radio, Checkbox, Bottom Sheet, Toasts and Result Page.
- Docs site redesigned, with What's new on the home page.
