#!/bin/sh
# Builds the GitHub Pages demo into ./_site: the real web/ folder, with
# paths made relative (Pages serves it under /Crumbs/) and the pretend
# server (demo.js) loaded before the app. Usage: sh demo/build.sh
set -eu
rm -rf _site
cp -r web _site
cp demo/demo.js demo/demo.css _site/
python3 - <<'PY'
import re
p = "_site/index.html"
s = open(p, encoding="utf-8").read()
s = re.sub(r'(href|src)="/(?=[a-z])', r'\1="', s)   # "/app.js" -> "app.js"
s = s.replace('href="/"', 'href="./"')
s = s.replace('<script src="theme.js"></script>',
              '<script src="demo.js"></script>\n  <link rel="stylesheet" href="demo.css">\n  <script src="theme.js"></script>', 1)
s = s.replace("<title>Crumbs</title>", "<title>Crumbs demo</title>", 1)
assert "demo.js" in s
open(p, "w", encoding="utf-8").write(s)
PY
touch _site/.nojekyll
echo "demo built in _site"
