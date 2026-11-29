# word_server.ps1 - Servidor COM persistente para Microsoft Word
# Protocolo: lee lineas JSON  {id, command, args} de stdin
#            escribe lineas JSON {id, ok, data|error} a stdout
# El proceso permanece vivo, manteniendo la instancia de Word y el documento abierto.
#
# IMPORTANTE: este archivo debe mantenerse 100% ASCII (sin acentos ni emojis).
# PowerShell 5.1 lee los .ps1 sin BOM como ANSI y corromperia cualquier caracter
# no-ASCII, rompiendo comparaciones como la de estilos localizados.

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::InputEncoding = [System.Text.Encoding]::UTF8

$global:Word = $null

# ----------------------------------------------------------------------------
# Carga de modulos
# ----------------------------------------------------------------------------
$global:Comandos = @{}
$rutaModulos = Join-Path $PSScriptRoot 'modulos'
foreach ($archivo in (Get-ChildItem -Path $rutaModulos -Filter '*.ps1' | Sort-Object Name)) {
    . $archivo.FullName
}

# ----------------------------------------------------------------------------
# Despachador: lee una linea JSON, ejecuta el comando y escribe la respuesta
# ----------------------------------------------------------------------------
while ($true) {
    $linea = [Console]::In.ReadLine()
    if ($null -eq $linea) { break }
    if ($linea.Trim() -eq '') { continue }
    try {
        $peticion = $linea | ConvertFrom-Json
        $comando = $peticion.command
        $idMensaje = $peticion.id
        $argumentos = $peticion.args

        if ($global:Comandos.ContainsKey($comando)) {
            & $global:Comandos[$comando] $idMensaje $argumentos
        }
        else {
            Send-Error $idMensaje "Comando desconocido: $comando"
        }
    }
    catch {
        # Si el JSON malformado impide leer la peticion, $peticion es null y no
        # hay id: responder con id 0 para que la conexion siga rastreable.
        $id = if ($null -ne $peticion) { $peticion.id } else { 0 }
        Send-Error $id ($_.Exception.Message)
    }
}
