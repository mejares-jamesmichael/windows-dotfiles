# custom-commands.nu — ported functions from PowerShell 7 profile

# --- Quick navigation ---
def --env home [] {
    cd ~
}

def --env arkdev [] {
    cd "C:/Users/Arkray/arkray-project/"
}

# --- Television (tv) helpers ---
def tvim [] {
    let target = (^tv | str trim)
    if ($target | is-not-empty) {
        ^nvim $target
    }
}

def ttext [] {
    let target = (^tv text | str trim)
    if ($target | is-not-empty) {
        ^nvim $target
    }
}

def --env tcd [] {
    let dir = (^tv dirs | str trim)
    if ($dir | is-not-empty) {
        cd $dir
    }
}

def tbranch [] {
    let branch = (
        ^git branch --all
        | ^tv
        | str trim
        | str replace -r '^\*\s+' ''
        | str replace -r '^remotes/origin/' ''
    )
    if ($branch | is-not-empty) {
        ^git checkout $branch
    }
}

def --env trepo [] {
    let repo = (^tv git-repos | str trim)
    if ($repo | is-not-empty) {
        cd $repo
    }
}

# --- Tmux helper ---
def tnew [session_name?: string] {
    let name = if ($session_name | is-not-empty) {
        $session_name
    } else {
        pwd | path basename
    }
    ^tmux new -s $name
}

# --- Yazi file manager (cwd-tracking) ---
def --env y [...args] {
    let tmp = (mktemp -t "yazi-cwd.XXXXXX")
    ^yazi ...$args $"--cwd-file=($tmp)"
    if ($tmp | path exists) {
        let cwd = (open --raw $tmp | str trim)
        if ($cwd | is-not-empty) and ($cwd != $env.PWD) and (($cwd | path exists) and (($cwd | path type) == "dir")) {
            cd $cwd
        }
        rm -f $tmp
    }
}

# --- Superfile file manager (cwd-tracking) ---
def --env s [...args] {
    let last_dir_path = ($env.LOCALAPPDATA | path join "superfile" "lastdir")
    ^spf ...$args
    if ($last_dir_path | path exists) {
        let last_dir = (
            open --raw $last_dir_path
            | str trim
            | str replace -r '^(cd|Set-Location)\s+' ''
            | str trim -c '"'
            | str trim -c "'"
        )
        if ($last_dir | is-not-empty) and ($last_dir | path exists) {
            cd $last_dir
        }
        rm -f $last_dir_path
    }
}

# --- Anifetch ---
def af [] {
    ^anifetch "C:\\Users\\Arkray\\.config\\fastfetch\\gotchard-gatchanko.gif" -ca "--symbols block"
}

# --- ClearScreen using Tarts ---
# Options: matrix, boids, maze, cube, crab, donut, pipes, plasma, fire, constellation, blank
def clr [effect: string = "plasma"] {
    let _ = (job spawn {
        sleep 2sec
        ps | where name =~ '(?i)tarts' | each { |p| try { kill -f $p.pid } }
    })
    try { ^tarts $effect }
    clear
}

# --- History cleanup helper ---
# Usage:
#   hdel        -> fuzzy-pick a command with tv and delete all matching entries
#   hdel --last -> delete the most recent command (before hdel)
def hdel [--last(-l)] {
    if $last {
        let target = (
            open $nu.history-path
            | query db "SELECT id, command_line FROM history WHERE command_line NOT LIKE 'hdel%' ORDER BY id DESC LIMIT 1"
        )
        if ($target | is-empty) {
            print "No history entry found to delete."
            return
        }
        let row = ($target | first)
        open $nu.history-path | query db "DELETE FROM history WHERE id = ?" -p [$row.id]
        print $"Deleted: ($row.command_line)"
        return
    }

    let entries = (
        open $nu.history-path
        | query db "SELECT command_line FROM history GROUP BY command_line ORDER BY MAX(id) DESC"
        | get command_line
    )
    if ($entries | is-empty) {
        print "History is empty."
        return
    }

    let selected = ($entries | str join (char nl) | ^tv | str trim)
    if ($selected | is-empty) {
        return
    }

    open $nu.history-path | query db "DELETE FROM history WHERE command_line = ?" -p [$selected]
    print $"Deleted all occurrences of: ($selected)"
}

# --- Regenerate cached vendor/autoload init scripts ---
def regen-inits [] {
    let autoload_dir = ($nu.data-dir | path join "vendor" "autoload")
    mkdir $autoload_dir
    ^starship init nu | save -f ($autoload_dir | path join "starship.nu")
    ^zoxide init nushell | save -f ($autoload_dir | path join "zoxide.nu")
    ^tv init nu | save -f ($autoload_dir | path join "television.nu")
    ^mise activate nu | save -f ($autoload_dir | path join "mise.nu")
    ^carapace _carapace nushell | save -f ($autoload_dir | path join "carapace.nu")
    print $"Regenerated autoload scripts in ($autoload_dir)"
}
