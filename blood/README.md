# Blood

Small pieces of the site written in [Blood](https://github.com/anomalyco/blood), built to WebAssembly.

Blood is early pre-alpha. So a piece here only does sums in the browser: no
network, no files, no accounts, no private posts. If it fails to load, the page
still works without it.

- `land/`: where the sun stands over a place right now, and the light and
  shadows it leaves on the land. Used by `src/lib/land-light.ts`.

## Change one

The built file is in the repository, so the site builds without Blood.

1. Install Blood 0.0.28, `clang` and `wasm-ld`. Blood changes every few days: a
   newer version may refuse this code.
2. Edit `land/land.blood`, then run `blood/build.sh`. It checks, tests and builds.
3. Run `npm test`. `land-light.test.ts` reads the built file.
