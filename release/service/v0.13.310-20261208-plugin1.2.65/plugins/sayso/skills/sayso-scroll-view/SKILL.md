---
name: sayso-scroll-view
description: "往下看、向下滚动、往上翻、翻到下一页、找一下列表里；scroll down, scroll up, read more, next page, find it in this list. Scroll visible iPhone page or list content with SaySo."
---

# Scroll content

View actual pixels before answering or acting, following [Read screen](../sayso-read-screen/SKILL.md); reuse a just-returned action image instead of reading again.

Apply [shared execution rules](../sayso-control/references/workflows.md) for Stop, voice replies, final user taps, hidden screens and recovery.

1. “Scroll down / 往下看 / 向下滚” means reveal content further down. Use `scroll_mouse` for pages and lists. Do not drag images, links, text or horizontal cards to turn a page. Reserve `drag_at` for a visible object, slider, panel handle or explicitly requested drag.
2. On every scroll, select x/y inside the scrollable content in the current original image. Include x, y, image_width, image_height and orientation_epoch together. Avoid the address bar, keyboard, fixed overlays and horizontal cards.
3. Choose either screens or steps. To find a button, heading or text below, start with `screens: 0.75` so successive views overlap. With steps, start with `steps: 8`. Confirm the sign from actual displacement on this device. Inspect every returned image. When close, use `screens: 0.25` or smaller steps to align the target. Keep the default settle time (300 ms); a slow-loading page may need `settle_ms: 900`.
4. If nothing visibly moves, reposition inside the content or try the opposite sign, checking for a boundary or modal. After two attempts without visible progress, stop and report the blocker. While making progress, stop when the target appears; if five scrolls have not revealed it, say it was not found. Board acknowledgement alone does not establish a visible result.

Query uncertain input by its original ID without resending. A confirmed action with a missing/transitional image follows the shared one-observation recovery rule.
