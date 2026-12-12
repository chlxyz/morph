param(
    [Parameter(Mandatory = $true)]
    [string]$InputPath,

    [Parameter(Mandatory = $true)]
    [string]$OutputPath,

    [Parameter(Mandatory = $true)]
    [ValidateSet('word', 'excel', 'powerpoint')]
    [string]$AppType,

    [Parameter(Mandatory = $true)]
    [int]$FormatCode
)

$ErrorActionPreference = 'Stop'

$app = $null
$doc = $null
$tempInput = $null

function Release-ComObjectSafely {
    param([object]$ComObj)
    if ($null -ne $ComObj) {
        try {
            [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($ComObj)
        } catch {
            # Ignore cleanup release errors
        }
    }
}

try {
    if (-not (Test-Path -LiteralPath $InputPath)) {
        throw "Input file not found: $InputPath"
    }

    $resolvedInput = (Resolve-Path -LiteralPath $InputPath).Path
    $outputDir = Split-Path -Parent $OutputPath
    if ($outputDir -and -not (Test-Path -LiteralPath $outputDir)) {
        New-Item -ItemType Directory -Path $outputDir -Force | Out-Null
    }

    # Copy to a clean temp file and unblock (removes Mark-of-the-Web Zone.Identifier
    # from Downloads files so Office never hangs on hidden Protected View prompts)
    $ext = [System.IO.Path]::GetExtension($resolvedInput)
    $tempInput = Join-Path ([System.IO.Path]::GetTempPath()) ("morph_" + [System.Guid]::NewGuid().ToString("N") + $ext)
    Copy-Item -LiteralPath $resolvedInput -Destination $tempInput -Force
    Unblock-File -LiteralPath $tempInput -ErrorAction SilentlyContinue

    switch ($AppType) {
        'word' {
            $app = New-Object -ComObject Word.Application
            $app.Visible = $false
            $app.DisplayAlerts = 0 # wdAlertsNone
            try { $app.AutomationSecurity = 3 } catch {} # msoAutomationSecurityForceDisable
            try { $app.Options.ConfirmConversions = $false } catch {}

            # Open(FileName, ConfirmConversions, ReadOnly, AddToRecentFiles)
            $doc = $app.Documents.Open($tempInput, $false, $true, $false)
            $outRef = [ref]$OutputPath
            $fmtRef = [ref]$FormatCode
            $doc.SaveAs2($outRef, $fmtRef)
        }

        'excel' {
            $app = New-Object -ComObject Excel.Application
            $app.Visible = $false
            $app.DisplayAlerts = $false
            try { $app.AutomationSecurity = 3 } catch {}

            # Open(Filename, UpdateLinks, ReadOnly)
            $doc = $app.Workbooks.Open($tempInput, 0, $true)
            # 0 = xlTypePDF
            $doc.ExportAsFixedFormat($FormatCode, $OutputPath)
        }

        'powerpoint' {
            $app = New-Object -ComObject PowerPoint.Application

            # Open(FileName, ReadOnly, Untitled, WithWindow) -> msoTrue=-1, msoFalse=0
            $doc = $app.Presentations.Open($tempInput, -1, 0, 0)
            $doc.SaveAs($OutputPath, $FormatCode)
        }
    }

    if (-not (Test-Path -LiteralPath $OutputPath)) {
        throw "Conversion finished but output file was not created: $OutputPath"
    }

    exit 0
}
catch {
    [Console]::Error.WriteLine("Office COM conversion failed ($AppType): $($_.Exception.Message)")
    exit 1
}
finally {
    if ($null -ne $doc) {
        try {
            if ($AppType -eq 'powerpoint') {
                $doc.Close()
            } else {
                $doc.Close($false)
            }
        } catch {
            # Ignore close errors during cleanup
        }
        Release-ComObjectSafely -ComObj $doc
        $doc = $null
    }

    if ($null -ne $app) {
        try {
            $app.Quit()
        } catch {
            # Ignore quit errors during cleanup
        }
        Release-ComObjectSafely -ComObj $app
        $app = $null
    }

    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()

    if ($null -ne $tempInput -and (Test-Path -LiteralPath $tempInput)) {
        try { Remove-Item -LiteralPath $tempInput -Force -ErrorAction SilentlyContinue } catch {}
    }
}
