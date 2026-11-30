# Visual language, symptom diagnosis, color architectures, and craft

Use this reference to lock fixed-style anchors, diagnose vague visual complaints, build coherent UI color architectures, and apply optical craft.

## 1. Fixed-style stability anchors (Skeleton + Skin)

When a product already has an adopted style, lock two invariant layers across pages and revisions:

- **Skeleton layer (trust & order)**: Grid and alignment precision, type scale and hierarchy rhythm, spacing/grouping density, and reading flow. If the skeleton loosens, screens immediately feel cobbled together.
- **Skin layer (cohesion & identity)**: Radius system (including concentric nesting), surface elevation and border/shadow grammar, neutral gray scale and semantic color roles, icon stroke/optical weight, imagery tone, and motion language.

## 2. Visual-symptom reverse diagnosis

When feedback says "cramped", "flat", "muddy", or "stiff", locate the exact region and map symptom → properties before editing:

| Symptom | Check first | Target properties & terms | Common trap |
| --- | --- | --- | --- |
| **Cramped** | Lines sticking together; groups blurred; text kissing borders; cards inside cards; long labels overflowing; everything dumped at once | `Line Height`, `Gap / Proximity` (intra vs. inter-group), `Padding`, `Whitespace`, `Nested Cards`, `Line Clamp / Middle Truncation`, `Progressive Disclosure` | Adding uniform padding makes layouts floaty; widen inter-group vs. intra-group contrast first |
| **No focus / Flat** | Identical weights and contrasts everywhere; heavy gray dividers chopping flow; equal-weight buttons; text lost over imagery | `Hierarchy`, `Font Weight`, `Divider vs. Space`, `Accent / Muted / Semantic Color`, `Button Hierarchy`, `Scrim`, `Tabs vs. Segmented` | In narrow columns, boost weight or contrast before inflating font size (avoids awkward wrapping) |
| **Muddy / Rough** | Weak text contrast; jumping live numbers; widow words in headings; harsh borders or dirty black shadows; mismatched nested corners; skewed icon/text balance; abrupt horizontal scroll cuts; inline commands blending into prose | `Contrast`, `Tint & Shade`, `Tabular Numbers`, `Text Balance`, `Hairline Border`, `Layered Shadow`, `Concentric Radius`, `Optical Alignment`, `Edge Fade`, `Inline Code` | Adding gradients or glow never fixes a dirty neutral background or sloppy borders |
| **Stiff** | Linear robotic motion; popups appearing from nowhere; no touch-down response; sluggish dismiss; jarring undo | `Easing / Spring`, `Origin-Aware Motion`, `Directional Motion`, `Shared Element`, `Press State`, `Exit Motion`, `Undo Toast` | Never slow down frequent controls just to showcase animation |

## 3. High-frequency visual & optical craft

- **Concentric radius**: When nesting a card, image, or button inside a rounded container, narrow the inner radius (`inner ≈ outer - inset`, down to subtle/square when inset ≥ outer) so corner margins look even.
- **De-nest cards & prefer whitespace over dividers**: Use alignment and proximity contrast to group items; add hairline dividers only when adjacent boundaries truly blur.
- **Hairline borders & layered shadows**: Use subtle low-contrast hairlines rather than harsh gray lines; build elevation from a tight near shadow + soft wide ambient shadow (tinted to the canvas rather than muddy pure black).
- **Scrim & edge fade**: Protect text over photos/maps with a localized directional scrim (without muddying the subject); signal horizontal overflow with a subtle edge fade instead of clunky scrollbars.
- **Typography micro-craft**: Use balanced line wrapping on short multi-line titles; use middle truncation on paths/filenames/IDs where both head and tail distinguish items; render inline commands/paths in monospace pills; use **tabular figures** for aligned or live-updating numbers and reserve space for sign/digit growth.
- **Optical icon & logo balance**: Adjust icon-side button padding by visible contour and visual weight (keeping full hit target area unchanged) rather than blind pixel subtraction. Inspect icon sets and mixed partner logos side by side at final display size—equal nominal height makes wide wordmarks feel heavy and thin marks feel tiny; tune optical area and baseline visually.

## 4. UI color architectures & practical tuning

Define functional role steps first (`canvas → elevated surface → control default/hover/active → subtle border → solid accent/hover → muted/primary text`), then select an architecture matched to the protagonist and lighting environment:

| Category | Architecture & benchmarks | Best for | Core proportion & mechanism | Avoid |
| --- | --- | --- | --- | --- |
| **Content & Utility** | **Neutral white/warm white + single accent** *(Airbnb, Apple consumer)* | Photography, editorial browsing, high-frequency apps | ~85% clean neutral surface + charcoal ink + ≤5% signature accent | Flooding large panels with accent; mixing warm and cool grays |
| **Content & Utility** | **Cool-tinted gray scale + restrained indigo/blue** *(Linear light, Stripe, GitHub)* | Precision SaaS, dev/finance tools | ~90% 5–8 step cool-tinted grays + disciplined accent + distinct status colors | Generic cold B2B feel without crisp typography or data craft |
| **Content & Utility** | **Same-tone pastel tag system** *(Notion, Figma, Linear labels)* | 6–12 simultaneous categories/statuses | Lock all hues to one pale fill + deep same-hue ink plane | Saturated vivid solid blocks across many tags |
| **Content & Utility** | **Matte industrial neutral + signal accent** *(Braun, Teenage Engineering)* | Instruments, audio/hardware/engineering consoles | Matte neutral chassis + crisp monochrome type + rare signal orange/red/yellow on active controls | Decorative signal color without functional meaning |
| **Emotion & Conversion** | **Low-conflict pair + cross-temperature CTA** *(Landing/hero pages)* | Marketing heroes, single-goal conversion | ~90% low-conflict pair setting mood + 5–10% cross-temp accent strictly on primary CTA | Copying onto dense tools/maps/lists; clashing CTA with error red |
| **Emotion & Conversion** | **Warm paper / editorial earth tones** *(Claude, Aesop, Kinfolk)* | Reading, writing, craft/lifestyle | Unbleached warm neutral + deep warm charcoal + low-sat ochre/terracotta accents | Muddy yellowed backgrounds; mixing icy blue-gray controls |
| **Emotion & Conversion** | **High-contrast monochrome** *(Vercel, galleries)* | Pioneer tech, photography, editorial showcases | ~95% pure neutral steps + hairlines + rare functional accent | Weak typography/imagery (monochrome exposes every flaw) |
| **Environment** | **Standard dark mode** *(Linear dark, Spotify)* | Night reading, media, dev work | Tinted dark base (not harsh `#000`/`#FFF`) + 3–5 lifted surface steps + 20–30% desaturated accents | Relying on dark drop shadows for depth on dark surfaces |
| **Environment** | **High-glare outdoor / Night red-light** *(Apple Maps / SkySafari)* | Outdoor navigation / dark-adapted astronomy | High-contrast vector daylight vs. pure `#000` OLED + red-only channel (`G=0, B=0`, zero white pixels) | Naive math inversion losing map hierarchy or ruining dark adaptation |

**Quick tuning checks**:
- **Grayscale test**: Strip saturation first—if hierarchy, CTA focus, and surface layers collapse in grayscale, fix lightness and skeleton before tweaking hues.
- **Button white-text danger zone**: Yellow, lime, bright cyan, and bright orange have high inherent lightness—use **deep same-hue ink** (e.g., dark forest ink on bright lime) or darken the fill significantly.
- **Limit saturated blocks**: At most one large saturated block per product screen; demote secondary banners/cards to low-saturation tinted surfaces with deep same-hue ink.
- **Data colormaps & translucent overlays**: Use distinct hues for unordered categories, monotonic lightness for ordered magnitudes, and diverging scales only around a meaningful midpoint. Verify translucent overlays on both brightest and darkest real backgrounds.
