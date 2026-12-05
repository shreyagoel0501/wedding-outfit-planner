import type { SVGProps } from "react";

function Icon({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export function HangerIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M12 9V7a2 2 0 1 0-2-2" />
      <path d="M12 9 4.8 15a1.7 1.7 0 0 0 1.1 3h12.2a1.7 1.7 0 0 0 1.1-3L12 9Z" />
    </Icon>
  );
}

export function RingIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="14.5" r="5.5" />
      <path d="M9.5 6.5 11 3.5h2l1.5 3L12 9 9.5 6.5Z" />
    </Icon>
  );
}

export function HeelIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M3.5 15.5h10.7l4.9-3.9a1.3 1.3 0 0 1 2.1 1v2.4a2 2 0 0 1-2 2h-2.7l-1.7 2H8.9" />
      <path d="M16.5 17.2v-2.7" />
    </Icon>
  );
}

export function BagIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M9 10V7.5a3 3 0 0 1 6 0V10" />
      <path d="M5.4 10h13.2l-.9 8.7a1.8 1.8 0 0 1-1.8 1.8H8.1a1.8 1.8 0 0 1-1.8-1.8L5.4 10Z" />
    </Icon>
  );
}

export function ScarfIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M8.5 3h7" />
      <path d="M8.5 3C8 10 9 16 10.5 21" />
      <path d="M15.5 3c.5 7-.5 13-2 18" />
      <path d="M9 9.5h6" />
      <path d="M9.6 15h4.8" />
    </Icon>
  );
}

export function TagIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" />
      <circle cx="7.5" cy="7.5" r="1.2" fill="currentColor" stroke="none" />
    </Icon>
  );
}

export function CloseIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="m6 6 12 12" />
      <path d="M18 6 6 18" />
    </Icon>
  );
}

export function ArrowLeftIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M19 12H5" />
      <path d="m12 19-7-7 7-7" />
    </Icon>
  );
}

export function ArrowRightIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </Icon>
  );
}

export function SparkleIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props} stroke="none">
      <path
        d="M12 2c.8 5 1.6 8 2.4 9.6 1.6.8 4.6 1.6 7.6 2.4-3 .8-6 1.6-7.6 2.4-.8 1.6-1.6 4.6-2.4 7.6-.8-3-1.6-6-2.4-7.6C8 15.6 5 14.8 2 14c3-.8 6-1.6 7.6-2.4C10.4 10 11.2 7 12 2Z"
        fill="currentColor"
      />
    </Icon>
  );
}
