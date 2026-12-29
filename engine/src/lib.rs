//! Telescope's engine: the stories, search ranking and map projection.
//! The same code runs in the browser (compiled to WebAssembly) and in the
//! `telescope` program, which serves the site and its JSON API.

pub mod data;
pub mod engine;

/// One project story in an issue.
pub struct Story {
    pub id: &'static str,
    pub art: &'static str,
    pub cat: &'static str,
    pub head: &'static str,
    pub dek: &'static str,
    /// The story itself: short paragraphs, every fact from the source.
    pub body: &'static [&'static str],
    pub num: &'static str,
    pub unit: &'static str,
    pub place: &'static str,
    /// (longitude, latitude); None when the project works worldwide.
    pub pos: Option<(f64, f64)>,
    pub stage: &'static str,
    pub by: &'static str,
    pub when: &'static str,
    pub src: &'static str,
    pub url: Option<&'static str>,
    pub site: Option<&'static str>,
    /// Isbjorn's own project, always shown on the map.
    pub home: bool,
}

#[cfg(target_arch = "wasm32")]
mod wasm {
    use std::cell::RefCell;

    thread_local! {
        static OUT: RefCell<Vec<u8>> = RefCell::new(Vec::new());
    }

    /// Reserve `n` bytes in the engine's memory for the page to write into.
    #[no_mangle]
    pub extern "C" fn alloc(n: usize) -> *mut u8 {
        let mut v = Vec::<u8>::with_capacity(n.max(1));
        let p = v.as_mut_ptr();
        std::mem::forget(v);
        p
    }

    #[no_mangle]
    pub unsafe extern "C" fn dealloc(p: *mut u8, n: usize) {
        drop(Vec::from_raw_parts(p, 0, n.max(1)));
    }

    unsafe fn text<'a>(p: *const u8, n: usize) -> &'a str {
        if n == 0 {
            return "";
        }
        std::str::from_utf8(std::slice::from_raw_parts(p, n)).unwrap_or("")
    }

    /// Run a search. Returns the length of the JSON answer at `out_ptr()`.
    #[no_mangle]
    pub unsafe extern "C" fn query(qp: *const u8, ql: usize, cp: *const u8, cl: usize) -> usize {
        let json = crate::engine::query_json(text(qp, ql), text(cp, cl), "rust-wasm");
        OUT.with(|o| {
            let mut o = o.borrow_mut();
            *o = json.into_bytes();
            o.len()
        })
    }

    #[no_mangle]
    pub extern "C" fn out_ptr() -> *const u8 {
        OUT.with(|o| o.borrow().as_ptr())
    }
}
