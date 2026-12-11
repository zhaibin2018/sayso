---
name: sayso-drag-to
description: "把这个拖过去、拖一下滑块、把面板拉上来、往下拖；drag this, move the slider, pull this panel up or down. Drag a visible object or handle on the shared iPhone; use scroll-view to read more page content."
---

# Drag

View actual pixels before answering or acting, following [Read screen](../sayso-read-screen/SKILL.md); reuse a just-returned action image instead of reading again.

Apply [shared execution rules](../sayso-control/references/workflows.md) for Stop, voice replies, final user taps, hidden screens and recovery.

1. Use [scroll](../sayso-scroll-view/SKILL.md) and `scroll_mouse` first to turn a page or reveal more page/list content. Drag content only where the wheel does not work, such as on some maps or horizontal cards. Choose a visibly draggable starting point from the current actual image, away from links, ads and unrelated buttons.
2. Call `drag_at` with `from_x` and `from_y` in original-image pixels, the exact source frame ID, original image dimensions and orientation epoch, and a new idempotency key.
   - To reveal content, set `reveal` to `below`, `above`, `right` or `left` according to the content you want to see. Set `screens` to 0.5 by default, within 0.1–0.75 screen heights or widths. The server computes `to_x` and `to_y`, shortens the drag at the screen edge when needed, and reports `requested_screens` and `applied_screens`. Omit `to_x` and `to_y` from this request.
   - To move a visible object, slider or panel handle to a chosen position, pass `to_x` and `to_y` in original-image pixels. Omit `reveal` and `screens`.
   - Normally omit duration (default 350 ms). The direct absolute path needs no calibration.
3. Inspect its same-call after-image. If a sheet snaps to an intermediate state, choose the handle's new position from that image for the next bounded drag. Do not reuse the old coordinates.
4. Reassess an unexpected app/page change. If the effect remains unclear or there is no progress after two gestures, report the unresolved result. Query uncertain input by its original ID; never repeat it for an image.

Convert normalized x with `fraction*(image_width-1)` and y with `fraction*(image_height-1)`. Use only the current exposed capability; report a missing capability rather than guessing an alternative tool. Stop on unconfirmed input release.

## Direction and distance for coordinate drags

Content follows the pointer. To reveal content further down, drag upward: `to_y` smaller than `from_y`. Dragging downward moves the content back toward the top. This is the opposite of what "scroll down" sounds like, so decide the direction from which content must come into view. 内容跟着指针走：要看下面的内容，往上拖。

A bottom sheet or panel is pulled up by dragging its handle upward, and lowered by dragging it downward.

For a long drag, cover at most about three quarters of the screen height in one gesture, and keep both endpoints away from the top and bottom screen edges, where system gestures start.

If the after-image shows movement in the wrong direction, reassess the target and direction from that image before choosing another gesture. For a coordinate drag, choose fresh endpoints in the opposite direction if needed.
