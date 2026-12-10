// @ts-check
// herdr-web-browser menu (mod.open:herdr-web-browser): acts for the agent that had focus.
import { View, div } from "gpui-kit";
import { v_flex, InputState, Input } from "gpui-base";
import { exec, agents, focused, props, closeOverlay, notify, theme, run } from "herdr";

const BIN = "C:\\Users\\Arkray\\.local\\bin\\herdr-web-browser.exe";

export default class Browser extends View {
  init(_props, _cx) {
    const f = focused();
    const list = agents();
    const agent = list.find((a) => a.address === f?.terminal) ?? list.find((a) => a.address === f?.agent);
    this.agent = agent ? agent.address : null;
    this.busy = null;
    this.size = InputState.new({ placeholder: "Custom size: 390x844, 390x844 mobile or a device" });
    // The CLI validates the size and reports a bad one; argv only, never a shell.
    this.size.on("submit", (_e, cx) => {
      const [spec, flag] = this.size.value().trim().split(/\s+/);
      if (!spec) return;
      const mobile = flag === "mobile" || flag === "--mobile" ? ["--mobile"] : [];
      this.act(`Viewport: ${spec}`, [...this.owner(), "viewport", spec, ...mobile], cx);
    });
  }

  owner() {
    return this.agent ? ["--owner", this.agent] : [];
  }

  act(label, args, cx) {
    this.busy = label;
    cx.notify();
    cx.spawn(async (_cx) => {
      const r = await exec(BIN, args).catch((e) => ({ code: 1, stdout: "", stderr: String(e) }));
      const out = (r.code === 0 ? r.stdout : r.stderr).trim().slice(0, 240);
      notify({ title: "herdr-web-browser", body: out || label, level: r.code === 0 ? "success" : "error" });
      closeOverlay(props().overlay);
    });
  }

  row(t, id, label, args) {
    return div().id(id).px(12).py(7).rounded(6).cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => this.act(label, args, cx))
      .child(label);
  }

  render(_cx) {
    const t = theme();
    const a = this.agent;
    const owner = this.owner();
    const to = a ? ["--agent", a] : [];
    const rows = [
      a && this.row(t, "hb-show", `Open live view beside ${a}`, [...owner, "show"]),
      this.row(t, "hb-page", "Send page to agent", [...owner, "send", "page", ...to]),
      this.row(t, "hb-sel", "Send selection to agent", [...owner, "send", "selection", ...to]),
      this.row(t, "hb-shot", "Send screenshot to agent", [...owner, "send", "screenshot", ...to]),
      this.row(t, "hb-elem", "Pick an element for agent", [...owner, "send", "element", ...to]),
      this.row(t, "hb-phone", "Viewport: mobile (iPhone, 393x852)", [...owner, "viewport", "iphone"]),
      this.row(t, "hb-tablet", "Viewport: tablet (iPad, 820x1180)", [...owner, "viewport", "ipad"]),
      this.row(t, "hb-desktop", "Viewport: desktop (1920x1080)", [...owner, "viewport", "desktop"]),
      div().id("hb-size").px(6).py(2).child(Input.new(this.size).h(28).px(8).items_center().rounded(6).border(1)
        .border_color(t.input).bg(t.background).text_color(t.foreground)),
      this.row(t, "hb-fit", "Viewport: fit the pane", [...owner, "viewport", "reset"]),
      this.row(t, "hb-zoom-in", "Zoom in", [...owner, "zoom", "in"]),
      this.row(t, "hb-zoom-out", "Zoom out", [...owner, "zoom", "out"]),
      this.row(t, "hb-mode", "Toggle headed / headless", ["mode"]),
      this.row(t, "hb-stop", "Stop the browser", ["stop"]),
      div().id("hb-settings").px(12).py(7).rounded(6).cursor_pointer().hover((s) => s.bg(t.hover))
        .on_click(() => { closeOverlay(props().overlay); run("mod.open", { name: "herdr-web-browser-settings" }); })
        .child("Settings…"),
    ].filter(Boolean);
    return v_flex().id("root").size_full().bg(t.surface).p(6).gap(1).text_size(13).text_color(t.foreground)
      .child(div().px(12).py(6).text_color(t.muted).child(this.busy ? `${this.busy}…` : a ? `Browser · ${a}` : "Browser · no agent focused"))
      .children(rows);
  }
}
