// A missing count is not a read receipt. Backgrounding or switching tabs must
// not replay the same animation. A lower verified count resets the comparison
// so a later delivery can alert again.
export function nextOwnerMailAlert(previous, show, unread) {
  if (show !== true || !Number.isSafeInteger(unread) || unread < 0) return previous;
  if (unread === 0) return { count: 0, serial: previous.serial, visible: false };
  if (unread > previous.count) return { count: unread, serial: previous.serial + 1, visible: true };
  if (unread !== previous.count) return { ...previous, count: unread };
  return previous;
}
