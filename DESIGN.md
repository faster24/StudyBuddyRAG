---
version: alpha
name: StudyBuddy
description: A friendly, colourful study app. Warm page, white rounded cards, one clear blue, and a soft colour for each area.
colors:
  background: "#fbf9f5"
  surface: "#ffffff"
  sidebar: "#f6f3ed"
  muted: "#f2f0eb"
  text: "#27221d"
  text-muted: "#635c56"
  primary: "#0c65de"
  on-primary: "#fcfcfc"
  secondary: "#dfecff"
  on-secondary: "#104197"
  border: "#e5e3dd"
  input: "#958e85"
  highlight: "#ffe479"
  success: "#007a55"
  warning: "#bb4d00"
  error: "#d40011"
  tint-yellow: "#fff0bb"
  tint-yellow-ink: "#906106"
  tint-coral: "#ffe2dc"
  tint-coral-ink: "#cc3e35"
  tint-mint: "#d2f7e5"
  tint-mint-ink: "#1c7b5a"
  tint-sky: "#d6f2ff"
  tint-sky-ink: "#0975a2"
  tint-grape: "#f0e6ff"
  tint-grape-ink: "#8547bd"
typography:
  page-title: { fontFamily: Figtree, fontSize: 30px, fontWeight: 700, lineHeight: 1.2 }
  card-question: { fontFamily: Figtree, fontSize: 24px, fontWeight: 600, lineHeight: 1.375 }
  card-title: { fontFamily: Figtree, fontSize: 18px, fontWeight: 600, lineHeight: 1.25 }
  body: { fontFamily: Figtree, fontSize: 16px, fontWeight: 400, lineHeight: 1.5 }
  small: { fontFamily: Figtree, fontSize: 14px, fontWeight: 400, lineHeight: 1.43 }
rounded:
  sm: 8px
  md: 10px
  lg: 12px
  xl: 16px
  2xl: 20px
  full: 9999px
spacing:
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 32px
components:
  button-primary: { backgroundColor: "{colors.primary}", textColor: "{colors.on-primary}", rounded: "{rounded.md}", height: 40px }
  button-secondary: { backgroundColor: "{colors.secondary}", textColor: "{colors.on-secondary}", rounded: "{rounded.md}", height: 40px }
  card: { backgroundColor: "{colors.surface}", textColor: "{colors.text}", rounded: "{rounded.xl}", padding: 24px }
  flashcard: { backgroundColor: "{colors.surface}", textColor: "{colors.text}", rounded: "{rounded.2xl}", padding: 32px }
  input: { backgroundColor: "{colors.surface}", textColor: "{colors.text}", rounded: "{rounded.md}", height: 40px }
---

# StudyBuddy design

## Overview

Friendly and encouraging, but calm enough to study in. Colour says where you are; it never decorates. The live values, for light and dark, are in `src/index.css`. If this file and the CSS disagree, the CSS is right and this file needs updating.

## Colors

- **Blue** is for the main action, links, focus and progress. One main button per view.
- **Yellow highlight** only marks a cited passage and selected text.
- **Each area keeps one tint**, set in `src/lib/navigation.ts` and turned into classes by `src/lib/tints.ts`:

| Tint | Area |
|---|---|
| Blue | Overview, tutor, account |
| Yellow | Flashcards |
| Coral | Quizzes, and the day streak |
| Mint | Notebook, Knowledge Base |
| Sky | Calendar, Mail |
| Grape | Exam plans |

- A tint is a background. Its `-ink` partner is for the icon on it. Text on a tint uses the normal text colours.
- Success, warning and error keep their own colours and always come with an icon or words.

**Dark mode** uses warm charcoal (`#191714` page, `#24211e` cards), a lighter blue (`#74acfc`) and deep versions of the tints. Raised things are lighter than what they sit on.

## Typography

Figtree throughout. Weight and size show importance, not colour or capitals. Nothing below 12px, and running text stays at 16px.

## Layout

24px between sections, 12 to 16px between related things. Long text stays under about 65 characters a line. Everything works from 375px wide, without sideways scrolling.

## Elevation & Depth

White cards on the warm page with `shadow-soft`. No outline around cards; outlines are for inputs. Don't put a shadowed card inside another card.

## Shapes

10px for buttons and inputs, 16px for cards, 20px for flashcards, fully round for badges and chips.

## Components

- **Button:** `default` for the main action, `secondary` for its partner, `outline` for everything else, `ghost` in toolbars. `lg` for studying.
- **Select, Input, Textarea, Progress, Tabs, Badge, Card, Sheet:** use the ones in `src/components/ui/`.
- **IndexCard:** every flashcard, everywhere. The first `<span>` in `top` becomes its topic chip.
- **PageHeader:** the title, and any actions, of every page.

## Motion

150ms for presses and hovers, 200 to 300ms for panels and turning a card. Everything stops for people who ask for reduced motion.

## Do's and Don'ts

- Do use the colour names (`bg-card`, `text-muted-foreground`), never raw colours in components.
- Do run `node --test tests/theme.test.ts` after changing a colour. It checks contrast in light and dark.
- Do keep long reading areas plain: notebook pages, tutor answers and documents.
- Don't use gradients, glass effects or emoji as icons.
- Don't use a tint because a page looks empty.
- Don't rely on colour alone to say something.
