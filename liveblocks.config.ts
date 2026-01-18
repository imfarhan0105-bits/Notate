import { LiveList, LiveMap, LiveObject } from "@liveblocks/client";
import { Layer, Color } from "./types/canvas";

// Liveblocks global type definitions for Notate
// https://liveblocks.io/docs/api-reference/liveblocks-react#Typing-your-data
declare global {
  interface Liveblocks {
    /**
     * Presence
     * Ephemeral, per-user state (cursor, selection, drawing in progress)
     */
    Presence: {
      cursor: { x: number; y: number } | null;
      selection: string[];
      pencilDraft: [x: number, y: number, pressure: number][] | null;
      penColor: Color | null;
    };

    /**
     * Storage
     * Persistent, shared document state for a Notate board
     */
    Storage: {
      layers: LiveMap<string, LiveObject<Layer>>;
      layerIds: LiveList<string>;
    };

    /**
     * User metadata
     * Comes from your auth endpoint (Clerk → Liveblocks)
     */
    UserMeta: {
      id: string;
      info: {
        name?: string;
        picture?: string;
      };
    };

    /**
     * Custom room-level events
     * (Unused for now in Notate, but ready)
     */
    RoomEvent: {};

    /**
     * Metadata attached to comment threads
     * (Extend later for pinned comments, coordinates, etc.)
     */
    ThreadMetadata: {};

    /**
     * Room info resolved via resolveRoomsInfo
     */
    RoomInfo: {};
  }
}

export {};
