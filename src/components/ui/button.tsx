import { type VariantProps, cva } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
	"inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 cursor-pointer select-none",
	{
		variants: {
			variant: {
				default: "bg-sky-500 text-white shadow-sm hover:bg-sky-600",
				secondary: "bg-slate-100 text-slate-800 hover:bg-slate-200",
				outline: "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
				ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
				destructive: "bg-rose-500 text-white shadow-sm hover:bg-rose-600",
			},
			size: {
				default: "h-10 px-4 py-2",
				sm: "h-8 rounded-lg px-3 text-xs",
				lg: "h-11 rounded-xl px-6 text-base",
				icon: "h-9 w-9 rounded-xl",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	}
);

export interface ButtonProps
	extends ButtonHTMLAttributes<HTMLButtonElement>,
		VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
	return <button className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}
