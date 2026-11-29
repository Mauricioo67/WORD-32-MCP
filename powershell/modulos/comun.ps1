# ----------------------------------------------------------------------------
# Utilidades
# ----------------------------------------------------------------------------
# Profundidad de ConvertTo-Json: 16 cubre con margen cualquier respuesta COM
# (documentos, tablas, listas anidadas); -Depth 10 omitia datos anidados.
$global:ProfundidadJson = 16

function Send-Result {
    param($idMensaje, $Data)
    $obj = @{ id = $idMensaje; ok = $true; data = $Data }
    [Console]::Out.WriteLine(($obj | ConvertTo-Json -Compress -Depth $global:ProfundidadJson))
}

function Send-Error {
    param($idMensaje, $Message)
    $obj = @{ id = $idMensaje; ok = $false; error = $Message }
    [Console]::Out.WriteLine(($obj | ConvertTo-Json -Compress -Depth $global:ProfundidadJson))
}

# ----------------------------------------------------------------------------
# Deteccion de Word: misma fuente de verdad que Node
# El CLSID del servidor COM y las rutas candidatas de WINWORD.EXE viven en
# config/deteccion-word.json. Tambien los lee src/infraestructura/
# resolvedor-powershell.js, asi que una ruta nueva se anade una sola vez.
# ----------------------------------------------------------------------------
$global:RutaDeteccionWord = (Join-Path $PSScriptRoot '..\..\config\deteccion-word.json')

function Get-DeteccionWord {
    try {
        if (-not (Test-Path -LiteralPath $global:RutaDeteccionWord)) { return $null }
        $texto = Get-Content -LiteralPath $global:RutaDeteccionWord -Raw
        return ($texto | ConvertFrom-Json)
    }
    catch { return $null }
}

# Busca WINWORD.EXE: primero las rutas declaradas, luego el registro COM de la
# vista de ESTE proceso (32 o 64 bits) y por ultimo el PATH.
function Find-WordExe {
    $cfg = Get-DeteccionWord
    if ($cfg) {
        foreach ($c in @($cfg.rutasWord)) {
            if ($c -and (Test-Path $c)) { return $c }
        }
    }
    if ($cfg -and $cfg.clsid) {
        try {
            $key = "HKLM:\SOFTWARE\Classes\CLSID\$($cfg.clsid)\LocalServer32"
            $valor = (Get-ItemProperty -LiteralPath $key -ErrorAction Stop).'(default)'
            if ($valor) {
                $ruta = (($valor -replace '"', '') -split '\s+/')[0].Trim()
                if ($ruta -and (Test-Path $ruta)) { return $ruta }
            }
        }
        catch { }
    }
    $cmd = Get-Command winword.exe -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    return $null
}

function Kill-AllWord {
    # SoloPid > 0: matar SOLO ese proceso (instancia que lanzo este puente).
    # Sin SoloPid: matar todos los WINWORD del equipo (solo kill_word explicito).
    param([int]$SoloPid = 0)
    $procs = @((Get-Process -Name "WINWORD" -ErrorAction SilentlyContinue))
    if ($SoloPid -gt 0) { $procs = @($procs | Where-Object { $_.Id -eq $SoloPid }) }
    if ($procs.Count -gt 0) {
        foreach ($p in $procs) {
            try { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } catch { }
        }
        Start-Sleep -Milliseconds 2000
    }
    $global:Word = $null
    $global:WordType = $null
    if ($SoloPid -gt 0 -and $procs.Count -gt 0) { $global:InicioWordPid = $null }
}

# Busca el ensamblado de Interop de Word (evita cargar la typelib via COM)
function Find-WordInterop {	    # Rutas tipicas del Office C2R Interop
	    @(
	        'C:\Program Files\Microsoft Office\Root\Office16\INTERMAP.DLL',

        'C:\Program Files\Microsoft Office\Office16\INTERMAP.DLL',
        'C:\Program Files (x86)\Microsoft Office\Office16\INTERMAP.DLL'
    )
    # Buscar en el GAC (Global Assembly Cache)
    $gacPaths = @(
        "$env:SystemRoot\Microsoft.NET\assembly\GAC_MSIL\Microsoft.Office.Interop.Word\v4.0_16.0.0.0__71e9bce111e9429c\Microsoft.Office.Interop.Word.dll",
        "$env:SystemRoot\assembly\GAC_MSIL\Microsoft.Office.Interop.Word\16.0.0.0__71e9bce111e9429c\Microsoft.Office.Interop.Word.dll"
    )
    foreach ($p in $gacPaths) {
        if (Test-Path $p) { return $p }
    }
    # Buscar en el registro de Office
    $officePath = $null
    try {
        $hklm = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Office\ClickToRun\Configuration' -ErrorAction SilentlyContinue
        if ($hklm -and $hklm.InstallPath) {
            $officePath = $hklm.InstallPath
        }
    } catch { }
    if (-not $officePath) {
        try {
            $hklm = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Office\16.0\Common\InstallRoot' -ErrorAction SilentlyContinue
            if ($hklm -and $hklm.Path) {
                $officePath = $hklm.Path
            }
        } catch { }
    }
    if ($officePath) {
        # Buscar el DLL de Interop en el directorio de Office
        $searchPaths = @(
            "$officePath\Office16",
            "$officePath",
            (Join-Path $officePath '..\Office16'),
            (Join-Path $officePath '..')
        )
        foreach ($sp in $searchPaths) {
            $interopDll = Join-Path $sp 'Microsoft.Office.Interop.Word.dll'
            if (Test-Path $interopDll) { return $interopDll }
        }
    }
    return $null
}

function Get-WordInstance {
    # Si ya tenemos una referencia, verificar que sigue viva.
    # Word puede rechazar llamadas momentaneamente (RPC_E_CALL_REJECTED) cuando esta
    # ocupado (repaginacion, cuadros de dialogo internos). Ante ese error NO hay que
    # descartar la referencia: GetActiveObject contra un Word ocupado se BLOQUEA.
    if ($null -ne $global:Word) {
        $alive = $false
        for ($i = 0; $i -lt 50; $i++) {
            try {
                [void]$global:Word.Name
                $alive = $true
                break
            }
            catch {
                $m = $_.Exception.Message
                if ($m -match 'RPC|rechazada|rejected|message filter|MessageFilter|ocupado|busy') {
                    Start-Sleep -Milliseconds 100
                    continue
                }
                break
            }
        }
        if ($alive) { return $global:Word }
        $global:Word = $null
    }

    # 1) Intentar via GetActiveObject (funciona si la typelib esta registrada)
    try {
        $global:Word = [System.Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
        return $global:Word
    }
    catch {
        # TYPE_E_CANTLOADLIBRARY u otro error COM
        # No podemos usar este metodo, intentar alternativa
    }

    # 2) Alternativa: cargar el ensamblado de Interop directamente
    if ($null -eq $global:WordType) {
        $interopDll = Find-WordInterop
        if ($interopDll) {
            try {
                Add-Type -Path $interopDll -ErrorAction Stop
                $global:WordType = [Microsoft.Office.Interop.Word.ApplicationClass]
            }
            catch {
                # Si falla, intentar via reflection
                try {
                    $asm = [System.Reflection.Assembly]::LoadFrom($interopDll)
                    $global:WordType = $asm.GetType('Microsoft.Office.Interop.Word.ApplicationClass')
                }
                catch {
                    $global:WordType = $null
                }
            }
        }
    }

    if ($null -ne $global:WordType) {
        # Intentar crear instancia via el tipo cargado
        try {
            $global:Word = [Activator]::CreateInstance($global:WordType)
            return $global:Word
        }
        catch {
            $global:Word = $null
        }
    }

    # 3) Si hay procesos WINWORD pero ninguno acepta la conexion, NO matar nada:
    # podria ser el Word del usuario con documentos sin guardar. Reintentar con
    # paciencia (arranques lentos) y, si sigue sin conectar, fallar con un
    # mensaje accionable: solo kill_word explicito destruye procesos.
    $conProcesos = @(Get-Process -Name "WINWORD" -ErrorAction SilentlyContinue).Count -gt 0
    if ($conProcesos) {
        for ($i = 0; $i -lt 20; $i++) {
            Start-Sleep -Milliseconds 500
            try {
                $global:Word = [System.Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
                if ($null -ne $global:Word) { return $global:Word }
            }
            catch {
                # Seguir esperando
            }
            if ($null -ne $global:WordType -and ($i % 5 -eq 0) -and $i -gt 5) {
                try {
                    $global:Word = [Activator]::CreateInstance($global:WordType)
                    if ($null -ne $global:Word) { return $global:Word }
                }
                catch { }
            }
        }
        throw 'Hay procesos de WINWORD en ejecucion pero ninguno acepta la conexion COM (Word puede estar ocupado, bloqueado o ser el Word del usuario con cambios sin guardar). Cierra Word manualmente, o usa kill_word si aceptas perder trabajo sin guardar.'
    }

    # 4) Sin ningun proceso WINWORD: levantar uno limpio (esta instancia es
    # nuestra; se recuerda su PID para que la recuperacion solo mate este).
    $exe = Find-WordExe
    if (-not $exe) {
        throw 'No se encontro WINWORD.EXE. Instala Microsoft Office.'
    }
    # Lanzar con /Automation para forzar registro en ROT
    $procesoNuevo = Start-Process $exe -ArgumentList '/Automation' -PassThru
    $global:InicioWordPid = if ($procesoNuevo) { $procesoNuevo.Id } else { $null }

    # Esperar a que Word aparezca en el ROT (hasta 40 segundos)
    for ($i = 0; $i -lt 80; $i++) {
        Start-Sleep -Milliseconds 500
        try {
            $global:Word = [System.Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
            if ($null -ne $global:Word) {
                return $global:Word
            }
        }
        catch {
            # Seguir esperando
        }
        # Si tenemos el tipo, intentar via CreateInstance cada 5 segundos
        if ($null -ne $global:WordType -and ($i % 5 -eq 0) -and $i -gt 5) {
            try {
                $global:Word = [Activator]::CreateInstance($global:WordType)
                if ($null -ne $global:Word) {
                    return $global:Word
                }
            }
            catch { }
        }
    }
    throw 'No se pudo conectar con Word. Verifica que Office este instalado correctamente.'
}

function Get-Doc {
    $w = Get-WordInstance
    if ($w.Documents.Count -eq 0) {
        throw 'No hay ningun documento abierto. Usa document_create o document_open primero.'
    }
    return $w.ActiveDocument
}

# Deteca la clase de errores que indican una conexion COM rota o ocupada.
function Test-ComRoto {
    param([string]$Mensaje)
    return ($Mensaje -match 'RPC|80010108|80029C4A|CANTLOADLIBRARY|disconnected|no longer available|closed|No se puede convertir|Call was rejected|The message filter')
}

function Invoke-Safe {
    param([scriptblock]$Script, [int]$idMensaje)
    try {
        return & $Script
    }
    catch {
        $msg = $_.Exception.Message
        if (Test-ComRoto $msg) {
            # COM roto: descartar la referencia muerta y reconectar SIN destruir
            # procesos: el Word vivo podria ser el del usuario con cambios sin
            # guardar. Solo si la instancia muerta la lanzamos nosotros (PID
            # conocido) se limpia, y solo ese proceso.
            $global:Word = $null
            try {
                [void](Get-WordInstance)
                return & $Script
            }
            catch {
                if ($global:InicioWordPid) {
                    Kill-AllWord -SoloPid $global:InicioWordPid
                    try {
                        [void](Get-WordInstance)
                        return & $Script
                    }
                    catch {
                        throw $_.Exception
                    }
                }
                throw
            }
        }
        throw
    }
}

function Convert-Color {
    # "#RRGGBB" o "RRGGBB" -> BGR int de Word
    param([string]$Hex)
    if (-not $Hex) { return $null }
    $h = $Hex.TrimStart('#')
    if ($h.Length -ne 6) { throw "Color invalido: $Hex (usa formato #RRGGBB)" }
    $r = [Convert]::ToInt32($h.Substring(0, 2), 16)
    $g = [Convert]::ToInt32($h.Substring(2, 2), 16)
    $b = [Convert]::ToInt32($h.Substring(4, 2), 16)
    return ($r + $g * 256 + $b * 65536)
}

function Convert-HexColor {
    param($Bgr)
    if ($null -eq $Bgr) { return $null }
    $r = $Bgr -band 255
    $g = ($Bgr -shr 8) -band 255
    $b = ($Bgr -shr 16) -band 255
    return ('#{0:X2}{1:X2}{2:X2}' -f $r, $g, $b)
}

function Get-Prop {
    param($Obj, [string]$Name)
    if ($Obj.PSObject.Properties[$Name]) { return $Obj.$Name }
    return $null
}

# Convierte una ruta relativa en absoluta contra el directorio desde donde se
# arranco el servidor (la carpeta del agente que invoco al servidor MCP).
# Word resuelve las rutas relativas contra su propio directorio, no contra el
# del agente, asi que hay que normalizarlas antes de Open/SaveAs.
function Resolve-McpRuta {
    param([string]$Ruta)
    if ([string]::IsNullOrWhiteSpace($Ruta)) { return $Ruta }
    try {
        if ([System.IO.Path]::IsPathRooted($Ruta)) {
            return [System.IO.Path]::GetFullPath($Ruta)
        }
        $base = (Get-Location).Path
        return [System.IO.Path]::GetFullPath((Join-Path $base $Ruta))
    } catch {
        return $Ruta
    }
}

# Normaliza un texto a ASCII minusculas (quita acentos) para comparar estilos
# sin depender del idioma de Word (evita problemas de encoding en PS 5.1)
function Convert-ToAscii {
    param([string]$s)
    if ([string]::IsNullOrEmpty($s)) { return $s }
    $norm = $s.Normalize([Text.NormalizationForm]::FormD)
    $sb = New-Object System.Text.StringBuilder
    foreach ($ch in $norm.ToCharArray()) {
        if ([Globalization.CharUnicodeInfo]::GetUnicodeCategory($ch) -ne [Globalization.UnicodeCategory]::NonSpacingMark) {
            [void]$sb.Append($ch)
        }
    }
    return $sb.ToString().ToLowerInvariant()
}

function Resolve-StyleName {
    param($Doc, [string]$Name)
    if ([string]::IsNullOrWhiteSpace($Name)) { throw 'Falta el parametro style' }
    $target = (Convert-ToAscii $Name).Trim()
    # 1) Mapa ingles -> nombre local, verificado contra el Word instalado.
    $key = switch ($target) {
        'heading 1' { 'titulo 1' }
        'heading 2' { 'titulo 2' }
        'heading 3' { 'titulo 3' }
        'heading 4' { 'titulo 4' }
        'heading 5' { 'titulo 5' }
        'heading 6' { 'titulo 6' }
        'title'     { 'titulo' }
        'subtitle'  { 'subtitulo' }
        'table grid' { 'tabla con cuadricula' }
        'no spacing' { 'sin espaciado' }
        'quote'     { 'cita' }
        'intense quote' { 'cita destacada' }
        default     { '' }
    }
    # 2) Una sola pasada por NameLocal (target o mapeado).
    # NUNCA leer .Name dentro del bucle: en este equipo cada lectura cuesta
    # ~200 ms y un recorrido completo supera los 70 s, suficiente para agotar
    # el tiempo del cliente MCP (timeout -32001). Los nombres en ingles se
    # cubren con el mapa de arriba; ver tmp/mesa-estilo2.ps1 para la medicion.
    foreach ($s in $Doc.Styles) {
        $nl = Convert-ToAscii $s.NameLocal
        if ($nl -eq $target) { return $s }
        if ($key -and $nl -eq $key) { return $s }
    }
    # 3) Intento directo final (nombres exactos que la coleccion acepta)
    try { return $Doc.Styles.Item($Name) } catch { }
    throw "Estilo no encontrado: $Name"
}

function Get-OpenDocuments {
    $w = Get-WordInstance
    $list = @()
    foreach ($d in $w.Documents) {
        $list += @{
            name = $d.Name
            path = $d.FullName
            words = $d.ComputeStatistics($wdStatWords)
            pages = $d.ComputeStatistics($wdStatPages)
        }
    }
    # Coma unaria: sin ella, PowerShell desenrolla la lista al devolverla y
    # document_list llegaria como objeto (con un solo documento) o null (con
    # ninguno) en vez de siempre como arreglo.
    return ,$list
}

function Select-All {
    $doc = Get-Doc
    $doc.Content.Select()
}

# Reintenta un scriptblock ante errores transitorios de COM (Word ocupado).
# Word rechaza llamadas con RPC_E_CALL_REJECTED cuando esta repaginando o
# procesando una operacion previa. Sin reintento, la operacion falla o el
# servidor se queda colgado. Solo reintenta errores transitorios: un fallo de
# arquitectura (TYPE_E_CANTLOADLIBRARY, 0x80029C4A) es permanente y reintentarlo
# solo retrasa el diagnostico.
function Invoke-Com {
    param([scriptblock]$Script, [int]$Retries = 12, [int]$DelayMs = 150)
    $attempt = 0
    while ($true) {
        try {
            return & $Script
        }
        catch {
            $msg = $_.Exception.Message
            $transient = $msg -match 'RPC_E_CALL_REJECTED|rechazada por el destinatario|Call was rejected|message filter|80010108|80010001|busy|ocupado'
            if ($transient -and $attempt -lt $Retries) {
                $attempt++
                Start-Sleep -Milliseconds $DelayMs
                continue
            }
            throw
        }
    }
}

# Ejecuta una accion COM ignorando fallos (para operaciones opcionales)
function Try-Com {
    param([scriptblock]$Script)
    try { return (Invoke-Com $Script) } catch { return $null }
}

# Estima el numero de silabas contando grupos de vocales consecutivas
# (aproximacion razonable para espanol e ingles). Se usa solo cuando Word no
# expone las metricas de legibilidad nativeamente.
function Get-SyllableEstimate {
    param([string]$Text)
    if (-not $Text) { return 0 }
    # Normalizar a ASCII: quita acentos y evita char-by-char de rangos unicode.
    # 'y' cuenta como vocal al final de palabra o entre consonantes (city, my).
    $texto = Convert-ToAscii $Text
    $vocales = '[aeiouy]+'
    $total = 0
    foreach ($palabra in ($texto -split '\s+')) {
        $limpia = $palabra -replace '[^a-z]', ''
        if (-not $limpia) { continue }
        $grupos = [regex]::Matches($limpia, $vocales, 'IgnoreCase').Count
        if ($grupos -eq 0) { $grupos = 1 }
        $total += $grupos
    }
    return $total
}
