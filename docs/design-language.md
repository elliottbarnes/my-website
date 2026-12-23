# Portfolio design language

A visitor can choose an experiment, run it, inspect its source, and return to the same project. The homepage lists the work in ordinary HTML. Each app carries a Portfolio link back to its entry and a Source link to its repository.

## The first minute

The opening scene is a St. John’s night print. A dark plum sky frames the hand-lettered treatment, warm row houses and Signal Hill. Move the dial one step left to change the prediction. The dial replays 41 scores from the original university CNN without a model download. The selected smile carries through to the full experiment as a local URL fragment. The first large print pairs a signal graph with a sunset over the harbour. The two smaller prints introduce Daymark and Context Press. The seven studio projects retain their stamps. Pixel press gives the same visitor a smaller experiment right on the page. A stroke starts with the opposite value of the first cell. Following the pointer sets every crossed cell to that value. Clear, a preset, or one stroke each take one Undo. Arrow keys move through the grid and Space flips the current cell. Without scripts the drawing becomes a static print and the editing controls stay hidden.

## Foundations

The shared stylesheet defines paper, ink, muted text, rules, links, a cobalt EB mark, and three type families. Serif titles name a person or project. System sans carries prose and controls. Monospace is for categories, code, and measurements. The index follows system appearance. Below the harbour, day uses warm paper, dark teal ink and a vermilion case. Night uses deep blue, pink and turquoise. The neural network lab echoes the same sunset and keeps input, learned features and scores aligned on a wide screen. On narrow screens, scores and controls follow the input immediately. Each app chooses a light or dark surface to suit its instrument. A diagnostic colour keeps its meaning inside that tool.

Use a single hairline between sections and group related controls through proximity. Reserve the strongest colour for an action or focus indicator. A project description should tell visitors what they can change and what they can observe. Lead with one small experiment that responds immediately. In Pixel press each click changes one bit, its pixel and the byte readout. Keep the static print and links useful if the script fails. Reserve motion for feedback and respect reduced motion.

Each project carries its own 12-pixel illustration from the index into the app. The warm computer, lavender cube and other prints in [assets/stamps](../assets/stamps) act as landmarks. Use the same file as `stamp.png` beside the project name, with empty alt text and the `eb-stamp` class. Keep the cobalt EB mark for the route home.

## Reuse

The canonical file is [portfolio-system.css](../assets/portfolio-system.css). The seven public apps ship a local copy with their release so a cached page or offline demo can render independently. Copy the stylesheet into the app’s published directory and load it after the app stylesheet. Set `data-eb-mode` on the document to `light`, `dark`, or `auto`. Apply `eb-page` to the body and `eb-title` to the display heading.

Use the masthead in [the portfolio](../index.html) as the base. On an app, group the Portfolio link and current project name in `eb-identity`, then place local navigation and Source in a labelled nav. Link Portfolio to the project’s stable fragment on the homepage. Use “EB Portfolio” at the start of the accessible name to match the visible mark and label. Include visible control text before extra context for speech navigation. Keep links keyboard reachable, let navigation wrap, and preserve a 44px target height.

The interactive studio keeps its terminal typography, controls, and saved themes inside the exhibit. Its masthead links back to the index.
