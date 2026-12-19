#!/bin/sh
# usage: make-large-map-tester.sh <built mind-mapper.html> <out dir>
V=$(TZ=America/Detroit date +%Y.%m.%d.%H%M); H=$(dirname "$0")
OUT="$2/mind-mapper-0.17.0-LARGE-MAP-TESTER-$V.html"
node -e '
const fs=require("fs");const [,src,inj,out,v]=process.argv;
let h=fs.readFileSync(src,"utf8");let j=fs.readFileSync(inj,"utf8").replace("__TESTER_VERSION__",v).replace(/<\/script/gi,"<\\/script");
const i=h.lastIndexOf("</body>");h=h.slice(0,i)+"<script>"+j+"</script>"+h.slice(i);fs.writeFileSync(out,h);console.log(out)' "$1" "$H/large-map-tester.js" "$OUT" "$V"
