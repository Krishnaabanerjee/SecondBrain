# SecondBrain landing page

An animated static site built from the Figma design for Newform's September 2025 design challenge.

- `site/` is the whole website (plain HTML, CSS and JS; GSAP + ScrollTrigger + Lenis loaded from a CDN). No build step.
- Run it locally: `npx http-server site -p 5173`, then open http://localhost:5173

## Character art
The compressed images in `site/assets/` were made from the original Figma exports (kept locally, not in the repo):

| File | Section |
| --- | --- |
| `robot-pink.webp` | Organize, Write, & Optimize |
| `robot-boy.webp` | Why Choose Us |
| `robot-purple.webp` | Ready to Transform |
| `hand-phone.webp` | Work Smarter, Not Harder |


## Deploy
Any static host works. The publish directory is `site`.
- **Vercel:** `cd site` then `npx vercel --prod`
- **Netlify:** drag the `site` folder onto https://app.netlify.com/drop
- **GitHub Pages:** automatic: `.github/workflows/pages.yml` publishes the `site` folder on every push to `main` (set Settings > Pages > Source to "GitHub Actions" once)
