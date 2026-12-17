import { cn } from "@/lib/utils";
import type { LocalProfile } from "@/types/sora";

export function Avatar({ profile, className }: { profile: LocalProfile; className?: string }) {
	return (
		<div className={cn("flex items-center justify-center overflow-hidden", className)}>
			{profile.avatarImage ? (
				<img src={profile.avatarImage} alt="" className="h-full w-full object-cover" />
			) : (
				profile.avatarEmoji
			)}
		</div>
	);
}
