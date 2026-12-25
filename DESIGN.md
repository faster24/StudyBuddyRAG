---
version: alpha
name: StudyBuddy
description: A calm, friendly study app. White rounded cards on light grey, with blue as the only accent.
colors:
  background: "#f8f9fa"
  surface: "#ffffff"
  sidebar: "#f2f3f5"
  muted: "#f0f1f3"
  text: "#1d1f23"
  text-muted: "#5a5e65"
  primary: "#0c65de"
  on-primary: "#fcfcfc"
  secondary: "#e9ebee"
  on-secondary: "#2b2e33"
  border: "#e1e3e6"
  input: "#8c8f95"
  highlight: "#ffe479"
  success: "#007a55"
  warning: "#bb4d00"
  error: "#d40011"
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

Friendly and encouraging, but calm enough to study in. Almost everything is white or grey, so the one blue always means something. The live values, for light and dark, are in `src/index.css`. If this file and the CSS disagree, the CSS is right and this file needs updating.

## Colors

**Blue means three things:** press this, you are here, or this is your progress. One main button per view.

- Icons, labels and tiles are grey or white. Only the current page's icon is blue.
- A chosen option is `bg-primary/10` with a `primary` outline.
- **Yellow highlight** only marks a cited passage and selected text.
- Success, warning and error keep their own colours and always come with an icon or words.
- Students choose their own calendar colours; those stay in the calendar.

**Dark mode** uses neutral charcoal (`#141517` page, `#1e1f22` cards) and a lighter blue (`#74acfc`). Raised things are lighter than what they sit on.

## Typography

Figtree throughout. Weight and size show importance, not colour or capitals. Nothing below 12px, and running text stays at 16px.

## Layout

24px between sections, 12 to 16px between related things. Long text stays under about 65 characters a line. Everything works from 375px wide, without sideways scrolling.

## Elevation & Depth

White cards on the light grey page with `shadow-soft`. No outline around cards; outlines are for inputs. Don't put a shadowed card inside another card.

## Shapes

10px for buttons and inputs, 16px for cards, 20px for flashcards, fully round for badges and chips.

## Components

- **Button:** `default` for the main action, `secondary` for its partner, `outline` for everything else, `ghost` in toolbars. `lg` for studying.
- **Select, Input, Textarea, Progress, Tabs, Badge, Card, Sheet:** use the ones in `src/components/ui/`.
- **Questions:** `confirm` and `askText` from `src/lib/dialogs.ts`, never the browser's pop-ups. The title is a short question, and the button names the action ("Delete quiz", not "OK"). Deleting or losing something is `destructive`.
- **IndexCard:** every flashcard, everywhere. The first `<span>` in `top` becomes its topic chip.
- **PageHeader:** the title, and any actions, of every page.

## Motion

150ms for presses and hovers, 200 to 300ms for panels and turning a card. Everything stops for people who ask for reduced motion.

## Do's and Don'ts

- Do use the colour names (`bg-card`, `text-muted-foreground`), never raw colours in components.
- Do run `node --test tests/theme.test.ts` after changing a colour. It checks contrast in light and dark.
- Do keep long reading areas plain: notebook pages, tutor answers and documents.
- Don't use gradients, glass effects or emoji as icons.
- Don't add another accent colour, or use blue as decoration. Another company's logo keeps its own colours: use its real one, from `src/assets/logos/`.
- Don't rely on colour alone to say something.
