// IPC channel names, shared by main and preload so they never drift apart.
export const IPC = {
  libraryGet: 'library:get',
  libraryRescan: 'library:rescan',
  libraryProgress: 'library:progress',
  libraryChanged: 'library:changed',
  entryDetails: 'entry:details',
  entryOpenLocation: 'entry:open-location',
  firewallBlock: 'firewall:block',
  firewallUnblock: 'firewall:unblock',
  firewallUnblockAll: 'firewall:unblock-all',
  firewallRemoveOrphan: 'firewall:remove-orphan',
  processRestart: 'process:restart',
  customAdd: 'custom:add',
  customRemove: 'custom:remove',
  systemInfo: 'system:info',
  systemRelaunchAdmin: 'system:relaunch-admin',
  systemOpenFirewall: 'system:open-firewall',
  settingsGet: 'settings:get',
  settingsSet: 'settings:set'
} as const

export const RULE_GROUP = 'Internet Blocker'
