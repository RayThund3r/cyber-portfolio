// src/lib/adminVisibility.ts: one switch the visitor-facing helpers (terminal, chat commands) read, set from Admin > Settings "Hide the admin button".
// Hiding is for looks only: /admin still works at its address and is still protected by the password.
let hidden = false;
export const setHideAdmin = (v: boolean) => { hidden = !!v; };
export const isAdminHidden = () => hidden;
