# Telescope Magazine

Telescope Magazine by Isbjorn: a news engine for climate solutions. Rust core, web front end.

- `src/data.rs`: the issue's stories. Every number has a source link and date.
- `src/engine.rs`: search ranking, section filter, map projection, JSON.
- `src/lib.rs`: the engine compiled to WebAssembly for the browser.
- `src/main.rs`: the `telescope` program.
- `web/`: the site (index.html, telescope.wasm, stories.json, art).

## Run it

```
cargo run --release -- serve          # http://localhost:8080
cargo run --release -- search solar   # search from the terminal
cargo test                            # engine tests
```

API: `GET /api/stories?q=<words>&cat=<All|Energy|Oceans|Forests|Air|Wildlife>`

## Rebuild the browser engine

```
rustup target add wasm32-unknown-unknown
cargo build --release --lib --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/telescope.wasm web/
cargo run --release -- export web/stories.json
```

No outside crates: everything is the Rust standard library.
