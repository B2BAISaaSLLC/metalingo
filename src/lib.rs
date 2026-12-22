mod blend;
pub mod catalog;
use std::sync::LazyLock;
static BOOK: LazyLock<catalog::Catalog> = LazyLock::new(catalog::Catalog::load);

#[cfg_attr(target_arch = "wasm32", wasm_bindgen::prelude::wasm_bindgen)]
pub fn catalog() -> String {
    serde_json::to_string(&*BOOK).unwrap()
}
mod memory;
mod pairs;
mod session;
#[cfg_attr(target_arch = "wasm32", wasm_bindgen::prelude::wasm_bindgen)]
pub fn next(input: &str) -> String {
    serde_json::from_str(input)
        .ok()
        .and_then(|req| session::evaluate(&*BOOK, req))
        .and_then(|s| serde_json::to_string(&s).ok())
        .unwrap_or_default()
}
