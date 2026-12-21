$ErrorActionPreference = "Stop"
$root = Join-Path $PSScriptRoot 'dist'
if (!(Test-Path "$root/index.html")) { throw "Build with npm run build first" }
$port = 4174
$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,$port)
$listener.Start()
$url = "http://127.0.0.1:$port/"
Write-Host "TOGE 2004 - $url - Ctrl+C to stop"
Start-Process $url
$mime = @{'.html'='text/html; charset=utf-8'; '.js'='text/javascript'; '.css'='text/css'; '.woff'='font/woff'; '.woff2'='font/woff2'}
try {
 while ($true) {
  $client = $listener.AcceptTcpClient()
  try {
   $client.ReceiveTimeout = 750
   $stream = $client.GetStream()
   $reader = [IO.StreamReader]::new($stream)
   $line = $reader.ReadLine()
   if ($line -notmatch '^GET /((?:assets/[a-z0-9._-]+|index.html)?)(?:\?[^ ]*)? HTTP/') {
    $status='404 Not Found'; $bytes=[byte[]]@(); $type='text/plain'
   } else {
    $name=$Matches[1]
    if (!$name) { $name='index.html' }
    $path = Join-Path $root $name
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) { $status='404 Not Found'; $bytes=[byte[]]@(); $type='text/plain' }
    else { $bytes=[IO.File]::ReadAllBytes($path); $type=$mime[[IO.Path]::GetExtension($name)]; $status='200 OK' }
   }
   while ($reader.ReadLine()) {}
   $head=[Text.Encoding]::ASCII.GetBytes("HTTP/1.1 $status`r`nContent-Type: $type`r`nContent-Length: $($bytes.Length)`r`nConnection: close`r`n`r`n")
   $stream.Write($head,0,$head.Length)
   $stream.Write($bytes,0,$bytes.Length)
  } catch [IO.IOException] {} finally { $client.Dispose() }
 }
} finally { $listener.Stop() }
