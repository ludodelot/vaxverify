# Gemini prompts · 3 new clips for the Vax Verify film

All three are **plates**: the camera is locked off and the screen is plain white, so the real Vax Verify UI can be placed on the screen afterwards. That makes "a real kiosk with the real UI" possible without faking the interface.

For each one: 16:9, highest resolution, 8 seconds. Attach the reference image named in the prompt (in `pitch/video/gemini-refs/`) so the light, wardrobe and interior match the clips we already use.

Save the results to `~/Downloads/` with any name and tell Claude. It finds them by date.

---

## 1 · Kiosk plate (Anna checks in) · reference: `ref-pharmacy-kiosk.jpg`

> Locked-off tripod shot, absolutely no camera movement, no zoom. The same bright modern Zürich pharmacy as the reference image: warm light wood, sage-green walls, soft winter daylight. In the centre of the frame stands one slim freestanding self-service kiosk in dark green with a large portrait touchscreen. The kiosk faces the camera straight on; the screen is flat to the camera, sharp, and fills about 40% of the frame height. The screen is evenly lit, pure white, completely blank: no text, no icons, no graphics. A 69-year-old woman with short grey hair, wearing a camel wool coat and a mustard scarf, stands to the right of the kiosk in three-quarter back view, so her face is not visible. She looks at the screen and slowly lifts her right hand toward the lower right corner of the kiosk, but her hand and body never cover any part of the screen. The background shelves are softly out of focus. Photoreal, natural colours, 16:9, 8 seconds, no readable text, no logos.

## 2 · Counter laptop plate (one laptop) · reference: `ref-anna.jpg`

> Locked-off tripod shot, no camera movement. A pharmacy counter in the same warm Zürich pharmacy as the reference image. In the foreground, a thin silver laptop stands open on the light wooden counter; its screen faces the camera at a slight angle (about 15 degrees), is in sharp focus, and shows an evenly lit, pure white, completely blank display. Next to the laptop lies a small navy-blue vaccination booklet, open. Behind the counter, a pharmacist in a white coat stands slightly out of focus, looking at the laptop; across the counter, out of focus at the frame edge, the older woman from the reference in her camel coat and mustard scarf. Nothing ever passes in front of the laptop screen. Soft daylight, shallow depth of field except on the laptop. Photoreal, 16:9, 8 seconds, no readable text, no logos.

## 3 · Dosi for both sides · reference: `ref-dosi.jpg`

> The same small 3D character as the reference image: a mint-green capsule-shaped mascot wearing a white pharmacist coat with a small green cross on the pocket, standing on a seamless pure white background. Static camera. The character is small in the centre of the frame, with wide empty white space on both the left and the right. It turns its head toward the camera, smiles, then opens one arm toward the left side of the frame, pauses, and opens the other arm toward the right side, as if introducing two people standing on either side. Soft studio light, gentle contact shadow on the floor, no other objects. 16:9, 8 seconds, no text.

---

### Where they go

| Clip | Time | Use |
|---|---|---|
| 1 Kiosk plate | 0:46–0:58 | Real kiosk UI (German, flu, 1957, ticket) is placed on the kiosk screen; the camera pushes in until the screen fills the frame, then the re-staged UI takes over |
| 2 Laptop plate | 1:05 and 2:27 | The review screen sits on the laptop (one photo, read on this laptop); later "One laptop. Local models. No database." |
| 3 Dosi | 2:14 | Dosi opens its arms: the patient view lands on the left, the pharmacist's sourced answer on the right ("Dosi. For Anna. For the pharmacist.") |

If a clip comes back with text on the screen, a moving camera, or something crossing the screen, it can't be used for screen replacement. Regenerate only if credits allow; otherwise the film falls back to the current re-staged UI.
