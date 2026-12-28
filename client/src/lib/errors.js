import { ApiError } from '../api/client.js';

// The API names nested fields with a dot ("request.shootType"). A form that calls
// its field "shootType" needs the prefix removed so the message lands on the field.
export function stripPrefix(err, prefix) {
  if (!(err instanceof ApiError) || !err.fields) return err;
  const fields = Object.fromEntries(
    Object.entries(err.fields).map(([k, v]) => [k.startsWith(prefix) ? k.slice(prefix.length) : k, v]),
  );
  return new ApiError(err.status, err.code, err.message, fields);
}

// A 400 message for a field the form does not show (for example "slots", which is
// built from several inputs) becomes the form's own message.
export function fieldToMessage(err, key) {
  if (!(err instanceof ApiError) || !err.fields || !err.fields[key]) return err;
  return new ApiError(err.status, err.code, err.fields[key], null);
}
