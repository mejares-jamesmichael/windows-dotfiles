// Ctrl+B, then a key: the herdr CLI's default keymap, in the desktop app.
// Your config.toml has no [keys] section, so these are herdr's built-in defaults
// (herdr.dev/tui/docs/config-reference). Adapted from Herdr's official
// tmux-prefix example (herdr.dev/mods/herdrdev/tmux-prefix).
//
// Edit BINDINGS to change what a key does; each row is
// [key, label, command, args, repeatable]. Only repeatable actions start a
// timer, so the first key after Ctrl+B can take as long as you like.

import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { checking, closeOverlay, focused, hc, nextCommand, props, run, theme } from "herdr";

const REPEAT_MS = 500;
const RESIZE_PX = 40; // pane.resize's default step

const BINDINGS = [
  ["c", "New tab", "tab.new"],
  ["v", "Split right", "pane.split", { direction: "right" }],
  ["-", "Split down", "pane.split", { direction: "down" }],
  ["x", "Close pane", "pane.close"],
  ["n", "Next tab", "tab.next"],
  ["p", "Previous tab", "tab.prev"],
  ["h", "Focus left", "pane.go", { direction: "left" }, true],
  ["j", "Focus down", "pane.go", { direction: "down" }, true],
  ["k", "Focus up", "pane.go", { direction: "up" }, true],
  ["l", "Focus right", "pane.go", { direction: "right" }, true],
  ["left", "Focus left", "pane.go", { direction: "left" }, true],
  ["down", "Focus down", "pane.go", { direction: "down" }, true],
  ["up", "Focus up", "pane.go", { direction: "up" }, true],
  ["right", "Focus right", "pane.go", { direction: "right" }, true],
  ["H", "Swap left", "pane.swap", { direction: "left" }],
  ["J", "Swap down", "pane.swap", { direction: "down" }],
  ["K", "Swap up", "pane.swap", { direction: "up" }],
  ["L", "Swap right", "pane.swap", { direction: "right" }],
  ["z", "Zoom pane", "pane.zoom"],
  ["r", "Resize mode", "__resize__"],
  ["b", "Toggle sidebar", "layout.toggle", { id: "sidebar" }],
  ["g", "Go to tab or agent\u2026", "mod.open", { name: "picker" }],
  ["w", "Go to space\u2026", "mod.open", { name: "picker" }],
  ["s", "Settings", "app.settings"],
  ["q", "Minimize, keep running", "window.minimize"],
  ["N", "New space", "space.new"],
  ["W", "Rename space", "space.rename"],
  ["D", "Close space", "space.close"],
  ["T", "Rename tab", "tab.rename"],
  ["X", "Close tab", "tab.close"],
  ["P", "Rename pane", "pane.rename"],
  ...Array.from({ length: 9 }, (_, i) => [String(i + 1), `Tab ${i + 1}`, "tab.select", { index: i + 1 }]),
];

// Resize mode: which key moves which border.
const RESIZE_KEYS = { h: "left", j: "down", k: "up", l: "right", left: "left", down: "down", up: "up", right: "right" };
const RESIZE_ROWS = [
  ["h", "Border left"], ["j", "Border down"], ["k", "Border up"], ["l", "Border right"],
  ["\u2190", "Border left"], ["\u2193", "Border down"], ["\u2191", "Border up"], ["\u2192", "Border right"],
];

// Keys the repeat window may hand to the terminal program.
function forwardKey(e, key) {
  if (["enter", "tab", "backspace", "left", "right", "up", "down", "space"].includes(e.key)) return e.key;
  if (key === " ") return "space";
  if (/^[A-Z]$/.test(key)) return `shift+${key.toLowerCase()}`;
  if (key.length === 1 && "abcdefghijklmnopqrstuvwxyz0123456789`\\[],=-.';/".includes(key)) return key === "\\" ? "backslash" : key;
  return null;
}

export default class TmuxPrefix extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.repeat = false;
    this.resize = false;
    this.generation = 0;
    this.all = false;
    if (checking()) return;
    // The mod-specific key binding beats the global opener while we're open.
    cx.spawn(async (cx) => {
      for (;;) {
        await nextCommand();
        this.sendPrefix(cx);
      }
    });
  }

  dismiss() {
    closeOverlay(props().overlay);
  }

  send(key, cx) {
    this.generation++;
    const terminal = focused()?.terminal;
    if (!terminal) return this.dismiss();
    // hc starts its subprocess at the call, before closing cancels this view's tasks.
    const pending = hc(["keys", terminal, key]);
    cx.spawn(async () => {
      const result = await pending;
      if (result.code !== 0) console.log(`tmux-prefix: ${result.stderr}`);
    });
    this.dismiss();
  }

  sendPrefix(cx) {
    this.send("ctrl+b", cx);
  }

  resizePane(direction) {
    const pane = focused()?.pane;
    const args = { direction };
    if (pane) args.pane = pane;
    run("pane.resize", args);
  }

  key(e, cx) {
    cx.stop_propagation();
    const m = e.modifiers;
    if (e.key === "escape") return this.dismiss();
    if (m.control && e.key === "b") return this.sendPrefix(cx);
    const plain = !m.control && !m.alt && !m.platform;
    const key = plain ? (e.key_char ?? (m.shift && e.key.length === 1 ? e.key.toUpperCase() : e.key)) : e.key;

    if (this.resize) {
      const direction = plain && RESIZE_KEYS[key];
      if (direction) return this.resizePane(direction);
      return this.dismiss();
    }

    if (plain && key === "?") {
      this.all = !this.all;
      this.repeat = false;
      this.generation++;
      cx.notify();
      return;
    }
    const binding = plain && BINDINGS.find((b) => b[0] === key);
    if (!binding) {
      const forwarded = this.repeat && plain && forwardKey(e, key);
      if (forwarded) return this.send(forwarded, cx);
      return this.dismiss();
    }
    const [, , command, args = {}, repeatable = false] = binding;
    if (command === "__resize__") {
      this.resize = true;
      this.repeat = false;
      this.generation++;
      cx.notify();
      return;
    }
    if (!repeatable) this.dismiss();
    run(command, args);
    if (repeatable) {
      this.repeat = true;
      const generation = ++this.generation;
      cx.timer.after(REPEAT_MS, () => {
        if (this.generation === generation) this.dismiss();
      });
      cx.notify();
    }
  }

  render() {
    const t = theme();
    const rows = this.resize
      ? RESIZE_ROWS
      : this.all
        ? BINDINGS
        : BINDINGS.filter(([key]) => !["left", "right", "up", "down"].includes(key) && !/^\d$/.test(key));
    const heading = this.resize
      ? `Resize \u00b7 ${RESIZE_PX}px per key`
      : this.repeat
        ? `Repeat \u00b7 ${REPEAT_MS} ms`
        : "Ctrl+B \u00b7 waiting for a key";
    const hint = this.resize ? "Esc done" : "Esc cancel \u00b7 ^B send prefix";
    const footer = this.resize
      ? "esc closes \u00b7 borders move without resizing the window"
      : "1\u20139 tabs \u00b7 arrows focus \u00b7 ? all bindings";
    return v_flex().id("tmux-prefix").track_focus(this.handle)
      .on_key_down((e, cx) => this.key(e, cx))
      .p(14).gap(8).bg(t.popover).text_color(t.foreground).text_size(12)
      .child(h_flex().justify_between().child(div().font_semibold().child(heading))
        .child(div().text_color(t.muted).child(hint)))
      .child(v_flex().h(560).min_h(0).overflow_y_scrollbar().children(rows.map(([key, label, , , repeatable]) =>
        h_flex().h(20).flex_none().items_center().gap(12).child(div().w(40).text_color(t.accent).child(key))
          .child(div().flex_1().child(label)).child(div().text_color(t.dim).child(repeatable ? "repeat" : "")))))
      .child(div().text_color(t.muted).child(footer));
  }
}
