# Halo Sync website

Static site (copied from suryaaeddy/halosync; move it there once Claude has access): plain HTML/CSS/JS, no build step. three.js loads from jsDelivr.

## Publish (GitHub Pages)
Settings → Pages → Source: *Deploy from a branch* → pick the branch and `/ (root)`.
Custom domain later: add `halosync.in` there; GitHub creates the `CNAME` file.

## Things to fill in
| What | Where |
|---|---|
| Razorpay Payment Page link | `assets/js/site.js` → `CONFIG.buyUrl` (empty = "orders open soon") |
| Price | `CONFIG.price` + the ₹ text in `index.html` |
| Name, address, GSTIN, email, WhatsApp | every `[BRACKET]` in `policies/*.html` and the footer |
| `[CONFIRM]` / `[CHECK]` items | `index.html` (box contents, specs) |
| Product photos | `assets/img/`, then swap them into the hero and box sections |

## Reviews (no backend)
Add an entry to `reviews.json`; the section shows itself once there is at least one:
```json
[{ "name": "Arjun", "city": "Pune", "stars": 5, "text": "Looks amazing behind my monitor." }]
```
Only post reviews you can back up (order ID / WhatsApp message).

## Media
`media/` holds the original phone videos (HEVC). The site uses re-encoded H.264 copies in `assets/video/`
(`ffmpeg -c:v libx264 -crf 27 -vf scale=540:-2 -an -movflags +faststart`).
3D models: `assets/models/*.stl` (controller base, lid, board; corner + straight holders).
