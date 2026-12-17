# config.nu — ported from PowerShell 7 profile

# --- Core UX settings (replaces PSReadLine / Terminal-Icons ergonomics) ---
$env.config.show_banner = false
$env.config.edit_mode = "emacs"
$env.config.cursor_shape.emacs = "line"

$env.config.table.mode = "rounded"
$env.config.table.index_mode = "always"
$env.config.ls.use_ls_colors = true

$env.config.history.file_format = "sqlite"
$env.config.history.max_size = 100_000
$env.config.history.sync_on_enter = true

$env.config.completions.case_sensitive = false
$env.config.completions.algorithm = "fuzzy"
$env.config.filesize.unit = "metric"

# --- Aliases (1:1 from pwsh profile) ---
alias vim = nvim
alias lg = lazygit
alias ff = fastfetch
alias op = opencode
alias spotfy = spotify_player
alias kf = keifu
alias ghg = ghgrab
alias tm = tmux
alias wheree = ^where.exe

# --- Custom commands ---
source ./custom-commands.nu
