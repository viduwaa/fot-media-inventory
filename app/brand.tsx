import Image from "next/image";

export const SYSTEM_NAME = "FOT Media Inventory System";

export function MediaLogo() {
  return (
    <span className="media-logo" aria-hidden="true">
      <Image src="/fot-white.png" alt="" width={1000} height={1000} sizes="(min-width: 40rem) 190px, 96px" />
    </span>
  );
}
