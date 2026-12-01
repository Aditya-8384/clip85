import { get, set, del, keys } from 'idb-keyval'

const PREFIX = 'clipforge:'
export async function saveProject(project) {
  const value = {...project, updatedAt: Date.now()}
  await set(PREFIX + value.id, value)
  return value
}
export async function getProjects() {
  const all = await keys()
  const out = []
  for (const key of all) if (typeof key === 'string' && key.startsWith(PREFIX)) {
    const item = await get(key)
    if (item) out.push(item)
  }
  return out.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0))
}
export async function deleteProject(id) { await del(PREFIX + id) }
