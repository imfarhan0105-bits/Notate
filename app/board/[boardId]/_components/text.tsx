"use client";

import { Kalam } from "next/font/google";
import ContentEditable, { ContentEditableEvent } from "react-contenteditable";
import { useMutation } from "@liveblocks/react";

import { cn, colorToCss } from "@/lib/utils";
import { TextLayer } from "@/types/canvas";

const font = Kalam({
  subsets: ["latin"],
  weight: ["400"],
});

interface TextProps {
  id: string;
  layer: TextLayer;
  onPointerDown: (e: React.PointerEvent, id: string) => void;
  selectionColor?: string;
}

export const Text = ({
  id,
  layer,
  onPointerDown,
  selectionColor,
}: TextProps) => {
  const { x, y, width, height, fill, value } = layer;

  /** Update text value */
  const updateValue = useMutation(({ storage }, newValue: string) => {
    const layers = storage.get("layers");
    layers.get(id)?.set("value", newValue);
  }, []);

  /** Sync height with content */
  const updateHeight = useMutation(({ storage }, newHeight: number) => {
    const layers = storage.get("layers");
    const layer = layers.get(id);
    if (!layer) return;

    if (layer.get("height") !== newHeight) {
      layer.set("height", newHeight);
    }
  }, []);

  const handleContentChange = (e: ContentEditableEvent) => {
    updateValue(e.target.value);
    updateHeight(Math.max(40, e.currentTarget.scrollHeight + 12));
  };

  return (
    <foreignObject
      x={x}
      y={y}
      width={width}
      height={height}
      pointerEvents="none" // 🔥 KEY FIX: allow resize handles to work
      style={{
        outline: selectionColor ? `1px solid ${selectionColor}` : "none",
        overflow: "visible",
      }}
    >
      <ContentEditable
        html={value || ""}
        placeholder="Text"
        onChange={handleContentChange}
        onPointerDown={(e: React.PointerEvent) => onPointerDown(e, id)}
        className={cn(
          "w-full h-auto outline-none drop-shadow-md",
          font.className
        )}
        style={{
          pointerEvents: "auto", // 🔥 re-enable interaction ONLY for text
          color: fill ? colorToCss(fill) : "#000",
          fontSize: layer.fontSize || 24,
          lineHeight: "1.4",
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
          overflow: "visible",
          textAlign: "left",
          display: "block",
          padding: "6px",
          cursor: selectionColor ? "move" : "text",
          userSelect: "text",
        }}
      />
    </foreignObject>
  );
};
