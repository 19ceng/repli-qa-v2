$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
Add-Type -AssemblyName System.Speech
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voice.SelectVoice('Microsoft Tolga')
$catalog = Get-Content -Raw -Encoding UTF8 tools/source_slots.json | ConvertFrom-Json
$work = Join-Path ([IO.Path]::GetTempPath()) ('garaj-v2-audio-' + [guid]::NewGuid())
[IO.Directory]::CreateDirectory($work) | Out-Null
[IO.Directory]::CreateDirectory((Join-Path (Get-Location) 'public/sources')) | Out-Null
$groups = [ordered]@{
 'gorus-ve-kabin'=@('silecek','cam-suyu','polen','far','sinyal','rezistans','havalandirma')
 'tekerlek-ve-guvenlik'=@('basinc','dis','stepne','kemer','tpms','kriko','rot')
 'motor-ve-elektrik'=@('yag','aku','hava','antifriz','sigorta','sarj','yardim')
}
$result = @()
foreach ($group in $groups.Keys) {
    $list = @()
    $cursor = [decimal]0
    $segments = @(@{id='intro'; transcript="Garaj Rehberi atölye kaydı. Şimdi bu gruptaki parçaları sırayla tanıyacağız."})
    foreach ($id in $groups[$group]) { $segments += @($catalog | Where-Object id -eq $id) }
    foreach ($clip in $segments) {
        $raw = Join-Path $work "$($clip.id)-raw.wav"
        $wav = Join-Path $work "$($clip.id).wav"
        $voice.SetOutputToWaveFile($raw)
        $voice.Speak($clip.transcript)
        $voice.SetOutputToNull()
        $duration = [decimal]::Parse((ffprobe -v error -show_entries format=duration -of csv=p=0 $raw),[cultureinfo]::InvariantCulture)
        $length = [math]::Max(10.2, [math]::Ceiling(($duration + 0.25)*10)/10)
        ffmpeg -y -v error -i $raw -af apad -t $length -ar 24000 -ac 1 $wav
        if ($LASTEXITCODE) { throw "Ses bölümü oluşturulamadı: $($clip.id)" }
        $list += "file '$($clip.id).wav'"
        if ($clip.id -ne 'intro') {
            $result += [ordered]@{clip_id=$clip.id;source_url="./sources/$group.mp3";start_s=$cursor;end_s=$cursor+[decimal]$length;title=$clip.title;transcript=$clip.transcript;tags=@($clip.terms)}
        }
        $cursor += [decimal]$length
    }
    $listPath = Join-Path $work "$group.txt"
    $list | Set-Content -LiteralPath $listPath -Encoding ascii
    ffmpeg -y -v error -f concat -safe 1 -i $listPath -ac 1 -b:a 64k "public/sources/$group.mp3"
    if ($LASTEXITCODE) { throw "Kaynak oluşturulamadı: $group" }
}
$voice.Dispose()
$json = ConvertTo-Json -InputObject @($result) -Depth 6
[IO.File]::WriteAllText((Join-Path (Get-Location) 'catalog.json'),$json + [Environment]::NewLine,[Text.UTF8Encoding]::new($false))
Write-Output "$($result.Count) aralık üretildi."
