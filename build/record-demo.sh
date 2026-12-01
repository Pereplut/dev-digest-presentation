#!/usr/bin/env bash
# Records the demo backup video as ONE continuous take (WebM, 1600x1000) with agent-browser.
# Needs: dev stack on :3000/:3001 (./scripts/dev.sh --no-seed), ffmpeg, agent-browser.
# Starts ONE live review (Performance Reviewer on PR #6, ~15 s, ~$0.001).
#
# agent-browser quirks this script works around:
#  - a full page load (`open`) ends frame capture, so in-recording navigation uses
#    Next's client router (window.next.router.push);
#  - frames are only captured on repaint, so a 1px ticker forces repaints and pauses
#    keep their real length.
# Usage: record-demo.sh <out.webm>
set -euo pipefail
AB=agent-browser
B=http://localhost:3000
R=6dc5e916-1a51-4cad-8a9b-69d9972c737d
SEC=77a25c87-134c-4a1b-906c-8d62a531b90a
MULTI=082c1fb0-b235-4570-8fbb-2e7df8744de3
OUT=$1
PSQL="docker exec devdigest-postgres psql -U devdigest -d devdigest -At -c"

TICK="(()=>{if(window.__tick)return 1;const d=document.createElement('div');d.style.cssText='position:fixed;right:0;bottom:0;width:1px;height:1px;z-index:99999;pointer-events:none';document.body.appendChild(d);let t=0;window.__tick=setInterval(()=>{t^=1;d.style.background=t?'#0a0a0b':'#0b0a0a'},50);return 1})()"
pause() { $AB wait "$1" >/dev/null; }
go() { $AB eval "window.next.router.push('$1')" >/dev/null; pause "${2:-2500}"; }
scroll() {
  $AB eval "(()=>{const el=[...document.querySelectorAll('*')].filter(e=>{const s=getComputedStyle(e);return /(auto|scroll)/.test(s.overflowY)&&e.scrollHeight>e.clientHeight+50}).sort((a,b)=>b.clientHeight-a.clientHeight)[0]||document.scrollingElement;el.scrollBy({top:$1,behavior:'smooth'});return 1})()" >/dev/null
  pause 1400
}
scroll_to_text() {
  $AB eval "(()=>{const t=[...document.querySelectorAll('h1,h2,h3,h4,div,span')].find(e=>e.textContent.trim().startsWith('$1')&&e.textContent.length<80);if(t)t.scrollIntoView({behavior:'smooth',block:'start'});return !!t})()" >/dev/null
  pause 1600
}
click() { $AB find role button click --name "$1" >/dev/null; pause "${2:-1200}"; }

$AB set viewport 1600 1000 >/dev/null
$AB open "$B/repos/$R/pulls" >/dev/null
$AB wait --load networkidle >/dev/null
$AB record start "$OUT" >/dev/null
$AB eval "$TICK" >/dev/null
pause 2000

# 1. PR list
click "All" 2500
scroll 450; pause 1500; scroll -450; pause 800

# 2. PR #6 overview: brief, blast radius
go "/repos/$R/pulls/6?tab=overview" 3500
scroll 520; pause 3000
scroll -520; pause 800

# 3. start a live review
before=$($PSQL "select count(*) from agent_runs")
click "Run Review" 1500
$AB eval "(()=>{const l=[...document.querySelectorAll('label')].find(l=>l.textContent.trim().startsWith('Performance Reviewer'));l.click();return 1})()" >/dev/null
pause 1500
click "Run multi-agent review (1)" 3000

# 4. agent runs tab: watch it finish (max 3 min)
go "/repos/$R/pulls/6?tab=findings" 2000
for _ in $(seq 1 90); do
  s=$($PSQL "select status from agent_runs order by ran_at desc limit 1")
  [ "$($PSQL "select count(*) from agent_runs")" -gt "$before" ] && [ "$s" != "running" ] && [ "$s" != "queued" ] && break
  pause 2000
done
pause 4000
click "Open run trace & logs" 4000
scroll 500; pause 2500
$AB press Escape >/dev/null; pause 1200

# 5. Smart Diff with inline findings
go "/repos/$R/pulls/6?tab=diff" 3000
scroll 420; pause 3000; scroll 420; pause 3000

# 6. multi-agent: where agents disagree
go "/multi-agent-review/$MULTI" 4000
scroll_to_text "Where agents disagree"; pause 4500
scroll 400; pause 2500

# 7. evals, then the CI wizard (no install)
go "/agents/$SEC?tab=evals" 4000
scroll 450; pause 3000
go "/agents/$SEC?tab=ci" 2000
click "Add to CI" 4000
$AB press Escape >/dev/null; pause 1500

$AB record stop >/dev/null
echo "recorded $OUT"
