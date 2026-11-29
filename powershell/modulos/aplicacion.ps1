# Modulo: aplicacion
# Aplicacion, ventana y ciclo de vida de Word.
# Cada comando se registra en $global:Comandos y recibe ($idMensaje, $argumentos):
#   $idMensaje = identificador del mensaje JSON
#   $argumentos  = objeto args del mensaje
# Archivo 100% ASCII (PowerShell 5.1 lee los .ps1 sin BOM como ANSI).

$global:Comandos['ping'] = {
    param($idMensaje, $argumentos)

        Send-Result $idMensaje @{ pong = $true }
}

$global:Comandos['launch'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje
        $visible = Get-Prop $argumentos 'visible'
        if ($null -ne $visible) {
            try { $w.Visible = [bool]$visible } catch { }
        }
        try { if ($w.Visible) { $w.Activate() } } catch { }
        Send-Result $idMensaje @{
            appName = $w.Name
            version = $w.Version
            visible = [bool]$w.Visible
            documents = (Get-OpenDocuments)
        }
}

$global:Comandos['quit'] = {
    param($idMensaje, $argumentos)

        if ($global:Word) {
            $saveAll = Get-Prop $argumentos 'save'
            $forzar = Get-Prop $argumentos 'forzar'
            # Revisar cambios sin guardar ANTES de decidir el cierre: Quit($wdDoNotSave)
            # descartaria todo, incluidos documentos del usuario abiertos en la misma
            # instancia (Word es un servidor COM singleton: GetActiveObject se une a
            # cualquier Word que ya este en pantalla).
            $sinGuardar = @()
            foreach ($d in $global:Word.Documents) {
                try { if (-not $d.Saved) { $sinGuardar += $d.Name } } catch { }
            }
            $guardar = ($saveAll -eq $true)
            $forzarCierre = ($forzar -eq $true)
            if (($sinGuardar.Count -gt 0) -and (-not $guardar) -and (-not $forzarCierre)) {
                Send-Error $idMensaje (
                    'Hay documentos con cambios sin guardar: ' +
                    ($sinGuardar -join ', ') +
                    '. No se cerro nada. Vuelve a llamar con save=true para guardar y cerrar, o con forzar=true para descartar los cambios y cerrar.'
                )
                return
            }
            if ($guardar) {
                # Cada documento por su cuenta: que un documento sin ruta (sin
                # guardar jamas) no bloquee el guardado de los demas.
                foreach ($d in $global:Word.Documents) {
                    try { $d.Save() } catch { }
                }
            }
            try {
                $modoCierre = if ($guardar) { $wdSaveChanges } else { $wdDoNotSave }
                $global:Word.Quit($modoCierre)
            }
            catch { }
            $global:Word = $null
        }
        Send-Result $idMensaje @{ quitted = $true }
}

$global:Comandos['kill_word'] = {
    param($idMensaje, $argumentos)

        $before = (Get-Process -Name "WINWORD" -ErrorAction SilentlyContinue).Count
        Kill-AllWord
        Send-Result $idMensaje @{ killed = $before }
}

$global:Comandos['diagnose'] = {
    param($idMensaje, $argumentos)

        # Diagnostico pensado para responder a "no encuentra el COM de Word".
        # No debe fallar nunca: cada comprobacion captura su propio error
        # y la prueba de creacion de COM se limpia siempre.
        $info = @{}

        $info.powershellIs64Bit = [System.Environment]::Is64BitProcess
        $info.powershellVersion = $PSVersionTable.PSVersion.ToString()

        # WINWORD.EXE y su arquitectura segun la ruta registrada
        $exe = Find-WordExe
        $info.exePath = $exe
        $info.exeExists = ($null -ne $exe)
        if ($exe) {
            if ($exe -match '\(x86\)') { $info.exeBits = 32 } else { $info.exeBits = 64 }
        }

        # LocalServer32 en la vista de registro de ESTE proceso (32 o 64)
        try {
            $cfg = Get-DeteccionWord
            if (-not $cfg -or -not $cfg.clsid) {
                throw 'sin CLSID en config/deteccion-word.json'
            }
            $key = "HKLM:\SOFTWARE\Classes\CLSID\$($cfg.clsid)\LocalServer32"
            $info.localServer32 = (Get-ItemProperty -LiteralPath $key -ErrorAction Stop).'(default)'
        }
        catch {
            $info.localServer32 = "ERROR: $($_.Exception.Message)"
        }

        $procs = @(Get-Process -Name 'WINWORD' -ErrorAction SilentlyContinue)
        $info.wordRunning = ($procs.Count -gt 0)
        $info.wordProcessCount = $procs.Count

        $info.interopFound = ($null -ne (Find-WordInterop))

        # Prueba real: crear el objeto COM. Es la prueba definitiva.
        $created = $null
        try {
            $created = New-Object -ComObject Word.Application
            $info.comCreate = 'OK'
            $info.wordVersion = $created.Version
            $info.wordPath = $created.Path
            $info.visible = $created.Visible
            $info.documents = $created.Documents.Count
        }
        catch {
            $info.comCreate = 'ERROR'
            $info.comCreateError = $_.Exception.Message
            if ($_.Exception.InnerException) {
                $info.comCreateInner = $_.Exception.InnerException.Message
                $info.comCreateHResult = $_.Exception.InnerException.HResult
            }
        }
        finally {
            if ($null -ne $created) {
                try { if ($created.Documents.Count -eq 0) { $created.Quit() } } catch { }
                try { [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($created) } catch { }
                $created = $null
            }
        }

        # Un objeto creado por un interprete de la arquitectura equivocada puede
        # existir y aun asi no exponer sus propiedades tipadas: la creacion
        # "funciona", Word no. Sin esta comprobacion el diagnostico diria OK y el
        # fallo apareceria despues, como "no encuentra el COM".
        if ($info.comCreate -eq 'OK') {
            $bitsInterprete = if ($info.powershellIs64Bit) { 64 } else { 32 }
            $sinPropiedades = ([string]::IsNullOrEmpty($info.wordVersion) -and [string]::IsNullOrEmpty($info.wordPath))
            if ($sinPropiedades) {
                $info.arquitecturaIncoherente = ($null -ne $info.exeBits -and $info.exeBits -ne $bitsInterprete)
                $info.comCreate = 'PARCIAL'
                $info.comCreateError = "El objeto COM se creo pero no expone sus propiedades (Version, Path): el interprete es de $bitsInterprete bits y Word de $($info.exeBits) bits. Usa un PowerShell de la misma arquitectura que Word."
            }
        }

        Send-Result $idMensaje $info
}

$global:Comandos['window_state'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje
        $state = Get-Prop $argumentos 'state'
        $visible = Get-Prop $argumentos 'visible'
        if ($state) {
            switch ($state) {
                'normal' { $w.WindowState = $wdWindowNormal }
                'minimized' { $w.WindowState = $wdWindowMinimize }
                'maximized' { $w.WindowState = $wdWindowMaximize }
                default { throw "Estado invalido: $state" }
            }
        }
        if ($null -ne $visible) { $w.Visible = [bool]$visible }
        $stateName = 'normal'
        switch ([int]$w.WindowState) {
            1 { $stateName = 'minimized' }
            2 { $stateName = 'maximized' }
            default { $stateName = 'normal' }
        }
        $caption = ''
        try { $caption = [string]$w.Caption } catch { }
        Send-Result $idMensaje @{
            state = $stateName
            visible = [bool]$w.Visible
            caption = $caption
        }
}

$global:Comandos['document_scroll'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje
        $direction = Get-Prop $argumentos 'direction'
        $amount = Get-Prop $argumentos 'amount'
        if ($null -eq $amount) { $amount = 1 }
        $kind = Get-Prop $argumentos 'kind'
        if ($null -eq $kind) { $kind = 'small' }
        if ($kind -eq 'large') {
            if ($direction -eq 'down') { $w.ActiveWindow.LargeScroll([int]$amount, 0, 0, 0) }
            else { $w.ActiveWindow.LargeScroll(0, [int]$amount, 0, 0) }
        }
        else {
            if ($direction -eq 'down') { $w.ActiveWindow.SmallScroll([int]$amount, 0, 0, 0) }
            else { $w.ActiveWindow.SmallScroll(0, [int]$amount, 0, 0) }
        }
        Send-Result $idMensaje @{ scrolled = $direction; amount = [int]$amount; kind = $kind }
}

$global:Comandos['view_mode'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Com { Get-WordInstance }
        $mode = Get-Prop $argumentos 'mode'
        $map = @{
            'print' = $wdPrintView; 'normal' = $wdNormalView; 'outline' = $wdOutlineView
            'web' = $wdWebView; 'reading' = $wdReadingView; 'preview' = $wdPrintPreview
            'master' = $wdMasterView
        }
        if ($mode) {
            if (-not $map.ContainsKey($mode)) { throw "Modo no valido: $mode" }
            Invoke-Com { $w.ActiveWindow.View.Type = $map[$mode] }
        }
        $zoom = Get-Prop $argumentos 'zoom'
        if ($null -ne $zoom) {
            if ($zoom -lt 10 -or $zoom -gt 500) { throw 'El zoom debe estar entre 10 y 500' }
            Invoke-Com { $w.ActiveWindow.View.Zoom.Percentage = [int]$zoom }
        }
        $rulers = Get-Prop $argumentos 'rulers'
        if ($null -ne $rulers) { Try-Com { $w.ActiveWindow.View.ShowRulers = [bool]$rulers } }
        $marks = Get-Prop $argumentos 'formattingMarks'
        if ($null -ne $marks) { Try-Com { $w.ActiveWindow.View.ShowFormatText = $true; $w.ActiveWindow.View.ShowAll = [bool]$marks } }
        Send-Result $idMensaje @{ mode = $mode; zoom = $zoom; viewType = $w.ActiveWindow.View.Type }
}

$global:Comandos['document_activate'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Com { Get-WordInstance }
        $name = Get-Prop $argumentos 'name'
        $index = Get-Prop $argumentos 'index'
        $target = $null
        if ($name) {
            foreach ($d in $w.Documents) { if ($d.Name -eq [string]$name) { $target = $d; break } }
        } elseif ($null -ne $index) {
            if ([int]$index -ge 1 -and [int]$index -le $w.Documents.Count) {
                $target = $w.Documents.Item([int]$index)
            }
        }
        if (-not $target) { throw 'Documento no encontrado' }
        Invoke-Com { $target.Activate() }
        Send-Result $idMensaje @{ activated = $target.Name; path = $target.FullName }
}
