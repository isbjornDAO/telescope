//! The `telescope` program.
//!
//!   telescope serve [port]     serve the site and its API (default port 8080)
//!   telescope search <words>   search the issue from the terminal
//!   telescope export <file>    write every story as JSON (the page's backup data)

use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::time::Instant;

use telescope::engine::{query_json, search};

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    match args.first().map(String::as_str) {
        Some("search") => cli_search(&args[1..].join(" ")),
        Some("export") => {
            let path = args.get(1).map(String::as_str).unwrap_or("web/stories.json");
            std::fs::write(path, query_json("", "All", "json")).expect("write failed");
            println!("Wrote {path}");
        }
        Some("serve") | None => {
            let port = args.get(1).and_then(|p| p.parse().ok()).unwrap_or(8080u16);
            serve(port);
        }
        Some(other) => {
            eprintln!("Unknown command: {other}\nUse: telescope serve [port] | search <words> | export <file>");
            std::process::exit(2);
        }
    }
}

fn cli_search(q: &str) {
    let t = Instant::now();
    let hits = search(q, "All");
    let ms = t.elapsed().as_secs_f64() * 1000.0;
    println!("{} results for \"{q}\" in {ms:.2} ms\n", hits.len());
    for (s, score) in hits.iter().filter(|(s, _)| !s.home) {
        println!("{:>12}  {:<22} {}", s.num, s.by, s.head);
        println!("{:>12}  {:<22} {} · {} · score {score}\n", "", s.cat, s.place, s.when);
    }
}

fn web_root() -> PathBuf {
    let here = Path::new(env!("CARGO_MANIFEST_DIR")).join("web");
    if here.exists() { here } else { PathBuf::from("web") }
}

fn serve(port: u16) {
    let root = web_root();
    let listener = TcpListener::bind(("127.0.0.1", port)).expect("port in use");
    println!("Telescope is running at http://localhost:{port}");
    println!("API: http://localhost:{port}/api/stories?q=solar&cat=Energy");
    for stream in listener.incoming().flatten() {
        let root = root.clone();
        std::thread::spawn(move || {
            if let Err(e) = handle(stream, &root) {
                eprintln!("request failed: {e}");
            }
        });
    }
}

fn decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        match b[i] {
            b'+' => out.push(b' '),
            b'%' if i + 2 < b.len() => {
                match std::str::from_utf8(&b[i + 1..i + 3]).ok().and_then(|h| u8::from_str_radix(h, 16).ok()).ok_or(()) {
                    Ok(v) => { out.push(v); i += 2; }
                    Err(_) => out.push(b'%'),
                }
            }
            c => out.push(c),
        }
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn param(query: &str, key: &str) -> String {
    query
        .split('&')
        .filter_map(|kv| kv.split_once('='))
        .find(|(k, _)| *k == key)
        .map(|(_, v)| decode(v))
        .unwrap_or_default()
}

fn send(s: &mut TcpStream, status: &str, kind: &str, body: &[u8]) -> std::io::Result<()> {
    write!(
        s,
        "HTTP/1.1 {status}\r\nContent-Type: {kind}\r\nContent-Length: {}\r\nAccess-Control-Allow-Origin: *\r\nConnection: close\r\n\r\n",
        body.len()
    )?;
    s.write_all(body)
}

fn handle(mut stream: TcpStream, root: &Path) -> std::io::Result<()> {
    let mut line = String::new();
    BufReader::new(stream.try_clone()?).take(8192).read_line(&mut line)?;
    let mut parts = line.split_whitespace();
    let (method, target) = (parts.next().unwrap_or(""), parts.next().unwrap_or("/"));
    if method != "GET" {
        return send(&mut stream, "405 Method Not Allowed", "text/plain", b"GET only");
    }
    let (path, query) = target.split_once('?').unwrap_or((target, ""));
    match path {
        "/api/stories" => {
            let body = query_json(&param(query, "q"), &param(query, "cat"), "rust-server");
            send(&mut stream, "200 OK", "application/json; charset=utf-8", body.as_bytes())
        }
        "/api/health" => send(&mut stream, "200 OK", "application/json", b"{\"ok\":true}"),
        _ => {
            let rel = if path == "/" { "index.html" } else { path.trim_start_matches('/') };
            if rel.split('/').any(|p| p == ".." || p.is_empty()) {
                return send(&mut stream, "400 Bad Request", "text/plain", b"bad path");
            }
            match std::fs::read(root.join(rel)) {
                Ok(bytes) => send(&mut stream, "200 OK", kind(rel), &bytes),
                Err(_) => send(&mut stream, "404 Not Found", "text/plain", b"not found"),
            }
        }
    }
}

fn kind(p: &str) -> &'static str {
    match p.rsplit('.').next().unwrap_or("") {
        "html" => "text/html; charset=utf-8",
        "js" => "text/javascript",
        "css" => "text/css",
        "json" => "application/json",
        "png" => "image/png",
        "svg" => "image/svg+xml",
        "wasm" => "application/wasm",
        _ => "application/octet-stream",
    }
}
