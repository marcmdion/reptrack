/** True when the saved exercise list is missing, outdated, or different. */
export function exerciseListNeedsWrite(saved, nextList) {
  if (!saved || saved.listVersion !== 2) return true;
  const current = saved.list || [];
  if (current.length !== nextList.length) return true;
  return current.some((name, i) => name !== nextList[i]);
}
