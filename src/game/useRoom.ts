import { useCallback, useEffect, useRef, useState } from "react";
import { makeChannelName, getClientId } from "./room";
import type { Player, RoomMessage, RoomSession } from "./types";
import type { Stroke, View } from "../types";

const initialState = (
  roomCode: string,
  clientId: string,
  name: string,
): RoomSession => ({
  type: "pictionary",
  phase: "lobby",
  roomCode,
  drawerId: clientId,
  players: [{ id: clientId, name, role: "drawer", score: 0, connected: true }],
  roundIndex: 0,
  totalRounds: 3,
  difficulty: "easy",
  currentWord: "",
  timerEnd: null,
  roundOutcome: null,
  winnerId: null,
  started: false,
});

export function useRoom(
  roomCode: string,
  playerName: string,
  onStrokesReceived?: (strokes: Stroke[], view: View) => void,
  onGuessReceived?: (playerId: string, text: string) => void,
  getSnapshot?: () => { strokes: Stroke[]; view: View } | null,
) {
  const [clientId] = useState(() => getClientId());
  const [role, setRole] = useState<"drawer" | "guesser" | null>(null);
  const [session, setSession] = useState<RoomSession | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const roleRef = useRef<"drawer" | "guesser" | null>(null);
  const sessionRef = useRef<RoomSession | null>(null);

  const getSnapshotRef = useRef(getSnapshot);
  useEffect(() => {
    getSnapshotRef.current = getSnapshot;
  }, [getSnapshot]);

  // Callbacks live in refs so the channel effect never goes stale.
  const onStrokesReceivedRef = useRef(onStrokesReceived);
  const onGuessReceivedRef = useRef(onGuessReceived);
  useEffect(() => {
    onStrokesReceivedRef.current = onStrokesReceived;
  }, [onStrokesReceived]);
  useEffect(() => {
    onGuessReceivedRef.current = onGuessReceived;
  }, [onGuessReceived]);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    roleRef.current = role;
  }, [role]);

  const broadcast = useCallback((msg: RoomMessage) => {
    channelRef.current?.postMessage(msg);
  }, []);

  useEffect(() => {
    const channel = new BroadcastChannel(makeChannelName(roomCode));
    channelRef.current = channel;

    let gotState = false;

    const onMessage = (e: MessageEvent<RoomMessage>) => {
      const msg = e.data;

      if (msg.type === "state") {
        gotState = true;
        setSession(msg.session);
        setRole(msg.session.drawerId === clientId ? "drawer" : "guesser");
        return;
      }

      if (msg.type === "join") {
        if (roleRef.current === "drawer" && sessionRef.current) {
          setSession((s) => {
            if (!s) return s;
            if (s.players.some((p) => p.id === msg.clientId)) return s;
            const newPlayers: Player[] = [
              ...s.players,
              {
                id: msg.clientId,
                name: msg.name,
                role: "guesser",
                score: 0,
                connected: true,
              },
            ];
            const next = { ...s, players: newPlayers };
            broadcast({ type: "state", session: next });
            return next;
          });
        }
        return;
      }

      if (msg.type === "leave") {
        if (roleRef.current === "drawer") {
          setSession((s) => {
            if (!s) return s;
            const next = {
              ...s,
              players: s.players.filter((p) => p.id !== msg.clientId),
            };
            broadcast({ type: "state", session: next });
            return next;
          });
        }
        return;
      }

      if (msg.type === "guess") {
        if (roleRef.current === "drawer") {
          onGuessReceivedRef.current?.(msg.clientId, msg.text);
        }
        return;
      }

      if (msg.type === "strokes:full") {
        if (roleRef.current === "guesser") {
          onStrokesReceivedRef.current?.(msg.strokes, msg.view);
        }
        return;
      }

      if (msg.type === "requestState") {
        if (roleRef.current === "drawer" && sessionRef.current) {
          broadcast({ type: "state", session: sessionRef.current });
          const snap = getSnapshotRef.current?.();
          if (snap) {
            broadcast({
              type: "strokes:full",
              strokes: snap.strokes,
              view: snap.view,
            });
          }
        }
        return;
      }
    };

    channel.addEventListener("message", onMessage);

    const bootstrapTimer = window.setTimeout(() => {
      if (!gotState) {
        const init = initialState(roomCode, clientId, playerName);
        setSession(init);
        setRole("drawer");
        broadcast({ type: "state", session: init });
      } else {
        broadcast({ type: "requestState", clientId });
      }
    }, 100);

    const joinTimer = window.setTimeout(() => {
      broadcast({ type: "join", clientId, name: playerName });
    }, 250);

    return () => {
      window.clearTimeout(bootstrapTimer);
      window.clearTimeout(joinTimer);
      channel.removeEventListener("message", onMessage);
      broadcast({ type: "leave", clientId });
      channel.close();
      channelRef.current = null;
    };
  }, [roomCode, clientId, playerName, broadcast]);

  const setSessionAsDrawer = useCallback(
    (next: RoomSession) => {
      if (roleRef.current !== "drawer") return;
      setSession(next);
      // Recompute role: we may no longer be the drawer.
      setRole(next.drawerId === clientId ? "drawer" : "guesser");
      broadcast({ type: "state", session: next });
    },
    [broadcast, clientId],
  );
  
  return {
    clientId,
    role,
    session,
    broadcast,
    setSessionAsDrawer,
    isDrawer: role === "drawer",
    isGuesser: role === "guesser",
  };
}
