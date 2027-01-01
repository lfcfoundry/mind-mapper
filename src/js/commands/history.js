import { validateDocument } from "../model/validate.js";
import { setTrustHistoryActions, applyHistoryAction, cloneDocument, executeBatchForHistory, executeCommandForHistory } from "./commands.js";

function historyFailure(code, message) {
  return { ok: false, error: { code, message } };
}

function publicSuccess(document, changed) {
  return { ok: true, document: cloneDocument(document), changed };
}

/** Create a synchronous, in-memory command history around an immutable v1 document. */
export function createCommandHistory(initialDocument, options = {}) {
  // trustInitial: the caller just validated this document (a file that was just opened), so it is not checked a second time.
  const validation = options.trustInitial === true ? { valid: true } : validateDocument(initialDocument);
  if (!validation.valid) {
    throw new TypeError("Cannot create command history around an invalid document: " + validation.errors[0].code);
  }
  if (options.idFactory !== undefined && typeof options.idFactory !== "function") {
    throw new TypeError("idFactory must be a function");
  }

  let document = cloneDocument(initialDocument);
  const undoStack = [];
  const redoStack = [];
  const commandOptions = { ...(options.idFactory === undefined ? {} : { idFactory: options.idFactory }), ...(options.trustCandidate === true ? { trustCandidate: true } : {}) };

  // Takes back (or puts back) `count` steps in one go; false when they must be done one at a time. Nothing is changed in that case.
  function stepMany(from, to, side, count) {
    if (count < 2 || from.length < count) return false;
    const entries = from.slice(-count).reverse(), result = executeBatchForHistory(document, entries.map((entry) => entry[side]));
    if (!result?.ok || result.entries.length !== count) return false;
    document = result.document; from.length -= count; to.push(...entries); return true;
  }

  return {
    get canUndo() {
      return undoStack.length > 0;
    },
    get canRedo() {
      return redoStack.length > 0;
    },
    getDocument() {
      return cloneDocument(document);
    },
    execute(command) {
      const result = executeCommandForHistory(document, command, commandOptions);
      if (!result.ok) return result;
      if (result.changed) {
        document = result.document;
        undoStack.push({ undoAction: result.undoAction, redoAction: result.redoAction });
        redoStack.length = 0;
      }
      return publicSuccess(document, result.changed);
    },
    /** Several commands as one edit: the map is copied and checked once, not once a step. Each step is still its own Undo entry. All or nothing, unless skipFailures. */
    executeAll(commands, { skipFailures = false } = {}) {
      const result = executeBatchForHistory(document, commands, { ...commandOptions, skipFailures });
      if (!result) return historyFailure("BATCH_UNSUPPORTED", "These commands cannot run together.");
      if (!result.ok) return result;
      if (result.changed) { document = result.document; undoStack.push(...result.entries); redoStack.length = 0; }
      return { ...publicSuccess(document, result.changed), steps: result.entries.length, results: result.results };
    },
    undo(count = 1) {
      if (stepMany(undoStack, redoStack, "undoAction", count)) return publicSuccess(document, true);
      for (let i = 1; i < count; i += 1) this.undo();
      if (undoStack.length === 0) return historyFailure("NOTHING_TO_UNDO", "There is no command to undo.");
      const entry = undoStack[undoStack.length - 1];
      setTrustHistoryActions(options.trustCandidate === true);
      const result = applyHistoryAction(document, entry.undoAction);
      if (!result.ok) return result;
      document = result.document;
      undoStack.pop();
      redoStack.push(entry);
      return publicSuccess(document, true);
    },
    redo(count = 1) {
      if (stepMany(redoStack, undoStack, "redoAction", count)) return publicSuccess(document, true);
      for (let i = 1; i < count; i += 1) this.redo();
      if (redoStack.length === 0) return historyFailure("NOTHING_TO_REDO", "There is no command to redo.");
      const entry = redoStack[redoStack.length - 1];
      setTrustHistoryActions(options.trustCandidate === true);
      const result = applyHistoryAction(document, entry.redoAction);
      if (!result.ok) return result;
      document = result.document;
      redoStack.pop();
      undoStack.push(entry);
      return publicSuccess(document, true);
    },
  };
}
