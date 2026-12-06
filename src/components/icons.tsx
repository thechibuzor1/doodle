import type { ReactNode, SVGProps } from 'react';

type IconProps = {
  size?: number;
} & SVGProps<SVGSVGElement>;

const Base = ({ size = 20, children, ...rest }: IconProps & { children: ReactNode }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    {...rest}
  >
    {children}
  </svg>
);

export const PenIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M15.5 5.5 18.5 8.5 7 20H4v-3z" />
    <path d="M14 7l3 3" />
  </Base>
);

export const EraserIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M20 20H9l-4-4a2 2 0 0 1 0-2.8l8-8a2 2 0 0 1 2.8 0l4 4a2 2 0 0 1 0 2.8L11 20" />
    <path d="m14 7 4 4" />
  </Base>
);

export const UndoIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M3 7v6h6" />
    <path d="M3 13a9 9 0 1 0 3-7.7L3 8" />
  </Base>
);

export const RedoIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M21 7v6h-6" />
    <path d="M21 13a9 9 0 1 1-3-7.7L21 8" />
  </Base>
);

export const ZoomInIcon = (props: IconProps) => (
  <Base {...props}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5M11 8v6M8 11h6" />
  </Base>
);

export const ZoomOutIcon = (props: IconProps) => (
  <Base {...props}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5M8 11h6" />
  </Base>
);

export const FitIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M3 8V5a2 2 0 0 1 2-2h3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M21 16v3a2 2 0 0 1-2 2h-3" />
  </Base>
);

export const DownloadIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M12 3v12M6 11l6 6 6-6M4 21h16" />
  </Base>
);

export const TrashIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M4 7h16M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13" />
  </Base>
);

export const ChevronIcon = ({ open, ...props }: IconProps & { open: boolean }) => (
  <Base size={16} strokeWidth={2} {...props}>
    <path
      d="m9 6 6 6-6 6"
      className={open ? 'origin-center rotate-90 transition-transform duration-200' : 'origin-center transition-transform duration-200'}
    />
  </Base>
);

export const MapIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M9 4 3 7v13l6-3 6 3 6-3V4l-6 3-6-3z" />
    <path d="M9 4v13M15 7v13" />
  </Base>
);

export const CloseIcon = (props: IconProps) => (
  <Base size={14} {...props}>
    <path d="M18 6 6 18M6 6l12 12" />
  </Base>
);

export const ImageIcon = (props: IconProps) => (
  <Base {...props}>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <circle cx="9" cy="9" r="1.5" />
    <path d="m21 15-5-5L5 21" />
  </Base>
);

export const PencilIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M16.5 3.5 20.5 7.5 8 20H4v-4z" />
    <path d="m14.5 5.5 4 4" />
  </Base>
);

export const MarkerIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M9 15h6l-2 6H11z" />
    <path d="M8 15V7a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v8" />
  </Base>
);

export const HighlighterIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M5 20h8" />
    <path d="M8 16h9l-2-10H6z" />
  </Base>
);

export const CalligraphyIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M4 20c4-1 8-5 12-12" />
    <path d="M14 5h6v6" />
  </Base>
);

export const PaletteIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="M12 3a9 9 0 0 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.4-4.5-8-9-8z" />
    <circle cx="8" cy="10" r="1" fill="currentColor" />
    <circle cx="12" cy="8" r="1" fill="currentColor" />
    <circle cx="16" cy="11" r="1" fill="currentColor" />
  </Base>
);

export const FillIcon = (props: IconProps) => (
  <Base {...props}>
    <path d="m19 11-8-8-8.5 8.5a2 2 0 0 0 0 2.8L8 19a2 2 0 0 0 2.8 0L19 11z" />
    <path d="m5 14 4 4" />
    <path d="M20 17c0 1.5 1 3 1 3s1-1.5 1-3a1 1 0 0 0-2 0z" />
  </Base>
);