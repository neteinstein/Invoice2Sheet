#!/bin/bash
# Captures the screens that show the app's title (Home after a save, Home with a busy month, web Home)
# through driver.mjs, which must already be running. Usage: capture.sh en|pt
# Screens land in work/shots/<lang>-*.png; copy them into assets/ (en) or assets-pt/ (pt).
set -e
LANG_=$1
cd "$(dirname "$0")"
D() { curl -s --retry 20 --retry-connrefused --retry-delay 1 localhost:7788 -d "$1" >/dev/null; }
INVOICE="$(cd ../demo/build && pwd)/invoice.jpg"

D '{"viewport":[390,780]}'
D '{"wait":6000}'
[ "$LANG_" = en ] && D '{"tap":[312,28],"wait":1200}'          # PT is the default; switch to EN
D '{"tap":[195,667],"wait":1500}'                                # Welcome → Continue
D '{"tap":[195,533],"wait":9000}'                                # Continue with Google (mocked token after 7 s)
D '{"tap":[180,315],"wait":1800}'                                # Despesas 2026
D '{"tap":[180,315],"wait":1500}'                                # Faturas
D '{"tap":[195,733],"wait":2500}'                                # Start scanning
D '{"tap":[195,230],"wait":3500}'                                # Scan → QR read → photo screen
D "{\"pick\":[195,628,\"$INVOICE\"],\"wait\":2500}"
D '{"drag":[43,130,62,157]}'; D '{"drag":[346,130,326,155]}'; D '{"drag":[346,605,330,578]}'; D '{"drag":[43,605,68,583],"wait":600}'
D '{"tap":[195,684],"wait":2500}'                                # Crop
D '{"tap":[195,628],"wait":2000}'                                # Continue → Review
D '{"tap":[320,482],"wait":400,"type":"P"}'                      # Merchant name
D '{"wait":400,"tap":[340,421]}'; D '{"wait":300,"key":"End"}'; D '{"type":"adaria Central","wait":800}'
D '{"tap":[195,375],"wait":700}'
D "{\"tap\":[195,734],\"wait\":5000,\"shot\":\"$LANG_-v3\"}"       # Save → Home with the "saved" message
python3 -c "import json;print(json.dumps({'eval':open('seed.js').read()}))" > work/seed.json
curl -s localhost:7788 --data-binary @work/seed.json >/dev/null
D '{"eval":"location.reload()"}'
D "{\"wait\":6000,\"shot\":\"$LANG_-h1\"}"
D '{"viewport":[1100,700]}'
D "{\"wait\":2500,\"shot\":\"$LANG_-web-home\"}"
echo "captured $LANG_"
