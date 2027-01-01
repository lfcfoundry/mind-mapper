import { DIRECTION, LIMITS } from "../model/schema.js";
import { checkLabel, relationshipKey, validateDocument } from "../model/validate.js";

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const isRecord = (value) => value !== null
  && typeof value === "object"
  && !Array.isArray(value)
  && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

const COMMAND_FIELDS = Object.freeze({
  "node.addChild": ["type", "parentId", "id", "label", "index"],
  "node.rename": ["type", "nodeId", "label"],
  "node.deleteSubtree": ["type", "nodeId"],
  "node.reparent": ["type", "nodeId", "parentId", "index"],
  "node.reorderSibling": ["type", "nodeId", "index"],
  "relationship.add": ["type", "id", "sourceId", "targetId", "direction", "label"],
  "relationship.update": ["type", "relationshipId", "label", "direction"],
  "relationship.remove": ["type", "relationshipId"],
});

function failure(code, message, details = {}) {
  return { ok: false, error: { code, message, ...details } };
}

export function cloneDocument(document) {
  return {
    format: document.format,
    schemaVersion: document.schemaVersion,
    document: {
      id: document.document.id,
      title: document.document.title,
      rootId: document.document.rootId,
      nodes: document.document.nodes.map((node) => ({
        id: node.id,
        parentId: node.parentId,
        order: node.order,
        label: node.label,
      })),
      relationships: document.document.relationships.map((relationship) => ({
        id: relationship.id,
        sourceId: relationship.sourceId,
        targetId: relationship.targetId,
        direction: relationship.direction,
        label: relationship.label,
      })),
    },
  };
}

function validId(value) {
  if (typeof value !== "string" || value.length === 0 || value.trim() !== value
      || /[\u0000-\u001f\u007f-\u009f]/u.test(value)) return false;
  let count = 0;
  for (const _character of value) {
    count += 1;
    if (count > LIMITS.idCodePoints) return false;
  }
  return true;
}

function entityExists(document, id) {
  return document.document.id === id
    || document.document.nodes.some((node) => node.id === id)
    || document.document.relationships.some((relationship) => relationship.id === id);
}

function validateInputDocument(document) {
  const validation = validateDocument(document);
  if (validation.valid) return null;
  return failure("INVALID_DOCUMENT", "Command input is not a valid v1 document.", {
    validationErrors: validation.errors,
  });
}

function validateCommand(command) {
  if (!isRecord(command) || !hasOwn(command, "type") || typeof command.type !== "string") {
    return failure("COMMAND_INVALID", "Command must be an object with a string type.");
  }
  if (!hasOwn(COMMAND_FIELDS, command.type)) {
    return failure("UNKNOWN_COMMAND", "Command type is not supported.", { commandType: command.type });
  }
  const allowed = COMMAND_FIELDS[command.type];
  for (const key of Object.keys(command)) {
    if (!allowed.includes(key)) {
      return failure("COMMAND_FIELD_UNKNOWN", "Command contains an unsupported field.", { field: key });
    }
  }
  return null;
}

function checkId(value, field, entityName) {
  if (!validId(value)) {
    return failure("INVALID_ID", field + " must be a valid stable ID.", { [field]: value, entityType: entityName });
  }
  return null;
}

function chooseId(document, command, kind, options) {
  let id = command.id;
  if (id === undefined) {
    if (typeof options.idFactory !== "function") {
      return { error: failure("ID_GENERATOR_REQUIRED", "Supply an ID or an explicit idFactory.", { entityType: kind }) };
    }
    id = options.idFactory(kind);
  }
  const invalid = checkId(id, "id", kind);
  if (invalid) return { error: invalid };
  if (entityExists(document, id)) {
    return { error: failure("DUPLICATE_ID", "ID is already used by this document.", { entityId: id, entityType: kind }) };
  }
  return { id };
}

function firstValidationFailure(candidate) {
  const validation = validateDocument(candidate);
  if (validation.valid) return null;
  const first = validation.errors[0];
  const details = { path: first.path };
  if (first.entityId !== undefined) details.entityId = first.entityId;
  return failure(first.code, first.message, { ...details, validationErrors: validation.errors });
}

// Trusted fast path for history edits that cannot break whole-map rules except through the label they carry.
// Set only for the duration of one synchronous command; any doubt falls back to the full check (same failure result).
const TRUSTED_TYPES = new Set(["node.rename", "node.addChild", "node.deleteSubtree", "internal.restoreSubtree"]);
let trust = null;
function labelLooksValid({ label, needsLabel }) {
  if (!needsLabel) return true;
  if (typeof label !== "string" || label.trim().length === 0) return false;
  const max = LIMITS.nodeLabelCodePoints;
  if (label.length <= max) return true; // code points never exceed UTF-16 length
  let count = 0;
  for (const _c of label) if (++count > max) return false;
  return true;
}
const needsLabelCheck = (type) => type === "node.rename" || type === "node.addChild";
function succeed(candidate, undoAction, redoAction, changed = true) {
  const invalid = trust && labelLooksValid(trust) ? null : firstValidationFailure(candidate);
  if (invalid) return invalid;
  return { ok: true, document: candidate, changed, undoAction, redoAction };
}

function findNode(document, nodeId) {
  return document.document.nodes.find((node) => node.id === nodeId);
}

function findRelationshipIndex(document, relationshipId) {
  return document.document.relationships.findIndex((relationship) => relationship.id === relationshipId);
}

function siblings(document, parentId) {
  return document.document.nodes
    .filter((node) => node.parentId === parentId)
    .sort((left, right) => left.order - right.order);
}

function setSiblingOrder(nodes, siblingIds) {
  const orderById = new Map(siblingIds.map((id, order) => [id, order]));
  for (const node of nodes) {
    if (orderById.has(node.id)) node.order = orderById.get(node.id);
  }
}

function checkIndex(index, length, allowEnd = true) {
  const upperBound = allowEnd ? length : length - 1;
  return Number.isInteger(index) && index >= 0 && index <= upperBound;
}

function collectSubtree(document, rootId) {
  const childIds = new Map();
  for (const node of document.document.nodes) {
    if (node.parentId === null) continue;
    const list = childIds.get(node.parentId) ?? [];
    list.push(node.id);
    childIds.set(node.parentId, list);
  }
  const result = new Set([rootId]);
  const queue = [rootId];
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    for (const childId of childIds.get(queue[cursor]) ?? []) {
      if (!result.has(childId)) {
        result.add(childId);
        queue.push(childId);
      }
    }
  }
  return result;
}

function executePublicCommand(document, command, options = {}, trustedInput = false) {
  const inputFailure = trustedInput ? null : validateInputDocument(document);
  if (inputFailure) return inputFailure;
  const commandFailure = validateCommand(command);
  if (commandFailure) return commandFailure;

  const body = document.document;
  const candidate = cloneDocument(document);
  const nodes = candidate.document.nodes;
  const relationships = candidate.document.relationships;

  switch (command.type) {
    case "node.addChild": {
      const parentFailure = checkId(command.parentId, "parentId", "node");
      if (parentFailure) return parentFailure;
      if (!findNode(document, command.parentId)) {
        return failure("PARENT_NOT_FOUND", "Parent node does not exist.", { nodeId: command.parentId });
      }
      const currentSiblings = siblings(document, command.parentId);
      const index = command.index === undefined ? currentSiblings.length : command.index;
      if (!checkIndex(index, currentSiblings.length, true)) {
        return failure("INVALID_SIBLING_INDEX", "Child insertion index must be between zero and the sibling count.", {
          parentId: command.parentId,
          index,
        });
      }
      const idResult = chooseId(document, command, "node", options);
      if (idResult.error) return idResult.error;
      const orderedIds = currentSiblings.map((node) => node.id);
      orderedIds.splice(index, 0, idResult.id);
      nodes.push({ id: idResult.id, parentId: command.parentId, order: index, label: command.label });
      setSiblingOrder(nodes, orderedIds);
      return succeed(
        candidate,
        { type: "node.deleteSubtree", nodeId: idResult.id },
        { type: "node.addChild", id: idResult.id, parentId: command.parentId, index, label: command.label },
      );
    }

    case "node.rename": {
      const idFailure = checkId(command.nodeId, "nodeId", "node");
      if (idFailure) return idFailure;
      const node = findNode(document, command.nodeId);
      if (!node) return failure("NODE_NOT_FOUND", "Node does not exist.", { nodeId: command.nodeId });
      if (node.label === command.label) return succeed(candidate, null, null, false);
      findNode(candidate, command.nodeId).label = command.label;
      return succeed(
        candidate,
        { type: "node.rename", nodeId: command.nodeId, label: node.label },
        { type: "node.rename", nodeId: command.nodeId, label: command.label },
      );
    }

    case "node.deleteSubtree": {
      const idFailure = checkId(command.nodeId, "nodeId", "node");
      if (idFailure) return idFailure;
      const root = findNode(document, command.nodeId);
      if (!root) return failure("NODE_NOT_FOUND", "Node does not exist.", { nodeId: command.nodeId });
      if (root.id === body.rootId) {
        return failure("ROOT_DELETE_DISALLOWED", "The document root cannot be deleted.", { nodeId: root.id });
      }

      const deletedIds = collectSubtree(document, root.id);
      const deletedNodes = document.document.nodes
        .map((node, index) => ({ index, record: node }))
        .filter(({ record }) => deletedIds.has(record.id));
      const deletedRelationships = document.document.relationships
        .map((relationship, index) => ({ index, record: relationship }))
        .filter(({ record }) => deletedIds.has(record.sourceId) || deletedIds.has(record.targetId));
      const oldSiblings = siblings(document, root.parentId).filter((node) => node.id !== root.id);
      const siblingOrders = oldSiblings.map((node) => ({ id: node.id, order: node.order }));

      candidate.document.nodes = nodes.filter((node) => !deletedIds.has(node.id));
      candidate.document.relationships = relationships.filter((relationship) =>
        !deletedIds.has(relationship.sourceId) && !deletedIds.has(relationship.targetId));
      setSiblingOrder(candidate.document.nodes, oldSiblings.map((node) => node.id));

      return succeed(
        candidate,
        {
          type: "internal.restoreSubtree",
          nodes: deletedNodes,
          relationships: deletedRelationships,
          siblingOrders,
        },
        { type: "node.deleteSubtree", nodeId: root.id },
      );
    }

    case "node.reparent": {
      const nodeFailure = checkId(command.nodeId, "nodeId", "node");
      if (nodeFailure) return nodeFailure;
      const parentFailure = checkId(command.parentId, "parentId", "node");
      if (parentFailure) return parentFailure;
      const node = findNode(document, command.nodeId);
      if (!node) return failure("NODE_NOT_FOUND", "Node does not exist.", { nodeId: command.nodeId });
      if (node.id === body.rootId) {
        return failure("ROOT_REPARENT_DISALLOWED", "The document root cannot be reparented.", { nodeId: node.id });
      }
      const newParent = findNode(document, command.parentId);
      if (!newParent) return failure("PARENT_NOT_FOUND", "Parent node does not exist.", { nodeId: command.parentId });
      if (newParent.id === node.id || collectSubtree(document, node.id).has(newParent.id)) {
        return failure("CYCLE_DETECTED", "A node cannot be moved under itself or one of its descendants.", {
          nodeId: node.id,
          parentId: newParent.id,
        });
      }

      const oldParentId = node.parentId;
      const oldIndex = node.order;
      const oldSiblings = siblings(document, oldParentId).filter((sibling) => sibling.id !== node.id);
      const targetSiblings = oldParentId === newParent.id
        ? oldSiblings
        : siblings(document, newParent.id);
      const index = command.index === undefined ? targetSiblings.length : command.index;
      if (!checkIndex(index, targetSiblings.length, true)) {
        return failure("INVALID_SIBLING_INDEX", "Move index must be between zero and the destination sibling count.", {
          parentId: newParent.id,
          index,
        });
      }
      const targetIds = targetSiblings.map((sibling) => sibling.id);
      targetIds.splice(index, 0, node.id);
      const candidateNode = findNode(candidate, node.id);
      candidateNode.parentId = newParent.id;
      setSiblingOrder(nodes, targetIds);
      if (oldParentId !== newParent.id) {
        setSiblingOrder(nodes, oldSiblings.map((sibling) => sibling.id));
      }
      if (oldParentId === newParent.id && index === oldIndex) {
        return succeed(candidate, null, null, false);
      }
      return succeed(
        candidate,
        { type: "node.reparent", nodeId: node.id, parentId: oldParentId, index: oldIndex },
        { type: "node.reparent", nodeId: node.id, parentId: newParent.id, index },
      );
    }

    case "node.reorderSibling": {
      const idFailure = checkId(command.nodeId, "nodeId", "node");
      if (idFailure) return idFailure;
      const node = findNode(document, command.nodeId);
      if (!node) return failure("NODE_NOT_FOUND", "Node does not exist.", { nodeId: command.nodeId });
      const currentSiblings = siblings(document, node.parentId);
      if (!checkIndex(command.index, currentSiblings.length, false)) {
        return failure("INVALID_SIBLING_INDEX", "Reorder index must identify a final sibling position.", {
          nodeId: node.id,
          index: command.index,
        });
      }
      if (node.order === command.index) return succeed(candidate, null, null, false);
      const orderedIds = currentSiblings.map((sibling) => sibling.id);
      orderedIds.splice(node.order, 1);
      orderedIds.splice(command.index, 0, node.id);
      setSiblingOrder(nodes, orderedIds);
      return succeed(
        candidate,
        { type: "node.reorderSibling", nodeId: node.id, index: node.order },
        { type: "node.reorderSibling", nodeId: node.id, index: command.index },
      );
    }

    case "relationship.add": {
      for (const field of ["sourceId", "targetId"]) {
        const endpointFailure = checkId(command[field], field, "node");
        if (endpointFailure) return endpointFailure;
        if (!findNode(document, command[field])) {
          return failure(field === "sourceId" ? "SOURCE_NODE_NOT_FOUND" : "TARGET_NODE_NOT_FOUND",
            field === "sourceId" ? "Source node does not exist." : "Target node does not exist.",
            { nodeId: command[field] });
        }
      }
      if (command.sourceId === command.targetId) {
        return failure("SELF_LINK_DISALLOWED", "Self-links are not allowed in schema version 1.", {
          nodeId: command.sourceId,
        });
      }
      if (command.direction !== DIRECTION.DIRECTED && command.direction !== DIRECTION.UNDIRECTED) {
        return failure("RELATIONSHIP_DIRECTION_INVALID", "Direction must be directed or undirected.");
      }
      const idResult = chooseId(document, command, "relationship", options);
      if (idResult.error) return idResult.error;
      relationships.push({
        id: idResult.id,
        sourceId: command.sourceId,
        targetId: command.targetId,
        direction: command.direction,
        label: command.label,
      });
      return succeed(
        candidate,
        { type: "relationship.remove", relationshipId: idResult.id },
        {
          type: "relationship.add",
          id: idResult.id,
          sourceId: command.sourceId,
          targetId: command.targetId,
          direction: command.direction,
          label: command.label,
        },
      );
    }

    case "relationship.update": {
      const idFailure = checkId(command.relationshipId, "relationshipId", "relationship");
      if (idFailure) return idFailure;
      const index = findRelationshipIndex(document, command.relationshipId);
      if (index < 0) {
        return failure("RELATIONSHIP_NOT_FOUND", "Relationship does not exist.", { relationshipId: command.relationshipId });
      }
      const hasLabel = hasOwn(command, "label");
      const hasDirection = hasOwn(command, "direction");
      if (!hasLabel && !hasDirection) {
        return failure("RELATIONSHIP_UPDATE_EMPTY", "Supply a label, direction, or both.", {
          relationshipId: command.relationshipId,
        });
      }
      const previous = document.document.relationships[index];
      const next = {
        ...previous,
        ...(hasLabel ? { label: command.label } : {}),
        ...(hasDirection ? { direction: command.direction } : {}),
      };
      if (next.label === previous.label && next.direction === previous.direction) {
        return succeed(candidate, null, null, false);
      }
      relationships[index] = next;
      return succeed(
        candidate,
        { type: "relationship.update", relationshipId: previous.id, label: previous.label, direction: previous.direction },
        { type: "relationship.update", relationshipId: previous.id, label: next.label, direction: next.direction },
      );
    }

    case "relationship.remove": {
      const idFailure = checkId(command.relationshipId, "relationshipId", "relationship");
      if (idFailure) return idFailure;
      const index = findRelationshipIndex(document, command.relationshipId);
      if (index < 0) {
        return failure("RELATIONSHIP_NOT_FOUND", "Relationship does not exist.", { relationshipId: command.relationshipId });
      }
      const removed = document.document.relationships[index];
      relationships.splice(index, 1);
      return succeed(
        candidate,
        { type: "internal.restoreRelationship", index, record: removed },
        { type: "relationship.remove", relationshipId: removed.id },
      );
    }

    default:
      return failure("UNKNOWN_COMMAND", "Command type is not supported.", { commandType: command.type });
  }
}

function applyInternalAction(document, action, trustedInput = false) {
  const invalidInput = trustedInput ? null : validateInputDocument(document);
  if (invalidInput) return invalidInput;
  const candidate = cloneDocument(document);

  if (action.type === "internal.restoreRelationship") {
    if (entityExists(document, action.record.id)) {
      return failure("HISTORY_CONFLICT", "Cannot restore a relationship whose ID is already present.", {
        relationshipId: action.record.id,
      });
    }
    if (!checkIndex(action.index, candidate.document.relationships.length, true)) {
      return failure("HISTORY_CONFLICT", "Relationship restore position is invalid.", {
        relationshipId: action.record.id,
      });
    }
    candidate.document.relationships.splice(action.index, 0, { ...action.record });
    return succeed(candidate, null, null);
  }

  if (action.type === "internal.restoreSubtree") {
    const restoredIds = new Set(action.nodes.map(({ record }) => record.id));
    for (const { record } of action.nodes) {
      if (entityExists(document, record.id) || record.id === document.document.id) {
        return failure("HISTORY_CONFLICT", "Cannot restore a node whose ID is already present.", { nodeId: record.id });
      }
    }
    for (const { record } of action.relationships) {
      if (entityExists(document, record.id) || restoredIds.has(record.id)) {
        return failure("HISTORY_CONFLICT", "Cannot restore a relationship whose ID is already present.", {
          relationshipId: record.id,
        });
      }
    }

    for (const { index, record } of action.nodes.slice().sort((left, right) => left.index - right.index)) {
      if (!checkIndex(index, candidate.document.nodes.length, true)) {
        return failure("HISTORY_CONFLICT", "Node restore position is invalid.", { nodeId: record.id });
      }
      candidate.document.nodes.splice(index, 0, { ...record });
    }
    for (const { index, record } of action.relationships.slice().sort((left, right) => left.index - right.index)) {
      if (!checkIndex(index, candidate.document.relationships.length, true)) {
        return failure("HISTORY_CONFLICT", "Relationship restore position is invalid.", { relationshipId: record.id });
      }
      candidate.document.relationships.splice(index, 0, { ...record });
    }
    for (const { id, order } of action.siblingOrders) {
      const node = findNode(candidate, id);
      if (!node) return failure("HISTORY_CONFLICT", "Sibling to restore does not exist.", { nodeId: id });
      node.order = order;
    }
    return succeed(candidate, null, null);
  }

  return executePublicCommand(document, action, {}, trustedInput);
}

/** Execute one immutable document command. ID generation is opt-in via options.idFactory(kind). */
export function applyCommand(document, command, options = {}) {
  const result = executePublicCommand(document, command, options);
  if (!result.ok) return result;
  return { ok: true, document: cloneDocument(result.document), changed: result.changed };
}

// History uses the prepared inverse/forward actions but keeps those details out of the public result.
// The history owns `document` and validated it when it was created or last changed, so it is not re-validated per edit.
export function executeCommandForHistory(document, command, options = {}) {
  trust = options.trustCandidate === true && TRUSTED_TYPES.has(command?.type) ? { label: command.label, needsLabel: needsLabelCheck(command.type) } : null;
  try { return executePublicCommand(document, command, options, true); } finally { trust = null; }
}

let trustHistoryActions = false;
export function setTrustHistoryActions(value) { trustHistoryActions = value === true; }
export function applyHistoryAction(document, action) {
  trust = trustHistoryActions && TRUSTED_TYPES.has(action?.type) ? { label: action.label, needsLabel: needsLabelCheck(action.type) } : null;
  try { return applyInternalAction(document, action, true); } finally { trust = null; }
}

// Many edits at once (moving or linking several topics). One copy of the map is changed step by step, then the whole map is checked once,
// where the one-at-a-time way copies and checks the whole map for every step. Each step gives the same result, the same error and the same
// Undo entry as executePublicCommand. Only the edit types below are handled; for anything else this returns null and the caller goes one at a time.
const BATCH_TYPES = new Set(["node.addChild", "node.deleteSubtree", "node.reparent", "relationship.add", "relationship.remove", "internal.restoreRelationship"]);

function batchContext(document) {
  const byId = new Map(document.document.nodes.map((node) => [node.id, node]));
  let kids = null, taken = null, links = null;
  return {
    document, byId,
    kidsOf(parentId) { // children in order; kept up to date by the steps
      if (!kids) {
        kids = new Map();
        for (const node of document.document.nodes) { const list = kids.get(node.parentId); if (list) list.push(node); else kids.set(node.parentId, [node]); }
        for (const list of kids.values()) list.sort((left, right) => left.order - right.order);
      }
      let list = kids.get(parentId); if (!list) kids.set(parentId, list = []); return list;
    },
    dropKids(id) { kids?.delete(id); },
    get taken() { // every ID in use
      if (!taken) { taken = new Set(byId.keys()); taken.add(document.document.id); for (const r of document.document.relationships) taken.add(r.id); }
      return taken;
    },
    get links() { // every link, by what makes two links the same
      if (!links) links = new Set(document.document.relationships.map((r) => relationshipKey(r)));
      return links;
    },
  };
}
const renumber = (list) => { for (let i = 0; i < list.length; i += 1) list[i].order = i; };

function batchStep(ctx, command, options) {
  const body = ctx.document.document;
  if (command.type === "internal.restoreRelationship") {
    if (ctx.taken.has(command.record.id) || !checkIndex(command.index, body.relationships.length, true)) {
      return failure("HISTORY_CONFLICT", "Cannot restore this relationship.", { relationshipId: command.record.id });
    }
    const record = { ...command.record };
    body.relationships.splice(command.index, 0, record); ctx.taken.add(record.id); ctx.links.add(relationshipKey(record));
    return { ok: true, changed: true };
  }
  const commandFailure = validateCommand(command);
  if (commandFailure) return commandFailure;
  switch (command.type) {
    case "node.addChild": {
      const parentFailure = checkId(command.parentId, "parentId", "node");
      if (parentFailure) return parentFailure;
      if (!ctx.byId.has(command.parentId)) return failure("PARENT_NOT_FOUND", "Parent node does not exist.", { nodeId: command.parentId });
      const list = ctx.kidsOf(command.parentId), index = command.index === undefined ? list.length : command.index;
      if (!checkIndex(index, list.length, true)) {
        return failure("INVALID_SIBLING_INDEX", "Child insertion index must be between zero and the sibling count.", { parentId: command.parentId, index });
      }
      const idResult = chooseBatchId(ctx, command, "node", options);
      if (idResult.error) return idResult.error;
      const node = { id: idResult.id, parentId: command.parentId, order: index, label: command.label };
      body.nodes.push(node); ctx.byId.set(node.id, node); ctx.taken.add(node.id); list.splice(index, 0, node); renumber(list);
      return {
        ok: true, changed: true, id: node.id,
        undoAction: { type: "node.deleteSubtree", nodeId: node.id },
        redoAction: { type: "node.addChild", id: node.id, parentId: command.parentId, index, label: command.label },
      };
    }
    case "node.deleteSubtree": {
      const idFailure = checkId(command.nodeId, "nodeId", "node");
      if (idFailure) return idFailure;
      const root = ctx.byId.get(command.nodeId);
      if (!root) return failure("NODE_NOT_FOUND", "Node does not exist.", { nodeId: command.nodeId });
      if (root.id === body.rootId) return failure("ROOT_DELETE_DISALLOWED", "The document root cannot be deleted.", { nodeId: root.id });
      const gone = new Set([root.id]);
      for (const id of gone) for (const child of ctx.kidsOf(id)) gone.add(child.id); // a Set also visits what is added on the way
      const list = ctx.kidsOf(root.parentId); list.splice(list.indexOf(root), 1);
      const siblingOrders = list.map((node) => ({ id: node.id, order: node.order })), nodes = [], relationships = [];
      if (gone.size === 1) { // one topic, most often among the newest
        let index = body.nodes.length - 1; while (body.nodes[index] !== root) index -= 1;
        nodes.push({ index, record: root }); body.nodes.splice(index, 1);
      } else {
        body.nodes.forEach((node, index) => { if (gone.has(node.id)) nodes.push({ index, record: node }); });
        body.nodes = body.nodes.filter((node) => !gone.has(node.id));
      }
      body.relationships.forEach((r, index) => { if (gone.has(r.sourceId) || gone.has(r.targetId)) relationships.push({ index, record: r }); });
      if (relationships.length) body.relationships = body.relationships.filter((r) => !gone.has(r.sourceId) && !gone.has(r.targetId));
      for (const { record } of relationships) { ctx.taken.delete(record.id); ctx.links.delete(relationshipKey(record)); }
      for (const id of gone) { ctx.byId.delete(id); ctx.taken.delete(id); ctx.dropKids(id); }
      renumber(list);
      return {
        ok: true, changed: true,
        undoAction: { type: "internal.restoreSubtree", nodes, relationships, siblingOrders },
        redoAction: { type: "node.deleteSubtree", nodeId: root.id },
      };
    }
    case "node.reparent": {
      const nodeFailure = checkId(command.nodeId, "nodeId", "node");
      if (nodeFailure) return nodeFailure;
      const parentFailure = checkId(command.parentId, "parentId", "node");
      if (parentFailure) return parentFailure;
      const node = ctx.byId.get(command.nodeId);
      if (!node) return failure("NODE_NOT_FOUND", "Node does not exist.", { nodeId: command.nodeId });
      if (node.id === body.rootId) return failure("ROOT_REPARENT_DISALLOWED", "The document root cannot be reparented.", { nodeId: node.id });
      if (!ctx.byId.has(command.parentId)) return failure("PARENT_NOT_FOUND", "Parent node does not exist.", { nodeId: command.parentId });
      for (let at = command.parentId; at !== null && at !== undefined; at = ctx.byId.get(at)?.parentId) {
        if (at === node.id) return failure("CYCLE_DETECTED", "A node cannot be moved under itself or one of its descendants.", { nodeId: node.id, parentId: command.parentId });
      }
      const oldParentId = node.parentId, oldIndex = node.order, from = ctx.kidsOf(oldParentId), to = ctx.kidsOf(command.parentId);
      const room = from === to ? to.length - 1 : to.length, index = command.index === undefined ? room : command.index;
      if (!checkIndex(index, room, true)) {
        return failure("INVALID_SIBLING_INDEX", "Move index must be between zero and the destination sibling count.", { parentId: command.parentId, index });
      }
      if (from === to && index === oldIndex) return { ok: true, changed: false };
      from.splice(from.indexOf(node), 1); to.splice(index, 0, node); node.parentId = command.parentId; renumber(to); if (from !== to) renumber(from);
      return {
        ok: true, changed: true,
        undoAction: { type: "node.reparent", nodeId: node.id, parentId: oldParentId, index: oldIndex },
        redoAction: { type: "node.reparent", nodeId: node.id, parentId: command.parentId, index },
      };
    }
    case "relationship.add": {
      for (const field of ["sourceId", "targetId"]) {
        const endpointFailure = checkId(command[field], field, "node");
        if (endpointFailure) return endpointFailure;
        if (!ctx.byId.has(command[field])) {
          return failure(field === "sourceId" ? "SOURCE_NODE_NOT_FOUND" : "TARGET_NODE_NOT_FOUND",
            field === "sourceId" ? "Source node does not exist." : "Target node does not exist.", { nodeId: command[field] });
        }
      }
      if (command.sourceId === command.targetId) return failure("SELF_LINK_DISALLOWED", "Self-links are not allowed in schema version 1.", { nodeId: command.sourceId });
      if (command.direction !== DIRECTION.DIRECTED && command.direction !== DIRECTION.UNDIRECTED) return failure("RELATIONSHIP_DIRECTION_INVALID", "Direction must be directed or undirected.");
      const idResult = chooseBatchId(ctx, command, "relationship", options);
      if (idResult.error) return idResult.error;
      const record = { id: idResult.id, sourceId: command.sourceId, targetId: command.targetId, direction: command.direction, label: command.label };
      const faults = []; checkLabel(record.label, LIMITS.relationshipLabelCodePoints, "$.label", "RELATIONSHIP_LABEL", record.id, faults);
      if (faults.length) return failure(faults[0].code, faults[0].message, { entityId: record.id });
      const key = relationshipKey(record);
      if (ctx.links.has(key)) return failure("DUPLICATE_RELATIONSHIP", "Those two topics already have this link.", { entityId: record.id });
      ctx.links.add(key);
      body.relationships.push(record); ctx.taken.add(record.id);
      return {
        ok: true, changed: true, id: record.id,
        undoAction: { type: "relationship.remove", relationshipId: record.id },
        redoAction: { type: "relationship.add", ...record },
      };
    }
    default: { // relationship.remove
      const idFailure = checkId(command.relationshipId, "relationshipId", "relationship");
      if (idFailure) return idFailure;
      const list = body.relationships; let index = list.length - 1;
      while (index >= 0 && list[index].id !== command.relationshipId) index -= 1;
      if (index < 0) return failure("RELATIONSHIP_NOT_FOUND", "Relationship does not exist.", { relationshipId: command.relationshipId });
      const [removed] = list.splice(index, 1); ctx.taken.delete(removed.id); ctx.links.delete(relationshipKey(removed));
      return {
        ok: true, changed: true,
        undoAction: { type: "internal.restoreRelationship", index, record: removed },
        redoAction: { type: "relationship.remove", relationshipId: removed.id },
      };
    }
  }
}
function chooseBatchId(ctx, command, kind, options) {
  let id = command.id;
  if (id === undefined) {
    if (typeof options.idFactory !== "function") return { error: failure("ID_GENERATOR_REQUIRED", "Supply an ID or an explicit idFactory.", { entityType: kind }) };
    id = options.idFactory(kind);
  }
  const invalid = checkId(id, "id", kind);
  if (invalid) return { error: invalid };
  if (ctx.taken.has(id)) return { error: failure("DUPLICATE_ID", "ID is already used by this document.", { entityId: id, entityType: kind }) };
  return { id };
}

/**
 * Runs the commands in order on one copy of the map. Returns null when a command type is not handled here, a failure when a step fails
 * (or, with skipFailures, leaves that step out and goes on), or the new map with one { undoAction, redoAction } for each step that changed it.
 * The given document is never changed.
 */
export function executeBatchForHistory(document, commands, options = {}) {
  if (!commands.every((command) => BATCH_TYPES.has(command?.type))) return null;
  const candidate = cloneDocument(document), ctx = batchContext(candidate), entries = [], results = [];
  for (const command of commands) {
    const step = batchStep(ctx, command, options);
    if (!step.ok && options.skipFailures !== true) return step;
    results.push(step.ok ? { ok: true, changed: step.changed, ...(step.id === undefined ? {} : { id: step.id }) } : step);
    if (step.ok && step.changed) entries.push({ undoAction: step.undoAction, redoAction: step.redoAction });
  }
  if (!entries.length) return { ok: true, document, changed: false, entries, results };
  // New topics alone cannot break the map except through their words (the same rule as TRUSTED_TYPES), so pasting a few lines stays quick on a big map.
  const trusted = options.trustCandidate === true && commands.every((c) => c.type === "node.addChild" && labelLooksValid({ label: c.label, needsLabel: true }));
  return (trusted ? null : firstValidationFailure(candidate)) ?? { ok: true, document: candidate, changed: true, entries, results };
}
