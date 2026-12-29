# Abre o instalador, avanca pagina por pagina sem o atalho na area de trabalho
# e confere o resultado. Usado no GitHub Actions; instala de verdade.
param([string]$Setup, [string]$Pasta)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices;
public static class Jan {
  public delegate bool Cada(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(Cada c, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumChildWindows(IntPtr h, Cada c, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetDlgItem(IntPtr h, int id);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, IntPtr e);
  public struct RECT { public int L, T, R, B; }
  public static string Texto(IntPtr h) { var s = new StringBuilder(2000); GetWindowText(h, s, 2000); return s.ToString(); }
  public static string Classe(IntPtr h) { var s = new StringBuilder(200); GetClassName(h, s, 200); return s.ToString(); }
  public static string Tudo(IntPtr p) { var s = new StringBuilder(); EnumChildWindows(p, (h, l) => { if (IsWindowVisible(h)) s.AppendLine(Classe(h) + ": " + Texto(h)); return true; }, IntPtr.Zero); return s.ToString(); }
  public static IntPtr Achar(string titulo) { IntPtr a = IntPtr.Zero; EnumWindows((h, l) => { if (IsWindowVisible(h) && Classe(h) == "#32770" && Texto(h).Contains(titulo)) { a = h; return false; } return true; }, IntPtr.Zero); return a; }
  public static IntPtr Filho(IntPtr p, string texto) { IntPtr a = IntPtr.Zero; EnumChildWindows(p, (h, l) => { if (IsWindowVisible(h) && Texto(h).Contains(texto)) { a = h; return false; } return true; }, IntPtr.Zero); return a; }
}
'@
New-Item -ItemType Directory -Force $Pasta | Out-Null
function Esperar($oQue, $f, $tentativas = 40) { foreach ($i in 1..$tentativas) { $r = & $f; if ($r) { return $r }; Start-Sleep -Milliseconds 500 }; if ($jan) { Foto 'falha'; Write-Host ([Jan]::Tudo($jan)); Stop-Process $p -Force }; throw "Nao apareceu: $oQue" }
# Mouse de verdade, no meio do botao, como uma pessoa faria.
function Clicar($h) {
  [Jan]::SetForegroundWindow($jan) | Out-Null; Start-Sleep -Milliseconds 200
  $r = New-Object Jan+RECT; [Jan]::GetWindowRect($h, [ref]$r) | Out-Null
  [Jan]::SetCursorPos([int](($r.L + $r.R) / 2), [int](($r.T + $r.B) / 2)) | Out-Null; Start-Sleep -Milliseconds 100
  [Jan]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 60; [Jan]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero)
}
function Foto($nome) {
  [Jan]::SetForegroundWindow($jan) | Out-Null; Start-Sleep -Milliseconds 700
  $r = New-Object Jan+RECT; [Jan]::GetWindowRect($jan, [ref]$r) | Out-Null
  $b = New-Object Drawing.Bitmap ($r.R - $r.L), ($r.B - $r.T)
  [Drawing.Graphics]::FromImage($b).CopyFromScreen($r.L, $r.T, 0, 0, $b.Size)
  $b.Save((Join-Path (Resolve-Path $Pasta) "$nome.png"))
  Write-Host "ok pagina $nome"
  # Tambem no registro, para ver sem baixar o artefato.
  $m = New-Object IO.MemoryStream; $b.Save($m, [Drawing.Imaging.ImageFormat]::Png)
  Write-Host "::group::foto $nome"; Write-Host ("FOTO $nome " + [Convert]::ToBase64String($m.ToArray())); Write-Host '::endgroup::'
}
$p = Start-Process $Setup -PassThru
$jan = Esperar 'a janela do instalador' { $h = [Jan]::Achar('CDU 738'); if ($h -ne [IntPtr]::Zero) { $h } }
$paginas = @(
  @('1-boas-vindas', 'This wizard'), @('2-licenca', 'Agree'), @('3-pasta', 'Choose Install Location'), @('4-opcoes', 'desktop shortcut')
)
foreach ($pg in $paginas) {
  Esperar $pg[0] { [Jan]::Filho($jan, $pg[1]) -ne [IntPtr]::Zero } | Out-Null
  if ($pg[0] -eq '4-opcoes') { Foto $pg[0]; Clicar ([Jan]::Filho($jan, 'desktop shortcut')); Start-Sleep -Milliseconds 300 } else { Foto $pg[0] }
  Clicar ([Jan]::GetDlgItem($jan, 1))
  Esperar "sair da pagina $($pg[0])" { [Jan]::Filho($jan, $pg[1]) -eq [IntPtr]::Zero } | Out-Null
}
Foto '5-instalando'
Esperar 'o final' { [Jan]::Filho($jan, 'Ready to fly') -ne [IntPtr]::Zero } 180 | Out-Null
Foto '6-final'
if (!(Test-Path "$env:ProgramFiles\CDU 738\CDU 738.exe")) { throw 'O app nao foi instalado' }
if ((Test-Path "$env:PUBLIC\Desktop\CDU 738.lnk") -or (Test-Path "$env:USERPROFILE\Desktop\CDU 738.lnk")) { throw 'Criou o atalho que a pessoa desmarcou' }
Clicar ([Jan]::GetDlgItem($jan, 1))
Esperar 'o app abrir no final' { Get-Process 'CDU 738' -ErrorAction SilentlyContinue } | Out-Null
Write-Host 'ok abriu o app no final'
Get-Process 'CDU 738' | Stop-Process -Force
