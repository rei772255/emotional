import type Konva from "konva";
import { useEffect, useState } from "react";
import { Image as KonvaImage } from "react-konva";
import type { PlacedStampItem } from "@/types/sora";

const imageCache = new Map<string, HTMLImageElement>();

function useLoadedImage(src: string): HTMLImageElement | null {
	const [image, setImage] = useState<HTMLImageElement | null>(() => imageCache.get(src) ?? null);

	useEffect(() => {
		const cached = imageCache.get(src);
		if (cached && cached.complete) {
			setImage(cached);
			return;
		}
		let cancelled = false;
		const img = new window.Image();
		img.crossOrigin = "anonymous";
		img.onload = () => {
			imageCache.set(src, img);
			if (!cancelled) setImage(img);
		};
		img.src = src;
		return () => {
			cancelled = true;
		};
	}, [src]);

	return image;
}

interface CanvasStampNodeProps {
	item: PlacedStampItem;
	interactive: boolean;
	onSelect: (id: string) => void;
	onChange: (
		id: string,
		patch: Partial<Pick<PlacedStampItem, "x" | "y" | "scaleX" | "scaleY" | "rotation">>
	) => void;
	registerNode: (id: string, node: Konva.Image | null) => void;
}

export function CanvasStampNode({
	item,
	interactive,
	onSelect,
	onChange,
	registerNode,
}: CanvasStampNodeProps) {
	const image = useLoadedImage(item.src);

	return (
		<KonvaImage
			ref={(node) => registerNode(item.id, node)}
			image={image ?? undefined}
			x={item.x}
			y={item.y}
			width={item.width}
			height={item.height}
			offsetX={item.width / 2}
			offsetY={item.height / 2}
			scaleX={item.scaleX}
			scaleY={item.scaleY}
			rotation={item.rotation}
			listening={interactive}
			draggable={interactive}
			onClick={(e) => {
				if (!interactive) return;
				e.cancelBubble = true;
				onSelect(item.id);
			}}
			onTap={(e) => {
				if (!interactive) return;
				e.cancelBubble = true;
				onSelect(item.id);
			}}
			onDragStart={() => {
				if (!interactive) return;
				onSelect(item.id);
			}}
			onDragEnd={(e) => {
				onChange(item.id, {
					x: e.target.x(),
					y: e.target.y(),
				});
			}}
			onTransformEnd={(e) => {
				const node = e.target;
				const nextScaleX = Math.max(0.25, Math.min(4, node.scaleX()));
				const nextScaleY = Math.max(0.25, Math.min(4, node.scaleY()));
				node.scaleX(nextScaleX);
				node.scaleY(nextScaleY);
				onChange(item.id, {
					x: node.x(),
					y: node.y(),
					scaleX: nextScaleX,
					scaleY: nextScaleY,
					rotation: node.rotation(),
				});
			}}
		/>
	);
}
