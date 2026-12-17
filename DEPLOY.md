# Deploying Tiny Planet Maze to Base44

1. Download your latest `tiny-planet-maze.html` from the preview and move it into `dist/index.html` (replacing or ignoring `PLACE_HTML_HERE.txt`).
2. Open a terminal in this project root folder (the folder containing `base44/` and `dist/`).
3. Authenticate with Base44:
   npx base44 login
4. Link to an existing Base44 app (or create a new one):
   npx base44 link
5. Deploy the static site and apply `visibility: "public"`:
   npx base44 deploy -y --no-build
   (Or to deploy only the site files without touching other resources: `npx base44 site deploy -y --no-build`)
6. Open your live HTTPS URL:
   npx base44 site open
