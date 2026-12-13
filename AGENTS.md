# Building a family archive

Read README.md first. Treat the fictional records in `example/` as public sample data. Never put anyone’s real details, pictures, citations or records there, in client modules, or in `public/`. Do not publish a personalized site or push family files without explicit permission.

1. Use Node 24 and `npm ci`. Start with a private repository. Check for existing work before editing. Run `npm run init:archive` once in a fresh copy. It creates a local `content/` folder and a password in `.env.local`. Never print secrets, put them in chat or commit them.
2. Ask who the tree should start with and work from material the family supplies. Use one file per person in `content/people/`. Change the root ID in `content/site.json` if you rename `home.md`. Write parent links on the child. Never infer parentage from a marriage, shared surname or shared house.
3. Record each supported relationship and keep notes on ambiguous identities privately. Keep approximate dates, conflicting accounts and open questions explicit. Do not invent missing facts, images, citations or dates. Preserve original files separately from web copies.
4. Mark people as `possibly-living` unless their status is known. Do not research living or possibly living people online or write stories for them. Include only details that the family has agreed to share. Review records for information about other people before attaching them.
5. Keep all private data behind server-side checks. The page passes authorized data as props. Media and record routes must check the session independently. Do not use emoji. Use the existing SVG icon library.
6. After edits, run `npm run check`. Test Tree, Branches, Map, the person picker and profiles on desktop and mobile. Confirm signed-out requests cannot load personal data or media. Check staged paths before any commit. Do not disable the gate to simplify a deployment.

For Next.js changes, consult the installed guides in `node_modules/next/dist/docs/` for this version.
