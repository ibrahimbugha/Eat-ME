# Puts a new version of Don't Eat Me online, only when every test passes. sh tools/release.sh v2.7 "What is new"      Run it in the background (about 6 minutes).
# 1 code checks (also: did a comment switch off code?)  2 every surprise on its own, two tests at a time  3 save  4 push = live  5 the live page is exactly this file
cd "$(dirname "$0")/.."; V=$1; MSG=$2; L=https://donteatme.onrender.com; O=${TMPDIR:-/tmp}/dem-release; mkdir -p "$O"
[ -n "$MSG" ] || { echo 'sh tools/release.sh v2.7 "What is new"'; exit 1; }
[ "$(git branch --show-current)" = main ] || { echo "Not on main."; exit 1; }
node -e 'const h=require("fs").readFileSync("public/index.html","utf8");for(const m of h.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g))new (require("vm").Script)(m[1])' || exit 1
C=../../studio/tools/check-comments.js; [ -f $C ] && node $C public/index.html | tail -4 | cut -c1-200 && { node $C public/index.html | grep -q "no code behind" || exit 1; }
if [ -z "$TESTED" ]; then      # TESTED=1: the tests ran a minute ago on exactly this file
  one() { t=$1; shift; mkdir -p "$O/$t$1"; if timeout 200 node tools/test-$t.js "$O/$t$1" "$@" > "$O/$t$1.txt" 2>&1; then echo "  OK      $t $*"; else echo "  BROKEN  $t $*: $(tail -2 "$O/$t$1.txt" | cut -c1-300)"; touch "$O/bad"; fi; }
  rm -f "$O/bad"; (one hand & one insp; wait); (one egg & one cat phone; wait); (one dark phone & one revenge; wait); (one dark ar 2 & one select; wait); (one cat ar 2 & one egg phone; wait); (one spag phone & one spag ar 2; wait); (one pop phone & one pop ar 2; wait); (one bday phone & one bday ar 2; wait); (one party phone & one party ar 2; wait); (one bag phone & one bag ar 2; wait); (one day phone & one day tall ar; wait); one static; one gfx; [ -f "$O/bad" ] && { echo "NOT RELEASED: look in $O"; exit 1; }
fi
cp public/index.html index.html; git add public index.html tools README.md; git commit -qm "$V: $MSG

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>" || true
for i in 1 2 3 4 5 6; do git -c http.version=HTTP/1.1 push -q origin main; [ "$(git ls-remote origin main | cut -f1)" = "$(git rev-parse HEAD)" ] && { up=1; break; }; echo "internet dropped, push again in 30 s ($i)"; sleep 30; done; [ -n "$up" ] || { echo "NOT PUSHED: saved on this PC only."; exit 1; }
h() { tr -d '\r' | sha1sum | cut -c1-12; }; W=$(h < public/index.html); echo "pushed, waiting for the site"
for i in $(seq 45); do [ "$(curl -s -m 60 $L/ | h)" = "$W" ] && { echo "$V IS LIVE. The page online is exactly this file. $L"; exit 0; }; sleep 10; done; echo "NOT LIVE after 8 minutes: look at the deploy in Render."; exit 1
