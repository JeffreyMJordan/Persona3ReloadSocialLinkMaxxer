-- P3R Today: shows the day's plan from P3R Link Planner inside Persona 3 Reload.
-- Runs under UE4SS on Windows and on Steam Deck (Proton). It reads the in-game date and draws text.
-- It never changes the game's data or your save.

---------------------------------------------------------------- Settings
local TOGGLE_KEY = "F7" -- show or hide the panel
local PEEK_KEY = "F8" -- look ahead: tomorrow, then the day after, then back to today
local AUTO_SECONDS = 15 -- how long the panel stays up by itself when the time of day changes (0 = never)
local LEFT, TOP = 40, 120 -- panel position
local TEXT_WIDTH = 460

---------------------------------------------------------------- Helpers
local function log(message) print("[P3RToday] " .. message .. "\n") end
local function valid(object)
    if object == nil then return false end
    local ok, result = pcall(function() return object:IsValid() end)
    return ok and result == true
end
local logged = {}
local function logOnce(message)
    if not logged[message] then logged[message] = true; log(message) end
end

local source = debug.getinfo(1, "S").source
local MOD_DIR = source:match("^@(.*[\\/])[Ss]cripts[\\/]") or "Mods\\P3RToday\\"

---------------------------------------------------------------- The plan file
-- plan.txt, one block per day:
--   @2009-05-02           a date
--   T Sat, May 2          title
--   C text                class question or exam answer
--   D text / E text       afternoon / evening
--   N text                anything else to remember
--   - text                detail belonging to the line above
local plan = {}
local function loadPlan()
    local file = io.open(MOD_DIR .. "plan.txt", "r")
    if not file then return false end
    local days, day = {}, nil
    for line in file:lines() do
        line = line:gsub("\r$", "")
        local date = line:match("^@(%d+%-%d+%-%d+)$")
        local kind, text = line:match("^([TCDEN%-]) (.+)$")
        if date then
            day = { lines = {} }
            days[date] = day
        elseif day and kind == "T" then day.title = text
        elseif day and kind then table.insert(day.lines, { kind = kind, text = text }) end
    end
    file:close()
    plan = days
    return next(days) ~= nil
end

---------------------------------------------------------------- Reading the game
local AFTER_SCHOOL, EVENING = 6, 7 -- the game's ECldTimeZone values
local calendar
local function readGame()
    if not valid(calendar) then calendar = StaticFindObject("/Script/xrd777.Default__CldBpFuncLib") end
    if not valid(calendar) then return nil end
    -- UE4SS hands output parameters back inside the tables passed in.
    local month, day = {}, {}
    local ok, err = pcall(function() calendar:GetNowTotalToDayMon(month, day) end)
    if not ok then logOnce("Can't read the date: " .. tostring(err)); return nil end
    -- The key inside is the parameter's name, whose spelling has changed between game builds.
    local _, m = next(month)
    local _, d = next(day)
    m, d = tonumber(m), tonumber(d)
    if not m or not d or m < 1 or m > 12 or d < 1 or d > 31 then return nil end
    local okZone, zone = pcall(function() return calendar:GetNowTimeZone() end)
    return {
        date = string.format("%d-%02d-%02d", m >= 4 and 2009 or 2010, m, d),
        zone = okZone and tonumber(zone) or 0,
    }
end

local function addDays(date, n)
    local y, m, d = date:match("(%d+)-(%d+)-(%d+)")
    return os.date("%Y-%m-%d", os.time({ year = y, month = m, day = d + n, hour = 12 }))
end

---------------------------------------------------------------- What to show
local LABEL = { C = "Class: ", D = "Afternoon: ", E = "Evening: ", N = "Also: " }
local function describe(date, zone)
    local day = plan[date]
    if not day then return date, "Nothing planned for this day. Make a new plan from your latest save." end
    local now = zone and (zone == EVENING and "E" or zone == AFTER_SCHOOL and "D") or nil
    local out = {}
    for _, line in ipairs(day.lines) do
        if line.kind == "-" then out[#out + 1] = "      " .. line.text
        else out[#out + 1] = (line.kind == now and "> " or "   ") .. LABEL[line.kind] .. line.text end
    end
    return day.title or date, table.concat(out, "\n")
end

local function hasClassAnswer(date)
    for _, line in ipairs(plan[date] and plan[date].lines or {}) do
        if line.kind == "C" then return true end
    end
    return false
end

---------------------------------------------------------------- The panel
local HIDDEN, SHOWN = 1, 3 -- Collapsed, and visible without catching clicks
local ui
local function class(name) return StaticFindObject("/Script/UMG." .. name) end
local function color(r, g, b, a) return { R = r, G = g, B = b, A = a } end

local function addText(tree, box, size, tint)
    local text = StaticConstructObject(class("TextBlock"), tree)
    text.Font.Size = size
    text.WrapTextAt = TEXT_WIDTH
    text:SetColorAndOpacity({ SpecifiedColor = tint, ColorUseRule = 0 })
    box:AddChildToVerticalBox(text)
    return text
end

local function buildPanel()
    local game = FindFirstOf("GameInstance")
    if not valid(game) then return nil end
    local widget = StaticConstructObject(class("UserWidget"), game)
    local tree = StaticConstructObject(class("WidgetTree"), widget)
    widget.WidgetTree = tree
    local canvas = StaticConstructObject(class("CanvasPanel"), tree)
    tree.RootWidget = canvas
    local border = StaticConstructObject(class("Border"), tree)
    border:SetBrushColor(color(0.01, 0.05, 0.12, 0.88))
    border:SetPadding({ Left = 18, Top = 12, Right = 18, Bottom = 14 })
    local slot = canvas:AddChildToCanvas(border)
    slot:SetAutoSize(true)
    slot:SetPosition({ X = LEFT, Y = TOP })
    local box = StaticConstructObject(class("VerticalBox"), tree)
    border:SetContent(box)
    local panel = {
        widget = widget,
        title = addText(tree, box, 22, color(0.35, 0.85, 1, 1)),
        body = addText(tree, box, 16, color(1, 1, 1, 1)),
    }
    widget:AddToViewport(500)
    return panel
end

-- Loading a new area clears the screen, so check the panel is still there each time.
local function panel()
    if ui and valid(ui.widget) then
        local ok, there = pcall(function() return ui.widget:IsInViewport() end)
        if ok and there then return ui end
    end
    local ok, built = pcall(buildPanel)
    if not ok then logOnce("Can't draw the panel: " .. tostring(built)); built = nil end
    ui = built
    return ui
end

---------------------------------------------------------------- Putting it together
local pinned, ahead = false, 0
local lastMoment, hideAt = nil, 0
local shownKey

local function hide()
    shownKey = nil
    if ui and valid(ui.widget) then ui.widget:SetVisibility(HIDDEN) end
end

local function refresh()
    local now = readGame()
    if not now then return hide() end
    local moment = now.date .. "/" .. now.zone
    if moment ~= lastMoment then
        lastMoment = moment
        ahead = 0
        -- Pop up when there's a choice to make, and before class if there's a question that day.
        local choice = now.zone == AFTER_SCHOOL or now.zone == EVENING
        if AUTO_SECONDS > 0 and (choice or (now.zone < AFTER_SCHOOL and hasClassAnswer(now.date))) then
            hideAt = os.time() + AUTO_SECONDS
        end
    end
    if not pinned and os.time() >= hideAt then return hide() end

    local p = panel()
    if not p then return end
    local date = ahead > 0 and addDays(now.date, ahead) or now.date
    local key = date .. "/" .. now.zone .. "/" .. tostring(p.widget:GetFullName())
    if key == shownKey then return end
    local title, body = describe(date, ahead == 0 and now.zone or nil)
    p.title:SetText(FText(title))
    p.body:SetText(FText(body))
    p.widget:SetVisibility(SHOWN)
    shownKey = key
end

local function onGameThread(action)
    ExecuteInGameThread(function()
        local ok, err = pcall(action)
        if not ok then logOnce("Error: " .. tostring(err)) end
    end)
end

RegisterKeyBind(Key[TOGGLE_KEY], function()
    onGameThread(function()
        local showing = shownKey ~= nil
        pinned, hideAt, ahead = not showing, 0, 0
        if pinned then loadPlan() end -- pick up a new plan.txt without restarting
        refresh()
    end)
end)
RegisterKeyBind(Key[PEEK_KEY], function()
    onGameThread(function()
        ahead = shownKey and (ahead + 1) % 3 or 1
        pinned = true
        refresh()
    end)
end)
LoopAsync(1000, function()
    onGameThread(refresh)
    return false
end)

log(loadPlan() and "Loaded plan.txt" or ("No plan yet. Put plan.txt in " .. MOD_DIR))
