# Receipt2Sheet launch video: plan

**Angle:** For anyone who has to hand in receipts, like employees filing expense reports or
freelancers and small-business owners keeping their own books. The shoebox of crumpled receipts
becomes a tidy Google Drive folder and a spreadsheet that adds itself up.

**Hook (0–3 s):** Receipts fall and pile up on screen. "Expense report due Friday." /
"Receipts: somewhere."

**Highlights**
1. Android: scan the fiscal QR code, snap the receipt, review, save. These are real app screens.
2. Web: the same app in a browser, with this month's invoices and History.
3. Google Drive: one folder, every photo named `date merchant number`, and a sheet with one tab per
   month. Each row links to its photo.

**Punchline (21.5–25 s):** "Your expense report, already done." Logo, URL, "Android · Web".

**Tone:** `default`: punchy, clean and a bit playful, with soft transitions.

**Visual identity:** the logo's violet (`#5B3BD6` → `#2F1A86`) and orange (`#FF6A3D`) on a deep ink
ground, with the app's own light UI inside the device frames. Type is Space Grotesk for headings,
Manrope for body and Space Mono for amounts and file names, the fonts the app's design specifies.

**Privacy:** the app runs against the Google mock in `docs/demo/`, so no real account is used. All
merchants, NIFs and amounts are made up. The account is `ana.demo@example.com`. The Android
screens come from the web build at a phone viewport, which is the same shared Compose UI.

**Music:** 120 BPM in A minor. A beat is 0.5 s and a bar is 2 s. Every cut and every effect (a
receipt landing, a tap, a row filed) sits on that grid.

## Storyboard (25 s, 1920×1080, 30 fps)

| # | Time | Scene | On screen |
|---|------|-------|-----------|
| 1 | 0.0–3.0 | Hook | Receipts land on 16th notes and pile up. "Expense report due Friday." then "Receipts: somewhere." |
| 2 | 3.0–6.5 | Reveal | On the drop the pile is pulled into the logo. "Receipt2Sheet" / "Scan the QR. It lands in Google Sheets." |
| 3 | 6.5–12.0 | Android | Phone: the scanner finds the QR, then the invoice photo (tap Continue at 8.75), then Review (tap Save at 10.0), then Home with "Saved". Left side: "Scan the QR on any Portuguese invoice." with a 1-2-3 step list in sync. |
| 4 | 12.0–15.5 | Web | A browser slides in with the web app's Home and the phone moves aside. The cursor clicks History at 13.5. "Same app on the web." |
| 5 | 15.5–21.5 | Drive | A Drive folder (left) and the "Despesas 2026" sheet (right, tab 2026-11) fill in step on 8th notes. At 19.0 a wire links the newest row to its photo. "Every receipt filed. Every row linked." / "Photos named by date, shop and number. One tab per month." |
| 6 | 21.5–25.0 | Outro | Logo, "Your expense report, already done.", "For employees and freelancers who keep receipts.", receipt2sheet.pedrovicente.pt, Android · Web. |

**Share caption:** see `share-copy.txt`.

## How it's built

Needs Node, ffmpeg, `uv` and the web build from `docs/demo/` (`node docs/demo/record.mjs --build`).

1. `node docs/brag/driver.mjs` opens the mocked web build at a phone viewport and takes commands
   over HTTP, for example `curl -s localhost:7788 -d '{"tap":[195,667],"wait":1500,"shot":"x"}'`.
   The screens in `assets/` were captured this way. `seed.js`, sent as `{"eval": …}`, adds the
   made-up invoices for the busy Home and History screens.
   `capture.sh en|pt` replays the whole flow and grabs the screens that show the app's title.
2. `uv run --with numpy python docs/brag/music.py` writes `work/music.wav`.
3. `node docs/brag/render.mjs` renders `video.html` frame by frame. Every frame is a pure function
   of time (`render(t)`). It then muxes the frames with the music into `work/brag-raw.mp4`. Pass
   `--stills 3.2,8.1` to get stills only.
4. `finalize.sh <name>` bakes the poster in, muxes the MP4 and makes the GIF. Frame 0 of `brag.mp4` is the poster (`brag.jpg`, t = 24 s). `brag.gif` (English) and `brag-pt.gif` (Portuguese, the one the README shows) are the autoplay versions
   for the README, at 720 px and 10 fps.

## Vertical cut for Reels, TikTok and Shorts

`video-vertical.html` is the same story, timeline and music at 1080×1920. Render it with
`node docs/brag/render.mjs --vertical`. The output is `brag-vertical.mp4`, with `brag-vertical.jpg`
as its poster and frame 0.

- Everything meant to be read stays between y 250 and 1536, and out of the right 140 px below
  y 960, where those apps draw the username, caption and buttons.
- The hook and the outro wrap onto more lines at a bigger size. On the Android scene the step list
  becomes one chip under the headline (1 Scan, 2 Snap, 3 Save, then a green tick).
- On the web scene the browser sits under the caption and the phone overlaps its lower left.
- On the Drive scene the folder sits above the sheet, and the wire runs down the left edge from the
  photo to its row.

## Portuguese versions

`brag-pt.mp4` and `brag-vertical-pt.mp4` use the same timeline and music, with Portuguese copy and
the app's Portuguese screens (`assets-pt/`, captured with the app in its default language). Both
pages take `?lang=pt`, and `render.mjs --pt` renders them. The share copy is in
`share-copy-pt.txt`.

| Scene | Portuguese copy |
|-------|-----------------|
| Hook | "Relatório de despesas até sexta." / "Faturas: algures por aí." |
| Reveal | "Digitalize o QR. Vai direto para o Google Sheets." |
| Android | "Digitalize o QR de qualquer fatura portuguesa." 1 Digitalize o QR, 2 Fotografe a fatura, 3 Guarde, e já está |
| Web | "A mesma app na web." |
| Drive | "Cada fatura arquivada. Cada linha ligada." / "Fotos com data, loja e número. Um separador por mês." |
| Outro | "Relatório de despesas? Já está." / "Para trabalhadores e freelancers que guardam faturas." |

The web app's camera overlay ("Looking for a QR code…") comes from `fatura-bridge.js` and isn't
translated yet, so it shows in English on the Portuguese scanner screens too.
