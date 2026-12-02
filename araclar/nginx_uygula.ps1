param([string[]]$Uuid = @('psbpblcfnybdc7fpn8x18kkq'))
# araclar/nginx.conf'u Coolify'daki statik uygulamaların web sunucusu ayarı olarak yükler.
# Uygulamalar: ana-sayfa psbpblcfnybdc7fpn8x18kkq, sinav-hazirlik qqmazmbtuoiooozbwttpajbz, veli-portal bhnf1h9qwiyzjenb8dly0o13
# Yükledikten sonra uygulamayı yeniden yayınlamak gerekir. Geri dönmek için nginx.conf'tan add_header satırlarını ve resim bölümünü silip yeniden yükle.
$t = (Get-Content D:\DevCache\ssh\coolify-token.txt -Raw).Trim()
$h = @{Authorization = "Bearer $t"; Accept = 'application/json'; 'Content-Type' = 'application/json'}
$conf = (Get-Content (Join-Path $PSScriptRoot 'nginx.conf') -Raw -Encoding UTF8) -replace "`r`n", "`n"
$b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($conf))
foreach ($u in $Uuid) {
    $govde = @{custom_nginx_configuration = $b64} | ConvertTo-Json
    Invoke-RestMethod -Method Patch -Uri "https://panel.erayhocam.com/api/v1/applications/$u" -Headers $h -Body $govde | Out-Null
    $a = Invoke-RestMethod -Uri "https://panel.erayhocam.com/api/v1/applications/$u" -Headers $h
    "{0}: ayar uzunluğu {1}" -f $a.name, ([string]$a.custom_nginx_configuration).Length
}
