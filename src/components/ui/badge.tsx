import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
	variant?: "default" | "secondary" | "sky" | "emerald" | "amber";
}

const variantClasses: Record<NonNullable<BadgeProps["variant"]>, string> = {
	default: "bg-slate-900 text-white",
	secondary: "bg-slate-100 text-slate-700",
	sky: "bg-sky-100 text-sky-700",
	emerald: "bg-emerald-100 text-emerald-700",
	amber: "bg-amber-100 text-amber-700",
};

export function Badge({ className, variant = "secondary", ...props }: BadgeProps) {
	return (
		<span
			className={cn(
				"inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
				variantClasses[variant],
				className
			)}
			{...props}
		/>
	);
}
