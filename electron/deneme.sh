# Eski sürümü çalıştırır, yeni sürümü indirip kurduğunu doğrular (yalnızca derlemede).
set -e
(cd dist && python -m http.server 8099 >/dev/null 2>&1 &)
npx electron-builder --win --publish never -c.extraMetadata.version=0.0.1 -c.directories.output=dist2 -c.publish.provider=generic -c.publish.url=http://127.0.0.1:8099/ > b.txt 2>&1 || { tail -30 b.txt; exit 1; }
timeout 120 dist2/win-unpacked/Irgat.exe --smoke-update 2>&1 | tail -20 || true
want=$(node -p "require('./package.json').version")
for i in $(seq 40); do
  got=$(powershell -NoProfile -Command "Get-ChildItem \$env:LOCALAPPDATA\\Programs -Recurse -Filter Irgat.exe -EA 0 | % { \$_.VersionInfo.ProductVersion }" | tr -d '\r')
  case "$got" in $want*) echo "GUNCELLEME TAMAM $got"; exit 0;; esac; sleep 3
done
echo "GUNCELLEME OLMADI beklenen=$want bulunan=$got"; exit 1
