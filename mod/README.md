# P3R Today (prototype)

Shows the day's plan inside Persona 3 Reload: what to do in the afternoon and evening, what to say, and the class answer.
It only reads the in-game date and draws text. It doesn't change the game's data or your save.

**Status:** works on Windows with UE4SS 4.0.0. Not yet tried on Steam Deck.

## Install on Windows

1. Install [UE4SS](https://github.com/UE4SS-RE/RE-UE4SS/releases) 4.0.0 into `P3R\Binaries\Win64` in the game folder.
   That leaves `dwmapi.dll` next to the game's .exe, with everything else in a `ue4ss` folder beside it.
2. In `ue4ss\UE4SS-settings.ini`, under `[EngineVersionOverride]`, set `MajorVersion = 4` and `MinorVersion = 27`.
3. Optional: in `ue4ss\Mods\mods.txt`, set UE4SS's own mods to 0. This mod doesn't need them.
4. Copy the `P3RToday` folder into `ue4ss\Mods`.
5. On the planner page, choose "Download for the game mod" and put `plan.txt` in the `P3RToday` folder.

## Install on Steam Deck

Do the same in Desktop Mode. The game folder is usually
`~/.local/share/Steam/steamapps/common/P3R`. Then:

1. In Steam, open the game's Properties and set Launch Options to `WINEDLLOVERRIDES="dwmapi=n,b" %command%`.
   If another mod already has you set this for `dsound`, combine them: `WINEDLLOVERRIDES="dsound,dwmapi=n,b" %command%`.
2. In the game's controller settings, set a back button to the F7 key and another to F8.

Avoid UE4SS 3.0.x on the Deck. It made this game crash on startup under Proton.

## Use

- The panel appears for 15 seconds after school, in the evening, and before class on question days.
- **F7** shows or hides it. Showing it also re-reads `plan.txt`.
- **F8** looks ahead one day, then two, then back to today.

Position, keys and timing are at the top of `Scripts/main.lua`.
The plan goes by date only. If you do something different, save, make a new plan and replace `plan.txt`.

## If it doesn't work

`ue4ss\UE4SS.log` has lines starting with `[P3RToday]`. To remove everything, delete `dwmapi.dll` and the `ue4ss` folder.
