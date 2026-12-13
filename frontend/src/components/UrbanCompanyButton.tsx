import { ExternalLink } from "lucide-react";
import { URBAN_COMPANY_PUBLIC_URL } from "@/lib/constants";
import { Button } from "./ui/button";

export function UrbanCompanyButton({
  size = "sm",
  label = "Explore on Urban Company",
}: {
  size?: "sm" | "default";
  variant?: "outline" | "secondary" | "ghost";
  label?: string;
}) {
  return (
    <Button
      size={size}
      asChild
      className="border-0 bg-[#6E42E5] text-white hover:bg-[#5B33C9] shadow-xs"
    >
      <a href={URBAN_COMPANY_PUBLIC_URL} target="_blank" rel="noopener noreferrer">
        {label} <ExternalLink className="h-3.5 w-3.5" />
      </a>
    </Button>
  );
}
