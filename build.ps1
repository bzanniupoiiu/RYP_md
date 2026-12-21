$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
function Check-Exit {if($LASTEXITCODE -ne 0){throw "Tool failed: $LASTEXITCODE"}}
npm.cmd ci --ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org
Check-Exit
New-Item -Force -ItemType Directory deps,out\Peach\ui,out\Peach\licenses|Out-Null
$ver="1.0.2903.40"
Invoke-WebRequest "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$ver/microsoft.web.webview2.$ver.nupkg" -OutFile deps\sdk.zip
Expand-Archive deps\sdk.zip deps\sdk -Force
python -m pip install --only-binary=:all: --upgrade --target deps\export-tools pypandoc_binary==1.17 --no-deps
Check-Exit
Copy-Item node_modules\vditor\dist ui -Recurse -Force
Copy-Item node_modules\lucide\dist\umd\lucide.min.js ui\icons.js -Force
Copy-Item ui\* out\Peach\ui -Recurse -Force
Copy-Item deps\sdk\lib\net462\Microsoft.Web.WebView2.Core.dll,deps\sdk\lib\net462\Microsoft.Web.WebView2.WinForms.dll,deps\sdk\runtimes\win-x64\native\WebView2Loader.dll out\Peach
New-Item -ItemType Directory -Force out\Peach\export-tools\pypandoc|Out-Null
Copy-Item deps\export-tools\pypandoc\files out\Peach\export-tools\pypandoc -Recurse -Force
Copy-Item deps\sdk\LICENSE.txt,deps\sdk\NOTICE.txt,THIRD_PARTY.md out\Peach\licenses
foreach($dep in 'lucide','vditor'){Copy-Item "node_modules\$dep\LICENSE" "out\Peach\licenses\$dep.txt"}
Copy-Item peach.ico out\Peach
Push-Location out\Peach
try{
C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /nologo /target:winexe /platform:x64 /codepage:65001 /win32manifest:..\..\peach.manifest /win32icon:peach.ico /out:Peach.exe /r:System.Web.Extensions.dll /r:System.Net.Http.dll /r:Microsoft.Web.WebView2.Core.dll /r:Microsoft.Web.WebView2.WinForms.dll /r:"C:\Windows\Microsoft.NET\Framework64\v4.0.30319\Microsoft.VisualBasic.dll" ..\..\Peach.cs
Check-Exit
}finally{Pop-Location}
Compress-Archive -Path out\Peach -DestinationPath out\Peach-win-x64.zip -Force

