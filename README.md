# Age of Ninja

An original 3D ninja survival arena built with HTML, CSS and WebGL.

## Play
Open `dist/index.html` through a local HTTP server (for example, `python3 -m http.server 8000 --directory dist`).

Controls: W/S or up/down arrows to move, A/D or left/right arrows to turn (locked third-person camera), Space or left click for katana combat, Q for shuriken, R for smoke bombs, Shift to dash, and right click or E for Lightning Dash Jutsu. Mobile controls are included.

## Deploy
This is a static site. Connect the repository to Netlify with the main branch and publish directory `dist`. No build command or dependencies are required. Netlify reads `netlify.toml` automatically. Commit changes to the game files to trigger future deployments.
