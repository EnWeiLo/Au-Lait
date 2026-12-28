; Au Lait's installer: for this user alone, in one place, no questions. The app
; runs it again with "--updated /S --force-run" to update itself.
Unicode true
!include MUI2.nsh
!include FileFunc.nsh
!include LogicLib.nsh
!insertmacro GetParameters
!insertmacro GetOptions

!define APP "Au Lait"
!define EXE "Au Lait.exe"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\com.enweilo.aulait"

Name "${APP}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Au Lait"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 64
ShowInstDetails nevershow
ShowUninstDetails nevershow
BrandingText "${APP} ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APP}"
VIAddVersionKey "FileDescription" "${APP}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "GPL-3.0"

!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "TradChinese"

Var Updated
Var Run

!macro CloseApp
  ; Asked first and given a moment; only then made to.
  nsExec::Exec 'taskkill /IM "${EXE}"'
  Pop $0
  StrCpy $1 0
  ${Do}
    nsExec::ExecToStack 'cmd /c tasklist /NH /FI "IMAGENAME eq ${EXE}" | find /I "${EXE}"'
    Pop $0
    Pop $2
    ${If} $0 != 0
      ${ExitDo}
    ${EndIf}
    IntOp $1 $1 + 1
    ${If} $1 == 8
      nsExec::Exec 'taskkill /F /T /IM "${EXE}"'
      Pop $0
    ${ElseIf} $1 > 16
      ${ExitDo}
    ${EndIf}
    Sleep 500
  ${Loop}
!macroend

Function .onInit
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\Au Lait"
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "--updated" $1
  ${IfNot} ${Errors}
    StrCpy $Updated 1
  ${EndIf}
  ClearErrors
  ${GetOptions} $0 "--force-run" $1
  ${IfNot} ${Errors}
    StrCpy $Run 1
  ${EndIf}
  ClearErrors
FunctionEnd

Section
  !insertmacro CloseApp
  SetOutPath "$INSTDIR"
  ; What the last version had and this one may not.
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  SetOverwrite on
  File /r "${DIR}\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortCut "$SMPROGRAMS\Au Lait.lnk" "$INSTDIR\${EXE}"
  ${If} $Updated != 1
    CreateShortCut "$DESKTOP\Au Lait.lnk" "$INSTDIR\${EXE}"
  ${EndIf}
  WriteRegStr HKCU "${KEY}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${KEY}" "Publisher" "EnWeiLo"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  ${If} ${Silent}
  ${AndIf} $Run == 1
    Exec '"$INSTDIR\${EXE}"'
  ${EndIf}
SectionEnd

Section Uninstall
  !insertmacro CloseApp
  ; Only ever the folder it was installed in. Songs and settings are left.
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\Au Lait"
  RMDir /r "$INSTDIR"
  Delete "$SMPROGRAMS\Au Lait.lnk"
  Delete "$DESKTOP\Au Lait.lnk"
  DeleteRegKey HKCU "${KEY}"
SectionEnd
