<picture>
  <source media="(min-width: 640px) and (prefers-color-scheme: dark)" srcset=".github/readme/banner-dark.svg">
  <source media="(min-width: 640px) and (prefers-color-scheme: light)" srcset=".github/readme/banner-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/banner-dark-phone.svg">
  <source media="(prefers-color-scheme: light)" srcset=".github/readme/banner-light-phone.svg">
  <img alt="Holo: Turn the hologram. It looks like 3D, but it is a flat canvas and school mathematics. No library." src=".github/readme/banner-light.svg" width="100%">
</picture>

<img alt="845 lines" src=".github/readme/pill-845-lines.svg" height="26"> <img alt="No library" src=".github/readme/pill-no-library.svg" height="26"> <img alt="No WebGL" src=".github/readme/pill-no-webgl.svg" height="26"> <img alt="No build step" src=".github/readme/pill-no-build-step.svg" height="26">

<img alt="The hologram turns: thin white rings with glowing arcs, height lines in the middle and small orange tracking labels" src=".github/readme/holo.webp" width="100%">

## Start

```bash
git clone https://github.com/AnubhavChaturvedi-GitHub/holo-clone.git
open holo-clone/index.html
```

Drag to turn it, scroll to come closer, press the space bar to hide and show it.

## The trick, in two lines

A 3D point becomes a dot on a flat screen when you divide by its distance:

```js
screenX = x / z
screenY = y / z
```

Far things are divided by a big number, so they get small. That is all the 3D there is in here. The rest is turning points and drawing lines.

## How it works

<picture>
  <source media="(min-width: 640px) and (prefers-color-scheme: dark)" srcset=".github/readme/how-dark.svg">
  <source media="(min-width: 640px) and (prefers-color-scheme: light)" srcset=".github/readme/how-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/how-dark-phone.svg">
  <source media="(prefers-color-scheme: light)" srcset=".github/readme/how-light-phone.svg">
  <img alt="How it works: 1. One number: 368 decides where every ring, dot and label goes. 2. A camera: Turn each point, then divide by its distance. 3. Draw: 11 rings, and height lines like on a hiking map. 4. Light: Glow and film grain go on top, in every frame." src=".github/readme/how-light.svg" width="100%">
</picture>

The height lines are the part worth reading: `drawTopo` walks over a grid of 44 by 44 squares and asks for each one where a line of equal height must cross it. The method is called marching squares.

## Good to know

- **The look is not original.** This is a study that rebuilds a demo called Forge. The code is written new.
- The labels and codes are decoration. Nothing is measured.
- **On a slow computer it flickers.** Below about 45 pictures a second, every second one is wiped. The cause is line 701 of `app.js`: when the reveal is finished, it takes one step back and forth again.
- There is no licence file yet. If you want to use the code, please ask in an issue.

---

<sub>The disc on top is a row of still drawings and one line of CSS. <a href="https://github.com/AnubhavChaturvedi-GitHub">See how it moves</a>. Made by Anubhav Chaturvedi in Bengaluru, India · <a href="https://www.youtube.com/@NetHyTech">YouTube</a> · <a href="https://www.linkedin.com/in/anubhav-chaturvedi-/">LinkedIn</a></sub>
