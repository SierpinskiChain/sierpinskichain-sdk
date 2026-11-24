/**
 * React bindings for MPC sessions — `@sierpinskichain/sdk/mpc-react`.
 *
 * The hook only manages the *client-side* session (token lifetime, step-up UI
 * state). Server authority is still policy-driven; `sign` can still be denied.
 */
"use client";
import { useCallback, useEffect, useRef, useState } from "react";
export function useMpcSession(client, options = {}) {
    const [session, setSession] = useState(() => client?.session ?? null);
    const [stepUpPending, setStepUpPending] = useState(false);
    const [error, setError] = useState(null);
    const optionsRef = useRef(options);
    optionsRef.current = options;
    const open = useCallback((opts = {}) => {
        if (!client) {
            setError("MPC client is not configured");
            return null;
        }
        try {
            const next = client.openSession({
                autoApprove: opts.autoApprove ?? optionsRef.current.autoApprove,
                stepUp: opts.stepUp ?? optionsRef.current.stepUp,
                ttlMs: opts.ttlMs ?? optionsRef.current.ttlMs,
                deviceAttestation: opts.deviceAttestation ?? optionsRef.current.deviceAttestation,
            });
            setSession(next);
            setError(null);
            return next;
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "could not open an MPC session");
            return null;
        }
    }, [client]);
    const close = useCallback(() => {
        client?.closeSession();
        setSession(null);
        setStepUpPending(false);
    }, [client]);
    const stepUp = useCallback(async (mode = "biometric") => {
        if (!client) {
            setError("MPC client is not configured");
            return;
        }
        setStepUpPending(true);
        try {
            await client.requestStepUp(mode, optionsRef.current.stepUpHandler);
            setSession(client.session);
            setError(null);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "step-up failed");
            throw err;
        }
        finally {
            setStepUpPending(false);
        }
    }, [client]);
    useEffect(() => {
        if (optionsRef.current.autoOpen && client && !client.session)
            open();
    }, [client, open]);
    // Expire the UI session when the token's lifetime elapses.
    useEffect(() => {
        if (!session)
            return;
        const remaining = session.expiresAtMs - Date.now();
        if (remaining <= 0) {
            setSession(null);
            return;
        }
        const timer = setTimeout(() => setSession(client?.session ?? null), remaining);
        return () => clearTimeout(timer);
    }, [session, client]);
    return {
        session,
        isActive: session !== null,
        accountKind: "threshold_key",
        stepUpPending,
        error,
        open,
        close,
        stepUp,
    };
}
//# sourceMappingURL=mpc-react.js.map