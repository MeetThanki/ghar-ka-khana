#!/bin/sh
# Run before every push: stamps a new ?v= on local file links so phones fetch the new files
# instead of mixing cached old ones (GitHub Pages lets browsers cache files for 10 minutes).
set -e
cd "$(dirname "$0")"
V=$(date +%Y%m%d%H%M)
sed -i '' -E "s#(styles\.css|app\.js)(\?v=[0-9]+)?\"#\1?v=$V\"#g" index.html
sed -i '' -E "s#'\./(data|store|cloud|firebase-config)\.js(\?v=[0-9]+)?'#'./\1.js?v=$V'#g" app.js store.js
echo "version $V"
