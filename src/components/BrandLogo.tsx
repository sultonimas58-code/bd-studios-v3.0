import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  size?: number;
}

export default function BrandLogo({ className, size = 32 }: BrandLogoProps) {
  return (
    <Image
      src="/brand/bd-cut3-logo.webp"
      width={size}
      height={size}
      alt="Logo BD Cut Studio"
      unoptimized
      className={cn("shrink-0 rounded-md object-contain", className)}
    />
  );
}
