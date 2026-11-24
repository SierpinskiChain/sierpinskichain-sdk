import type { MpcClient, OpenSessionOptions, StepUpHandler } from "./mpc-client.js";
import type { AccountKind, MpcSession, StepUpMode } from "./mpc-types.js";
export interface UseMpcSessionOptions extends OpenSessionOptions {
    /** Open a session automatically on mount (default: false). */
    autoOpen?: boolean;
    /** Handler used by `stepUp()` (biometric / passcode). */
    stepUpHandler?: StepUpHandler;
}
export interface UseMpcSessionResult {
    session: MpcSession | null;
    isActive: boolean;
    accountKind: AccountKind;
    stepUpPending: boolean;
    error: string | null;
    open: (opts?: OpenSessionOptions) => MpcSession | null;
    close: () => void;
    stepUp: (mode?: StepUpMode) => Promise<void>;
}
export declare function useMpcSession(client: MpcClient | null, options?: UseMpcSessionOptions): UseMpcSessionResult;
//# sourceMappingURL=mpc-react.d.ts.map