$ErrorActionPreference = "Stop"
Copy-Item -Path "$PSScriptRoot\..\engine\risk.py" -Destination "$PSScriptRoot\src\risk.py" -Force
sam build
