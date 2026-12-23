# Capsule Arcade

The cabinet brings back the original [lookout](../assets/arcade-lookout.webp), cream buttons, navy bezel and turquoise rim. The [wordmark](../assets/capsule.svg) uses custom vector letters. The star ranking, tilt of the labels and red and teal action buttons carry through the game screens. The shelf requests its illustrations only when opened.

[Sky Breakers](../assets/duel.webp), [Ki Rush 64](../assets/rush.webp) and [Burst Rally](../assets/burst.webp) feature two original rivals. Sora wears red wrist wraps and a white gi. Onyx has violet skin and short gold horns. Their gameplay poses, effects and motion are drawn with Canvas 2D. The combat arena uses a [painted stage](../assets/sky-ring.webp) with a built-in fallback while it loads.

## Illustration production

Image Gen created the original lookout and the two new illustrations. Sharp resized the lookout to 780 × 390 and the arena to 480 × 360, both WebP quality 80. The new three-panel sheet is 1024 × 1536. Each 1016 × 508 inset panel was resized to 448 × 224 at WebP quality 81. The browser only loads these display copies.

### Lookout prompt from the original arcade

> Final wide illustration for a small Dragon Ball inspired browser arcade, no text or UI. Joyful cel-shaded landscape: ivory-and-gold floating martial-arts lookout, turquoise domed pavilion, emerald cliffs, cream clouds, distant blue mountain islands, brilliant cyan sky, warm orange edges. Small golden orange star-bearing orbs and curved blue ki streaks. Roughly 2:1 panorama, readable silhouettes, crisp navy outlines, simple confident shapes, restrained texture. Generous sky and depth. No characters, faces, logos, text, mockup, frames, buttons or watermark. Opaque.

### Cover sheet prompt

> Create an original VERTICAL 2:3 illustration sheet of THREE individual, wide, equal-height horizontal full bleed video game key art illustrations stacked edge-to-edge with perfectly straight cuts exactly at 33.33% and 66.67%. No borders or margins, no white gutters. Each of the three widescreen panels MUST be completely different. NO text, no UI, no numbers, no logos or typography. 1990s high-budget Japanese shonen martial arts anime cel art for a retro games console with electric color, manga speed strokes, oversized expressive eyes, fine navy ink lines, bold chunky graphic silhouettes, big perspective foreshortening, bright highlights, deeply saturated contrasting shadows and bursting energy. Clearly legible at small size. SAME original lead design in each illustration: adult athletic male hero, warm tan skin, wild flame RED spiked hair swept backwards, jet dark eyebrows, white sleeveless gi, blue sash, blue pants, red forearm wraps.
> TOP THIRD is a furious anime fighting game FIST CLASH against a blazing orange sky. Giant close-up face-off in profile, hero on left gritting teeth, his opponent on right is tall violet-skinned bald alien with two short gold horns in black plated armour with magenta aura. Their fists crash together in center in bright golden impact sparks. Make both faces big and dramatic.
> MIDDLE THIRD is a joyful racing game. On a clear CYAN SKY over soft clouds and green rocky spires, hero flying very fast headfirst diagonally towards us to the left, fist extended, happy fierce grin, blue energy lines streaming behind. He shoots through a glowing golden ring, orange star-bearing orbs in the air. Vivid cyan and yellow!
> BOTTOM THIRD is a supernatural racket sports game. Moonlit dark INDIGO backgrounds, rich violet arena. An enormous crackling white hot PINK energy ball with orbiting lightning is being struck by hero, hero thrusts both hands toward the ball in a powerful palm strike towards the left, face right looking left. Colorful chunky shattering crystal bricks blast apart flying forward. Big impact starbursts. Three separate distinct illustrations. No text.

### Arena prompt

> Create a full bleed LANDSCAPE 4:3 original 1990s Japanese cel-shaded martial-arts anime arcade fighting game STAGE BACKGROUND only. NO fighters, NO people, no text or markings, no UI. Side-scrolling 2D fighting platform, level camera straight-on. Big rich turquoise sky, painterly stylised white fluffy cumulus clouds, layered distant teal mountains above a sea of clouds with emerald green tall karst pillars on each side, a few little waterfalls, distant suspended white and gold floating shrine island with a round turquoise dome at the upper left. Sunlight on stone. Low contrast pastel blue open air with bright sky behind the play area at center, very clear negative space. The ground your fighters will stand on fills the entire BOTTOM QUARTER of the image edge to edge, a seamless perfectly straight uninterrupted wide plane of large ivory and golden square martial arts arena floor tiles with perspective grout lines going from bottom towards horizon in the center. The back edge of this floor is a horizontal line at 76% height. No obstacles or railings in front. Friendly and nostalgic, saturated vivid sunny day with warm highlights and striking thin crisp clear dark ink outlines, beautiful adventure, spark of wonder. Compact, readable shapes, vibrant high craft console anime fighting game stage art.

## Sound effects

Sound created two short effects. FFmpeg downmixed the original recordings to mono at 24 kHz and encoded them with LAME at quality 2. The two files load when the player enables sound. The cabinet retains the site's short Web Audio cues for selection, movement and scoring.

### [Strike](../assets/punch.mp3)

> One single impactful anime martial arts knockout punch hit video game sound effect. Instant hard crunchy thwack right at start with layered deep bass kick and a bright snap. Fast short decay to silence. Clean punchy dry close studio recording, no voice, no speech, no music.

### [Beam](../assets/beam.mp3)

> Original anime arcade game special attack sound effect, one gigantic electric energy beam fired. Instant powerful white-hot bright electric tearing zap, swooshing burst into a textured sizzling laser roar, falling into a deep crackling impact with short tail. Audible on phone speakers. Clean isolated stereo video game effect, no voice or music.
