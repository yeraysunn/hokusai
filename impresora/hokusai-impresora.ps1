# HOKUSAI - impresora de tickets para los pedidos de la web (Windows + Xprinter por USB)
#
# Que hace: pregunta a la web cada pocos segundos si han entrado pedidos y manda cada ticket
# directamente a la impresora (ESC/POS en crudo, sin Chrome ni ventanas de imprimir).
#
# Uso: doble clic en "Hokusai-impresora.bat". La primera vez pregunta la clave, la impresora y el
# papel, lo guarda en config.json (en esta misma carpeta) y saca un ticket de prueba.
# Con la ventana abierta:  P = ticket de prueba   C = cambiar la configuracion
#
# OJO: este archivo va sin acentos a proposito (Windows PowerShell 5 los lee mal sin BOM).
# Si lo cambias, vuelve a generar el zip:  cd impresora && zip -j hokusai-impresora.zip hokusai-impresora.ps1 Hokusai-impresora.bat
param([switch]$Configurar)

$ErrorActionPreference = 'Stop'
$Version = '1.0'
$Script = $MyInvocation.MyCommand.Path
$Carpeta = Split-Path -Parent $Script
$ConfigFile = Join-Path $Carpeta 'config.json'
$LogFile = Join-Path $Carpeta 'impresora.log'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}
try { $Host.UI.RawUI.WindowTitle = 'Hokusai impresora' } catch {}

function Decir([string]$txt, [string]$color = 'Gray') {
  $l = (Get-Date -Format 'dd/MM HH:mm:ss') + '  ' + $txt
  Write-Host $l -ForegroundColor $color
  try {
    if ((Test-Path $LogFile) -and ((Get-Item $LogFile).Length -gt 1MB)) { Remove-Item $LogFile -Force }
    Add-Content -Path $LogFile -Value $l -Encoding UTF8
  } catch {}
}

# Solo una copia abierta a la vez: dos copias sacarian cada ticket dos veces
$creado = $false
$mutex = New-Object System.Threading.Mutex($true, 'HokusaiImpresora', [ref]$creado)
if (-not $creado) {
  Write-Host 'Hokusai impresora ya esta abierto en este ordenador (mira la barra de tareas).' -ForegroundColor Yellow
  Start-Sleep -Seconds 5
  exit 0
}

# --- Envio en crudo a la cola de impresion de Windows (winspool) ---
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class HokusaiRaw {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public class DOCINFOW {
    [MarshalAs(UnmanagedType.LPWStr)] public string pDocName;
    [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile;
    [MarshalAs(UnmanagedType.LPWStr)] public string pDataType;
  }
  [DllImport("winspool.drv", EntryPoint = "OpenPrinterW", SetLastError = true, CharSet = CharSet.Unicode, ExactSpelling = true)]
  static extern bool OpenPrinter(string pPrinterName, out IntPtr phPrinter, IntPtr pDefault);
  [DllImport("winspool.drv", SetLastError = true, ExactSpelling = true)]
  static extern bool ClosePrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", EntryPoint = "StartDocPrinterW", SetLastError = true, CharSet = CharSet.Unicode, ExactSpelling = true)]
  static extern int StartDocPrinter(IntPtr hPrinter, int level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFOW di);
  [DllImport("winspool.drv", SetLastError = true, ExactSpelling = true)]
  static extern bool EndDocPrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", SetLastError = true, ExactSpelling = true)]
  static extern bool StartPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", SetLastError = true, ExactSpelling = true)]
  static extern bool EndPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", SetLastError = true, ExactSpelling = true)]
  static extern bool WritePrinter(IntPtr hPrinter, byte[] pBytes, int dwCount, out int dwWritten);

  public static void Enviar(string impresora, byte[] datos, string nombre) {
    IntPtr h;
    if (!OpenPrinter(impresora, out h, IntPtr.Zero))
      throw new Exception("No se puede abrir la impresora \"" + impresora + "\" (error " + Marshal.GetLastWin32Error() + "). Esta encendida y sale en Impresoras de Windows?");
    try {
      DOCINFOW di = new DOCINFOW();
      di.pDocName = nombre;
      di.pDataType = "RAW";
      if (StartDocPrinter(h, 1, di) == 0) throw new Exception("La impresora no acepta el ticket (StartDocPrinter, error " + Marshal.GetLastWin32Error() + ")");
      try {
        if (!StartPagePrinter(h)) throw new Exception("La impresora no acepta el ticket (StartPagePrinter, error " + Marshal.GetLastWin32Error() + ")");
        int escritos;
        bool ok = WritePrinter(h, datos, datos.Length, out escritos);
        int e = Marshal.GetLastWin32Error();
        EndPagePrinter(h);
        if (!ok || escritos != datos.Length) throw new Exception("No se pudo enviar el ticket (WritePrinter, error " + e + ")");
      } finally { EndDocPrinter(h); }
    } finally { ClosePrinter(h); }
  }
}
'@

function Impresoras {
  try { return @(Get-CimInstance -ClassName Win32_Printer | Sort-Object Name | ForEach-Object { $_.Name }) }
  catch { return @(Get-WmiObject -Class Win32_Printer | Sort-Object Name | ForEach-Object { $_.Name }) }
}

function Preguntar([string]$texto, [string]$defecto = '') {
  $p = $texto
  if ($defecto) { $p = $texto + ' [' + $defecto + ']' }
  $r = Read-Host $p
  if ([string]::IsNullOrWhiteSpace($r)) { return $defecto }
  return $r.Trim()
}

function Pedir([string]$ruta) {
  return Invoke-RestMethod -Uri ($script:Cfg.web + $ruta) -Headers @{ 'x-impresora-key' = $script:Cfg.clave } -TimeoutSec 25
}

function Imprimir-Prueba {
  $r = Pedir ('/api/impresora/cola?prueba=1&ancho=' + $script:Cfg.ancho)
  foreach ($t in @($r.tickets)) { [HokusaiRaw]::Enviar($script:Cfg.impresora, [Convert]::FromBase64String($t.escpos), 'Hokusai prueba') }
  Decir 'Ticket de prueba enviado a la impresora.' 'Green'
}

function Arranque-Automatico {
  $sh = New-Object -ComObject WScript.Shell
  $lnk = $sh.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Startup')) 'Hokusai impresora.lnk'))
  $lnk.TargetPath = 'powershell.exe'
  $lnk.Arguments = '-NoProfile -ExecutionPolicy Bypass -File "' + $Script + '"'
  $lnk.WorkingDirectory = $Carpeta
  $lnk.WindowStyle = 7
  $lnk.Description = 'Imprime los pedidos de la web de Hokusai'
  $lnk.Save()
}

function Configurar-Todo {
  Write-Host ''
  Write-Host '=============================================' -ForegroundColor Yellow
  Write-Host '  HOKUSAI - instalar la impresora de tickets ' -ForegroundColor Yellow
  Write-Host '=============================================' -ForegroundColor Yellow
  Write-Host ''
  $webDef = 'https://hokusaisalou.com'; $claveDef = ''; $anchoDef = '80'
  if ($script:Cfg) { $webDef = $script:Cfg.web; $claveDef = $script:Cfg.clave; if ($script:Cfg.ancho -eq 32) { $anchoDef = '58' } }

  $web = (Preguntar 'Direccion de la web' $webDef).TrimEnd('/')
  if ($claveDef) { $clave = Preguntar 'Clave de la impresora (Enter = dejar la que hay)' $claveDef }
  else { $clave = Preguntar 'Pega la clave de la impresora (te la da quien lleva la web) y pulsa Enter' }
  if (-not $clave) { throw 'Sin clave no puedo conectarme a la web.' }

  $lista = @(Impresoras)
  if ($lista.Count -eq 0) { throw 'Windows no tiene ninguna impresora instalada. Instala primero la Xprinter (que salga en Impresoras y escaneres).' }
  Write-Host ''
  Write-Host 'Impresoras de este ordenador:' -ForegroundColor Cyan
  $sugerida = 1; $hay = $false
  for ($i = 0; $i -lt $lista.Count; $i++) {
    $marca = ''
    if ($lista[$i] -match 'XP-|Xprinter|POS|58|80|Receipt|Ticket|Termica|Thermal') { $marca = '   <-- parece la de tickets'; if (-not $hay) { $sugerida = $i + 1; $hay = $true } }
    Write-Host ('  ' + ($i + 1) + ') ' + $lista[$i] + $marca)
  }
  Write-Host ''
  $n = 0
  while ($n -lt 1 -or $n -gt $lista.Count) {
    $r = Preguntar 'Numero de la impresora de tickets' ([string]$sugerida)
    [void][int]::TryParse($r, [ref]$n)
  }
  $papel = Preguntar 'Papel de 80 mm o de 58 mm? Escribe 80 o 58' $anchoDef
  $ancho = 48
  if ($papel -match '58') { $ancho = 32 }

  $script:Cfg = [pscustomobject]@{ web = $web; clave = $clave; impresora = $lista[$n - 1]; ancho = $ancho }
  $script:Cfg | ConvertTo-Json | Set-Content -Path $ConfigFile -Encoding UTF8
  Decir ('Configuracion guardada. Impresora: ' + $script:Cfg.impresora + ' - papel ' + $papel + ' mm') 'Green'

  Write-Host ''
  Write-Host 'Voy a sacar un ticket de prueba...' -ForegroundColor Cyan
  try {
    Imprimir-Prueba
    Write-Host 'Si NO ha salido el ticket o salen letras raras, pulsa C con la ventana abierta y elige otra impresora.' -ForegroundColor Yellow
  } catch {
    Decir ('No ha salido la prueba: ' + $_.Exception.Message) 'Red'
    if ($_.Exception.Message -match '403') { Write-Host 'La clave no es correcta. Pulsa C para volver a ponerla.' -ForegroundColor Yellow }
  }
  Write-Host ''
  $auto = Preguntar 'Abrir este programa solo cada vez que se encienda el ordenador? (S/N)' 'S'
  if ($auto -match '^[sSyY]') {
    try { Arranque-Automatico; Decir 'Listo: se abrira solo al encender el ordenador.' 'Green' }
    catch { Decir ('No pude crear el acceso directo de arranque: ' + $_.Exception.Message) 'Red' }
  }
  Write-Host ''
}

# --- Arranque ---
$script:Cfg = $null
if (Test-Path $ConfigFile) { try { $script:Cfg = Get-Content -Path $ConfigFile -Raw -Encoding UTF8 | ConvertFrom-Json } catch { $script:Cfg = $null } }
if ($Configurar -or -not $script:Cfg -or -not $script:Cfg.clave -or -not $script:Cfg.impresora) {
  try { Configurar-Todo }
  catch { Write-Host ('ERROR: ' + $_.Exception.Message) -ForegroundColor Red; Read-Host 'Pulsa Enter para cerrar'; exit 1 }
}

Decir ('Hokusai impresora ' + $Version + ' en marcha. Impresora: ' + $script:Cfg.impresora) 'Green'
Write-Host 'Deja esta ventana abierta (puedes minimizarla). P = ticket de prueba   C = cambiar configuracion' -ForegroundColor Cyan

$sinConfirmar = @{}   # tickets que ya salieron pero la web aun no lo sabe: no se repiten
$conectado = $null
$falloImpresora = ''
while ($true) {
  $espera = 5
  try {
    $r = Pedir ('/api/impresora/cola?ancho=' + $script:Cfg.ancho)
    if ($conectado -ne $true) { Decir 'Conectado a la web. Esperando pedidos...' 'Green'; $conectado = $true }
    if ($r.espera) { $espera = [Math]::Max(3, [Math]::Min(60, [int]$r.espera)) }
    foreach ($t in @($r.tickets)) {
      if (-not $t) { continue }
      $id = [int]$t.id
      if (-not $sinConfirmar.ContainsKey($id)) {
        try { [HokusaiRaw]::Enviar($script:Cfg.impresora, [Convert]::FromBase64String($t.escpos), ('Hokusai pedido ' + $id)) }
        catch {
          # La impresora no responde (apagada, sin papel, desenchufada): se avisa una vez y se reintenta en la siguiente vuelta
          if ($falloImpresora -ne $_.Exception.Message) { $falloImpresora = $_.Exception.Message; Decir ('NO SALE EL TICKET #' + $id + ': ' + $falloImpresora) 'Red' }
          break
        }
        $falloImpresora = ''
        $sinConfirmar[$id] = $true
        Decir ('Ticket del pedido #' + $id + ' enviado a la impresora.') 'White'
      }
      Invoke-RestMethod -Method Post -Uri ($script:Cfg.web + '/api/impresora/cola') -Headers @{ 'x-impresora-key' = $script:Cfg.clave } -ContentType 'application/json' -Body ('{"id":' + $id + '}') -TimeoutSec 25 | Out-Null
      $sinConfirmar.Remove($id)
    }
    try { $Host.UI.RawUI.WindowTitle = 'Hokusai impresora - conectada ' + (Get-Date -Format 'HH:mm:ss') } catch {}
  } catch {
    $m = $_.Exception.Message
    if ($conectado -ne $false) { Decir ('Problema: ' + $m) 'Red'; if ($m -match '403') { Decir 'La clave no es correcta: pulsa C para cambiarla.' 'Yellow' } }
    $conectado = $false
    $espera = 15
    try { $Host.UI.RawUI.WindowTitle = 'Hokusai impresora - SIN CONEXION' } catch {}
  }

  # Espera atendiendo al teclado
  $fin = (Get-Date).AddSeconds($espera)
  while ((Get-Date) -lt $fin) {
    Start-Sleep -Milliseconds 400
    $tecla = $null
    try { if ([Console]::KeyAvailable) { $tecla = [Console]::ReadKey($true).Key } } catch {}
    if ($tecla -eq 'P') { try { Imprimir-Prueba } catch { Decir ('No ha salido la prueba: ' + $_.Exception.Message) 'Red' } }
    if ($tecla -eq 'C') { try { Configurar-Todo } catch { Decir ('ERROR: ' + $_.Exception.Message) 'Red' }; $conectado = $null; break }
  }
}
