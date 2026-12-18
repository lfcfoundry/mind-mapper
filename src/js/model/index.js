export { createDocument } from "./create.js";
export { parseDocument, serializeDocument } from "./serialize.js";
export {
  DOCUMENT_FORMAT,
  DIRECTION,
  LIMITS,
  SCHEMA_VERSION,
} from "./schema.js";
export { validateDocument } from "./validate.js";
export { validateV2, parseAnyMap, parseAnyMapAsync, serializeAutosaveAsync, serializeV2, newMapV2, fromV1, fold, project, toV1IfLossless, ITEM_KINDS, LINK_TYPES, SCHEMA_VERSION_2 } from "./v2.js";
