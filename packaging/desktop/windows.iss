#ifndef AppVersion
  #define AppVersion "0.0.0"
#endif
#ifndef TargetArch
  #define TargetArch "amd64"
#endif
[Setup]
AppId={{DD9229C3-85E8-40E2-98DE-420C25C12596}
AppName=Locfin
AppVersion={#AppVersion}
DefaultDirName={localappdata}\Programs\Locfin
DefaultGroupName=Locfin
PrivilegesRequired=lowest
OutputDir=..\..\dist\desktop
OutputBaseFilename=Locfin-Desktop-windows-{#TargetArch}-setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
SetupIconFile=..\..\dist\desktop\AppIcon.ico
#if TargetArch == "arm64"
ArchitecturesAllowed=arm64
ArchitecturesInstallIn64BitMode=arm64
#else
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
#endif
UninstallDisplayIcon={app}\Locfin.exe
[Files]
Source: "..\..\dist\desktop\locfin-desktop.exe"; DestDir: "{app}"; DestName: "Locfin.exe"; Flags: ignoreversion
[Icons]
Name: "{group}\Locfin"; Filename: "{app}\Locfin.exe"
Name: "{autodesktop}\Locfin"; Filename: "{app}\Locfin.exe"; Tasks: desktopicon
[Tasks]
Name: desktopicon; Description: "Create a desktop shortcut"; Flags: unchecked
[Run]
Filename: "{app}\Locfin.exe"; Description: "Open Locfin"; Flags: nowait postinstall skipifsilent
; Do not remove ~/.locfin during uninstall. WebView2 must be installed
; beforehand; application startup never downloads it or any finance data.
