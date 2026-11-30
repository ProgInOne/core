import { createContext, useContext, type ReactNode } from 'react';

/**
 * What tells one language app's web from another's where shared screens need it (third
 * extraction step 3). Same values as the server's `AppIdentity` (`@proginone/server-kit/identity`).
 */
export interface WebAppIdentity {
  /** Shown in the document title and messages: `ProgInOne`, `ProgInOne Go`. */
  displayName: string;
}

const IdentityContext = createContext<WebAppIdentity | null>(null);

/** Gives shared screens the app's identity. Wrap the app's root layout once. */
export function WebKitProvider({
  identity,
  children,
}: {
  identity: WebAppIdentity;
  children: ReactNode;
}) {
  return <IdentityContext value={identity}>{children}</IdentityContext>;
}

/** The app's identity; throws outside `WebKitProvider` (a missing provider is a wiring bug). */
export function useAppIdentity(): WebAppIdentity {
  const identity = useContext(IdentityContext);
  if (!identity) throw new Error('useAppIdentity: wrap the app in <WebKitProvider identity={…}>');
  return identity;
}
