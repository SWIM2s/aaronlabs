#!/bin/sh
# Collects site/coaching/engine from the versions in package.json. Needs Node.js.
# Afterwards raise the ?v= of these files in site/coaching/mark.js.
set -eu
cd "$(dirname "$0")"
out=../../site/coaching/engine
npm install --no-audit --no-fund
mkdir -p "$out/wasm" "$out/fonts"
pdf=node_modules/pdfjs-dist
# .js instead of .mjs, because some servers do not know .mjs. The legacy build also runs on older phones
cp $pdf/legacy/build/pdf.min.mjs "$out/pdf.js"
cp $pdf/legacy/build/pdf.worker.min.mjs "$out/pdf.worker.js"
cp $pdf/wasm/openjpeg.wasm $pdf/wasm/jbig2.wasm $pdf/wasm/qcms_bg.wasm $pdf/wasm/openjpeg_nowasm_fallback.js $pdf/wasm/jbig2_nowasm_fallback.js "$out/wasm/"
cp $pdf/standard_fonts/* "$out/fonts/"
echo "export { PDFDocument, degrees } from '@cantoo/pdf-lib';" | npx esbuild --bundle --format=esm --minify --target=safari16.4 --legal-comments=none --outfile="$out/pdf-lib.js"
{ echo "pdf.js, pdf.worker.js, wasm/, fonts/: PDF.js, https://mozilla.github.io/pdf.js/"; echo; cat $pdf/LICENSE
  for f in $pdf/wasm/LICENSE_*; do echo; echo "$(basename "$f")"; cat "$f"; done
  echo; echo "pdf-lib.js: https://github.com/cantoo-scribe/pdf-lib"; echo; cat node_modules/@cantoo/pdf-lib/LICENSE*; } > "$out/license.txt"
du -sh "$out"
