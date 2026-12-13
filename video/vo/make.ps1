param([string]$Voice = "Microsoft David Desktop", [int]$Rate = 1)
Add-Type -AssemblyName System.Speech
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$items = Get-Content (Join-Path $here "script.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.SelectVoice($Voice)
$s.Rate = $Rate
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(44100, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$out = @()
foreach ($it in $items) {
  $path = Join-Path $here ($it.id + ".wav")
  $s.SetOutputToWaveFile($path, $fmt)
  $s.Speak($it.text)
  $s.SetOutputToNull()
  $sec = [math]::Round(((Get-Item $path).Length - 44) / 88200, 2)
  $out += '"' + $it.id + '": ' + $sec
}
$s.Dispose()
"{" + ($out -join ", ") + "}" | Out-File (Join-Path $here "durations.json") -Encoding ascii
Get-Content (Join-Path $here "durations.json")
