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