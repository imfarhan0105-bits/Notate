"use client";

import React, {
  useCallback,
  useMemo,
  useState,
  useEffect,
  useRef,
} from "react";
import { nanoid } from "nanoid";
import { toPng } from "html-to-image";
import { LiveObject } from "@liveblocks/client";
import { useQuery } from "convex/react";

import Info from "./info";
import Participants from "./participants";
import Toolbar from "./toolbar";
import { CursorsPresence } from "./cursors-presence";
import { LayerPreview } from "./layer-preview";
import { SelectionBox } from "./selection-box";
import { SelectionTools } from "./selection-tools";
import { Path } from "./path";
import { ResetCamera } from "./reset-camera";

import {
  CanvasState,
  CanvasMode,
  Camera,
  Color,
  Layer,
  LayerType,
  Point,
  Side,
  XYWH,
} from "@/types/canvas";

import {
  useHistory,
  useCanUndo,
  useCanRedo,
  useMutation,
  useStorage,
  useOthersMapped,
  useSelf,
} from "@liveblocks/react";

import {
  colorToCss,
  connectionIdToColor,
  findIntersectingLayersWithRectangle,
  penPointsToPathLayer,
  pointerEventToCanvasPoint,
  resizeBounds,
} from "@/lib/utils";

import { useDisableScrollBounce } from "@/hooks/use-disable-scroll-bounce";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";

const MAX_LAYERS = 100;
const SELECTION_NET_THRESHOLD = 5;
const MOVE_OFFSET = 5;

interface CanvasProps {
  boardId: string;
}

export const Canvas = ({ boardId }: CanvasProps) => {
  const layerIds = useStorage((root) => root.layerIds);
  const pencilDraft = useSelf((me) => me.presence.pencilDraft);

  const [canvasState, setCanvasState] = useState<CanvasState>({
    mode: CanvasMode.None,
  });

  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0 });

  const [lastUsedColor, setLastUsedColor] = useState<Color>({
    r: 255,
    g: 255,
    b: 255,
  });

  useDisableScrollBounce();

  const history = useHistory();
  const canUndo = useCanUndo();
  const canRedo = useCanRedo();

  const resetCamera = useCallback(() => {
    setCamera({ x: 0, y: 0 });
  }, []);

  /* -------------------- Mutations -------------------- */

  const insertLayer = useMutation(
    ({ storage, setMyPresence }, layerType: LayerType, position: Point) => {
      const liveLayers = storage.get("layers");
      const layerIds = storage.get("layerIds");

      if (!liveLayers || !layerIds) {
        console.warn("Storage not initialized");
        return;
      }
      if (liveLayers.size >= MAX_LAYERS) {
        console.warn("Max layers reached");
        return;
      }

      const id = nanoid();
      const layer = new LiveObject({
        type: layerType,
        x: position.x,
        y: position.y,
        width: 100,
        height: 100,
        fill: lastUsedColor,
        value: layerType === LayerType.Text || layerType === LayerType.Note ? "" : undefined,
        fontSize: layerType === LayerType.Text ? 24 : undefined,
      }) as LiveObject<Layer>;

      layerIds.push(id);
      liveLayers.set(id, layer);

      setMyPresence({ selection: [id] }, { addToHistory: true });
    },
    [lastUsedColor]
  );

  const resizeLayer = useMutation(
    ({ storage, self }, point: Point) => {
      if (canvasState.mode !== CanvasMode.Resizing) {
        return;
      }

      const bounds = resizeBounds(
        canvasState.initialBounds,
        canvasState.corner,
        point
      );

      const liveLayers = storage.get("layers");
      const layer = liveLayers.get(self.presence.selection![0]);

      if (layer) {
        layer.update(bounds);
      }
    },
    [canvasState]
  );

  const translateSelectedLayers = useMutation(
    ({ storage, self }, offset: Point) => {
      if (canvasState.mode !== CanvasMode.Translating) return;

      const layers = storage.get("layers");
      if (!layers) return;

      if (self.presence.selection) {
        for (const id of self.presence.selection) {
          const layer = layers.get(id);
          if (layer) {
            layer.update({
              x: layer.get("x") + offset.x,
              y: layer.get("y") + offset.y,
            });
          }
        }
      }
    },
    [canvasState]
  );

  const unSelectLayers = useMutation(({ self, setMyPresence }) => {
    if (self.presence.selection && self.presence.selection.length > 0) {
      setMyPresence({ selection: [] }, { addToHistory: true });
    }
  }, []);

  const selectLayer = useMutation(
    ({ self, setMyPresence }, layerId: string) => {
      if (!self.presence.selection?.includes(layerId)) {
        setMyPresence({ selection: [layerId] }, { addToHistory: true });
      }
    },
    []
  );

  const updateSelectionNet = useMutation(
    ({ storage, setMyPresence }, current: Point, origin: Point) => {
      const layers = storage.get("layers");
      if (!layers) return;

      const layersImmutable = layers.toImmutable();
      const ids = findIntersectingLayersWithRectangle(
        layerIds || [],
        layersImmutable,
        origin,
        current
      );

      setCanvasState({ mode: CanvasMode.SelectionNet, origin, current });
      setMyPresence({ selection: ids });
    },
    [layerIds]
  );

  const startDrawing = useMutation(
    ({ setMyPresence }, point: Point, pressure: number) => {
      setMyPresence({
        pencilDraft: [[point.x, point.y, pressure]],
        penColor: lastUsedColor,
      });
    },
    [lastUsedColor]
  );

  const continueDrawing = useMutation(
    ({ self, setMyPresence }, point: Point, e: React.PointerEvent) => {
      const draft = self.presence.pencilDraft;
      if (
        canvasState.mode !== CanvasMode.Pencil ||
        e.buttons !== 1 ||
        !draft
      )
        return;

      setMyPresence({
        cursor: point,
        pencilDraft: [...draft, [point.x, point.y, e.pressure]],
      });
    },
    [canvasState.mode]
  );

  const insertPath = useMutation(
    ({ storage, self, setMyPresence }) => {
      const draft = self.presence.pencilDraft;
      if (!draft || draft.length < 2) return;

      const layers = storage.get("layers");
      const layerIds = storage.get("layerIds");

      if (!layers || !layerIds) return;

      const id = nanoid();
      layers.set(id, new LiveObject(penPointsToPathLayer(draft, lastUsedColor)));
      layerIds.push(id);

      setMyPresence({ pencilDraft: null });
      // Keep pencil mode active after drawing
    },
    [lastUsedColor]
  );

  const duplicateLayers = useMutation(
    ({ storage, self, setMyPresence }) => {
      const liveLayers = storage.get("layers");
      const layerIds = storage.get("layerIds");

      if (!liveLayers || !layerIds) {
        return;
      }

      const selection = self.presence.selection;
      if (!selection || selection.length === 0) {
        return;
      }

      const newLayerIds: string[] = [];

      const layers = liveLayers.toImmutable();

      for (const id of selection) {
        const layer = layers.get(id);
        if (layer) {
          const newId = nanoid();

          const newLayer = new LiveObject({
            ...layer,
            x: layer.x + 10,
            y: layer.y + 10,
          }) as LiveObject<Layer>;

          liveLayers.set(newId, newLayer);
          layerIds.push(newId);
          newLayerIds.push(newId);
        }
      }

      setMyPresence({ selection: newLayerIds }, { addToHistory: true });
    },
    []
  );

  /* -------------------- Pointer Events -------------------- */

  const onPointerMove = useMutation(
    ({ setMyPresence }, e: React.PointerEvent) => {
      e.preventDefault();
      const point = pointerEventToCanvasPoint(e, camera);

      if (canvasState.mode === CanvasMode.Pencil) {
        continueDrawing(point, e);
      } else if (canvasState.mode === CanvasMode.Resizing) {
        resizeLayer(point);
      } else if (canvasState.mode === CanvasMode.Translating) {
        translateSelectedLayers({ x: e.movementX, y: e.movementY });
      }

      setMyPresence({ cursor: point });
    },
    [camera, canvasState.mode, continueDrawing]
  );

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      const point = pointerEventToCanvasPoint(e, camera);

      if (canvasState.mode === CanvasMode.Pencil) {
        startDrawing(point, e.pressure);
        return;
      }

      if (canvasState.mode === CanvasMode.Inserting) {
        return;
      }

      unSelectLayers();
      setCanvasState({ mode: CanvasMode.Pressing, origin: point });
    },
    [camera, canvasState.mode, startDrawing, unSelectLayers]
  );

  const onPointerUp = useCallback(
    (e: React.PointerEvent) => {
      const point = pointerEventToCanvasPoint(e, camera);

      if (canvasState.mode === CanvasMode.Pencil) {
        insertPath();
      } else if (canvasState.mode === CanvasMode.Inserting && canvasState.layerType !== undefined) {
        insertLayer(canvasState.layerType, point);
        setCanvasState({ mode: CanvasMode.None });
      } else if (canvasState.mode === CanvasMode.Pressing) {
        setCanvasState({ mode: CanvasMode.None });
      } else if (canvasState.mode === CanvasMode.Resizing) {
        setCanvasState({ mode: CanvasMode.None });
      } else if (canvasState.mode === CanvasMode.Translating) {
        setCanvasState({ mode: CanvasMode.None });
      }

      history.resume();
    },
    [canvasState, camera, insertPath, insertLayer, history]
  );

  const onLayerPointerDown = useCallback(
    (e: React.PointerEvent, layerId: string) => {
      if (canvasState.mode === CanvasMode.Pencil) {
        return;
      }

      if (canvasState.mode === CanvasMode.Inserting) {
        // In Inserting mode, stop propagation to prevent selecting existing layers
        // Shapes will be inserted via onPointerUp on the canvas
        e.stopPropagation();
        return;
      }

      e.stopPropagation();

      const point = pointerEventToCanvasPoint(e, camera);

      selectLayer(layerId);
      history.pause();
      setCanvasState({ mode: CanvasMode.Translating, current: point });
    },
    [camera, canvasState.mode, history, selectLayer]
  );

  const onResizeHandlePointerDown = useCallback(
    (corner: Side, initialBounds: XYWH) => {
      history.pause();
      setCanvasState({
        mode: CanvasMode.Resizing,
        initialBounds,
        corner,
      });
    },
    [history]
  );

  /* -------------------- Selection Colors -------------------- */

  const selections = useOthersMapped((o) => o.presence.selection);

  const layerSelectionColors = useMemo(() => {
    const map: Record<string, string> = {};
    for (const [id, selection] of selections) {
      if (!selection) continue;

      for (const layerId of selection) {
        map[layerId] = connectionIdToColor(id);
      }
    }
    return map;
  }, [selections]);

  /* -------------------- Export -------------------- */

  const svgRef = useRef<SVGSVGElement | null>(null);
  const board = useQuery(api.board.get, { id: boardId as Id<"boards"> });

  const exportAsPng = () => {
    if (!svgRef.current) return;
    toPng(svgRef.current as unknown as HTMLElement).then((url) => {
      const a = document.createElement("a");
      a.href = url;
      a.download = `${board?.title ?? "canvas"}.png`;
      a.click();
    });
  };

  /* -------------------- Render -------------------- */

  return (
    <main className="relative h-full w-full touch-none bg-background">
      <Info boardId={boardId} exportAsPng={exportAsPng} />
      <Participants />

      <Toolbar
        canvasState={canvasState}
        setCanvasState={setCanvasState}
        canUndo={canUndo}
        canRedo={canRedo}
        undo={history.undo}
        redo={history.redo}
        lastUsedColor={lastUsedColor}
        setLastUsedColor={setLastUsedColor}
      />

      {(camera.x !== 0 || camera.y !== 0) && (
        <ResetCamera resetCamera={resetCamera} />
      )}

      <SelectionTools
        camera={camera}
        setLastUsedColor={setLastUsedColor}
        lastUsedColor={lastUsedColor}
        onDuplicate={duplicateLayers}
      />

      <svg
        ref={svgRef}
        className="h-full w-full"
        onPointerMove={onPointerMove}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        <g
          style={{
            transform: `translate(${camera.x}px, ${camera.y}px)`,
          }}
        >
          {layerIds?.map((id) => (
            <LayerPreview
              key={id}
              id={id}
              onLayerPointerDown={onLayerPointerDown}
              selectionColor={layerSelectionColors[id]}
            />
          ))}

          <SelectionBox onResizeHandlePointerDown={onResizeHandlePointerDown} />

          {canvasState.mode === CanvasMode.SelectionNet &&
            canvasState.current && (
              <rect
                className="fill-primary/10 stroke-primary stroke-1"
                x={Math.min(
                  canvasState.origin.x,
                  canvasState.current.x
                )}
                y={Math.min(
                  canvasState.origin.y,
                  canvasState.current.y
                )}
                width={Math.abs(
                  canvasState.origin.x - canvasState.current.x
                )}
                height={Math.abs(
                  canvasState.origin.y - canvasState.current.y
                )}
              />
            )}

          <CursorsPresence />

          {pencilDraft && (
            <Path
              points={pencilDraft}
              fill={colorToCss(lastUsedColor)}
              x={0}
              y={0}
            />
          )}
        </g>
      </svg>
    </main>
  );
};
