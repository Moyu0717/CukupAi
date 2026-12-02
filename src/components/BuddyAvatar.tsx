export type BuddyLook = "cat" | "sprout" | "bird";

export function BuddyAvatar({
  look,
  size = 64,
  listening = false,
  label,
}: {
  look: BuddyLook;
  size?: number;
  listening?: boolean;
  label?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={label ?? "Your buddy"}
      style={{ display: "block", overflow: "visible" }}
    >
      {listening && (
        <>
          <circle
            className="animate-pulse"
            cx="50"
            cy="58"
            r="47"
            fill="none"
            stroke="#5C7550"
            strokeOpacity=".28"
            strokeWidth="2.5"
          />
          <circle
            className="animate-pulse"
            cx="50"
            cy="58"
            r="55"
            fill="none"
            stroke="#5C7550"
            strokeOpacity=".14"
            strokeWidth="2.5"
          />
        </>
      )}

      <ellipse cx="50" cy="94" rx="24" ry="4" fill="#3C321E" fillOpacity=".14" />

      {look === "cat" && (
        <>
          <path d="M22 46 L25 18 L44 34 Z" fill="#F1D6B0" />
          <path d="M78 46 L75 18 L56 34 Z" fill="#F1D6B0" />
          <path d="M27 38 L28 25 L37 33 Z" fill="#EFB7A2" />
          <path d="M73 38 L72 25 L63 33 Z" fill="#EFB7A2" />
          <ellipse cx="50" cy="60" rx="35" ry="31" fill="#F6E3C6" />
          <ellipse cx="50" cy="72" rx="16" ry="11" fill="#FBF1E1" />
          <path
            d="M45 67 Q47.5 70.5 50 67 Q52.5 70.5 55 67"
            fill="none"
            stroke="#22271F"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M20 62 L31 63 M20 68 L31 66 M80 62 L69 63 M80 68 L69 66"
            stroke="#B89A72"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </>
      )}

      {look === "sprout" && (
        <>
          <path
            d="M50 34 L50 22"
            stroke="#6F8B5E"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <ellipse
            cx="40"
            cy="20"
            rx="11"
            ry="6"
            transform="rotate(-25 40 20)"
            fill="#8FB074"
          />
          <ellipse
            cx="60"
            cy="18"
            rx="12"
            ry="6.5"
            transform="rotate(20 60 18)"
            fill="#A8C68C"
          />
          <ellipse cx="50" cy="62" rx="35" ry="30" fill="#D3E3BD" />
          <ellipse cx="50" cy="74" rx="18" ry="9" fill="#E4EED6" />
          <path
            d="M45 68 Q50 73 55 68"
            fill="none"
            stroke="#22271F"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </>
      )}

      {look === "bird" && (
        <>
          <path
            d="M44 32 Q46 20 52 24 Q54 16 60 22"
            fill="none"
            stroke="#E0A93E"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <ellipse cx="50" cy="61" rx="34" ry="31" fill="#F5D27A" />
          <ellipse
            cx="78"
            cy="64"
            rx="9"
            ry="14"
            transform="rotate(-18 78 64)"
            fill="#E8BC57"
          />
          <ellipse cx="50" cy="74" rx="17" ry="10" fill="#FAE6B0" />
          <path d="M45 66 L55 66 L50 72 Z" fill="#E38B3F" />
        </>
      )}

      <circle cx="37" cy="58" r="4" fill="#22271F" />
      <circle cx="63" cy="58" r="4" fill="#22271F" />
      <circle cx="38.4" cy="56.6" r="1.3" fill="#FFFFFF" />
      <circle cx="64.4" cy="56.6" r="1.3" fill="#FFFFFF" />
      <ellipse cx="29" cy="67" rx="5.5" ry="3.4" fill="#F0A98F" fillOpacity=".65" />
      <ellipse cx="71" cy="67" rx="5.5" ry="3.4" fill="#F0A98F" fillOpacity=".65" />
    </svg>
  );
}
