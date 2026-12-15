// Juno Panel 9.12.0 has only size "default" | "large" (jn:w-[90%] jn:xl:w-[80%] jn:2xl:w-[1228px] for large).
// Its stylesheet is appended to <head> at runtime in the same `utilities` layer, so a plain width utility would
// lose on source order; !important wins at every breakpoint.
export const SHARED_FILE_SYSTEM_PANEL_CLASS_NAME = "!w-1/2"
