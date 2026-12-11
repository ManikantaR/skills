# Screenshot job rules (read fully before starting)

Goal: real screenshots of the app running on THIS Mac with MADE-UP data only, for a private explainer page.

Output:
- Save images as JPEG (quality ~80) or WebP, max 1440px wide, each < 300 KB, into the given shots folder.
  Take desktop screenshots at 1280x800 viewport (device scale 1); for 2-3 key screens ALSO a phone shot at 390x844 named *-phone.jpg.
- Write `manifest.json` in the same folder: a JSON array of
  {"file": "name.jpg", "screen_id": "<id from the atlas JSON screens[] or null>", "title": "...", "caption": "one plain-English sentence", "kind": "desktop"|"phone"}
  Map to the existing screen ids in <WORKDIR>/<app>.json where possible. Aim for 8-14 images.

HARD RULES
- Never connect to the NAS (`ssh nas`, any *.home.* host, any 10.x / 192.168.x address) or to production. Localhost only.
- Never read .env files containing real secrets, real databases, real uploads, or real documents. Demo/test credentials that are written in the repo's own docs/seed/example files are fine to use on localhost.
- Every visible value must be fictional. Before saving, LOOK at each screenshot (Read the image file) and reject any that shows a real person name, real email, real institution/account tied to the owner, real amounts, home hostnames/IPs, or a real student's work.
- Do not commit, push, open PRs, comment, or change any GitHub state. Do not modify tracked files in the repo; if you need throwaway code (e.g. a Playwright script or a fixture loader), put it under <WORKDIR>/tmp (outside the repo).
- No installing global software or downloading binaries. Using packages already in the repo's node_modules (e.g. @playwright/test / playwright and its installed browsers) is fine. If a needed browser isn't installed, report it instead of downloading.
- Clean up: stop every server/container you started and remove demo volumes when done. Leave no background processes.
- Reply with a short summary: images made, anything you could not capture and why.
