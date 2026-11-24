"use strict";
/**
 * React bindings for MPC sessions — `@sierpinskichain/sdk/mpc-react`.
 *
 * The hook only manages the *client-side* session (token lifetime, step-up UI
 * state). Server authority is still policy-driven; `sign` can still be denied.
 */
"use client";
Object.defineProperty(exports, "__esModule", { value: true });
exports.useMpcSession = useMpcSession;
const react_1 = require("react");
function useMpcSession(client, options = {}) {
    const [session, setSession] = (0, react_1.useState)(() => client?.session ?? null);
    const [stepUpPending, setStepUpPending] = (0, react_1.useState)(false);
    const [error, setError] = (0, react_1.useState)(null);
    const optionsRef = (0, react_1.useRef)(options);
    optionsRef.current = options;
    const open = (0, react_1.useCallback)((opts = {}) => {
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
    const close = (0, react_1.useCallback)(() => {
        client?.closeSession();
        setSession(null);
        setStepUpPending(false);
    }, [client]);
    const stepUp = (0, react_1.useCallback)(async (mode = "biometric") => {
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
    (0, react_1.useEffect)(() => {
        if (optionsRef.current.autoOpen && client && !client.session)
            open();
    }, [client, open]);
    // Expire the UI session when the token's lifetime elapses.
    (0, react_1.useEffect)(() => {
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