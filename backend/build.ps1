$ErrorActionPreference = "Stop"
Copy-Item -Path "$PSScriptRoot\..\engine\risk.py" -Destination "$PSScriptRoot\src\risk.py" -Force
$alertsDst = "$PSScriptRoot\src\alerts"
if (Test-Path $alertsDst) { Remove-Item -Recurse -Force $alertsDst }
New-Item -ItemType Directory -Path $alertsDst | Out-Null
Copy-Item -Path "$PSScriptRoot\..\alerts\*.py" -Destination $alertsDst -Force
sam build
