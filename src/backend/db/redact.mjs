// @ts-check
// PostgreSQL error reports can quote row contents and query values (emails,
// tokens). Shared by the app pool and the CLI scripts.
import "../security/server-only.mjs";

/** @param {string} message */
export function redactMessage(message) {
  return message
    .replace(/: "[\s\S]*"/, ': "[redacted]"')
    .replace(/\bvalue "[\s\S]*" is out of range/, 'value "[redacted]" is out of range');
}

// Changes the error in place. Code, table, column and constraint are kept.
/** @param {{ message?: string, detail?: string, where?: string, internalQuery?: string }} error */
export function redactServerError(error) {
  error.detail = undefined;
  error.where = undefined;
  error.internalQuery = undefined;
  if (error.message) error.message = redactMessage(error.message);
}
