#!/bin/sh
# Builds site/write/engine from the versions in package.json. Needs Node.js, curl and gzip.
# Afterwards raise ENGINE in site/write/pages.js, so that browsers fetch the new files.
set -eu
cd "$(dirname "$0")"
out=../../site/write/engine
assets=typst-assets-0.14.2   # Typst's own fonts; the version must fit the compiler
npm install --no-audit --no-fund
mkdir -p "$out"
npx esbuild codemirror.js typst.js --bundle --format=esm --minify --target=safari16.4 --log-override:empty-import-meta=silent --external:node:* --legal-comments=none --outdir="$out"

# The large files are stored compressed; the page unpacks them itself, whatever the server does.
# They end in .bin, because some servers treat .gz and .wasm in their own way
gzip -9 -n -c node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm > "$out/compiler.bin"
gzip -9 -n -c node_modules/@myriaddreamin/typst-ts-renderer/pkg/typst_ts_renderer_bg.wasm > "$out/renderer.bin"
work=$(mktemp -d)
curl -fsSL "https://static.crates.io/crates/typst-assets/$assets.crate" | tar xz -C "$work"
for font in LibertinusSerif-Regular.otf LibertinusSerif-Bold.otf LibertinusSerif-Italic.otf LibertinusSerif-BoldItalic.otf NewCMMath-Regular.otf DejaVuSansMono.ttf; do
  gzip -9 -n -c "$work/$assets/files/fonts/$font" > "$out/${font%.*}.bin"
done
cp "$work/$assets/NOTICE" "$out/fonts-license.txt"
{ echo "codemirror.js: CodeMirror, https://codemirror.net"; echo; cat node_modules/@codemirror/view/LICENSE
  echo; echo "typst.js, compiler.bin, renderer.bin: Typst, https://typst.app, and typst.ts, https://github.com/Myriad-Dreamin/typst.ts"; echo; cat "$work/$assets/LICENSE"; } > "$out/license.txt"
rm -r "$work"
wc -c "$out"/*
