// Rounded outline icons, consistent 1.6 stroke.
interface IconProps {
  className?: string
  size?: number
}

const base = (size = 22) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none" as const,
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
});

export const HomeIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19Z" />
    <path d="M9.5 20.5v-6h5v6" />
  </svg>
);

export const CalendarIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <rect x="4" y="5" width="16" height="15" rx="2.5" />
    <path d="M4 9.5h16M8.5 3.5v3M15.5 3.5v3" />
  </svg>
);

export const MicIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <rect x="9" y="3.5" width="6" height="11" rx="3" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9.5 21h5" />
  </svg>
);

export const ScaleIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M12 4v16M6 7l-2.5 6a3 3 0 0 0 5 0L6 7Zm12 0-2.5 6a3 3 0 0 0 5 0L18 7Z" />
    <path d="M8 5h8M4 20h16" />
  </svg>
);

export const LedgerIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M5 4.5h11.5A2.5 2.5 0 0 1 19 7v13H7a2 2 0 0 1-2-2Z" />
    <path d="M5 4.5A1.5 1.5 0 0 0 3.5 6v12" />
    <path d="M8.5 9.5h7M8.5 13h7M8.5 16.5h4" />
  </svg>
);

export const BellIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M6 10a6 6 0 0 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 14 6 10Z" />
    <path d="M10 18.5a2 2 0 0 0 4 0" />
  </svg>
);

export const SettingsIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 3.5v2.2M12 18.3v2.2M20.5 12h-2.2M5.7 12H3.5M18 6l-1.6 1.6M7.6 16.4 6 18M18 18l-1.6-1.6M7.6 7.6 6 6" />
  </svg>
);

export const ChevronRight = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="m9 5 7 7-7 7" />
  </svg>
);

export const ChevronLeft = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="m15 5-7 7 7 7" />
  </svg>
);

export const CheckIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M5 12.5 10 17.5 19 7" />
  </svg>
);

export const CloseIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const PlusIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const SendIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M4 12h15M13 6l6 6-6 6" />
  </svg>
);

export const ArrowDownIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M12 4v14M6 12.5 12 18.5l6-6" />
  </svg>
);

export const ArrowUpIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M12 20V6M6 11.5 12 5.5l6 6" />
  </svg>
);

export const AlertIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M12 4 3 19h18L12 4Z" />
    <path d="M12 10v4M12 16.5v.5" />
  </svg>
);

export const WalletIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5Z" />
    <path d="M15 12h5v4h-5a2 2 0 0 1 0-4Z" />
  </svg>
);

export const ClockIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);

export const SproutIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M12 20v-7" />
    <path d="M12 13c-1-4-4-6-8-6 1 4 4 6 8 6Z" />
    <path d="M12 13c1-4 4-6 8-6-1 4-4 6-8 6Z" />
  </svg>
);

export const EditIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3Z" />
    <path d="m14.5 5.5 3 3" />
  </svg>
);
