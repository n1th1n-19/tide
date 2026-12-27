# Helping with Tide

Bug reports, ideas and pull requests are welcome.

- Run `pnpm build && pnpm test` before you send a change.
- **New things to wash up** go at the end of `KINDS` in `src/finds.ts`, with their shape in `src/find.frag.glsl`. Saved beaches refer to them by place, so changing the order changes people's beaches.
- **Links** that people have already sent must keep opening. If you change what `src/pack.ts` writes, raise its version number and still read the old one.
- **Where the water is** gets worked out twice: in TypeScript, to ring things, and in GLSL, to draw it. Both are in `src/shore.ts`. Change them together.
- **Sounds** must be recordings of real things, not synthesised, and in the public domain (CC0). Add the maker to `src/recordings/LICENSE.md` and the About box in `index.html`.
- Everything should work with a finger, a mouse and a keyboard, and stay calm when someone asks their device for less motion.
