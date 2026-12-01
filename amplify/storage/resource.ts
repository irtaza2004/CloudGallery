import { defineStorage } from '@aws-amplify/backend';

export const storage = defineStorage({
  name: 'cloudGalleryStorage',
  access: (allow) => ({
    'user-photos/{entity_id}/*': [
      allow.authenticated.to(['read']),
      allow.entity('identity').to(['read', 'write', 'delete']),
      allow.groups(['Users', 'Admins']).to(['read', 'write', 'delete']),
    ],
    'gallery/*': [
      allow.authenticated.to(['read', 'write']),
      allow.groups(['Users', 'Admins']).to(['read', 'write', 'delete']),
    ],
  }),
});
