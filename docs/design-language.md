# Portfolio design language

A visitor can choose an experiment, run it, inspect its source, and return to the same project. The homepage lists the work in ordinary HTML. Each app carries a Portfolio link back to its entry and a Source link to its repository.

## The first minute

The opening scene is a St. John’s night print. A dark plum sky frames the hand-lettered treatment, warm row houses and Signal Hill. Move the dial one step left to change the prediction. The dial replays 41 scores from the original university CNN without a model download. The selected smile carries through to the full experiment as a local URL fragment.

The three homepage instruments share a thick housing, a dark screen and one immediate gesture. Frame the seal in apricot, the Cape Spear almanac in cherry red and Pixel Press in mint. Use italic Georgia for the wordmarks, labels stamped in monospace and a lime key for the primary action.

The last drawing becomes the stub on an after-hours ticket. Interactive Studio continues the plum sky, coral shadow and warm lettering around the source editor. Decode reveals one row per tap. The ticket straightens as you board. When motion is enabled, the stub lands beside the same heading in five short steps. Keep the navigation a normal link so it also works without motion, scripts or saved state.

A stroke starts with the opposite value of the first cell. Following the pointer sets every crossed cell to that value. Clear, a preset, or one stroke each take one Undo. Arrow keys move through the grid and Space flips the current cell. Without scripts the drawing becomes a static print and the editing controls stay hidden.

## Foundations

The shared stylesheet defines paper, ink, muted text, rules, links, a cobalt EB mark, and three type families. Serif titles name a person or project. System sans carries prose and controls. Monospace is for categories, code, and measurements. The index follows system appearance. Below the harbour, day uses warm paper, dark teal ink and warm shadows. Night uses deep blue, pink and turquoise. The neural network lab echoes the same sunset and keeps input, learned features and scores aligned on a wide screen. On narrow screens, scores and controls follow the input immediately. Each app chooses a light or dark surface to suit its instrument. A diagnostic colour keeps its meaning inside that tool.

Use a single hairline between sections and group related controls through proximity. Reserve the strongest colour for an action or focus indicator. A project description should tell visitors what they can change and what they can observe. Lead with one small experiment that responds immediately. In Pixel press each click changes one bit, its pixel and the byte readout. Keep the static print and links useful if the script fails. Reserve motion for feedback and respect reduced motion.

Individual project demos can use small pixel illustrations as identifiers. The warm computer, lavender cube and other prints in [assets/stamps](../assets/stamps) act as landmarks. Use the same file as `stamp.png` beside the project name, with empty alt text and the `eb-stamp` class. Keep the cobalt EB mark for the route home.

## Reuse

The canonical file is [portfolio-system.css](../assets/portfolio-system.css). The seven public apps ship a local copy with their release so a cached page or offline demo can render independently. Copy the stylesheet into the app’s published directory and load it after the app stylesheet. Set `data-eb-mode` on the document to `light`, `dark`, or `auto`. Apply `eb-page` to the body and `eb-title` to the display heading.

Use the masthead in [the portfolio](../index.html) as the base. On an app, group the Portfolio link and current project name in `eb-identity`, then place local navigation and Source in a labelled nav. Link Portfolio to the project’s stable fragment on the homepage. Use “EB Portfolio” at the start of the accessible name to match the visible mark and label. Include visible control text before extra context for speech navigation. Keep links keyboard reachable, let navigation wrap, and preserve a 44px target height.

The interactive studio keeps its terminal typography, controls, and saved themes inside the exhibit. Its masthead links back to the index.

## Sketches in the terminal

Start with the project’s own material. In the framebuffer scan, the eight bytes from Pixel Press become pixels inside the terminal. In the queue, each job has a number the viewer can follow from its arrival to its departure. Use the same accent for a selected token, job or path and label it directly.

Use the filename for history, **Sketches** for replay and the code surface for discovery. Keep one variable per movement axis. Let the letters form the graphic, then draw settled text as whole words. The surface returns to code with Escape. On reduced motion, show a useful result with the same links and instructions.
