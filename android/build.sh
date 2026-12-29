#!/bin/bash
# Builds and signs talabat-maryam.apk. Ubuntu packages: aapt apksigner zipalign dalvik-exchange libandroid-23-java, plus a JDK.
# The signing key is NOT in this repository. Point MARYAM_KEYS at the private folder that holds
# maryam.keystore and keystore.pass: updates install over the old app only when signed with the same key.
set -euo pipefail
cd "$(dirname "$0")"
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
: "${MARYAM_KEYS:?set MARYAM_KEYS to the folder with maryam.keystore and keystore.pass}"
export KS_PASS="${KS_PASS:-$(cat "$MARYAM_KEYS/keystore.pass")}"
# accounts are built in only when the Firebase values are present
if [ -f ../cloud/firebase-config.json ]; then (cd ../cloud && npm ci --no-audit --no-fund && npm run -s build); fi
rm -rf build; mkdir -p build/classes build/assets/www/fonts
cp -r ../app/. build/assets/www/; cp fonts/* build/assets/www/fonts/
python3 - <<'P'
import re
p='build/assets/www/index.html'; s=open(p).read()
s,n=re.subn(r'<link rel="stylesheet" href="https://fonts\.googleapis[^>]*>','<link rel="stylesheet" href="fonts/fonts.css">',s); assert n==1
import os,json,shutil
if os.path.exists('../cloud/firebase-config.json'):  # accounts are on only when the Firebase project's values are here
    c=json.load(open('../cloud/firebase-config.json')); assert all(c.get(k) for k in ('apiKey','projectId','appId')),'firebase-config.json is missing values'
    shutil.copy('../cloud/dist/cloud.js','build/assets/www/cloud.js')
    open('build/assets/www/config.js','w').write('window.MARYAM_FIREBASE='+json.dumps(c))
    a='<script src="app.js"></script>'; assert s.count(a)==1; s=s.replace(a,'<script src="config.js"></script><script src="cloud.js"></script>'+a); print('accounts: on')
else: print('accounts: off')
open(p,'w').write(s)
AR='U+0600-06FF,U+0750-077F,U+0870-088E,U+08A0-08FF,U+200C-200E,U+FB50-FDFF,U+FE70-FEFC'
f=lambda fam,file,w:''.join(f"@font-face{{font-family:'{fam}';font-weight:{w};font-display:block;src:url({file}-{sub}-{w}-normal.woff2) format('woff2')"+(f";unicode-range:{AR}" if sub=='arabic' else '')+"}\n" for sub in ('latin','arabic'))
open('build/assets/www/fonts/fonts.css','w').write(f('Baloo Bhaijaan 2','baloo-bhaijaan-2',800)+''.join(f('Almarai','almarai',w) for w in (400,700,800)))
P
javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath $JAR -d build/classes src/com/talabat/maryam/*.java
dalvik-exchange --dex --min-sdk-version=24 --output=build/classes.dex build/classes
aapt package -f -M AndroidManifest.xml -S res -A build/assets -I $JAR -0 arsc -F build/u.apk
(cd build && aapt add u.apk classes.dex >/dev/null)
zipalign -f -p 4 build/u.apk build/a.apk
apksigner sign --ks "$MARYAM_KEYS/maryam.keystore" --ks-key-alias maryam --ks-pass env:KS_PASS --out ../talabat-maryam.apk build/a.apk
apksigner verify --verbose --min-sdk-version 24 ../talabat-maryam.apk | head -5
zipalign -c -p 4 ../talabat-maryam.apk && echo aligned
