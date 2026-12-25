// Presentation only; the caller supplies the server-approved rooms.
const roomLabels = Object.freeze({
  HOSPITAL_PRIVATE: '동물병원방',
  VET_PRIVATE: '수의사방',
  ENTERPRISE_PRIVATE: '기업방',
});

export function accountRoomTitle(type, name) {
  const title = name.trim();
  if (type !== 'VET_PRIVATE' || /수의사님$|선생님$|원장님$/.test(title)) return title;
  return title.replace(/\s*(?:수의사|님)$/, '') + ' 수의사님';
}

export function renderAccountRoomCards(host, rooms, onOpen) {
  const doc = host.ownerDocument;
  const node = (tag, className, text) => {
    const el = doc.createElement(tag);
    el.className = className;
    if (text) el.textContent = text;
    return el;
  };
  const cards = rooms.map(room => {
    const item = node('li', 'account-room');
    const copy = node('div', 'account-room-copy');
    const kind = roomLabels[room.room_type];
    const name = accountRoomTitle(room.room_type, room.name);
    copy.append(node('span', 'account-room-kind', kind), node('strong', 'account-room-name', name));
    const open = node('button', 'account-room-open', '내 방 열기');
    open.type = 'button';
    open.setAttribute('aria-label', kind + ' ' + name + ' 열기');
    open.addEventListener('click', () => onOpen(room.id));
    item.append(copy, open);
    return item;
  });
  host.replaceChildren(...cards);
}
