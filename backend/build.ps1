$ErrorActionPreference = "Stop"
Copy-Item -Path "$PSScriptRoot\..\engine\risk.py" -Destination "$PSScriptRoot\src\risk.py" -Force
robocopy "$PSScriptRoot\..\alerts" "$PSScriptRoot\src\alerts" /MIR /XD tests __pycache__ .pytest_cache /XF README.md | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy failed" }
sam build
