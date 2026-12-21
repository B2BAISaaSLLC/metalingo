pub mod catalog;

#[cfg_attr(target_arch = "wasm32", wasm_bindgen::prelude::wasm_bindgen)]
pub fn catalog() -> String {
    serde_json::to_string(&catalog::Catalog::load()).unwrap()
}
mod memory;
mod session;
#[cfg_attr(target_arch = "wasm32", wasm_bindgen::prelude::wasm_bindgen)]
pub fn next(input: &str) -> String {
    serde_json::from_str(input)
        .ok()
        .and_then(|req| session::evaluate(&catalog::Catalog::load(), req))
        .and_then(|s| serde_json::to_string(&s).ok())
        .unwrap_or_default()
}
