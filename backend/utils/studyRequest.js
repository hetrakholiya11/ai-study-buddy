import mongoose from 'mongoose';

export function fail(status, message) {
  throw Object.assign(new Error(message), { status, expose: true });
}

export function studyRoute(handler) {
  return async (req, res, next) => {
    try {
      await handler(req, res);
    } catch (error) {
      next(error);
    }
  };
}

export function ownerFilter(req, id = req.params.id) {
  if (!mongoose.isObjectIdOrHexString(id)) fail(404, 'Study item not found.');
  return { _id: id, userId: req.user.id };
}

export function publicFilter(id) {
  if (!mongoose.isObjectIdOrHexString(id)) fail(404, 'Summary not found.');
  return { _id: id, shared: true };
}

export function fieldText(value, max = 200, label = 'Text') {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') fail(400, label + ' must be text.');
  const text = value.trim();
  if (text.length > max) fail(400, label + ' exceeds the ' + max + ' character limit.');
  return text;
}

export function requireItem(item, message) {
  if (!item) fail(404, message);
  return item;
}
