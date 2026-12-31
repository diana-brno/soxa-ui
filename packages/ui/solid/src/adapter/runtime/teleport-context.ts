import { createContext, type Accessor } from 'solid-js'

/** Content outlives the portal, but its DOM bindings belong to the current placement. */
export const TeleportPlacement = createContext<Accessor<boolean>>()
