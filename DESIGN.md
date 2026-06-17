---
version: alpha
name: LWNRA Daily Word
colors:
  primary: "#c9a96e"      # Accent/Highlight Gold
  success: "#10b981"      # Emerald (Read Badges, success states)
  warning: "#f59e0b"      # Amber (Scheduled Badges, warning states)
  dark:
    background: "#0c0b09" # Deep Warm Charcoal/Black
    card: "#141310"       # Dark Grey-Brown
    foreground: "#f5f0e8" # Warm Off-White Text
    border: "#2a2520"     # Low Contrast Border
  light:
    background: "#faf8f4" # Warm Cream/Off-White
    card: "#ffffff"       # White Card
    foreground: "#3a3530" # Warm Charcoal Text
    border: "#e8e3da"     # Low Contrast Border
typography:
  sans:
    fontFamily: Geist Sans, system-ui, sans-serif
    description: Used for interface elements, headers, buttons, metadata, and control panels.
  serif:
    fontFamily: Georgia, serif
    description: Used for reading text, scripture verses, daily reflections, and prayers to evoke a meditative atmosphere.
  mono:
    fontFamily: Geist Mono, monospace
    description: Used for technical readouts, logs, and developer consoles.
shapes:
  borderRadius:
    small: "2px"
    medium: "4px"
    large: "8px"
---

# LWNRA Devotional App Design System

This document provides a single source of truth for the styling, design tokens, and user experience patterns of the **LWNRA Daily Devotional Web Application**. It is designed to guide both human developers and AI coding agents in maintaining a cohesive, premium visual language.

## Design Philosophy

The visual design is inspired by **sacred minimalism** and **meditative reading**. The interface should feel like reading a high-quality physical liturgical book or a premium publication. It prioritizes clarity, content immersion, and high accessibility.

*   **Warmth:** Colors are warm and organic rather than sterile grey/blue. Whites are warm cream (`#faf8f4`), blacks are warm charcoal (`#0c0b09`), and highlights are soft gold (`#c9a96e`).
*   **Contrast & Readability:** Excellent typography sizes and spacing to support users of all ages. Text content uses a customizable serif typeface (Georgia) for reading comfort.
*   **Micro-Animations:** Interactive elements feature smooth, high-fidelity micro-interactions (e.g., swiping between days, fade-in modals) for a tactile, native-app feel.

---

## Brand Colors

### 1. The Accent Gold (`#c9a96e`)
The primary brand identity color. It represents sacred values and must be used with constraint.
*   **Use for:** Cross icon, primary action highlights (selected tab, active filter), active bookmarks/streaks, and subtle border accents.
*   **Avoid:** Large background fills or long bodies of text. It should always remain an accent.

### 2. Dark Theme Palette (Default View)
*   **Background:** `#0c0b09`
*   **Card / Elements:** `#141310` or `#1a1815`
*   **Text (Primary):** `#f5f0e8` (avoid pure white `#ffffff` as it causes high-contrast eye strain in dark mode).

### 3. Light Theme Palette
*   **Background:** `#faf8f4` (warm paper/cream color).
*   **Card / Elements:** `#ffffff` (provides subtle elevation contrast against the background).
*   **Text (Primary):** `#3a3530` (warm charcoal, avoiding pure black `#000000` to prevent harsh reading contrast).

---

## Typography Guidelines

1.  **Interface Text (Geist Sans):**
    *   Use for system/UI elements: Buttons, modal headers, navigation links, and administrative dashboard panels.
    *   Use tracking/letter-spacing on headers (e.g., `tracking-[0.15em]`) and make them uppercase to evoke structure and modern editorial feel.
2.  **Reading Text (Georgia):**
    *   Use for the actual devotional content: Devotional title, scripture citation, scripture body text, reflections, and prayers.
    *   Set large line heights (e.g., `leading-relaxed` or `leading-loose`) and default font sizes between `14px` and `20px` to allow effortless scrolling and absorption.

---

## UI Components & Shapes

*   **Borders:** Use thin, low-contrast borders (1px). Apply soft gold transparency overlays (`border-[#c9a96e]/20`) for elements of interest, and system theme borders (`border-[#e8e3da]` / `border-[#2a2520]`) for layouts.
*   **Corners:** Maintain a clean, sharp, yet slightly rounded aesthetic. Cards and buttons should use `rounded-sm` (2px/4px) for a structured, print-media look. Do not use highly rounded pill buttons except for action floaters (like Toast alerts or floating bookmarks).
*   **Elevation:** Use flat, line-separated structures for light elevation. Soft shadows (e.g., `shadow-md` or `shadow-xl`) should only be applied to overlay panels like dialog modals and dropdowns to keep them visually distinct.

---

## Do's and Don'ts for AI Agents

*   **DO** respect the dark mode media query and user choices. Check classes `.dark` on the `html` element.
*   **DO** use variables or Tailwind utility classes that correspond to the design values defined in this token set.
*   **DON'T** introduce arbitrary colors (like Tailwind's default `indigo-600`, `blue-500`, or bright primary red). Always stick to the brand gold (`#c9a96e`), warm cream/charcoals, and the designated status colors (emerald for success, amber for warning/schedule).
*   **DON'T** use pure black backgrounds (`#000000`) or pure white light backgrounds (`#ffffff` for pages), as they lack the premium warm-lit look of the app.
