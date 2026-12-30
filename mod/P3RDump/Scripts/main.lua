-- P3R Dump: writes the game's own Social Link tables to text files, to check the planner's rules against.
-- Runs under UE4SS. It only reads: it never changes the game's data or your save.
--
-- It dumps by itself once, shortly after a save is loaded. F9 dumps again.
-- It also logs which Social Link characters are standing in each place you visit, which is the most direct
-- evidence of the schedule. Files go next to this mod's Scripts folder, as dump-*.tsv.
-- Remove the mod when you're done with it.

local DUMP_KEY = "F9"
local WAIT = 10 -- seconds to let the game settle before the automatic dump

---------------------------------------------------------------- Helpers
local function log(message) print("[P3RDump] " .. message .. "\n") end
local function valid(object)
    if object == nil then return false end
    local ok, result = pcall(function() return object:IsValid() end)
    return ok and result == true
end
local source = debug.getinfo(1, "S").source
local MOD_DIR = source:match("^@(.*[\\/])[Ss]cripts[\\/]") or "Mods\\P3RDump\\"

-- Numbers, booleans and names as text. Anything that can't be read becomes "?".
local function text(value)
    local kind = type(value)
    if kind == "number" or kind == "boolean" or kind == "string" then return tostring(value) end
    if value == nil then return "" end
    local ok, result = pcall(function() return value:ToString() end)
    return ok and tostring(result) or "?"
end
local function field(row, name)
    local ok, value = pcall(function() return row[name] end)
    return ok and text(value) or "?"
end
local function fullName(object)
    local ok, name = pcall(function() return object:GetFullName() end)
    return ok and name or "?"
end
local function save(name, lines)
    local file, err = io.open(MOD_DIR .. "dump-" .. name .. ".tsv", "w")
    if not file then log("Can't write dump-" .. name .. ".tsv: " .. tostring(err)); return end
    file:write(table.concat(lines, "\n"), "\n")
    file:close()
    log(string.format("Wrote dump-%s.tsv (%d rows)", name, #lines - 1))
end
local function each(array, action)
    if array == nil then return end
    array:ForEach(function(index, element) action(index, element:get()) end)
end

---------------------------------------------------------------- The game's date
local calendar
local function readGame()
    if not valid(calendar) then calendar = StaticFindObject("/Script/xrd777.Default__CldBpFuncLib") end
    if not valid(calendar) then return nil end
    local month, day = {}, {}
    if not pcall(function() calendar:GetNowTotalToDayMon(month, day) end) then return nil end
    local _, m = next(month)
    local _, d = next(day)
    m, d = tonumber(m), tonumber(d)
    if not m or not d or m < 1 or m > 12 or d < 1 or d > 31 then return nil end
    local ok, zone = pcall(function() return calendar:GetNowTimeZone() end)
    return string.format("%d-%02d-%02d", m >= 4 and 2009 or 2010, m, d), ok and tonumber(zone) or 0
end

---------------------------------------------------------------- What to dump
local RANK_UP = { "Rank", "Point", "Brain", "charm", "Courage", "Flag0", "Flag1", "Flag2", "Flag3", "major", "Minor" }

-- One row per arcana and rank, on the friendship and romance routes.
local function rankUps(handler)
    local lines = { "Arcana\tRoute\t" .. table.concat(RANK_UP, "\t") }
    each(handler.pEventDataAsset.Tables, function(arcana, tables)
        for _, route in ipairs({ "RankUpTable", "LoverRankUpTable" }) do
            each(tables[route], function(_, row)
                local out = { tostring(arcana - 1), route == "RankUpTable" and "friend" or "romance" }
                for _, name in ipairs(RANK_UP) do out[#out + 1] = field(row, name) end
                lines[#lines + 1] = table.concat(out, "\t")
            end)
        end
    end)
    save("rank-ups", lines)
end

local function christmas(handler)
    local lines = { "Index\tMailID\tRank\tFlag" }
    each(handler.pChristmasEventDataAsset.Table, function(index, row)
        local mail = row.Mail
        lines[#lines + 1] = table.concat({ index - 1, field(mail, "ID"), field(mail, "Rank"), field(mail, "flag") }, "\t")
    end)
    save("christmas", lines)
end

local function dates()
    local names = { "Month", "Day", "IsHoliday", "IsPublicHoliday", "MoonAge" }
    local lines = { table.concat(names, "\t") }
    for _, asset in ipairs(FindAllOf("CldDateDataAsset") or {}) do
        each(asset.Data, function(_, row)
            local out = {}
            for _, name in ipairs(names) do out[#out + 1] = field(row, name) end
            lines[#lines + 1] = table.concat(out, "\t")
        end)
    end
    save("dates", lines)
end

-- Where characters stand. These tables are only in memory for places the game has loaded.
local LAYOUT = {
    "FieldMajor", "FieldMinor", "FieldParts", "TimeType", "KeyfreeEventID", "UniqueId", "ArcanaID", "Type",
    "NameIndex", "OnFlagName", "OffFlagName",
}
local function tables()
    local index = { "Table\tRowStruct" }
    local layout = { "Table\tRow\t" .. table.concat(LAYOUT, "\t") }
    for _, dataTable in ipairs(FindAllOf("DataTable") or {}) do
        local ok, struct = pcall(function() return dataTable:GetRowStruct():GetFName():ToString() end)
        index[#index + 1] = fullName(dataTable) .. "\t" .. (ok and struct or "?")
        if ok and struct:find("CmmNpcLayout") then
            dataTable:ForEachRow(function(name, row)
                local out = { fullName(dataTable), text(name) }
                for _, column in ipairs(LAYOUT) do out[#out + 1] = field(row, column) end
                layout[#layout + 1] = table.concat(out, "\t")
            end)
        end
    end
    save("tables-loaded", index)
    save("npc-layout", layout)
end

local function dump()
    local handler = FindFirstOf("CommunityHandler")
    if not valid(handler) then log("No Social Link data yet. Load a save first."); return false end
    -- Each part stands alone, so one failure doesn't lose the rest.
    for name, part in pairs({ rankUps = rankUps, christmas = christmas, dates = dates, tables = tables }) do
        local ok, err = pcall(part, handler)
        if not ok then log(name .. " failed: " .. tostring(err)) end
    end
    return true
end

---------------------------------------------------------------- The game's scripts
-- The daily schedule isn't in any table: scripts switch characters on and off. This copies each compiled script the
-- game has loaded for a place, once, as dump-script-*.bf. AtlusScriptCompiler can turn those into readable text.
local MAX_BYTES = 600000
local copied = {}
local function scripts()
    for _, asset in ipairs(FindAllOf("BfAsset") or {}) do
        local name = valid(asset) and fullName(asset) or "?"
        if name ~= "?" and not copied[name] then
            copied[name] = true
            local size = #asset.mBuf
            if size > 0 and size <= MAX_BYTES then
                local bytes = {}
                asset.mBuf:ForEach(function(index, element) bytes[index] = string.char(element:get() % 256) end)
                local short = name:match("([%w_]+)%.[%w_]+$") or tostring(size)
                local file = io.open(MOD_DIR .. "dump-script-" .. short .. ".bf", "wb")
                if file then file:write(table.concat(bytes)); file:close() end
                log(string.format("Copied script %s (%d bytes)", name, size))
                return -- one per pass, so the game doesn't stall
            end
            log(string.format("Skipped script %s (%d bytes)", name, size))
        end
    end
end

---------------------------------------------------------------- Who is where
local seen = {}
local function observe(date, zone)
    for _, actor in ipairs(FindAllOf("FldCmmActor") or {}) do
        if valid(actor) then
            local line = table.concat({
                date, tostring(zone), field(actor, "mUniqueId_"), field(actor, "mNameIndex_"), field(actor, "mType_"),
                field(actor, "mOnFlagName_"), field(actor, "mOffFlagName_"), field(actor, "bHidden"), fullName(actor),
            }, "\t")
            if not seen[line] then
                seen[line] = true
                local file = io.open(MOD_DIR .. "dump-seen.tsv", "a")
                if file then file:write(line, "\n"); file:close() end
            end
        end
    end
end

---------------------------------------------------------------- Running it
local function onGameThread(action)
    ExecuteInGameThread(function()
        local ok, err = pcall(action)
        if not ok then log("Error: " .. tostring(err)) end
    end)
end

local ready, done = nil, false
RegisterKeyBind(Key[DUMP_KEY], function() onGameThread(dump) end)
LoopAsync(5000, function()
    onGameThread(function()
        local date, zone = readGame()
        if not date then ready = nil; return end
        ready = ready or os.time()
        if os.time() - ready < WAIT then return end
        if not done then done = dump() end
        observe(date, zone)
        scripts()
    end)
    return false
end)
log("Ready. Load a save, or press " .. DUMP_KEY .. ".")
