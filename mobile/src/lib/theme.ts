// Same botanical palette as the web app (src/app/globals.css).
export const C = {
  bg: "#FFF9F1", // root/nav-bar background: the tab bar colour so no grey strip shows behind it
  cream: "#F8F1E5", card: "#FFF9F1", forest: "#6F8B5E", forestDeep: "#5C7550", sage: "#A8BE97", sageSoft: "#E7EDD9",
  sand: "#EADFCF", line: "#E7DDCF", ink: "#252B23", inkSoft: "#62665D", warn: "#A66A28", warnBg: "#F7E8D2",
  risk: "#B84235", riskBg: "#F8E0D8", charcoal: "#42443D",
  page: "#F7F1E7", butter: "#F5E6BF", peach: "#F4DCCD", leaf: "#DDE7CF", night: "#2B2E27", amber: "#D9822B",
  glass: "rgba(255,250,242,0.94)", glassBorder: "rgba(255,255,255,0.9)",
};
export const shadowLift = { shadowColor: "#5A4628", shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 6 };
export const glass = { backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassBorder };
export const shadow = { shadowColor: "#5A4628", shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 };
export const rm = (n: number) => `RM ${n.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fmtDay = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short" });
