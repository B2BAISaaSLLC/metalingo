# Сборка из исходников

Для готовой страницы достаточно файлов [public](../public/). Для изменения кода нужны современный Rust со стандартной библиотекой для WebAssembly, Python 3 и wasm-bindgen-cli. Проверенная среда — Linux x86-64, Rust 1.100.1, wasm-bindgen 0.2.105. Версия CLI должна совпадать с зависимостью в Cargo.lock.

```sh
git clone https://github.com/B2BAISaaSLLC/metalingo.git
cd metalingo
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.105 --locked
python3 tools/build.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Откройте [локальную страницу](http://127.0.0.1:8000/). Адрес localhost подходит для Service Worker. Первая сборка загружает зависимости Cargo. Для следующих можно использовать локальный кеш. Node.js, база данных и модель Noa при сборке не нужны.

## Результат

- dist/index.html содержит код интерфейса, wasm, SVG, WOFF2 и MP3.
- dist/app.webmanifest, dist/sw.js и значки необходимы для полноценной установки и автономного перезапуска.
- target/Metalingo.html — одна страница без ссылок на манифест и значки. Её можно открыть локально.
- [tools/check.py](../tools/check.py) проверяет исходный материал и относительные ссылки. Полный порядок проверки есть в [testing.md](testing.md).

После успешной проверки обновляйте отслеживаемую копию командой `cp dist/* public/` из корня проекта. Не исправляйте собранный HTML вручную. Исходники страницы лежат в web, библиотека Rust в src. Старый демонстрационный стенд в demo собирается отдельно и не является точкой входа курса.

## Перенос сборки

После тестов и коммита обновлённого public запустите `python3 tools/package.py`. Скрипт сверяет готовую страницу с автономной копией, требует чистое рабочее дерево и проверяет архивы. В target/packages появятся автономный HTML, архив PWA для сайта, ZIP с исходниками и Git bundle с историей ветки. Для восстановления без GitHub используйте `git clone Metalingo.bundle metalingo` в папке с копией.
