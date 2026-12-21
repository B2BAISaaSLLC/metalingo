#!/bin/sh
# Assemble an offline design sample without bundling the production app.
set -eu
cd "$(dirname "$0")"
for word in sham shem; do
  test -s "../assets/audio/$word.wav"
done
test -s ../assets/art/studio.svg
awk '
/<!--studio-->/ {
  print "<div class=\"scene\">"
  while ((getline line < "../assets/art/studio.svg") > 0) print line
  print "</div>"
  next
}
/[{][{]sh(am|em)[}][}]/ {
  split($0, parts, /[{][{]|[}][}]/)
  printf "%s", parts[1]
  system("base64 < ../assets/audio/" parts[2] ".wav | tr -d \"\\n\"")
  print parts[3]
  next
}
{print}' studio.html > Metalingo.html
