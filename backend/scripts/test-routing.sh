#!/usr/bin/env bash
# Uji alur publik + admin setelah pemisahan routing.
set -u
B=${B:-http://localhost:5174/api}
J=$(mktemp)
pass=0; fail=0
ok(){ echo "PASS  $1"; pass=$((pass+1)); }
no(){ echo "FAIL  $1"; fail=$((fail+1)); }

code(){ curl -s -o ./.tmp-body.json -w '%{http_code}' "$@"; }

# 1. Token CSRF publik
C=$(code -c "$J" "$B/auth/csrf")
T=$(node -e "console.log(JSON.parse(require('fs').readFileSync('./.tmp-body.json')).csrfToken||'')")
[ "$C" = 200 ] && [ -n "$T" ] && ok "GET /auth/csrf publik -> 200 + token" || no "GET /auth/csrf ($C)"

# 2. GET pekerjaan publik
C=$(code "$B/prodeo/pekerjaan")
[ "$C" = 200 ] && ok "GET /prodeo/pekerjaan tanpa login -> 200" || no "GET /prodeo/pekerjaan ($C)"

# 3. Simpan pemohon tanpa login
C=$(code -b "$J" -c "$J" -H "Origin: http://localhost:5174" -H "X-CSRF-Token: $T" \
  -F "nama_pemohon=Uji Publik Routing" -F "nik_atau_perkara=999/Pdt.G/2026/PA.Cmi" \
  -F "nomor_hp=081234567899" -F "penghasilan=1500000" -F "jumlah_tanggungan=3" \
  -F "id_pekerjaan=1" -F "punya_kartu_bansos=true" -F "dokumen_lengkap=false" \
  "$B/prodeo/pemohon")
[ "$C" = 201 ] && ok "POST /prodeo/pemohon tanpa login -> 201" || { no "POST /prodeo/pemohon ($C)"; cat ./.tmp-body.json; }

# 4. POST tanpa token CSRF ditolak
C=$(code -b "$J" -H "Origin: http://localhost:5174" \
  -F "nama_pemohon=Tanpa Token" -F "nik_atau_perkara=888/Pdt.G/2026/PA.Cmi" \
  -F "nomor_hp=081234567898" -F "penghasilan=1000000" -F "jumlah_tanggungan=2" \
  -F "id_pekerjaan=1" "$B/prodeo/pemohon")
[ "$C" = 403 ] && ok "POST tanpa token CSRF -> 403" || no "POST tanpa CSRF ($C)"

# 5. Endpoint admin tanpa login
for p in kriteria pemohon hitung-saw dashboard audit-log; do
  C=$(code "$B/prodeo/$p")
  [ "$C" = 401 ] && ok "GET /prodeo/$p tanpa login -> 401" || no "GET /prodeo/$p ($C)"
done

# 6. Login admin
C=$(code -c "$J" -b "$J" -H "Origin: http://localhost:5174" -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"DFp799TZViaudmm3EV"}' "$B/auth/login")
T=$(node -e "console.log(JSON.parse(require('fs').readFileSync('./.tmp-body.json')).csrfToken||'')")
[ "$C" = 200 ] && ok "Login admin -> 200" || { no "Login admin ($C)"; cat ./.tmp-body.json; }

C=$(code -b "$J" "$B/prodeo/dashboard")
[ "$C" = 200 ] && ok "GET /prodeo/dashboard setelah login -> 200" || no "dashboard login ($C)"

C=$(code -b "$J" "$B/prodeo/kriteria")
[ "$C" = 200 ] && ok "GET /prodeo/kriteria admin -> 200" || no "kriteria admin ($C)"

# 7. Logout lalu dashboard ditolak
C=$(code -b "$J" -c "$J" -H "Origin: http://localhost:5174" -H "X-CSRF-Token: $T" -X POST "$B/auth/logout")
[ "$C" = 200 ] && ok "Logout -> 200" || no "Logout ($C)"

C=$(code -b "$J" "$B/prodeo/dashboard")
[ "$C" = 401 ] && ok "Dashboard setelah logout -> 401" || no "Dashboard setelah logout ($C)"

echo "---"
echo "PASS=$pass FAIL=$fail"
rm -f "$J" ./.tmp-body.json
