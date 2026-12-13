# Family Archive

Explore a family through a portrait tree, expandable branches and a globe. Choose anyone as your starting point and open their profile to see stories, relatives, places and historical records.

**The demo is fictional.** All 21 people in [the example](example/people) are invented. Make a private copy before adding your own family.

![The fictional Wren family in Branches, with four columns of names and dates](docs/branches.png)

## Give this to your coding agent

> Create a private copy of this template for my family. Read README.md and AGENTS.md. Run the demo, then set up my private archive. Ask me who to start with and which sources I can provide. Use only those materials. Keep uncertain relationships explicit, leave living people’s stories blank and keep private files out of Git. Show me both tree views locally and run the checks. Ask before publishing anything.

## Try it yourself

Choose **Use this template** on GitHub, create a **private** repository and clone your new copy. With Node.js 24 installed, run the following in its folder.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). No account or database is needed for the example.

- **Tree** shows parents, siblings, partners and children. Select a portrait to open a profile. The number on a portrait leads to more relatives.
- **[Branches](http://localhost:3000/?view=branches)** follows direct links from left to right. Switch between ancestors and descendants. Expand or fold individual lines with the small buttons beside each name.
- **Map** groups recorded events by place. Select a place or search for a person to see their timeline.
- The person picker in the upper right changes the starting point. Drag to pan, pinch to zoom, or use the plus and minus keys. Press 0 to fit.

## Start a private archive

Stop the server and run these commands once in your new copy.

```sh
npm run init:archive
npm run dev
```

The setup command creates an ignored `content/` folder and a local `.env.local` file with a random password and signing secret. It refuses to overwrite either. Open the file locally and use the value of `FAMILY_ARCHIVE_PASSWORD` to sign in. Keep `FAMILY_ARCHIVE_SESSION_SECRET` private. Changing either value invalidates prior sessions.

1. Edit `content/people/home.md`. The filename without `.md` is a stable ID. If you rename it, update `root` in `content/site.json`. Change the page title there too.
2. Add a Markdown file for each relative. Use lowercase letters, numbers and hyphens in the ID. Put parents’ IDs on the child's record. A spouse or partner needs to be listed on only one side.
3. Add map coordinates as `[latitude, longitude]` in `content/places.json`. Use the same place spelling in the person’s file. Leave uncertain places unmapped.
4. Run `npm run check` to lint, check types, validate records, run tests and build. Restart the server after changing files or credentials.

The files in `example/` are always public. Keep them fictional. When both credentials are absent, only the example can load. Setting either credential switches to private mode. Both are required to sign in, and the secret must be at least 32 characters.

### An example person

See [Flora Wren](example/people/flora-wren.md) for a fuller example. A minimal record for someone who may be living needs only a name and status.

```yaml
---
name: Robin Lake
status: possibly-living
parents: []
---
```

Use `living`, `possibly-living` or `deceased`. Only add biography text after the second delimiter for deceased people. Keep uncertain dates as written, such as `about 1880` or `before 1930`. Use `dateNote` and `parentNote` to preserve qualifications. Each referenced ID must have its own file.

### Photographs and documents

Save originals locally as `portraits/<id>.jpg` or `images/<id>/<filename>.jpg`. Run `npm run images` to create WebP copies in `content/media/`. The app uses initials when no portrait exists. Set `portraitFit: contain` to keep an entire photograph in frame.

For a deceased person's curated records, put a scan in `content/records/<id>/`. Supported file types are JPG, PNG, WebP and PDF. Include only files you have permission to share. The following fields illustrate a photo and a source for the fictional example. Add the files before referencing them.

```yaml
images:
  - file: garden.jpg
    title: The pear tree
    year: 1963
    place: Bath, England
sources:
  - title: Garden notebook
    detail: A dated sketch identifies the tree.
    documents:
      - file: flora-wren/sketch.jpg
        label: Notebook page
```

### Hosting and backups

The public demo can be deployed directly from this template as a Next.js app. To host a personal archive, keep the project private, set both server variables in each hosting environment and supply the ignored `content/` folder to the build and server through a private upload. A Git-only deployment does not include ignored files. Test the login and a direct media link in a signed-out browser before sharing access.

Everyone with the password can see the records and web copies. Review them for sensitive details. Never store private material in `public/`, Git, browser code, screenshots for documentation, or public issue reports. Back up `content/`, `portraits/` and `images/` privately, including original documents.
