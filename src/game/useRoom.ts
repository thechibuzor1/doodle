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
  resultEndsAt: null,
  revealEndsAt: null,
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
  onGuessResult?: (correct: boolean) => void,
  onGuessOutcome?: (playerId: string, correct: boolean) => void,
) {
  const [clientId] = useState(() => getClientId());
  const [role, setRole] = useState<"drawer" | "guesser" | null>(null);
  const [session, setSession] = useState<RoomSession | null>(null);
  const channelRef = useRef<Transport | null>(null);
  const roleRef = useRef<"drawer" | "guesser" | null>(null);
  const sessionRef = useRef<RoomSession | null>(null);

  const getSnapshotRef = useRef(getSnapshot);
  const onStrokesReceivedRef = useRef(onStrokesReceived);
  const onGuessReceivedRef = useRef(onGuessReceived);
  const onGuessResultRef = useRef(onGuessResult);
  const onGuessOutcomeRef = useRef(onGuessOutcome);

  useEffect(() => {
    onGuessOutcomeRef.current = onGuessOutcome;
  }, [onGuessOutcome]);
  useEffect(() => {
    getSnapshotRef.current = getSnapshot;
  }, [getSnapshot]);
  useEffect(() => {
    onStrokesReceivedRef.current = onStrokesReceived;
  }, [onStrokesReceived]);
  useEffect(() => {
    onGuessReceivedRef.current = onGuessReceived;
  }, [onGuessReceived]);
  useEffect(() => {
    onGuessResultRef.current = onGuessResult;
  }, [onGuessResult]);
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
    let hasBootstrapped = false;

    // Debounced broadcast for tie-breaker merges — coalesces multiple
    // peer merges into a single state message, preventing flicker.
    let pendingMergeState: RoomSession | null = null;
    let pendingMergeTimer: number | null = null;

    const scheduleMergeBroadcast = (next: RoomSession) => {
      pendingMergeState = next;
      if (pendingMergeTimer !== null) return;
      pendingMergeTimer = window.setTimeout(() => {
        if (pendingMergeState) {
          transport.send({ type: "state", session: pendingMergeState });
          pendingMergeState = null;
        }
        pendingMergeTimer = null;
      }, 80);
    };

    const applyRemoteSession = (remote: RoomSession) => {
      gotState = true;
      const nextRole = remote.drawerId === clientId ? "drawer" : "guesser";
      roleRef.current = nextRole;
      sessionRef.current = remote;
      setSession(remote);
      setRole(nextRole);

      // If we're a guesser and not yet in the player list, announce join.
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
        console.log("[state received]", {
          phase: msg.session.phase,
          drawerId: msg.session.drawerId?.slice(0, 4),
          started: msg.session.started,
          players: msg.session.players.length,
          myClientId: clientId.slice(0, 4),
          myRole: roleRef.current,
          at: Date.now(),
        });
        
        const local = sessionRef.current;

        // Tie-breaker: both devices bootstrapped locally before WS finished
        // connecting. The lowest clientId wins the drawer role.
        if (
          local &&
          !local.started &&
          !msg.session.started &&
          local.drawerId === clientId &&
          msg.session.drawerId !== clientId
        ) {
          if (clientId < msg.session.drawerId) {
            // I win — merge the peer into my players and broadcast (debounced).
            const peer = msg.session.players.find(
              (p) => p.id === msg.session.drawerId,
            );
            if (peer) {
              const current = sessionRef.current ?? local;
              if (!current.players.some((p) => p.id === peer.id)) {
                const mergedPlayers: Player[] = [
                  ...current.players,
                  { ...peer, role: "guesser", connected: true },
                ];
                const next: RoomSession = {
                  ...current,
                  players: mergedPlayers,
                  totalRounds: Math.max(
                    2,
                    mergedPlayers.length * (current.turnsPerPlayer ?? 2),
                  ),
                };
                sessionRef.current = next;
                setSession(next);
                scheduleMergeBroadcast(next);
              } else {
                scheduleMergeBroadcast(current);
              }
            }
            return;
          }
          // else — I lose. Fall through to accept remote.
        }

        applyRemoteSession(msg.session);
        return;
      }

      if (msg.type === "join") {
        // Use sessionRef.current.drawerId rather than roleRef.current,
        // so the drawer processes joins even during bootstrap (before
        // roleRef is updated via useEffect).
        const currentDrawer = sessionRef.current?.drawerId;
        if (currentDrawer === clientId && sessionRef.current) {
          const s = sessionRef.current;
          if (!s.players.some((p) => p.id === msg.clientId)) {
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

            const isPublic = s.roomCode.trim().toUpperCase() === "PUBLIC";
            const shouldExtend = s.started && s.phase !== "over" && isPublic;

            const next: RoomSession = {
              ...s,
              players: newPlayers,
              totalRounds: shouldExtend
                ? s.totalRounds + 1
                : s.started
                  ? s.totalRounds
                  : Math.max(2, newPlayers.length * (s.turnsPerPlayer ?? 2)),
            };
            sessionRef.current = next;
            setSession(next);
            transport.send({ type: "state", session: next });
          } else {
            transport.send({ type: "state", session: s });
          }
        }
        return;
      }

      if (msg.type === "leave") {
        if (sessionRef.current) {
          const s = sessionRef.current;
          const drawerLeft = msg.clientId === s.drawerId;

          if (drawerLeft || roleRef.current === "drawer") {
            const remaining = s.players.filter((p) => p.id !== msg.clientId);
            if (remaining.length === 0) return;

            let next: RoomSession = { ...s, players: remaining };

            if (drawerLeft) {
              const nextDrawer = remaining[0];
              const newPlayers = remaining.map((p) => ({
                ...p,
                role:
                  p.id === nextDrawer.id
                    ? ("drawer" as const)
                    : ("guesser" as const),
              }));

              if (
                s.phase === "drawing" ||
                s.phase === "reveal" ||
                s.phase === "result" ||
                s.phase === "over"
              ) {
                next = {
                  ...next,
                  drawerId: nextDrawer.id,
                  players: newPlayers,
                  phase: "lobby",
                  roundIndex: 0,
                  currentWord: "",
                  timerEnd: null,
                  roundOutcome: null,
                  winnerId: null,
                  started: false,
                };
              } else {
                next = {
                  ...next,
                  drawerId: nextDrawer.id,
                  players: newPlayers,
                };
              }
            }

            if (!next.started) {
              next.totalRounds = Math.max(
                2,
                remaining.length * (s.turnsPerPlayer ?? 2),
              );
            }

            sessionRef.current = next;
            setSession(next);
            transport.send({ type: "state", session: next });
          }
        }
        return;
      }

      if (msg.type === "guess") {
        // Every tab sees the guess (for the guess list).
        onGuessReceivedRef.current?.(msg.clientId, msg.text);
        return;
      }

      if (msg.type === "strokes:full") {
        console.log("[strokes:full received]", {
          role: roleRef.current,
          len: msg.strokes.length,
          at: Date.now(),
        });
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

      if (msg.type === "guess:result") {
        onGuessOutcomeRef.current?.(msg.clientId, msg.correct);
        if (msg.clientId === clientId) {
          onGuessResultRef.current?.(msg.correct);
        }
        return;
      }
    };

    const unsub = transport.onMessage(onMessage);

    const unsubOpen = transport.onOpen(() => {
      transport.send({ type: "join", clientId, name: playerName });
      transport.send({ type: "requestState", clientId });

      if (!hasBootstrapped) {
        hasBootstrapped = true;
        // Random jitter avoids simultaneous bootstraps from multiple clients.
        const delay = 800 + Math.random() * 400; // 800–1200ms
        window.setTimeout(() => {
          if (!gotState && !sessionRef.current) {
            const init = initialState(roomCode, clientId, playerName);
            roleRef.current = "drawer";
            sessionRef.current = init;
            setSession(init);
            setRole("drawer");
            transport.send({ type: "state", session: init });
          }
        }, delay);
      }
    });

    return () => {
      unsub();
      unsubOpen();
      if (pendingMergeTimer !== null) clearTimeout(pendingMergeTimer);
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
