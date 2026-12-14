import { useCallback, useEffect, useRef, useState } from "react";
import { getClientId } from "./room";
import { createTransport, type Transport } from "./transport";
import type { Player, RoomMessage, RoomSession } from "./types";
import type { Stroke } from "../types";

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
  totalRounds: 2,
  difficulty: "easy",
  currentWord: "",
  timerEnd: null,
  roundOutcome: null,
  winnerId: null,
  started: false,
  turnsPerPlayer: 2,
  usedWords: [],
});

export function useRoom(
  roomCode: string,
  playerName: string,
  onStrokesReceived?: (strokes: Stroke[]) => void,
  onGuessReceived?: (playerId: string, text: string) => void,
  getSnapshot?: () => { strokes: Stroke[] } | null,
) {
  const [clientId] = useState(() => getClientId());
  const [role, setRole] = useState<"drawer" | "guesser" | null>(null);
  const [session, setSession] = useState<RoomSession | null>(null);
  const channelRef = useRef<Transport | null>(null);
  const roleRef = useRef<"drawer" | "guesser" | null>(null);
  const sessionRef = useRef<RoomSession | null>(null);

  const getSnapshotRef = useRef(getSnapshot);
  useEffect(() => {
    getSnapshotRef.current = getSnapshot;
  }, [getSnapshot]);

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
    channelRef.current?.send(msg);
  }, []);

  useEffect(() => {
    const transport = createTransport(roomCode);
    channelRef.current = transport;

    let gotState = false;

    const applyRemoteSession = (remote: RoomSession) => {
      gotState = true;
      const nextRole = remote.drawerId === clientId ? "drawer" : "guesser";
      roleRef.current = nextRole;
      sessionRef.current = remote;
      setSession(remote);
      setRole(nextRole);

      // If we are a guesser and not yet listed in remote.players, announce join now.
      if (
        nextRole === "guesser" &&
        !remote.players.some((p) => p.id === clientId)
      ) {
        transport.send({ type: "join", clientId, name: playerName });
      }
    };

    const onMessage = (data: unknown) => {
      const msg = data as RoomMessage;

      if (msg.type === "state") {
        const local = sessionRef.current;

        // Tie-breaker: both devices bootstrapped locally before WS finished connecting.
        if (
          local &&
          !local.started &&
          !msg.session.started &&
          local.drawerId === clientId &&
          msg.session.drawerId !== clientId
        ) {
          if (clientId < msg.session.drawerId) {
            // We win host election: merge the peer into our lobby and re-broadcast.
            const peer = msg.session.players.find(
              (p) => p.id === msg.session.drawerId,
            );
            if (peer && !local.players.some((p) => p.id === peer.id)) {
              const mergedPlayers: Player[] = [
                ...local.players,
                { ...peer, role: "guesser", connected: true },
              ];
              const next: RoomSession = {
                ...local,
                players: mergedPlayers,
                totalRounds: Math.max(
                  2,
                  mergedPlayers.length * (local.turnsPerPlayer ?? 2),
                ),
              };
              sessionRef.current = next;
              setSession(next);
              transport.send({ type: "state", session: next });
            } else {
              transport.send({ type: "state", session: local });
            }
            return;
          }
          // Otherwise, remote drawerId wins — accept remote state and join it.
        }

        applyRemoteSession(msg.session);
        return;
      }

      if (msg.type === "join") {
        if (roleRef.current === "drawer" && sessionRef.current) {
          setSession((s) => {
            if (!s) return s;
            if (s.players.some((p) => p.id === msg.clientId)) {
              // Re-broadcast current state in case the joiner missed it.
              transport.send({ type: "state", session: s });
              return s;
            }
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
            const next: RoomSession = {
              ...s,
              players: newPlayers,
              totalRounds: s.started
                ? s.totalRounds
                : Math.max(2, newPlayers.length * (s.turnsPerPlayer ?? 2)),
            };
            sessionRef.current = next;
            transport.send({ type: "state", session: next });
            return next;
          });
        }
        return;
      }

      if (msg.type === "leave") {
        if (roleRef.current === "drawer") {
          setSession((s) => {
            if (!s) return s;
            const remaining = s.players.filter((p) => p.id !== msg.clientId);
            const next: RoomSession = {
              ...s,
              players: remaining,
              totalRounds: s.started
                ? s.totalRounds
                : Math.max(2, remaining.length * (s.turnsPerPlayer ?? 2)),
            };
            sessionRef.current = next;
            transport.send({ type: "state", session: next });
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
          onStrokesReceivedRef.current?.(msg.strokes);
        }
        return;
      }

      if (msg.type === "requestState") {
        if (roleRef.current === "drawer" && sessionRef.current) {
          transport.send({ type: "state", session: sessionRef.current });
          const snap = getSnapshotRef.current?.();
          if (snap) {
            transport.send({ type: "strokes:full", strokes: snap.strokes });
          }
        }
        return;
      }
    };

    const unsub = transport.onMessage(onMessage);

    // Queued by createTransport until ws.open fires:
    transport.send({ type: "requestState", clientId });
    transport.send({ type: "join", clientId, name: playerName });

    // Give hosted WebSocket time to connect and receive state before bootstrapping locally.
    const bootstrapTimer = window.setTimeout(() => {
      if (!gotState && !sessionRef.current) {
        const init = initialState(roomCode, clientId, playerName);
        roleRef.current = "drawer";
        sessionRef.current = init;
        setSession(init);
        setRole("drawer");
        transport.send({ type: "state", session: init });
      }
    }, 600);

    return () => {
      window.clearTimeout(bootstrapTimer);
      unsub();
      transport.send({ type: "leave", clientId });
      transport.close();
      channelRef.current = null;
    };
  }, [roomCode, clientId, playerName]);

  const setSessionAsDrawer = useCallback(
    (next: RoomSession) => {
      if (roleRef.current !== "drawer") return;
      const newRole = next.drawerId === clientId ? "drawer" : "guesser";
      roleRef.current = newRole;
      sessionRef.current = next;
      setSession(next);
      setRole(newRole);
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