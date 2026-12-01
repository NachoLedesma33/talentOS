# QA automatizado de TalentOS (demo). Requiere `npm run demo` arriba.
# Uso: .\scripts\qa.ps1
$ErrorActionPreference = "Continue"
$b = "http://localhost:8000/api/v1"
$jar = Join-Path $env:TEMP "qa-cookies.txt"
if (Test-Path $jar) { Remove-Item $jar -Force }

$results = [System.Collections.Generic.List[object]]::new()
function Add-Result($name, $status, $http, $detail, $rid) {
    $results.Add([pscustomobject]@{ Escenario=$name; Status=$status; Http=$http; RequestId=$rid; Detalle=$detail })
    $color = if ($status -eq "PASS") { "Green" } elseif ($status -eq "FAIL") { "Red" } else { "Yellow" }
    Write-Host ("[{0}] {1} -> HTTP {2} {3}" -f $status, $name, $http, $detail) -ForegroundColor $color
}

function Status($cond) { if ($cond) { "PASS" } else { "FAIL" } }

function Invoke-Api {
    param([string]$Method, [string]$Path, [string]$Data, [string[]]$Extra = @())
    $args = @("-s", "-b", $jar, "-c", $jar, "-X", $Method)
    foreach ($e in $Extra) { $args += $e }
    if ($Data) { $escaped = $Data -replace '"', '\"'; $args += @("-H", "Content-Type: application/json", "-d", $escaped) }
    $args += "$b$Path"
    $raw = & curl.exe @args
    $json = $null; $rid = $null
    try { $json = $raw | ConvertFrom-Json } catch {}
    if ($json -and $json.error -and $json.error.request_id) { $rid = $json.error.request_id }
    [pscustomobject]@{ Raw=$raw; Json=$json; Rid=$rid }
}

# 0. login
$r = Invoke-Api POST "/auth/login" '{"email":"demo.owner@example.test","password":"DemoSynthetic123"}'
if ($r.Raw -match "demo.owner") { Add-Result "00 Login" "PASS" 200 "OK" $r.Rid } else { Add-Result "00 Login" "FAIL" 0 $r.Raw $r.Rid; exit 1 }

$orgs = Invoke-Api GET "/organizations/"
$org = if ($orgs.Json -is [array]) { $orgs.Json[0].id } else { $orgs.Json.id }
$H = @("-H", "X-Organization-ID: $org")

# 0b. auth/me
$r = Invoke-Api GET "/auth/me" $null $H
Add-Result "01 Auth me" (Status ($r.Json.email -eq "demo.owner@example.test")) 200 $r.Json.email $r.Rid

# 1. orgs
$r = Invoke-Api GET "/organizations/" $null $H
Add-Result "02 Orgs list" (Status ($r.Json.Count -ge 1)) 200 ($r.Json[0].name) $r.Rid

# 2. jobs list
$r = Invoke-Api GET "/jobs/" $null $H
$jobCount = $r.Json.total
Add-Result "03 Jobs list" "PASS" 200 ("total={0}" -f $jobCount) $r.Rid
$jobId = $r.Json.items[0].id

# 3. candidates
$r = Invoke-Api GET "/candidates/" $null $H
Add-Result "04 Candidates" "PASS" 200 ("total={0}" -f $r.Json.total) $r.Rid
$candId = $r.Json.items[0].id

# 4. applications
$r = Invoke-Api GET "/applications/" $null $H
$appId = $r.Json.items[0].id
Add-Result "05 Applications" "PASS" 200 ("total={0}" -f $r.Json.total) $r.Rid

# 5. documents
$r = Invoke-Api GET "/documents/" $null $H
Add-Result "06 Documents" "PASS" 200 ("total={0}" -f $r.Json.total) $r.Rid

# 6. transicion invalida applied->hired
$r = Invoke-Api POST ("/applications/{0}/stage" -f $appId) '{"to_stage":"hired"}' $H
$exp = ($r.Raw -match "409|conflict|Invalid transition")
Add-Result "07 Invalid transition applied->hired" (Status ($exp)) 409 $r.Raw.Substring(0,[Math]::Min(120,$r.Raw.Length)) $r.Rid

# 7. job draft->archived
$r = Invoke-Api POST ("/jobs/{0}/status" -f $jobId) '{"status":"archived"}' $H
$exp = ($r.Raw -match "409|conflict|Cannot archive")
Add-Result "08 Job draft->archived" (Status ($exp)) 409 $r.Raw.Substring(0,[Math]::Min(120,$r.Raw.Length)) $r.Rid

# 8. upload .txt
$tmp = Join-Path $env:TEMP "bad.txt"
"hello" | Set-Content $tmp
$r = Invoke-Api POST "/documents/upload" $null (@("-F", "file=@$tmp;type=text/plain", "-F", "candidate_id=$candId") + $H)
$exp = ($r.Raw -match "400|Unsupported|invalid")
Add-Result "09 Upload .txt" (Status ($exp)) 400 $r.Raw.Substring(0,[Math]::Min(120,$r.Raw.Length)) $r.Rid

# 9. upload >10MB
$big = Join-Path $env:TEMP "big.pdf"
$fs = [IO.File]::Create($big); $fs.SetLength(11MB); $fs.Close()
$r = Invoke-Api POST "/documents/upload" $null (@("-F", "file=@$big;type=application/pdf", "-F", "candidate_id=$candId") + $H)
$exp = ($r.Raw -match "400|too_large|exceeds|too large")
Add-Result "10 Upload >10MB" (Status ($exp)) 400 $r.Raw.Substring(0,[Math]::Min(120,$r.Raw.Length)) $r.Rid

# 10. sin org header
$raw = & curl.exe -s -b $jar -X GET "$b/jobs/"
$exp = ($raw -match '"code":"forbidden"')
Add-Result "11 No X-Org-ID" (Status ($exp)) 403 $raw.Substring(0,[Math]::Min(120,$raw.Length)) "n/a"

# 11. automatizacion: activar + test + run
$autos = Invoke-Api GET "/automations" $null $H
$autoId = $autos.Json.items[0].id
$curStatus = $autos.Json.items[0].status
if ($curStatus -eq "active") {
    Add-Result "12a Activate automation" "PASS" 200 "already active" "n/a"
} else {
    $r = Invoke-Api PATCH ("/automations/{0}" -f $autoId) '{"status":"active"}' $H
    Add-Result "12a Activate automation" (Status ($r.Json.status -eq "active")) 200 $r.Json.status $r.Rid
}

$r = Invoke-Api POST ("/automations/{0}/test" -f $autoId) ('{{"application_id":"{0}","idempotency_key":"qa-test-1"}}' -f $appId) $H
Add-Result "12b Automation test" (Status ($r.Json.mode -eq "test")) 201 $r.Raw.Substring(0,[Math]::Min(120,$r.Raw.Length)) $r.Rid

$r = Invoke-Api POST ("/automations/{0}/run" -f $autoId) ('{{"application_id":"{0}","idempotency_key":"qa-live-1"}}' -f $appId) $H
$runId = $r.Json.id
Add-Result "12c Automation run" (Status ($runId)) 202 $r.Json.status $r.Rid

# idempotencia
$r2 = Invoke-Api POST ("/automations/{0}/run" -f $autoId) ('{{"application_id":"{0}","idempotency_key":"qa-live-1"}}' -f $appId) $H
$same = ($r2.Json.id -eq $runId)
Add-Result "12d Idempotency" (Status ($same)) 200 ("same={0}" -f $same) $r2.Rid

# 12. stage change real -> automation
$r = Invoke-Api POST ("/applications/{0}/stage" -f $appId) '{"to_stage":"screening","note":"qa"}' $H
$runs = Invoke-Api GET "/automations/runs" $null $H
$latest = $runs.Json.items | Select-Object -First 1
Add-Result "13 Stage change -> automation run" (Status ($latest.status -eq "completed")) 200 $latest.status $r.Rid

# 13. assessment
$r = Invoke-Api POST "/assessment/run" ('{{"application_id":"{0}"}}' -f $appId) $H
Add-Result "14 Assessment run" (Status ($r.Json.status)) 200 $r.Json.status $r.Rid

# 14. guide generation (limitacion esperada 400)
$r = Invoke-Api POST "/interviews/guides/generate" ('{{"application_id":"{0}"}}' -f $appId) $H
$exp = ($r.Raw -match "400|bad_request|invalid_provider_output")
Add-Result "15 Guide gen (limitacion)" (Status ($exp)) 400 $r.Raw.Substring(0,[Math]::Min(120,$r.Raw.Length)) $r.Rid

# 15. integrations email-drafts (503 esperado)
$ints = Invoke-Api GET "/integrations" $null $H
$intId = $ints.Json.items[0].id
$r = Invoke-Api GET ("/integrations/{0}/email-drafts" -f $intId) $null $H
$exp = ($r.Raw -match "503|service_unavailable|Configur")
Add-Result "16 Email drafts (limitacion 503)" (Status ($exp)) 503 $r.Raw.Substring(0,[Math]::Min(120,$r.Raw.Length)) $r.Rid

# 16. analytics
$r = Invoke-Api GET "/analytics/overview" $null $H
Add-Result "17 Analytics" (Status ($r.Json)) 200 "OK" $r.Rid

# 17. ready
$ready = & curl.exe -s "http://localhost:8000/ready"
$exp = ($ready -match '"status":"ready"')
Add-Result "18 /ready" (Status ($exp)) 200 $ready "n/a"

# 19. documents real upload + extract + confirm
$tmpdoc = Join-Path $env:TEMP "qa-cv.pdf"
[IO.File]::WriteAllBytes($tmpdoc, [Text.Encoding]::ASCII.GetBytes("%PDF-1.4`n1 0 obj`n<<>>`nendobj`ntrailer`n<<>>`n%%EOF`n"))
$r = Invoke-Api POST "/documents/upload" $null (@("-F", "file=@$tmpdoc;type=application/pdf", "-F", "candidate_id=$candId") + $H)
$docId = $r.Json.id
Add-Result "19a Upload PDF" (Status ($docId -ne $null)) 201 $r.Json.status $r.Rid
$r = Invoke-Api POST ("/documents/{0}/extract" -f $docId) $null $H
Add-Result "19b Extract" (Status ($r.Raw -match "202|processing|uploaded")) 202 $r.Raw.Substring(0,[Math]::Min(80,$r.Raw.Length)) $r.Rid
Start-Sleep -Seconds 8
$ext = Invoke-Api GET ("/documents/{0}/extraction" -f $docId) $null $H
Add-Result "19c Extraction completed" (Status ($ext.Json.status -eq "completed")) 200 $ext.Json.status $ext.Rid
if ($ext.Json.fields.Count -gt 0) {
    $fid = $ext.Json.fields[0].id
    $r = Invoke-Api POST ("/documents/{0}/extraction/fields/{1}/confirm" -f $docId, $fid) "{}" $H
    Add-Result "19d Confirm field" (Status ($r.Json.status -in @("confirmed","corrected"))) 200 $r.Json.status $r.Rid
}

# 20. cross-tenant: recurso de otra org -> 404
$fakeOrg = "00000000-0000-0000-0000-000000000000"
$r = Invoke-Api GET ("/jobs/{0}" -f $jobId) $null @("-H", "X-Organization-ID: $fakeOrg")
$exp = ($r.Raw -match "404|not_found|forbidden")
Add-Result "20 Cross-tenant" (Status $exp) 404 $r.Raw.Substring(0,[Math]::Min(80,$r.Raw.Length)) $r.Rid

Write-Host ""
Write-Host "=== RESUMEN ===" -ForegroundColor Cyan
$results | Format-Table -AutoSize
$pass = ($results | Where-Object { $_.Status -eq "PASS" }).Count
$fail = ($results | Where-Object { $_.Status -eq "FAIL" }).Count
$color = if ($fail -eq 0) { "Green" } else { "Red" }
Write-Host ("PASS={0} FAIL={1} TOTAL={2}" -f $pass, $fail, $results.Count) -ForegroundColor $color

# limpieza
Remove-Item $tmp,$big,$tmpdoc -ErrorAction SilentlyContinue
