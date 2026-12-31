# P3R Today (prototype)

Shows the day's plan inside Persona 3 Reload: what to do in the afternoon and evening, what to say, and the class answer.
It only reads the in-game date and draws text. It doesn't change the game's data or your save.

**Status:** works on Windows with UE4SS 4.0.0. On Steam Deck, the same version starts and loads the plan.

## Install on Windows

1. Install [UE4SS](https://github.com/UE4SS-RE/RE-UE4SS/releases) 4.0.0 into `P3R\Binaries\Win64` in the game folder.
   That leaves `dwmapi.dll` next to the game's .exe, with everything else in a `ue4ss` folder beside it.
2. In `ue4ss\UE4SS-settings.ini`, under `[EngineVersionOverride]`, set `MajorVersion = 4` and `MinorVersion = 27`.
3. Optional: in `ue4ss\Mods\mods.txt`, set UE4SS's own mods to 0. This mod doesn't need them.
4. Copy the `P3RToday` folder into `ue4ss\Mods`.
5. On the planner page, choose "Download for the game mod" and put `plan.txt` in the `P3RToday` folder.
   Or make `plan.txt` with [`p3r-plan`](../README.md#command-line).

## Install on Steam Deck

In Desktop Mode, extract the zip described in [Make a zip for another device](#make-a-zip-for-another-device) into the game's
`P3R/Binaries/Win64` folder, so `dwmapi.dll` sits beside `P3R.exe`. To find the game folder, right-click the game in Steam
and choose Manage > Browse local files. Then:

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

## Update the plan

1. Save in the game, open that save on the planner page, and choose "Download for the game mod". Or run `p3r-plan` on that save.
2. Replace `plan.txt` in the game's `ue4ss\Mods\P3RToday` folder. Keep the name exactly `plan.txt`.
3. Press F7 until the panel reappears. No restart needed.

Each device has its own copy. If the mod is already on the Deck, copy just `plan.txt` there. You don't need a new zip.

## Make a zip for another device

The zip is a copy of a working Windows install: UE4SS, its settings, the mod and the plan. In PowerShell:

```powershell
$repo = "C:\path\to\this\repo"
$game = "C:\Program Files (x86)\Steam\steamapps\common\P3R\P3R\Binaries\Win64"
$mod = "$game\ue4ss\Mods\P3RToday"

# Put the newest code and plan into the install. Skip a line if that part hasn't changed.
Copy-Item "$repo\mod\P3RToday\Scripts\main.lua" "$mod\Scripts\main.lua"
Copy-Item "$HOME\Downloads\plan.txt" "$mod\plan.txt"

# Zip it to the Desktop, leaving out the log.
tar.exe -a -c -f "$HOME\Desktop\P3RToday.zip" --exclude "UE4SS.log" -C $game dwmapi.dll ue4ss
```

Set `$repo` to your copy of this repo, and change the other paths if yours differ. If the browser saved the plan as `plan (1).txt`, use that name in the second `Copy-Item`.
Use `tar.exe`, not `Compress-Archive`: older versions of that write Windows-style paths that may not extract properly on the Deck.

`dwmapi.dll` and `ue4ss` must be at the top level of the zip, not inside another folder.

## If it doesn't work

`ue4ss\UE4SS.log` has lines starting with `[P3RToday]`. To remove everything, delete `dwmapi.dll` and the `ue4ss` folder.

## Dump the game's tables

`P3RDump` is a separate, optional mod for checking the planner against the game. It only reads the game. The table dump works in game. The script copying hasn't been run there yet, so save first.

1. Copy the `P3RDump` folder into `ue4ss\Mods`, beside `P3RToday`.
2. Start the game and load a save. After about ten seconds it writes `dump-*.tsv` files into `ue4ss\Mods\P3RDump`. F9 writes them again.
3. Delete the folder when you're done.

| File | What's in it |
|---|---|
| `dump-rank-ups.tsv` | Points, stats and flags for every rank, on both the friendship and romance routes |
| `dump-christmas.tsv` | Rank and flag needed for each Christmas Eve invitation |
| `dump-dates.tsv` | The game's calendar and holidays |
| `dump-npc-layout.tsv` | Where Social Link characters stand, for loaded areas |
| `dump-tables-loaded.tsv` | Every table in memory, to find anything still missing |
| `dump-seen.tsv` | Characters loaded at each date, time and place you visited, and whether the game had them hidden |
| `dump-script-*.bf` | The game's compiled scripts for places you visited, which switch characters on and off |
