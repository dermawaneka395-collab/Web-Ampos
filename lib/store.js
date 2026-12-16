'use strict';
/**
 * Pengganti makeInMemoryStore (dihapus di versi Baileys terbaru).
 * Menyimpan kontak, metadata grup, dan pesan terakhir di memori.
 */
const MAX_MSG_PER_CHAT = 100;

const store = {
  contacts: {},
  groupMetadata: {},
  messages: {},

  bind(ev) {
    ev.on('contacts.upsert', (list = []) => {
      for (const c of list) this.contacts[c.id] = { ...(this.contacts[c.id] || {}), ...c };
    });
    ev.on('contacts.update', (list = []) => {
      for (const c of list) {
        if (!c || !c.id) continue;
        this.contacts[c.id] = { ...(this.contacts[c.id] || {}), ...c };
      }
    });
    ev.on('groups.upsert', (list = []) => {
      for (const g of list) this.groupMetadata[g.id] = { ...(this.groupMetadata[g.id] || {}), ...g };
    });
    ev.on('groups.update', (list = []) => {
      for (const g of list) {
        if (!g || !g.id) continue;
        this.groupMetadata[g.id] = { ...(this.groupMetadata[g.id] || {}), ...g };
      }
    });
    ev.on('messages.upsert', ({ messages = [] } = {}) => {
      for (const m of messages) {
        const jid = m && m.key && m.key.remoteJid;
        if (!jid) continue;
        const arr = this.messages[jid] || (this.messages[jid] = []);
        arr.push(m);
        if (arr.length > MAX_MSG_PER_CHAT) arr.splice(0, arr.length - MAX_MSG_PER_CHAT);
      }
    });
  },

  async loadMessage(jid, id) {
    const arr = this.messages[jid] || [];
    return arr.find(m => m.key && m.key.id === id);
  },

  writeToFile() {},
  readFromFile() {}
};

module.exports = { makeInMemoryStore: () => store };
