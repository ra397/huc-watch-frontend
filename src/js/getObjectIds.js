import { api } from './api.js';

// Object name -> internal object id, per object type ('huc12' | 'hydrostation').
// The name is the HUC_12 code for a HUC12 and the siteName for a hydrostation.
// Ids don't change with the period, so the first list cached for a type is kept.

const ids = new Map();      // type -> Map(name -> id)
const pending = new Map();  // type -> in-flight Promise

// objects: the `objects` array of an /objects/rainfall?type=<type> response
export function cacheObjectIds(type, objects) {
    if (ids.has(type) || !Array.isArray(objects)) return;
    const byName = new Map();
    for (const { id, name } of objects) {
        if (typeof name === 'string' && id != null) byName.set(name, id);
    }
    ids.set(type, byName);
}

// Fetches the type's ids if they aren't cached yet. A failed fetch is retried on the next call.
function loadIds(type) {
    if (ids.has(type)) return Promise.resolve();
    if (!pending.has(type)) {
        const request = api('GET', `/objects/rainfall?type=${encodeURIComponent(type)}&hours=1`)
            .then(result => cacheObjectIds(type, result.data?.objects))
            .finally(() => pending.delete(type));
        pending.set(type, request);
    }
    return pending.get(type);
}

// The internal id for an object, or null when it's unknown or the ids couldn't be loaded
export async function getObjectId(type, name) {
    await loadIds(type);
    return ids.get(type)?.get(name) ?? null;
}
