# Conference Deadlines

A small, dependency-free static site in the spirit of [ccfddl.com](https://ccfddl.com/)
that shows live countdowns to the submission deadlines of the conferences you track.

- Live countdowns, sorted by the next upcoming deadline (abstract or paper)
- Multiple cycles per conference (S&P, USENIX Security, CCS, …)
- All times converted to the visitor's local timezone (original AoE/UTC time shown too)
- Topic filters (created automatically from the names you use), search (press `/`), starred conferences
- "Estimated" editions for venues whose call for papers isn't out yet (greyed, can be hidden)
- Calendar export (`.ics`) with reminders 7 days and 1 day before each deadline
- Automatic light/dark mode
- No build step, no framework: plain HTML/CSS/JS + one YAML file

## Put it on GitHub Pages

1. Create a new repository on GitHub (e.g. `deadlines`), public.
2. Upload the **contents** of this folder (so `index.html` sits at the top level of the repo).
   With the web UI: *Add file → Upload files*, drag everything in, commit.
   Make sure the `.github` folder and `.nojekyll` file come along (they're hidden on some systems;
   with git: `git add -A`).
3. In the repo: **Settings → Pages → Build and deployment → Source: Deploy from a branch**,
   Branch: `main`, folder `/ (root)`, Save.
4. After ~1 minute the site is live at `https://<your-username>.github.io/<repo-name>/`.

## Update deadlines (the only thing you'll do regularly)

Everything lives in **`data/conferences.yml`**. On GitHub, open that file, click the ✏️ pencil
icon, edit, and **Commit changes**. The site updates by itself about a minute later.

**New year's deadlines are out** — find the conference, copy its last edition block,
change the year and dates:

```yaml
      - year: 2028
        link: https://www.isfpga.org/
        date: February 27 - March 1, 2028
        place: Seaside, California, USA
        timezone: AoE
        timeline:
          - abstract_deadline: '2027-09-30 23:59:59'
            deadline: '2027-10-07 23:59:59'
```

If you had an `estimated: true` block for that year, either delete it or just remove the
`estimated: true` line and fix the dates.

**Deadline extended** — change the date and add a comment:

```yaml
          - deadline: '2027-02-05 23:59:59'
            comment: Extended
```

**Several cycles** — add one timeline entry per cycle (see USENIX Security or IEEE S&P in the file).

**Add a new conference** — append a block at the end of the `conferences:` list:

```yaml
  - title: FCCM
    description: IEEE Symposium on Field-Programmable Custom Computing Machines
    topics: [FPGA & Reconfigurable]
    confs:
      - year: 2027
        link: https://www.fccm.org/
        date: May 2027
        place: TBA
        timezone: AoE
        timeline:
          - abstract_deadline: '2027-01-08 23:59:59'
            deadline: '2027-01-15 23:59:59'
```

**New topic** — just type a new name in a conference's `topics:` list, e.g.
`topics: [Computer Architecture]`. A filter chip for it appears automatically with its own colour.
A conference can belong to several topics: `topics: [Security & Privacy, FPGA & Reconfigurable]`.
To choose the colour yourself, add a line under `topic_colors:` at the top of the file:

```yaml
topic_colors:
  Computer Architecture: "#1d4ed8"
```

### Rules of thumb

- Indentation matters in YAML: use spaces (never tabs) and keep blocks aligned like their neighbours.
- Put dates in quotes: `'2027-01-29 23:59:59'`. A date alone (`'2027-01-29'`) means 23:59:59.
- `timezone` accepts `AoE`, `UTC`, `UTC+8`, `UTC-7`, `UTC+5:30`. Default is AoE.
- Old editions can stay; they show up under "Past deadlines". Delete them whenever you like.

### Safety net

Every commit that touches the data file is checked by a GitHub Action
(**Actions** tab → *Check deadlines file*). A red ✗ means a typo; the log says which
conference and which field. The page itself also shows a yellow warning box listing problems,
so a mistake never silently hides a deadline.

## Preview locally

Browsers won't load the data file from a page opened by double-click, so start a tiny server:

```bash
python3 -m http.server        # then open http://localhost:8000
node scripts/validate.cjs     # optional: check the YAML
```

## Files

```
index.html               page skeleton
data/conferences.yml     ← your deadlines (edit this)
assets/app.js            rendering, countdowns, topic filters, .ics export
assets/style.css         look & feel (colours at the top)
assets/validate.js       data checker shared by the page and the Action
assets/vendor/           js-yaml 4.1.0 (MIT), bundled so there are no external requests
scripts/validate.cjs     command-line checker
.github/workflows/       runs the checker on every push
.nojekyll                tells GitHub Pages to serve files as-is
```

Deadlines in the initial file were collected in December 2026; entries marked
`estimated: true` are guesses from previous years. Always confirm on the official call for papers.
