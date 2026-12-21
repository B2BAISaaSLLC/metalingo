pub mod catalog;

#[cfg_attr(target_arch = "wasm32", wasm_bindgen::prelude::wasm_bindgen)]
pub fn catalog() -> String {
    serde_json::to_string(&catalog::Catalog::load()).unwrap()
}
mod memory;
